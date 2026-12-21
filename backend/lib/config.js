'use strict';

/**
 * Configuration centralisée de l'API MN SERVIC EBOOK.
 * - En production, les secrets critiques sont obligatoires.
 * - En développement, des valeurs de repli permettent de démarrer sans .env.
 */

const path = require('node:path');
const crypto = require('node:crypto');
require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

const warnings = [];

function required(key, fallback) {
  const value = process.env[key];
  if (value && value.trim()) return value.trim();
  if (isProd) {
    throw new Error(`Variable d'environnement obligatoire manquante : ${key}`);
  }
  if (fallback !== undefined) warnings.push(`${key} absent : valeur de développement utilisée.`);
  return fallback;
}

const jwtSecret = required('JWT_SECRET', crypto.randomBytes(32).toString('hex'));
if (!isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  warnings.push('JWT_SECRET absent ou trop court : un secret temporaire a été généré (les sessions seront perdues au redémarrage).');
}
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET doit contenir au moins 32 caractères en production.');
}

const downloadSecret = process.env.DOWNLOAD_TOKEN_SECRET || crypto
  .createHash('sha256')
  .update(`download:${jwtSecret}`)
  .digest('hex');

function list(value, fallback = []) {
  if (!value) return fallback;
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

const config = {
  nodeEnv,
  isProd,
  warnings,
  port: Number(process.env.PORT || 5000),
  apiBaseUrl: process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 5000}`,
  clientBaseUrl: process.env.CLIENT_BASE_URL || 'http://localhost:4173',

  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  downloadSecret,
  downloadTokenTtlSeconds: Number(process.env.DOWNLOAD_TOKEN_TTL || 300),
  maxDownloadsPerToken: Number(process.env.MAX_DOWNLOADS_PER_TOKEN || 5),

  corsOrigins: list(process.env.CORS_ORIGINS, [
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    'http://localhost:3000'
  ]),

  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', 'data'),
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'),
  maxUploadBytes: 1024 * 1024 * 1024, // 1 Go
  catalogPath: path.join(__dirname, '..', 'catalog.json'),

  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 12),
  adminSetupToken: process.env.ADMIN_SETUP_TOKEN || '',

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false') === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'MN SERVIC EBOOK <noelmagbi09@gmail.com>'
  },

  payments: {
    waveApiKey: process.env.WAVE_API_KEY || '',
    waveWebhookSecret: process.env.WAVE_WEBHOOK_SECRET || '',
    cinetpayApiKey: process.env.CINETPAY_API_KEY || '',
    cinetpaySiteId: process.env.CINETPAY_SITE_ID || '',
    cinetpaySecretKey: process.env.CINETPAY_SECRET_KEY || ''
  },

  support: {
    phone: process.env.WHATSAPP_SUPPORT_PHONE || '2250546428848',
    email: process.env.SUPPORT_EMAIL || 'noelmagbi09@gmail.com'
  }
};

if (isProd && config.corsOrigins.some((origin) => origin === '*')) {
  throw new Error("CORS_ORIGINS ne doit pas contenir '*' en production.");
}

module.exports = config;
