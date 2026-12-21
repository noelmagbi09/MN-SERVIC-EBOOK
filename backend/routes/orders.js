'use strict';

const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const store = require('../lib/store');
const catalog = require('../lib/catalog');
const validators = require('../lib/validators');
const mailer = require('../lib/mailer');
const config = require('../lib/config');
const { requireAuth, requireAdmin, optionalAuth } = require('../middleware/auth');

const router = express.Router();

const PAYMENT_METHODS = ['WAVE', 'ORANGE_MONEY', 'MTN_MONEY', 'MOOV_MONEY', 'CARD', 'CASH_ON_DELIVERY'];
const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'];
const SHIPPING_STATUSES = ['NONE', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

function generateOrderNumber() {
  const year = new Date().getFullYear();
  return `MNE-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function isAdmin(user) {
  return Boolean(user && (user.role === 'ADMIN' || user.role === 'admin'));
}

function paymentInstructions(method, order) {
  const amount = `${order.total} FCFA`;
  switch (method) {
    case 'WAVE':
      return `Un lien de paiement Wave de ${amount} sera envoyé au ${order.customer.phone}.`;
    case 'ORANGE_MONEY':
      return `Vous recevrez une demande de paiement Orange Money de ${amount} sur le ${order.customer.phone}.`;
    case 'MTN_MONEY':
      return `Vous recevrez une demande de paiement MTN MoMo de ${amount} sur le ${order.customer.phone}.`;
    case 'MOOV_MONEY':
      return `Vous recevrez une demande de paiement Moov Money de ${amount} sur le ${order.customer.phone}.`;
    case 'CARD':
      return `Un lien de paiement sécurisé par carte bancaire (${amount}) vous sera transmis par email.`;
    case 'CASH_ON_DELIVERY':
      return `Le montant de ${amount} sera réglé en espèces à la livraison.`;
    default:
      return `Le règlement de ${amount} sera confirmé par l’administrateur.`;
  }
}

/** Création d'une commande (client connecté ou invité). */
router.post('/', optionalAuth, (req, res, next) => {
  try {
    const body = req.body || {};
    const customer = body.customer || {};

    const name = validators.text(customer.name || body.customerName, { min: 2, max: 150 });
    const email = validators.isEmail(customer.email) ? String(customer.email).trim().toLowerCase() : null;
    const phone = validators.isPhoneCI(customer.phone) ? validators.formatPhoneCI(customer.phone) : null;
    const age = validators.integer(customer.age, { min: 10, max: 120 });

    if (!name) return res.status(400).json({ error: 'Nom du client invalide.' });
    if (!email) return res.status(400).json({ error: 'Adresse email invalide.' });
    if (!phone) return res.status(400).json({ error: 'Numéro de téléphone ivoirien invalide.' });
    if (age === null) return res.status(400).json({ error: "Âge invalide (10 à 120 ans)." });

    const paymentMethod = validators.oneOf(body.paymentMethod, PAYMENT_METHODS, null);
    if (!paymentMethod) return res.status(400).json({ error: 'Moyen de paiement invalide.' });

    const shippingCity = validators.text(body.shippingCity, { min: 3, max: 60 }) || 'Abidjan';
    const priced = catalog.priceOrder(body.items, shippingCity);
    if (!priced.ok) return res.status(400).json({ error: priced.error });

    if (priced.hasPhysical) {
      const address = validators.text(body.shippingAddress, { min: 5, max: 300 });
      if (!address) return res.status(400).json({ error: 'Adresse de livraison requise pour un livre papier.' });
      if (!['Abidjan', 'Yamoussoukro', 'Interieur', 'International'].includes(shippingCity)) {
        return res.status(400).json({ error: 'Zone de livraison inconnue.' });
      }
    }

    const order = {
      id: crypto.randomUUID(),
      orderNumber: generateOrderNumber(),
      userId: req.user ? req.user.id : null,
      customer: { name, email, phone, age },
      items: priced.items,
      subtotal: priced.subtotal,
      shippingFee: priced.shipping,
      total: priced.total,
      hasPhysicalItems: priced.hasPhysical,
      paymentMethod,
      paymentStatus: 'PENDING',
      transactionRef: null,
      shippingStatus: priced.hasPhysical ? 'PREPARING' : 'NONE',
      shippingCity: priced.hasPhysical ? shippingCity : null,
      shippingAddress: priced.hasPhysical ? String(body.shippingAddress).trim() : null,
      ebookSentByEmail: false,
      createdAt: new Date().toISOString()
    };

    store.orders.create(order);
    store.audit.record({ action: 'order.created', orderId: order.id, ip: req.ip });

    return res.status(201).json({
      order,
      instructions: paymentInstructions(paymentMethod, order),
      next: `POST /api/payments/initialize avec { orderId: "${order.id}", paymentMethod: "${paymentMethod}" }`
    });
  } catch (error) {
    return next(error);
  }
});

/** Liste des commandes : l'administrateur voit tout, un client voit les siennes. */
router.get('/', requireAuth, (req, res) => {
  const status = validators.oneOf(req.query.status, PAYMENT_STATUSES, null);
  let orders = isAdmin(req.user) ? store.orders.all() : store.orders.findByUserId(req.user.id);
  if (status) orders = orders.filter((order) => order.paymentStatus === status);
  orders = orders.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json({ total: orders.length, orders });
});

router.get('/:id', requireAuth, (req, res) => {
  const order = store.orders.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });
  if (!isAdmin(req.user) && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'Accès refusé à cette commande.' });
  }
  return res.json({ order });
});

/** Mise à jour du statut de paiement (administrateur). */
router.patch('/:id/payment', requireAdmin, (req, res) => {
  const order = store.orders.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

  const status = validators.oneOf(req.body && req.body.paymentStatus, PAYMENT_STATUSES, null);
  if (!status) return res.status(400).json({ error: 'Statut de paiement invalide.' });

  const patch = {
    paymentStatus: status,
    transactionRef: validators.text(req.body && req.body.transactionRef, { min: 0, max: 100 }) || order.transactionRef,
    updatedAt: new Date().toISOString()
  };
  if (status === 'PAID') patch.paidAt = new Date().toISOString();

  const updated = store.orders.update(order.id, patch);
  store.audit.record({ action: 'order.payment.updated', orderId: order.id, status, by: req.user.id });
  return res.json({ order: updated });
});

/** Mise à jour du statut de livraison (administrateur). */
router.patch('/:id/shipping', requireAdmin, (req, res) => {
  const order = store.orders.findById(req.params.id);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

  const status = validators.oneOf(req.body && req.body.shippingStatus, SHIPPING_STATUSES, null);
  if (!status) return res.status(400).json({ error: 'Statut de livraison invalide.' });

  const updated = store.orders.update(order.id, { shippingStatus: status, updatedAt: new Date().toISOString() });
  store.audit.record({ action: 'order.shipping.updated', orderId: order.id, status, by: req.user.id });
  return res.json({ order: updated });
});

/** Envoi de l'e-book complet par email (administrateur). */
router.post('/:id/send-ebook', requireAdmin, async (req, res, next) => {
  try {
    const order = store.orders.findById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

    if (order.paymentStatus !== 'PAID') {
      return res.status(409).json({ error: 'Le paiement doit être confirmé avant l’envoi du livre.' });
    }

    const digitalItems = order.items.filter((item) => item.format !== 'PHYSICAL');
    if (!digitalItems.length) {
      return res.status(400).json({ error: 'Cette commande ne contient aucun livre numérique.' });
    }

    const files = store.all('files');
    const results = [];

    for (const item of digitalItems) {
      const file = files.find((entry) => entry.bookId === item.bookId);
      if (!file) {
        results.push({ bookId: item.bookId, sent: false, reason: 'file_not_uploaded' });
        continue;
      }

      const absolutePath = path.join(config.uploadDir, file.storedName);
      if (!fs.existsSync(absolutePath)) {
        results.push({ bookId: item.bookId, sent: false, reason: 'file_missing' });
        continue;
      }

      const result = await mailer.sendEbookEmail({
        to: order.customer.email,
        customerName: order.customer.name,
        orderId: order.orderNumber,
        bookTitle: item.title,
        attachmentPath: absolutePath,
        attachmentName: file.originalName
      });
      results.push(Object.assign({ bookId: item.bookId }, result));
    }

    const allSent = results.length > 0 && results.every((result) => result.sent);
    const patch = { updatedAt: new Date().toISOString() };
    if (allSent) {
      patch.ebookSentByEmail = true;
      patch.ebookSentAt = new Date().toISOString();
    }

    const updated = store.orders.update(order.id, patch);
    store.audit.record({ action: 'order.ebook.sent', orderId: order.id, allSent, by: req.user.id });

    return res.json({ order: updated, results, smtpConfigured: mailer.isConfigured() });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
module.exports.paymentInstructions = paymentInstructions;
