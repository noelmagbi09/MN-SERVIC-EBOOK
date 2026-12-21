'use strict';

const express = require('express');
const axios = require('axios');
const crypto = require('node:crypto');
const store = require('../lib/store');
const config = require('../lib/config');
const { optionalAuth } = require('../middleware/auth');
const { verifyWebhookSignature, timingSafeEqualStrings } = require('../lib/security');

const router = express.Router();

const SUPPORTED = ['WAVE', 'ORANGE_MONEY', 'MTN_MONEY', 'MOOV_MONEY', 'CARD', 'CASH_ON_DELIVERY'];

function providerStatus() {
  return {
    wave: Boolean(config.payments.waveApiKey),
    cinetpay: Boolean(config.payments.cinetpayApiKey && config.payments.cinetpaySiteId)
  };
}

function isOwner(order, user) {
  return Boolean(user && order.userId && order.userId === user.id);
}

/** Indique quelles passerelles sont configurées (utile au front-end). */
router.get('/config', (req, res) => {
  const configured = providerStatus();
  res.json({
    providers: {
      WAVE: configured.wave,
      ORANGE_MONEY: configured.cinetpay,
      MTN_MONEY: configured.cinetpay,
      MOOV_MONEY: configured.cinetpay,
      CARD: configured.cinetpay,
      CASH_ON_DELIVERY: true
    },
    currency: 'XOF',
    supportPhone: config.support.phone
  });
});

/**
 * Initialise un paiement.
 * - Si la passerelle est configurée, une session de paiement est demandée.
 * - Sinon, la réponse indique explicitement que la confirmation est manuelle.
 */
router.post('/initialize', optionalAuth, async (req, res, next) => {
  try {
    const { orderId, paymentMethod, customerEmail } = req.body || {};
    if (!orderId) return res.status(400).json({ error: 'orderId requis.' });

    const method = String(paymentMethod || '').toUpperCase();
    if (!SUPPORTED.includes(method)) return res.status(400).json({ error: 'Moyen de paiement non supporté.' });

    const order = store.orders.findById(orderId);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

    const allowed = isOwner(order, req.user)
      || (customerEmail && String(customerEmail).toLowerCase() === order.customer.email);
    if (!allowed) return res.status(403).json({ error: 'Accès refusé à cette commande.' });

    if (order.paymentStatus === 'PAID') {
      return res.status(409).json({ error: 'Cette commande est déjà réglée.', order });
    }

    const reference = `MNE-TX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    store.orders.update(order.id, { transactionRef: reference, updatedAt: new Date().toISOString() });

    if (method === 'CASH_ON_DELIVERY') {
      return res.json({
        success: true,
        mode: 'offline',
        provider: 'cash',
        reference,
        paymentStatus: 'PENDING',
        instructions: `Réglez ${order.total} FCFA en espèces à la livraison (${order.shippingCity || 'Abidjan'}).`
      });
    }

    if (method === 'WAVE' && config.payments.waveApiKey) {
      const response = await axios.post(
        'https://api.wave.com/v1/checkout/sessions',
        {
          amount: String(order.total),
          currency: 'XOF',
          error_url: `${config.clientBaseUrl}/?paiement=echec&commande=${order.orderNumber}`,
          success_url: `${config.clientBaseUrl}/?paiement=succes&commande=${order.orderNumber}`
        },
        {
          headers: { Authorization: `Bearer ${config.payments.waveApiKey}` },
          timeout: 15000
        }
      );

      return res.json({
        success: true,
        mode: 'gateway',
        provider: 'wave',
        reference,
        paymentUrl: response.data.wave_launch_url || response.data.checkout_url || null,
        sessionId: response.data.id || null
      });
    }

    if (method !== 'WAVE' && config.payments.cinetpayApiKey && config.payments.cinetpaySiteId) {
      const payload = {
        apikey: config.payments.cinetpayApiKey,
        site_id: config.payments.cinetpaySiteId,
        transaction_id: reference,
        amount: order.total,
        currency: 'XOF',
        description: `Commande ${order.orderNumber} — MN SERVIC EBOOK`,
        notify_url: `${config.apiBaseUrl}/api/payments/webhook/cinetpay`,
        return_url: `${config.clientBaseUrl}/?paiement=retour&commande=${order.orderNumber}`,
        channels: method === 'CARD' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
        customer_name: order.customer.name,
        customer_email: order.customer.email,
        customer_phone_number: order.customer.phone
      };

      const response = await axios.post('https://api-checkout.cinetpay.com/v2/payment', payload, { timeout: 15000 });
      return res.json({
        success: Boolean(response.data && response.data.code === '201'),
        mode: 'gateway',
        provider: 'cinetpay',
        reference,
        paymentUrl: response.data && response.data.data ? response.data.data.payment_url : null
      });
    }

    // Passerelle non configurée : confirmation manuelle par l'administrateur.
    return res.status(202).json({
      success: true,
      mode: 'manual',
      provider: method.toLowerCase(),
      reference,
      paymentStatus: 'PENDING',
      instructions: `Paiement ${method} de ${order.total} FCFA : demandez la confirmation à l’administrateur (WhatsApp +${config.support.phone}) en précisant la référence ${reference}.`,
      orderNumber: order.orderNumber
    });
  } catch (error) {
    if (error.response) {
      return res.status(502).json({
        error: 'La passerelle de paiement a refusé la demande.',
        details: error.response.data
      });
    }
    return next(error);
  }
});

/** Statut d'une commande par son numéro (suivi client). */
router.get('/status/:orderNumber', optionalAuth, (req, res) => {
  const order = store.orders.all().find((entry) => entry.orderNumber === req.params.orderNumber);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

  const email = String(req.query.email || '').toLowerCase();
  const allowed = isOwner(order, req.user) || (email && email === order.customer.email);
  if (!allowed) return res.status(403).json({ error: 'Indiquez l’email utilisé lors de la commande.' });

  return res.json({
    orderNumber: order.orderNumber,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    shippingStatus: order.shippingStatus,
    total: order.total,
    createdAt: order.createdAt
  });
});

/**
 * Webhooks des passerelles.
 * Le corps brut est fourni par express.raw (voir server.js) afin de vérifier
 * la signature sans altération de la charge utile.
 */
router.post('/webhook/:provider', (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body || {}));

  if (provider === 'wave') {
    const signature = req.headers['x-wave-signature'] || req.headers['wave-signature'];
    const secret = config.payments.waveWebhookSecret;
    if (!secret) {
      return res.status(503).json({ error: 'Webhook Wave non configuré (WAVE_WEBHOOK_SECRET manquant).' });
    }
    if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
      return res.status(401).json({ error: 'Signature Wave invalide.' });
    }
  } else if (provider === 'cinetpay') {
    const secret = config.payments.cinetpaySecretKey;
    const received = req.headers['x-token'] || req.headers['x-cinetpay-signature'];
    if (!secret) {
      return res.status(503).json({ error: 'Webhook CinetPay non configuré (CINETPAY_SECRET_KEY manquant).' });
    }
    if (!received || !timingSafeEqualStrings(String(received), String(secret))) {
      return res.status(401).json({ error: 'Signature CinetPay invalide.' });
    }
  } else {
    return res.status(404).json({ error: 'Fournisseur inconnu.' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch (error) {
    return res.status(400).json({ error: 'Charge utile JSON invalide.' });
  }

  const reference = payload.transaction_id || payload.reference || payload.data?.transaction_id;
  const order = store.orders.all().find((entry) => (
    entry.transactionRef === reference
    || entry.orderNumber === payload.orderNumber
    || entry.orderNumber === payload.order_number
  ));

  if (!order) return res.status(404).json({ error: 'Commande correspondante introuvable.' });

  const success = String(
    payload.status || payload.payment_status || payload.data?.status || ''
    ).toLowerCase();
  const paid = ['success', 'paid', 'accepted', 'completed', 'succes'].includes(success);

  store.orders.update(order.id, {
    paymentStatus: paid ? 'PAID' : 'FAILED',
    paidAt: paid ? new Date().toISOString() : null,
    transactionRef: reference || order.transactionRef,
    updatedAt: new Date().toISOString()
  });
  store.audit.record({ action: 'payment.webhook', provider, orderId: order.id, paid });

  return res.json({ received: true, orderId: order.id, paymentStatus: paid ? 'PAID' : 'FAILED' });
});

module.exports = router;
