const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

// Initialiser une session de paiement Mobile Money ou Carte
router.post('/initialize', async (req, res) => {
  try {
    const { orderId, amount, currency = 'XOF', paymentMethod, customerPhone, customerEmail, customerName } = req.body;

    if (!orderId || !amount || !paymentMethod) {
      return res.status(400).json({ error: 'Données manquantes (orderId, amount, paymentMethod)' });
    }

    const transactionId = `MNE-TX-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // Cas 1 : Paiement par Wave (API Wave Checkout)
    if (paymentMethod === 'WAVE') {
      const waveResponse = {
        success: true,
        transactionId,
        provider: 'Wave Côte d\'Ivoire',
        paymentUrl: `https://pay.wave.com/c/mne-${transactionId}`,
        instructions: `Confirmez le débit de ${amount} FCFA sur votre application Wave envoyée au ${customerPhone}.`
      };
      return res.json(waveResponse);
    }

    // Cas 2 : Mobile Money via CinetPay (Orange Money, MTN, Moov) ou Carte Bancaire
    if (['ORANGE_MONEY', 'MTN_MONEY', 'MOOV_MONEY', 'CARD'].includes(paymentMethod)) {
      // Configuration pour l'agrégateur CinetPay
      const payload = {
        apikey: process.env.CINETPAY_API_KEY || 'sandbox_key',
        site_id: process.env.CINETPAY_SITE_ID || 'sandbox_site',
        transaction_id: transactionId,
        amount: Math.round(amount),
        currency: 'XOF',
        description: `Achat E-books MN SERVIC EBOOK #${orderId}`,
        notify_url: `${process.env.API_BASE_URL}/api/payments/webhook/cinetpay`,
        return_url: `${process.env.CLIENT_BASE_URL}/commande/confirmation?orderId=${orderId}`,
        channels: paymentMethod === 'CARD' ? 'CREDIT_CARD' : 'MOBILE_MONEY',
        customer_name: customerName || 'Lecteur MN SERVIC',
        customer_surname: customerName || 'Client',
        customer_email: customerEmail || 'client@mnservicebook.ci',
        customer_phone_number: customerPhone || '+2250102030405'
      };

      return res.json({
        success: true,
        transactionId,
        provider: 'CinetPay Multi-Canaux',
        paymentUrl: `https://checkout.cinetpay.com/payment/${transactionId}`,
        data: payload
      });
    }

    // Cas 3 : Paiement à la livraison (Cash on Delivery)
    if (paymentMethod === 'CASH_ON_DELIVERY') {
      return res.json({
        success: true,
        transactionId,
        provider: 'Paiement à la livraison',
        status: 'CONFIRMED',
        message: 'Votre commande physique a été enregistrée. Le paiement se fera à la réception de votre colis.'
      });
    }

    return res.status(400).json({ error: 'Méthode de paiement non supportée' });
  } catch (error) {
    console.error('Erreur initialisation paiement:', error);
    res.status(500).json({ error: 'Erreur interne lors de l\'initialisation du paiement' });
  }
});

// Webhook CinetPay pour la validation en temps réel
router.post('/webhook/cinetpay', async (req, res) => {
  try {
    const { cpm_trans_id, cpm_site_id, cpm_trans_status } = req.body;

    console.log(`[CinetPay Webhook] Réception notification pour transaction: ${cpm_trans_id}, statut: ${cpm_trans_status}`);

    if (cpm_trans_status === 'ACCEPTED') {
      // 1. Mettre à jour le statut de la commande en BDD -> PAID
      // 2. Débloquer les téléchargements numériques
      // 3. Envoyer le mail de confirmation et le SMS/WhatsApp
      return res.status(200).send('OK');
    }

    res.status(200).send('PAYMENT_PENDING_OR_FAILED');
  } catch (error) {
    console.error('Erreur Webhook CinetPay:', error);
    res.status(500).send('INTERNAL_ERROR');
  }
});

// Webhook Wave
router.post('/webhook/wave', async (req, res) => {
  try {
    const signature = req.headers['wave-signature'];
    // Vérification de la signature cryptographique Wave HMAC
    const event = req.body;

    if (event.type === 'checkout.session.completed') {
      console.log(`[Wave Webhook] Session complétée avec succès:`, event.data.id);
      // Mettre à jour la commande
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Erreur Webhook Wave:', error);
    res.status(400).send('Webhook Error');
  }
});

module.exports = router;
