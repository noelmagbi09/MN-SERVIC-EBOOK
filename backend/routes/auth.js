'use strict';

const express = require('express');
const store = require('../lib/store');
const validators = require('../lib/validators');
const { hashPassword, verifyPassword, signAccessToken } = require('../lib/security');
const { requireAuth } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const config = require('../lib/config');

const router = express.Router();

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'noelmagbi09@gmail.com').toLowerCase();
const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  keyPrefix: 'auth',
  message: 'Trop de tentatives de connexion. Réessayez dans quelques minutes.'
});

function publicUser(user) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    age: user.age,
    role: user.role,
    createdAt: user.createdAt
  };
}

/** Inscription d'un client (ou du premier administrateur). */
router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const body = req.body || {};
    const fullName = validators.text(body.fullName, { min: 2, max: 150 });
    const email = validators.isEmail(body.email) ? String(body.email).trim().toLowerCase() : null;
    const phone = validators.isPhoneCI(body.phone) ? validators.formatPhoneCI(body.phone) : null;
    const age = validators.integer(body.age, { min: 10, max: 120 });
    const password = String(body.password || '');

    if (!fullName) return res.status(400).json({ error: 'Nom et prénoms invalides (2 à 150 caractères).' });
    if (!email) return res.status(400).json({ error: 'Adresse email invalide.' });
    if (!phone) return res.status(400).json({ error: 'Numéro de téléphone ivoirien invalide.' });
    if (age === null) return res.status(400).json({ error: "L'âge doit être compris entre 10 et 120 ans." });
    if (!validators.isStrongPassword(password)) {
      return res.status(400).json({ error: 'Mot de passe trop faible : 8 caractères minimum, avec majuscule, minuscule et chiffre.' });
    }

    if (store.users.findByEmail(email)) {
      return res.status(409).json({ error: 'Un compte existe déjà avec cette adresse email.' });
    }

    const adminExists = store.users.all().some((user) => user.role === 'ADMIN' || user.role === 'admin');
    const wantsAdmin = email === ADMIN_EMAIL && !adminExists;

    if (wantsAdmin) {
      if (config.adminSetupToken) {
        if (req.headers['x-admin-setup-token'] !== config.adminSetupToken) {
          return res.status(403).json({ error: 'Jeton d’installation administrateur invalide.' });
        }
      } else if (config.isProd) {
        return res.status(403).json({
          error: 'Création de l’administrateur désactivée : définissez ADMIN_SETUP_TOKEN sur le serveur.'
        });
      }
    }

    const isFirstAdmin = wantsAdmin;
    const passwordHash = await hashPassword(password);

    const user = store.users.create({
      fullName,
      email,
      phone,
      age,
      passwordHash,
      role: isFirstAdmin ? 'ADMIN' : 'CLIENT',
      createdAt: new Date().toISOString()
    });

    store.audit.record({ action: 'user.register', userId: user.id, ip: req.ip });

    const token = signAccessToken({ id: user.id, role: user.role, email: user.email });
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

/** Connexion par email ou téléphone. */
router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const identifier = String((req.body && (req.body.identifier || req.body.email)) || '').trim();
    const password = String((req.body && req.body.password) || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identifiant et mot de passe requis.' });
    }

    let user = store.users.findByEmail(identifier.toLowerCase());
    if (!user) {
      const phone = validators.normalizePhoneCI(identifier);
      if (phone) {
        user = store.users.all().find((candidate) => {
          const candidatePhone = validators.normalizePhoneCI(candidate.phone);
          return candidatePhone && candidatePhone === phone;
        });
      }
    }

    const valid = user ? await verifyPassword(password, user.passwordHash) : false;

    if (!user || !valid) {
      store.audit.record({ action: 'auth.login.failed', identifier: identifier.slice(0, 60), ip: req.ip });
      return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
    }

    store.audit.record({ action: 'auth.login', userId: user.id, ip: req.ip });
    const token = signAccessToken({ id: user.id, role: user.role, email: user.email });
    return res.json({ token, user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  const user = store.users.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'Compte introuvable.' });
  return res.json({ user: publicUser(user) });
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const patch = {};

    if (body.fullName !== undefined) {
      const fullName = validators.text(body.fullName, { min: 2, max: 150 });
      if (!fullName) return res.status(400).json({ error: 'Nom invalide.' });
      patch.fullName = fullName;
    }
    if (body.phone !== undefined) {
      if (!validators.isPhoneCI(body.phone)) return res.status(400).json({ error: 'Téléphone invalide.' });
      patch.phone = validators.formatPhoneCI(body.phone);
    }
    if (body.age !== undefined) {
      const age = validators.integer(body.age, { min: 10, max: 120 });
      if (age === null) return res.status(400).json({ error: 'Âge invalide.' });
      patch.age = age;
    }

    if (!Object.keys(patch).length) {
      return res.status(400).json({ error: 'Aucun champ à mettre à jour.' });
    }

    patch.updatedAt = new Date().toISOString();
    const user = store.users.update(req.user.id, patch);
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String((req.body && req.body.currentPassword) || '');
    const newPassword = String((req.body && req.body.newPassword) || '');

    const user = store.users.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'Compte introuvable.' });

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) return res.status(403).json({ error: 'Mot de passe actuel incorrect.' });

    if (!validators.isStrongPassword(newPassword)) {
      return res.status(400).json({ error: 'Nouveau mot de passe trop faible (8 caractères, majuscule, minuscule, chiffre).' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'Le nouveau mot de passe doit être différent de l’ancien.' });
    }

    const passwordHash = await hashPassword(newPassword);
    store.users.update(user.id, { passwordHash, updatedAt: new Date().toISOString() });
    store.audit.record({ action: 'auth.password.changed', userId: user.id, ip: req.ip });

    return res.json({ success: true, message: 'Mot de passe mis à jour.' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
