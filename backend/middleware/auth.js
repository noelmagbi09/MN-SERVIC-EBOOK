'use strict';

const { verifyAccessToken } = require('../lib/security');
const store = require('../lib/store');

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  if (req.cookies && req.cookies.token) return req.cookies.token;
  return null;
}

/** Attache req.user si un jeton valide est présent, sans bloquer la requête. */
function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();

  const payload = verifyAccessToken(token);
  if (!payload) return next();

  const user = store.users.findById(payload.sub);
  if (user) {
    req.user = { id: user.id, email: user.email, role: user.role, fullName: user.fullName };
  }
  next();
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  const payload = verifyAccessToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
  }
  const user = store.users.findById(payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'Compte introuvable.' });
  }
  req.user = { id: user.id, email: user.email, role: user.role, fullName: user.fullName };
  return next();
}

function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (req.user.role !== 'ADMIN' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
    }
    return next();
  });
}

module.exports = { optionalAuth, requireAuth, requireAdmin, extractToken };
