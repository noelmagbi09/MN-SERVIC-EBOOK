/* ==========================================================================
   MN SERVIC EBOOK - UTILITAIRES PARTAGÉS (navigateur + Node.js)
   Fonctions pures : échappement HTML, formatage FCFA, validation, panier.
   Chargé avant tous les autres scripts.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.MNEUtils = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENCY = 'FCFA';
  const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024; // 1 Go (exigence PRD / TRD)
  const ALLOWED_UPLOAD_EXTENSIONS = Object.freeze(['.pdf', '.epub', '.mobi', '.mp3', '.zip']);
  const SHIPPING_RATES = Object.freeze({
    Abidjan: 1500,
    Yamoussoukro: 1000,
    Interieur: 2500,
    International: 6000
  });
  const SHIPPING_CITIES = Object.freeze(Object.keys(SHIPPING_RATES));
  const HYBRID_DISCOUNT = 0.15;

  const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;'
  };

  /** Échappe une chaîne pour une insertion sûre dans du HTML (texte ou attribut). */
  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value).replace(/[&<>"'`]/g, (char) => HTML_ESCAPES[char]);
  }

  /** Échappe une chaîne destinée à un littéral JavaScript dans un attribut HTML. */
  function escapeJs(value) {
    return JSON.stringify(String(value === null || value === undefined ? '' : value))
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/'/g, '\\u0027');
  }

  /** N'accepte qu'un identifiant interne simple (protection contre l'injection). */
  function sanitizeId(value) {
    const id = String(value === null || value === undefined ? '' : value).trim();
    return /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : null;
  }

  /** Nettote un texte libre affiché (longueur + caractères de contrôle). */
  function sanitizeText(value, maxLength = 500) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .slice(0, maxLength);
  }

  /** Autorise uniquement https/http, chemins relatifs et data:image sûrs. */
  function sanitizeImageUrl(value, fallback = '') {
    const url = String(value || '').trim();
    if (!url) return fallback;
    // Ni caractère de contrôle, ni espace, ni guillemet : évite toute injection
    // dans un attribut et toute URL « exotique ».
    if (/[\u0000-\u001f\u007f\s"'<>`\\]/.test(url)) return fallback;
    if (/^https:\/\//i.test(url)) return url;
    if (/^(images|icons|assets|covers)\/[A-Za-z0-9._/-]+$/i.test(url) && !url.includes('..')) return url;
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(url)) return url;
    return fallback;
  }

  /** Formate un montant en FCFA : 3000 -> "3 000 FCFA". */
  function formatFCFA(amount) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return `0\u00a0${CURRENCY}`;
    const rounded = Math.round(value);
    const sign = rounded < 0 ? '-' : '';
    const digits = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
    return `${sign}${digits}\u00a0${CURRENCY}`;
  }

  /** Convertit "3 000 FCFA" ou "1500" en nombre entier. */
  function parseAmount(input) {
    if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input) : 0;
    if (!input) return 0;
    const cleaned = String(input).replace(/[^\d-]/g, '');
    const value = parseInt(cleaned, 10);
    return Number.isFinite(value) ? value : 0;
  }

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function isValidEmail(email) {
    if (typeof email !== 'string') return false;
    const value = email.trim();
    if (value.length > 191) return false;
    // Validation volontairement stricte : pas de double point, TLD >= 2 lettres.
    return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(value)
      && !/\.\./.test(value);
  }

  /** Ne conserve que les chiffres d'un numéro de téléphone. */
  function digitsOnly(phone) {
    return String(phone || '').replace(/\D/g, '');
  }

  /**
   * Normalise un numéro ivoirien vers le format local 10 chiffres (07XXXXXXXX).
   * Accepte +225 05 46 42 88 48, 2250546428848, 0546428848.
   * Retourne null si le numéro n'est pas un mobile/fixe ivoirien valide.
   */
  function normalizePhone(phone) {
    let digits = digitsOnly(phone);
    if (digits.startsWith('00225')) digits = digits.slice(5);
    else if (digits.startsWith('225') && digits.length > 10) digits = digits.slice(3);
    if (digits.length !== 10) return null;
    // Les numéros ivoiriens commencent par 01, 05, 07 (mobile) ou 2x (fixe).
    if (!/^(01|05|07|2[1-7])\d{8}$/.test(digits)) return null;
    return digits;
  }

  function isValidPhone(phone) {
    return normalizePhone(phone) !== null;
  }

  /** Affichage lisible : 0546428848 -> "+225 05 46 42 88 48". */
  function formatPhone(phone) {
    const digits = normalizePhone(phone);
    if (!digits) return String(phone || '');
    const pairs = digits.match(/\d{2}/g) || [];
    return `+225 ${pairs.join(' ')}`;
  }

  /** Force le préfixe +225 dans un champ de saisie. */
  function withCountryCode(phone) {
    const digits = digitsOnly(phone);
    if (!digits) return '';
    if (digits.startsWith('225')) return `+${digits}`;
    return `+225${digits}`;
  }

  /**
   * Évalue la robustesse d'un mot de passe.
   * @returns {{valid:boolean, score:number, label:string, message:string}}
   */
  function checkPasswordStrength(password) {
    const value = typeof password === 'string' ? password : '';
    const checks = {
      length: value.length >= 8,
      lower: /[a-z]/.test(value),
      upper: /[A-Z]/.test(value),
      digit: /\d/.test(value),
      special: /[^A-Za-z0-9]/.test(value)
    };
    const score = Object.values(checks).filter(Boolean).length;
    let message = '';
    if (!checks.length) message = '8 caractères minimum';
    else if (!(checks.lower && checks.upper)) message = 'Ajoutez une majuscule et une minuscule';
    else if (!checks.digit) message = 'Ajoutez au moins un chiffre';
    else if (!checks.special) message = 'Ajoutez un caractère spécial (ex : @ # !)';

    return {
      valid: checks.length && checks.lower && checks.upper && checks.digit,
      score,
      label: score >= 5 ? 'Excellent' : score >= 4 ? 'Bon' : score >= 3 ? 'Moyen' : 'Faible',
      message
    };
  }

  function isValidAge(age) {
    const value = Number(age);
    return Number.isInteger(value) && value >= 10 && value <= 120;
  }

  function isValidFullName(name) {
    const value = String(name || '').trim();
    return value.length >= 2 && value.length <= 150 && /[A-Za-zÀ-ÿ]/.test(value);
  }

  function debounce(fn, delay) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  function uid(prefix = 'id') {
    const random = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}${random}`;
  }

  /** Numéro de commande lisible et quasi unique : MNE-2026-7F3A91. */
  function generateOrderNumber(date = new Date()) {
    const year = date.getFullYear();
    const yearPart = String(year);
    let randomPart = '';
    const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      const bytes = new Uint8Array(4);
      cryptoObj.getRandomValues(bytes);
      randomPart = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase().slice(0, 6);
    } else {
      randomPart = Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, '0');
    }
    return `MNE-${yearPart}-${randomPart}`;
  }

  function safeJsonParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (error) {
      return fallback;
    }
  }

  /** Prix unitaire d'un livre selon le format choisi. */
  function unitPrice(book, format) {
    if (!book) return 0;
    const digital = Number(book.digitalPrice) || 0;
    const physical = Number(book.physicalPrice) || 0;
    if (format === 'PHYSICAL') return physical;
    if (format === 'HYBRID') return Math.round((digital + physical) * (1 - HYBRID_DISCOUNT));
    return digital;
  }

  function normalizeFormat(format) {
    const value = String(format || '').toUpperCase();
    return ['DIGITAL', 'PHYSICAL', 'HYBRID'].includes(value) ? value : 'DIGITAL';
  }

  function shippingFeeFor(city, formatOrHasPhysical) {
    const hasPhysical = typeof formatOrHasPhysical === 'boolean'
      ? formatOrHasPhysical
      : formatOrHasPhysical === 'PHYSICAL' || formatOrHasPhysical === 'HYBRID';
    if (!hasPhysical) return 0;
    return SHIPPING_RATES[city] !== undefined ? SHIPPING_RATES[city] : SHIPPING_RATES.Abidjan;
  }

  /**
   * Recalcule un panier côté client à partir du catalogue (jamais du prix fourni).
   * @param {Array<{bookId:string, format:string, quantity:number}>} lines
   * @param {Array<object>} books
   * @param {string} city
   */
  function computeCartTotals(lines, books, city) {
    const catalog = new Map((books || []).map((book) => [book.id, book]));
    let subtotal = 0;
    let quantity = 0;
    let hasPhysical = false;
    const items = [];

    (lines || []).forEach((line) => {
      const book = catalog.get(line.bookId);
      if (!book) return;
      const format = normalizeFormat(line.format);
      const qty = Math.max(1, Math.min(99, Number(line.quantity) || 1));
      const price = unitPrice(book, format);
      if (format === 'PHYSICAL' || format === 'HYBRID') hasPhysical = true;
      subtotal += price * qty;
      quantity += qty;
      items.push({ book, bookId: book.id, format, quantity: qty, price, total: price * qty });
    });

    const shipping = shippingFeeFor(city, hasPhysical);
    return { items, subtotal, shipping, total: subtotal + shipping, quantity, hasPhysical };
  }

  function formatBytes(bytes) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return '0 Ko';
    if (value >= 1024 * 1024 * 1024) return `${(value / (1024 * 1024 * 1024)).toFixed(2)} Go`;
    if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} Mo`;
    return `${(value / 1024).toFixed(1)} Ko`;
  }

  function fileExtension(name) {
    const match = /(\.[A-Za-z0-9]+)$/.exec(String(name || ''));
    return match ? match[1].toLowerCase() : '';
  }

  /** Valide un fichier e-book (extension + taille) avant téléversement. */
  function validateUpload(file) {
    if (!file || !file.name) return { valid: false, message: 'Aucun fichier sélectionné.' };
    const ext = fileExtension(file.name);
    if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
      return {
        valid: false,
        message: `Format non supporté (${ext || 'inconnu'}). Formats acceptés : ${ALLOWED_UPLOAD_EXTENSIONS.join(', ')}.`
      };
    }
    if (Number(file.size) > MAX_UPLOAD_BYTES) {
      return { valid: false, message: 'Fichier trop volumineux : 1 Go maximum.' };
    }
    if (!Number(file.size)) {
      return { valid: false, message: 'Le fichier semble vide ou illisible.' };
    }
    return { valid: true, message: '' };
  }

  /** Vérifie la disponibilité d'un article selon le format et le stock. */
  function checkAvailability(book, format, desiredQuantity = 1) {
    if (!book) return { available: false, message: 'Livre introuvable.' };
    const normalized = normalizeFormat(format);
    if (normalized === 'DIGITAL' && !book.isDigital) {
      return { available: false, message: 'Version numérique indisponible pour ce titre.' };
    }
    if ((normalized === 'PHYSICAL' || normalized === 'HYBRID') && !book.isPhysical) {
      return { available: false, message: 'Version papier indisponible pour ce titre.' };
    }
    if (normalized !== 'DIGITAL') {
      const stock = Number(book.stockQuantity) || 0;
      if (stock <= 0) return { available: false, message: 'Rupture de stock pour la version papier.' };
      if (desiredQuantity > stock) {
        return { available: false, message: `Seulement ${stock} exemplaire(s) en stock.` };
      }
    }
    return { available: true, message: '' };
  }

  function slugify(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }

  return Object.freeze({
    CURRENCY,
    MAX_UPLOAD_BYTES,
    ALLOWED_UPLOAD_EXTENSIONS,
    SHIPPING_RATES,
    SHIPPING_CITIES,
    HYBRID_DISCOUNT,
    escapeHtml,
    escapeJs,
    sanitizeId,
    sanitizeText,
    sanitizeImageUrl,
    formatFCFA,
    parseAmount,
    clamp,
    isValidEmail,
    digitsOnly,
    normalizePhone,
    isValidPhone,
    formatPhone,
    withCountryCode,
    checkPasswordStrength,
    isValidAge,
    isValidFullName,
    debounce,
    uid,
    generateOrderNumber,
    safeJsonParse,
    unitPrice,
    normalizeFormat,
    shippingFeeFor,
    computeCartTotals,
    formatBytes,
    fileExtension,
    validateUpload,
    checkAvailability,
    slugify
  });
});
