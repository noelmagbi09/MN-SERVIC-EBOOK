'use strict';

/**
 * Primitives de sécurité de l'API : mots de passe (bcrypt), JWT,
 * jetons de téléchargement signés (HMAC-SHA256) et comparaison sûre.
 */

const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('./config');

async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new TypeError('Le mot de passe doit contenir au moins 8 caractères.');
  }
  return bcrypt.hash(password, config.bcryptRounds);
}

async function verifyPassword(password, hash) {
  if (typeof password !== 'string' || typeof hash !== 'string' || !hash) return false;
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    return false;
  }
}

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn, issuer: 'mn-servic-ebook' }
  );
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret, { issuer: 'mn-servic-ebook' });
  } catch (error) {
    return null;
  }
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

function timingSafeEqualStrings(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function hmac(payload) {
  return crypto.createHmac('sha256', config.downloadSecret).update(payload).digest('base64url');
}

/**
 * Jeton de téléchargement signé : porte l'identité de l'achat et une expiration.
 * Format : base64url(payload).signature
 */
function signDownloadToken({ orderId, bookId, userId }, ttlSeconds = config.downloadTokenTtlSeconds) {
  if (!orderId || !bookId || !userId) throw new Error('orderId, bookId et userId sont requis.');
  const payload = {
    orderId: String(orderId),
    bookId: String(bookId),
    userId: String(userId),
    exp: Math.floor(Date.now() / 1000) + Math.max(30, Number(ttlSeconds) || 300),
    nonce: crypto.randomBytes(12).toString('hex')
  };
  const encoded = base64url(JSON.stringify(payload));
  return `${encoded}.${hmac(encoded)}`;
}

function verifyDownloadToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  if (!encoded || !signature) return null;

  const expected = hmac(encoded);
  if (!timingSafeEqualStrings(signature, expected)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch (error) {
    return null;
  }
  if (!payload || typeof payload.exp !== 'number') return null;
  if (payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

/** Signature de webhook : HMAC-SHA256 hexadécimal du corps brut. */
function signWebhookPayload(rawBody, secret) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

function verifyWebhookSignature(rawBody, signature, secret) {
  if (!secret || !signature) return false;
  const expected = signWebhookPayload(rawBody, secret);
  return timingSafeEqualStrings(String(signature).toLowerCase(), expected);
}

module.exports = {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
  signDownloadToken,
  verifyDownloadToken,
  randomToken,
  timingSafeEqualStrings,
  signWebhookPayload,
  verifyWebhookSignature
};
