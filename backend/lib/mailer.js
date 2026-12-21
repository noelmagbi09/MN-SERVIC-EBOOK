'use strict';

const fs = require('node:fs');
const nodemailer = require('nodemailer');
const config = require('./config');

let transporter = null;

function isConfigured() {
  return Boolean(config.smtp.host && config.smtp.user && config.smtp.pass);
}

function getTransporter() {
  if (!isConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.pass }
    });
  }
  return transporter;
}

function assertSafeEmail(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)) {
    throw new Error('Adresse email destinataire invalide.');
  }
  return value;
}

async function sendMail({ to, subject, text, html, attachments }) {
  const email = assertSafeEmail(to);
  const client = getTransporter();

  if (!client) {
    return {
      sent: false,
      reason: 'smtp_not_configured',
      message: "SMTP non configuré : renseignez SMTP_HOST, SMTP_USER et SMTP_PASS dans backend/.env."
    };
  }

  const safeAttachments = (attachments || []).filter((attachment) => {
    if (!attachment || !attachment.path) return false;
    return fs.existsSync(attachment.path);
  });

  const info = await client.sendMail({
    from: config.smtp.from,
    to: email,
    subject: String(subject || 'MN SERVIC EBOOK').slice(0, 200),
    text,
    html,
    attachments: safeAttachments
  });

  return { sent: true, messageId: info.messageId };
}

async function sendEbookEmail({ to, customerName, orderId, bookTitle, attachmentPath, attachmentName }) {
  const text = [
    `Bonjour ${customerName || 'cher lecteur'},`,
    '',
    "Merci pour votre commande sur MN SERVIC EBOOK.",
    `Votre commande ${orderId} est confirmée.`,
    `Vous trouverez ci-joint votre exemplaire de « ${bookTitle} ».`,
    '',
    'Ce fichier est réservé à un usage personnel. Toute diffusion est interdite.',
    '',
    'Besoin d’aide ? Répondez directement à cet email ou écrivez sur WhatsApp au +225 05 46 42 88 48.',
    '',
    'Bonne lecture,',
    'Noel Magbi — MN SERVIC EBOOK'
  ].join('\n');

  return sendMail({
    to,
    subject: `[MN SERVIC EBOOK] Votre livre numérique « ${bookTitle} » (commande ${orderId})`,
    text,
    attachments: attachmentPath ? [{ filename: attachmentName || 'livre.pdf', path: attachmentPath }] : []
  });
}

module.exports = { isConfigured, sendMail, sendEbookEmail };
