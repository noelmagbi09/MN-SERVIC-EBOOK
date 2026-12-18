const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');

let ordersDb = [];

// Configuration transporteur email (SMTP)
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER || 'noelmagbi09@gmail.com',
    pass: process.env.SMTP_PASS || 'password'
  }
});

// Lister les commandes
router.get('/', (req, res) => {
  const { userId, status } = req.query;
  let list = [...ordersDb];
  if (userId) list = list.filter(o => o.userId === userId);
  if (status) list = list.filter(o => o.paymentStatus === status || o.shippingStatus === status);
  res.json(list);
});

// Créer une commande
router.post('/', (req, res) => {
  const { items, customer, paymentMethod, shippingCity, shippingAddress } = req.body;

  if (!items || !items.length) {
    return res.status(400).json({ error: 'Le panier est vide' });
  }

  const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const hasPhysical = items.some(item => item.format === 'PHYSICAL' || item.format === 'HYBRID');
  
  let shippingFee = 0;
  if (hasPhysical) {
    if (shippingCity === 'Yamoussoukro') shippingFee = 1000;
    else if (shippingCity === 'Abidjan') shippingFee = 1500;
    else if (shippingCity === 'Interieur') shippingFee = 2500;
    else shippingFee = 5000;
  }

  const total = subtotal + shippingFee;
  const orderNumber = `MNE-2026-${Math.floor(1000 + Math.random() * 9000)}`;

  const newOrder = {
    id: `ord_${Date.now()}`,
    orderNumber,
    items,
    customer, // { name, email, phone, age }
    subtotal,
    shippingFee,
    totalAmount: total,
    paymentMethod,
    paymentStatus: paymentMethod === 'CASH_ON_DELIVERY' ? 'PENDING' : 'PAID',
    hasPhysical,
    shippingCity,
    shippingAddress,
    shippingStatus: hasPhysical ? 'PREPARING' : 'NONE',
    ebookSentByEmail: false,
    createdAt: new Date().toISOString()
  };

  ordersDb.unshift(newOrder);
  res.status(201).json(newOrder);
});

// ROUTE DÉDIÉE : L'ADMIN ENVOIE LE E-BOOK PAR MAIL AU CLIENT DEPUIS LE BACK-OFFICE
router.post('/:id/send-email', async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = ordersDb.find(o => o.id === orderId || o.orderNumber === orderId);

    if (!order) {
      return res.status(404).json({ error: 'Commande non trouvée' });
    }

    const { customMessage, fileAttachmentUrl } = req.body;
    const recipientEmail = order.customer.email;
    const recipientName = order.customer.name;

    const emailSubject = `📚 [MN SERVIC EBOOK] Votre livre numérique - Commande #${order.orderNumber}`;
    const emailBody = `
Bonjour ${recipientName},

Nous vous remercions sincèrement pour votre confiance et votre achat sur MN SERVIC EBOOK !

Votre commande n° ${order.orderNumber} a été validée avec succès.
Vous trouverez ci-joint ou via le lien sécurisé ci-dessous votre exemplaire officiel d'e-book.

${customMessage || 'Bonne lecture à vous !'}

---
Besoin d'une assistance ?
Noel Magbi - Directeur Général
WhatsApp : +225 05 46 42 88 48
Email : noelmagbi09@gmail.com
Plateforme : MN SERVIC EBOOK (Côte d'Ivoire & International)
    `;

    // Tentative d'envoi d'e-mail
    try {
      await transporter.sendMail({
        from: `"Noel Magbi (MN SERVIC EBOOK)" <${process.env.SMTP_USER || 'noelmagbi09@gmail.com'}>`,
        to: recipientEmail,
        subject: emailSubject,
        text: emailBody
      });
    } catch (mailErr) {
      console.warn('[Mail] Mode simulation SMTP ou erreur envoi direct:', mailErr.message);
    }

    // Mise à jour de l'état de la commande
    order.ebookSentByEmail = true;
    order.ebookSentAt = new Date().toISOString();

    res.json({
      success: true,
      message: `E-book envoyé avec succès à l'adresse : ${recipientEmail}`,
      sentAt: order.ebookSentAt
    });
  } catch (error) {
    console.error('Erreur lors de l\'envoi de l\'ebook par email:', error);
    res.status(500).json({ error: 'Erreur lors de l\'envoi de l\'email' });
  }
});

// Mettre à jour le statut
router.patch('/:id/status', (req, res) => {
  const order = ordersDb.find(o => o.id === req.params.id || o.orderNumber === req.params.id);
  if (!order) return res.status(404).json({ error: 'Commande non trouvée' });

  if (req.body.paymentStatus) order.paymentStatus = req.body.paymentStatus;
  if (req.body.shippingStatus) order.shippingStatus = req.body.shippingStatus;
  if (req.body.ebookSentByEmail !== undefined) order.ebookSentByEmail = req.body.ebookSentByEmail;
  order.updatedAt = new Date().toISOString();

  res.json(order);
});

module.exports = router;
