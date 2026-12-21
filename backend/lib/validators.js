'use strict';

/** Validation et normalisation des entrées de l'API. */

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

function isEmail(value) {
  if (typeof value !== 'string') return false;
  const email = value.trim();
  return email.length <= 191 && EMAIL_REGEX.test(email) && !email.includes('..');
}

function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

/** Numéro ivoirien : 10 chiffres commençant par 01, 05, 07 ou 2x. */
function isPhoneCI(value) {
  return /^(01|05|07|2[1-7])\d{8}$/.test(normalizePhoneCI(value) || '');
}

function normalizePhoneCI(value) {
  let digits = digitsOnly(value);
  if (digits.startsWith('00225')) digits = digits.slice(5);
  else if (digits.startsWith('225') && digits.length > 10) digits = digits.slice(3);
  return digits.length === 10 ? digits : null;
}

function formatPhoneCI(value) {
  const digits = normalizePhoneCI(value);
  if (!digits) return null;
  return `+225 ${digits.match(/\d{2}/g).join(' ')}`;
}

function isStrongPassword(value) {
  const password = String(value || '');
  return password.length >= 8
    && /[a-z]/.test(password)
    && /[A-Z]/.test(password)
    && /\d/.test(password);
}

function text(value, { min = 1, max = 255 } = {}) {
  if (value === null || value === undefined) return null;
  const cleaned = String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
  if (cleaned.length < min || cleaned.length > max) return null;
  return cleaned;
}

function integer(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  const rounded = Math.round(number);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function oneOf(value, allowed, fallback = null) {
  const candidate = String(value || '').toUpperCase();
  return allowed.includes(candidate) ? candidate : fallback;
}

const ORIGIN_LABELS = Object.freeze({
  AFRICAINE: 'Africaine',
  EUROPEENNE: 'Européenne',
  EUROPEENE: 'Européenne',
  INTERNATIONALE: 'Internationale'
});

/** Normalise l'origine (« africaine », « EUROPEENNE »…) vers son libellé d'affichage. */
function normalizeOrigin(value, fallback = 'Africaine') {
  const key = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  const fallbackKey = String(fallback || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase();
  return ORIGIN_LABELS[key] || ORIGIN_LABELS[fallbackKey] || 'Africaine';
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

module.exports = {
  isEmail,
  isPhoneCI,
  normalizePhoneCI,
  formatPhoneCI,
  isStrongPassword,
  digitsOnly,
  text,
  integer,
  oneOf,
  normalizeOrigin,
  isPlainObject
};
