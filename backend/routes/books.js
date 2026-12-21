'use strict';

const express = require('express');
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const catalog = require('../lib/catalog');
const store = require('../lib/store');
const validators = require('../lib/validators');
const config = require('../lib/config');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.epub', '.mobi', '.mp3', '.zip']);
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/epub+zip',
  'application/x-mobipocket-ebook',
  'application/vnd.amazon.ebook',
  'audio/mpeg',
  'application/zip',
  'application/octet-stream'
]);

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, extension)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9_-]+/g, '-')
      .slice(0, 60) || 'fichier';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeBase}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return cb(new Error(`Format non supporté (${extension || 'inconnu'}). Formats acceptés : PDF, EPUB, MOBI, MP3, ZIP.`));
    }
    if (file.mimetype && !ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Type de fichier non autorisé.'));
    }
    return cb(null, true);
  }
});

/** Contrôle des premiers octets du fichier (au-delà du simple nom). */
function sniffFileType(filePath, extension) {
  const buffer = Buffer.alloc(8);
  const descriptor = fs.openSync(filePath, 'r');
  try {
    fs.readSync(descriptor, buffer, 0, 8, 0);
  } finally {
    fs.closeSync(descriptor);
  }

  const hex = buffer.toString('hex');
  const ascii = buffer.toString('latin1');

  if (extension === '.pdf') return ascii.startsWith('%PDF');
  if (extension === '.zip' || extension === '.epub') return hex.startsWith('504b0304') || hex.startsWith('504b0506');
  if (extension === '.mp3') return ascii.startsWith('ID3') || hex.startsWith('fffb') || hex.startsWith('fff3');
  if (extension === '.mobi') return ascii.includes('BOOKMOBI') || ascii.startsWith('TEXt') || hex.startsWith('504b0304');
  return false;
}

function serialize(book) {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    category: book.category || 'general',
    origin: book.origin || 'Africaine',
    description: book.description || '',
    cover: book.cover || '',
    isDigital: Boolean(book.isDigital),
    isPhysical: Boolean(book.isPhysical),
    digitalPrice: Number(book.digitalPrice) || 0,
    physicalPrice: Number(book.physicalPrice) || 0,
    stockQuantity: Number(book.stockQuantity) || 0,
    digitalFormat: book.digitalFormat || 'PDF',
    digitalFileName: book.digitalFileName || '',
    updatedAt: book.updatedAt || null
  };
}

/* --------------------------- Lecture publique --------------------------- */

router.get('/', (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const category = String(req.query.category || 'all').toLowerCase();
  const limit = validators.integer(req.query.limit, { min: 1, max: 100 }) || 50;
  const offset = validators.integer(req.query.offset, { min: 0, max: 10000 }) || 0;

  let books = catalog.listBooks();
  if (category && category !== 'all') {
    books = books.filter((book) => String(book.category || '').toLowerCase() === category);
  }
  if (search) {
    books = books.filter((book) => (
      String(book.title || '').toLowerCase().includes(search)
      || String(book.author || '').toLowerCase().includes(search)
    ));
  }

  res.json({
    total: books.length,
    limit,
    offset,
    books: books.slice(offset, offset + limit).map(serialize)
  });
});

router.get('/:id', (req, res) => {
  const book = catalog.getBook(req.params.id);
  if (!book) return res.status(404).json({ error: 'Livre introuvable.' });
  return res.json({ book: serialize(book) });
});

/* ------------------------ Gestion administrateur ------------------------ */

router.post('/', requireAdmin, (req, res) => {
  const body = req.body || {};
  const title = validators.text(body.title, { min: 2, max: 255 });
  const author = validators.text(body.author, { min: 2, max: 180 });
  const digitalPrice = validators.integer(body.digitalPrice, { min: 0, max: 10000000 });
  const physicalPrice = validators.integer(body.physicalPrice, { min: 0, max: 10000000 });

  if (!title || !author) return res.status(400).json({ error: 'Titre et auteur requis.' });
  if (digitalPrice === null || physicalPrice === null) {
    return res.status(400).json({ error: 'Prix invalides.' });
  }
  if (digitalPrice === 0 && physicalPrice === 0) {
    return res.status(400).json({ error: 'Au moins un prix doit être supérieur à zéro.' });
  }

  const id = `mne-bk-${crypto.randomBytes(4).toString('hex')}`;
  const book = store.insert('books', {
    id,
    title,
    author,
    category: validators.text(body.category, { min: 1, max: 60 }) || 'general',
    origin: validators.normalizeOrigin(body.origin),
    description: validators.text(body.description, { min: 0, max: 4000 }) || '',
    cover: validators.text(body.cover, { min: 0, max: 1000 }) || '',
    isDigital: digitalPrice > 0,
    isPhysical: physicalPrice > 0,
    digitalPrice,
    physicalPrice,
    stockQuantity: validators.integer(body.stockQuantity, { min: 0, max: 100000 }) || 0,
    digitalFormat: validators.oneOf(body.digitalFormat, ['PDF', 'EPUB', 'MOBI', 'AUDIO'], 'PDF'),
    createdAt: new Date().toISOString()
  });

  catalog.reload();
  return res.status(201).json({ book: serialize(book) });
});

router.patch('/:id', requireAdmin, (req, res) => {
  const existing = catalog.getBook(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Livre introuvable.' });

  const body = req.body || {};
  const patch = {};

  if (body.title !== undefined) {
    const title = validators.text(body.title, { min: 2, max: 255 });
    if (!title) return res.status(400).json({ error: 'Titre invalide.' });
    patch.title = title;
  }
  if (body.digitalPrice !== undefined) {
    const price = validators.integer(body.digitalPrice, { min: 0, max: 10000000 });
    if (price === null) return res.status(400).json({ error: 'Prix numérique invalide.' });
    patch.digitalPrice = price;
  }
  if (body.physicalPrice !== undefined) {
    const price = validators.integer(body.physicalPrice, { min: 0, max: 10000000 });
    if (price === null) return res.status(400).json({ error: 'Prix papier invalide.' });
    patch.physicalPrice = price;
  }
  if (body.stockQuantity !== undefined) {
    const stock = validators.integer(body.stockQuantity, { min: 0, max: 100000 });
    if (stock === null) return res.status(400).json({ error: 'Stock invalide.' });
    patch.stockQuantity = stock;
  }
  if (body.author !== undefined) {
    const author = validators.text(body.author, { min: 2, max: 180 });
    if (!author) return res.status(400).json({ error: 'Auteur invalide.' });
    patch.author = author;
  }
  if (body.category !== undefined) {
    const category = validators.text(body.category, { min: 1, max: 60 });
    if (!category) return res.status(400).json({ error: 'Catégorie invalide.' });
    patch.category = category;
  }
  if (body.origin !== undefined) patch.origin = validators.normalizeOrigin(body.origin);
  if (body.description !== undefined) {
    const description = validators.text(body.description, { min: 0, max: 4000 });
    patch.description = description === null ? '' : description;
  }
  if (body.cover !== undefined) {
    const cover = validators.text(body.cover, { min: 0, max: 1000 });
    patch.cover = cover === null ? '' : cover;
  }
  if (body.digitalFormat !== undefined) {
    patch.digitalFormat = validators.oneOf(body.digitalFormat, ['PDF', 'EPUB', 'MOBI', 'AUDIO'], 'PDF');
  }

  if (!Object.keys(patch).length) {
    return res.status(400).json({ error: 'Aucun champ à mettre à jour.' });
  }

  // Un livre issu du catalogue statique est d'abord copié dans la collection éditable.
  const stored = store.findById('books', req.params.id);
  let updated;
  if (stored) {
    updated = store.update('books', req.params.id, patch);
  } else {
    updated = store.insert('books', Object.assign({}, existing, patch, { id: existing.id }));
  }

  catalog.reload();
  return res.json({ book: serialize(updated) });
});

router.delete('/:id', requireAdmin, (req, res) => {
  const exists = store.findById('books', req.params.id);
  if (!exists) return res.status(404).json({ error: 'Ce livre ne peut pas être supprimé depuis l’API (catalogue statique).' });
  store.remove('books', req.params.id);
  catalog.reload();
  return res.json({ success: true });
});

/** Téléversement d'un fichier e-book jusqu'à 1 Go (administrateur uniquement). */
router.post('/:id/upload-ebook', requireAdmin, upload.single('ebookFile'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Aucun fichier fourni (champ « ebookFile »).' });

  const book = catalog.getBook(req.params.id);
  const extension = path.extname(req.file.filename).toLowerCase();
  const absolutePath = req.file.path;

  if (!sniffFileType(absolutePath, extension)) {
    fs.unlinkSync(absolutePath);
    return res.status(400).json({ error: 'Le contenu du fichier ne correspond pas au format annoncé.' });
  }

  if (!book) {
    fs.unlinkSync(absolutePath);
    return res.status(404).json({ error: 'Livre introuvable : créez le livre avant de téléverser son fichier.' });
  }

  store.insert('files', {
    bookId: book.id,
    storedName: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    mimeType: req.file.mimetype,
    uploadedBy: req.user.id,
    uploadedAt: new Date().toISOString()
  });

  const stored = store.findById('books', book.id);
  const patch = {
    digitalFileName: req.file.originalname,
    digitalFileSize: req.file.size,
    digitalFormat: extension === '.pdf' ? 'PDF' : extension === '.epub' ? 'EPUB' : extension === '.mobi' ? 'MOBI' : 'AUDIO'
  };
  if (stored) store.update('books', book.id, patch);
  else store.insert('books', Object.assign({}, book, patch, { id: book.id }));

  catalog.reload();

  return res.status(201).json({
    success: true,
    file: {
      bookId: book.id,
      name: req.file.originalname,
      storedName: req.file.filename,
      sizeBytes: req.file.size,
      sizeFormatted: `${(req.file.size / (1024 * 1024)).toFixed(2)} Mo`
    }
  });
});

module.exports = router;
module.exports.sniffFileType = sniffFileType;
