'use strict';

/**
 * API MN SERVIC EBOOK
 * Express durci : CORS maîtrisé, en-têtes de sécurité, limitation de débit,
 * validation des entrées, gestion centralisée des erreurs et arrêt propre.
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const crypto = require('node:crypto');
const fs = require('node:fs');
const config = require('./lib/config');
const { rateLimit } = require('./middleware/rateLimit');

const authRoutes = require('./routes/auth');
const booksRoutes = require('./routes/books');
const ordersRoutes = require('./routes/orders');
const paymentsRoutes = require('./routes/payments');
const downloadsRoutes = require('./routes/downloads');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.set('json escape', true);

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      'default-src': ["'none'"],
      'frame-ancestors': ["'none'"],
      'base-uri': ["'none'"],
      'form-action': ["'none'"]
    }
  },
  crossOriginResourcePolicy: { policy: 'same-site' }
}));

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true); // outils serveur / curl
    if (config.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new Error(`Origine non autorisée : ${origin}`));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['X-Request-Id', 'X-RateLimit-Limit', 'X-RateLimit-Remaining', 'Retry-After'],
  maxAge: 600
}));

if (config.nodeEnv !== 'test') {
  app.use(morgan(config.isProd ? 'combined' : 'dev'));
}

// Identifiant de requête pour la traçabilité des erreurs.
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
});

// Les webhooks doivent conserver le corps brut pour vérifier les signatures.
app.use('/api/payments/webhook', express.raw({ type: '*/*', limit: '1mb' }));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));

app.use(rateLimit({ windowMs: 60 * 1000, max: 240, keyPrefix: 'global' }));

/* ---------------------------------- Routes -------------------------------- */

app.get('/', (req, res) => {
  res.json({
    name: 'MN SERVIC EBOOK API',
    version: '1.1.0',
    environment: config.nodeEnv,
    contact: {
      owner: 'Noel Magbi',
      phone: '+225 05 46 42 88 48',
      email: config.support.email
    },
    endpoints: {
      auth: '/api/auth',
      books: '/api/books',
      orders: '/api/orders',
      payments: '/api/payments',
      downloads: '/api/downloads',
      health: '/api/health'
    }
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    environment: config.nodeEnv,
    warnings: config.warnings
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/downloads', downloadsRoutes);

/* ------------------------------ Erreurs ---------------------------------- */

app.use((req, res) => {
  res.status(404).json({ error: 'Route introuvable.', requestId: req.id });
});

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  const status = (() => {
    if (error.type === 'entity.too.large') return 413;
    if (error.type === 'entity.parse.failed') return 400;
    if (typeof error.code === 'string' && error.code.startsWith('LIMIT_')) return 413;
    if (error.message && error.message.startsWith('Origine non autorisée')) return 403;
    if (error.status) return error.status;
    return 500;
  })();

  if (status >= 500) {
    console.error(`[${req.id}] ${req.method} ${req.originalUrl} →`, error);
  }

  const payload = {
    error: status >= 500
      ? 'Une erreur interne est survenue. Réessayez plus tard.'
      : (error.type === 'entity.too.large'
        ? 'Charge utile trop volumineuse.'
        : error.message || 'Requête invalide.'),
    requestId: req.id
  };

  if (!config.isProd && status >= 500) payload.stack = error.stack;

  res.status(status).json(payload);
});

/* ------------------------------- Démarrage ------------------------------- */

function ensureDirectories() {
  [config.dataDir, config.uploadDir].forEach((directory) => {
    fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  });
}

let server = null;

if (require.main === module) {
  ensureDirectories();

  server = app.listen(config.port, '0.0.0.0', () => {
    console.log('=========================================================');
    console.log('📚  MN SERVIC EBOOK — API');
    console.log(`🚀  http://localhost:${config.port} (${config.nodeEnv})`);
    console.log(`🔐  JWT : ${config.jwtSecret ? 'configuré' : 'absent'}`);
    console.log(`📁  Données : ${config.dataDir}`);
    console.log(`📤  Téléversements : ${config.uploadDir}`);
    config.warnings.forEach((warning) => console.warn(`⚠️  ${warning}`));
    console.log(`📱  Support : +${config.support.phone}`);
    console.log('=========================================================');
  });

  server.headersTimeout = 65000;
  server.requestTimeout = 0; // les téléversements de 1 Go peuvent être longs

  const shutdown = (signal) => {
    console.log(`\n${signal} reçu : arrêt en cours…`);
    server.close(() => {
      console.log('Serveur arrêté proprement.');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => console.error('Promesse rejetée non gérée :', reason));
  process.on('uncaughtException', (error) => {
    console.error('Exception non interceptée :', error);
    shutdown('uncaughtException');
  });
}

module.exports = app;
module.exports.ensureDirectories = ensureDirectories;
