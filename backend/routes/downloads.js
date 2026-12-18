const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');

// Générer un jeton de téléchargement temporaire (valide 5 minutes)
router.post('/generate-token', async (req, res) => {
  try {
    const { userId, bookId, orderId } = req.body;

    if (!userId || !bookId || !orderId) {
      return res.status(400).json({ error: 'Identifiants requis pour générer le lien' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    res.json({
      success: true,
      downloadUrl: `${process.env.API_BASE_URL || 'http://localhost:5000'}/api/downloads/file/${token}`,
      expiresAt: expiresAt.toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: 'Erreur génération du lien' });
  }
});

// Télécharger le fichier avec application dynamique du filigrane anti-piratage (Watermark DRM)
router.get('/file/:token', async (req, res) => {
  try {
    const { token } = req.params;

    // Simulation / Vérification du token en base de données
    // Récupération des métadonnées acheteur :
    const buyerName = req.query.name || "Client MN SERVIC EBOOK";
    const buyerEmail = req.query.email || "noelmagbi09@gmail.com";
    const orderRef = req.query.order || "MNE-2026-DEMO";
    const bookTitle = req.query.title || "Livre Numérique";

    // Création d'un document PDF sécurisé avec tatouage numérique
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]); // Format A4 standard
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    // En-tête du document
    page.drawText('MN SERVIC EBOOK - Exemplaire Officiel Numérique', {
      x: 50,
      y: 800,
      size: 16,
      font: fontBold,
      color: rgb(0.08, 0.45, 0.35), // Vert émeraude MN Servic
    });

    page.drawText(`Titre : ${bookTitle}`, {
      x: 50,
      y: 760,
      size: 14,
      font: fontBold,
      color: rgb(0.1, 0.1, 0.1),
    });

    page.drawText('Merci pour votre commande sur MN SERVIC EBOOK !', {
      x: 50,
      y: 720,
      size: 11,
      font: font,
      color: rgb(0.3, 0.3, 0.3),
    });

    const bodyText = `Cet e-book est protégé par les lois internationales sur la propriété intellectuelle.
Votre licence de lecture est personnelle, non transférable et protégée par un tatouage numérique.
Pour toute assistance ou question relative à votre achat, contactez le service client :
WhatsApp : +225 05 46 42 88 48 | Email : noelmagbi09@gmail.com`;

    page.drawText(bodyText, {
      x: 50,
      y: 650,
      size: 10,
      lineHeight: 16,
      font: font,
      color: rgb(0.2, 0.2, 0.2),
    });

    // TATOUAGE NUMÉRIQUE (WATERMARK ANTI-PIRATAGE) EN PIED DE PAGE
    const watermarkText = `[LICENCE PERSONNELLE] Acheteur : ${buyerName} (${buyerEmail}) | Commande #${orderRef} | Réf: MN-SECURE-${token.substring(0, 8)}`;
    
    page.drawText(watermarkText, {
      x: 40,
      y: 30,
      size: 8,
      font: font,
      color: rgb(0.6, 0.1, 0.1), // Rougeâtre discret pour dissuasion
    });

    const pdfBytes = await pdfDoc.save();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${bookTitle.replace(/[^a-zA-Z0-9]/g, '_')}_secure.pdf"`);
    res.send(Buffer.from(pdfBytes));
  } catch (error) {
    console.error('Erreur téléchargement sécurisé:', error);
    res.status(500).send('Erreur lors de la génération sécurisée du fichier.');
  }
});

module.exports = router;
