'use strict';

const express = require('express');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const store = require('../lib/store');
const catalog = require('../lib/catalog');
const config = require('../lib/config');
const { signDownloadToken, verifyDownloadToken } = require('../lib/security');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function isAdmin(user) {
  return Boolean(user && (user.role === 'ADMIN' || user.role === 'admin'));
}

function safeAttachmentName(name, fallback = 'livre.pdf') {
  const base = path.basename(String(name || fallback));
  return base.replace(/[^A-Za-z0-9._-]/g, '_') || fallback;
}

/**
 * Génère un lien de téléchargement signé, valable quelques minutes.
 * Vérifie : commande existante, propriétaire, paiement confirmé, livre numérique.
 */
router.post('/generate-token', requireAuth, (req, res) => {
  const { orderId, bookId } = req.body || {};
  if (!orderId || !bookId) {
    return res.status(400).json({ error: 'orderId et bookId sont requis.' });
  }

  const order = store.orders.findById(orderId);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });

  if (!isAdmin(req.user) && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'Cette commande ne vous appartient pas.' });
  }

  if (order.paymentStatus !== 'PAID') {
    return res.status(402).json({ error: 'Le paiement de cette commande n’est pas encore confirmé.', paymentStatus: order.paymentStatus });
  }

  const item = order.items.find((line) => line.bookId === bookId);
  if (!item) return res.status(404).json({ error: 'Ce livre ne fait pas partie de la commande.' });
  if (item.format === 'PHYSICAL') {
    return res.status(400).json({ error: 'Cette commande concerne un livre papier, sans fichier numérique.' });
  }

  const file = store.all('files').find((entry) => entry.bookId === bookId);
  if (!file || !fs.existsSync(path.join(config.uploadDir, file.storedName))) {
    return res.status(409).json({ error: 'Le fichier de ce livre n’a pas encore été téléversé par l’administrateur.' });
  }

  const book = catalog.getBook(bookId);
  const token = signDownloadToken({ orderId: order.id, bookId, userId: order.userId || req.user.id });

  store.downloads.create({
    token,
    orderId: order.id,
    bookId,
    userId: req.user.id,
    downloadCount: 0,
    maxDownloads: config.maxDownloadsPerToken,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + config.downloadTokenTtlSeconds * 1000).toISOString(),
    ip: req.ip
  });

  return res.json({
    success: true,
    downloadUrl: `${config.apiBaseUrl}/api/downloads/file/${token}`,
    expiresInSeconds: config.downloadTokenTtlSeconds,
    fileName: safeAttachmentName(file.originalName || (book && book.digitalFileName)),
    maxDownloads: config.maxDownloadsPerToken
  });
});

/** Ajoute un filigrane identifiant l'acheteur sur chaque page du PDF. */
async function watermarkPdf(buffer, { email, orderNumber, bookTitle }) {
  const pdf = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();
  const label = `MN SERVIC EBOOK — Licence personnelle ${email} — Commande ${orderNumber}`;

  pages.forEach((page) => {
    const { width } = page.getSize();
    const fontSize = 7;
    const maxWidth = width - 60;
    let text = label;
    while (font.widthOfTextAtSize(text, fontSize) > maxWidth && text.length > 10) {
      text = text.slice(0, -4);
    }
    page.drawText(text, {
      x: 30,
      y: 18,
      size: fontSize,
      font,
      color: rgb(0.42, 0.45, 0.5),
      opacity: 0.8
    });
    if (bookTitle) {
      page.drawText(String(bookTitle).slice(0, 80), {
        x: 30,
        y: 28,
        size: 7,
        font,
        color: rgb(0.6, 0.62, 0.66),
        opacity: 0.7
      });
    }
  });

  pdf.setProducer('MN SERVIC EBOOK');
  pdf.setSubject(`Exemplaire licencié — ${orderNumber}`);
  return Buffer.from(await pdf.save());
}

/** Téléchargement du fichier protégé par jeton signé. */
router.get('/file/:token', async (req, res) => {
  const payload = verifyDownloadToken(req.params.token);
  if (!payload) {
    return res.status(401).json({ error: 'Lien de téléchargement invalide ou expiré. Générez-en un nouveau.' });
  }

  const record = store.downloads.findByToken(req.params.token);
  if (!record) return res.status(404).json({ error: 'Téléchargement introuvable.' });

  if (record.downloadCount >= (record.maxDownloads || config.maxDownloadsPerToken)) {
    return res.status(429).json({ error: 'Nombre maximal de téléchargements atteint pour ce lien.' });
  }

  const order = store.orders.findById(payload.orderId);
  if (!order || order.paymentStatus !== 'PAID') {
    return res.status(402).json({ error: 'Paiement non confirmé : téléchargement refusé.' });
  }

  const file = store.all('files').find((entry) => entry.bookId === payload.bookId);
  if (!file) return res.status(404).json({ error: 'Fichier introuvable.' });

  const absolutePath = path.join(config.uploadDir, file.storedName);
  if (!fs.existsSync(absolutePath)) return res.status(404).json({ error: 'Fichier introuvable sur le serveur.' });

  store.downloads.update(record.id, {
    downloadCount: (record.downloadCount || 0) + 1,
    lastDownloadedAt: new Date().toISOString(),
    lastIp: req.ip
  });
  store.audit.record({ action: 'download.file', orderId: order.id, bookId: payload.bookId, ip: req.ip });

  const isPdf = path.extname(file.storedName).toLowerCase() === '.pdf';
  const downloadName = safeAttachmentName(file.originalName || `${payload.bookId}.pdf`);

  if (isPdf) {
    try {
      const watermarked = await watermarkPdf(fs.readFileSync(absolutePath), {
        email: order.customer.email,
        orderNumber: order.orderNumber,
        bookTitle: order.items.find((item) => item.bookId === payload.bookId)?.title
      });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
      res.setHeader('Content-Length', watermarked.length);
      res.setHeader('Cache-Control', 'private, no-store');
      return res.end(watermarked);
    } catch (error) {
      console.warn('[downloads] Filigrane impossible, envoi du fichier original :', error.message);
    }
  }

  res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return fs.createReadStream(absolutePath).pipe(res);
});

/** Historique des téléchargements d'une commande (administrateur ou propriétaire). */
router.get('/order/:orderId', requireAuth, (req, res) => {
  const order = store.orders.findById(req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Commande introuvable.' });
  if (!isAdmin(req.user) && order.userId !== req.user.id) {
    return res.status(403).json({ error: 'Accès refusé.' });
  }

  const entries = store.downloads.all()
    .filter((entry) => entry.orderId === order.id)
    .map((entry) => ({
      bookId: entry.bookId,
      downloadCount: entry.downloadCount,
      maxDownloads: entry.maxDownloads,
      createdAt: entry.createdAt,
      expiresAt: entry.expiresAt
    }));

  return res.json({ orderId: order.id, downloads: entries });
});

module.exports = router;
module.exports.watermarkPdf = watermarkPdf;

// Conserve l'import de crypto pour de futures signatures locales.
void crypto;
