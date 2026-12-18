const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configuration du stockage Multer supportant des fichiers jusqu'à 1 Go
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname.replace(/\s+/g, '_'));
  }
});

// Middleware Multer paramétré à 1 Go (1024 * 1024 * 1024 octets)
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 1024 * 1024 * 1024 // 1 Go maximum
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.pdf', '.epub', '.mobi', '.mp3', '.zip', '.rar'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Format de fichier non supporté. Formats acceptés : PDF, EPUB, MOBI, MP3, ZIP'));
    }
  }
});

// Route d'upload direct d'e-book lourd (1 Go)
router.post('/upload-ebook', upload.single('ebookFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Aucun fichier fourni' });
    }

    const fileSizeBytes = req.file.size;
    const fileSizeMB = (fileSizeBytes / (1024 * 1024)).toFixed(2);

    res.json({
      success: true,
      fileName: req.file.originalname,
      storedFileName: req.file.filename,
      sizeBytes: fileSizeBytes,
      sizeFormatted: `${fileSizeMB} Mo`,
      url: `/uploads/${req.file.filename}`
    });
  } catch (error) {
    console.error('Erreur upload fichier:', error);
    res.status(500).json({ error: error.message || 'Erreur lors du téléversement du fichier' });
  }
});

let booksDb = [];

// Obtenir tous les livres avec filtres
router.get('/', (req, res) => {
  const { category, origin, format, search } = req.query;
  let results = [...booksDb];

  if (category && category !== 'all') {
    results = results.filter(b => b.category === category);
  }
  if (origin && origin !== 'all') {
    results = results.filter(b => b.origin.toLowerCase() === origin.toLowerCase());
  }
  if (format === 'digital') {
    results = results.filter(b => b.isDigital);
  } else if (format === 'physical') {
    results = results.filter(b => b.isPhysical);
  }
  if (search) {
    const q = search.toLowerCase();
    results = results.filter(b => 
      b.title.toLowerCase().includes(q) || 
      b.author.toLowerCase().includes(q)
    );
  }

  res.json({ total: results.length, books: results });
});

// Création d'un livre avec fichier volumineux associé (Admin seulement)
router.post('/', (req, res) => {
  const newBook = {
    id: `bk_${Date.now()}`,
    ...req.body,
    createdAt: new Date().toISOString()
  };
  booksDb.unshift(newBook);
  res.status(201).json(newBook);
});

// Mise à jour (Admin)
router.put('/:id', (req, res) => {
  const index = booksDb.findIndex(b => b.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Livre non trouvé' });
  booksDb[index] = { ...booksDb[index], ...req.body, updatedAt: new Date().toISOString() };
  res.json(booksDb[index]);
});

// Suppression (Admin)
router.delete('/:id', (req, res) => {
  booksDb = booksDb.filter(b => b.id !== req.params.id);
  res.json({ success: true, message: 'Livre supprimé' });
});

module.exports = router;
