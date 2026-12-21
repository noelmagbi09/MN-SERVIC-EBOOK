'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const U = require('../js/core/utils.js');

test('escapeHtml neutralise les injections HTML', () => {
  assert.equal(U.escapeHtml('<img src=x onerror=alert(1)>'),
    '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(U.escapeHtml(`L'Étranger "Camus" & Cie`),
    'L&#39;Étranger &quot;Camus&quot; &amp; Cie');
  assert.equal(U.escapeHtml(null), '');
  assert.equal(U.escapeHtml(0), '0');
});

test('escapeJs produit un littéral sûr', () => {
  assert.equal(U.escapeJs("L'Étranger"), '"L\\u0027Étranger"');
  assert.equal(U.escapeJs('abc'), '"abc"');
  assert.equal(U.escapeJs('</script><script>alert(1)</script>'),
    '"\\u003c/script\\u003e\\u003cscript\\u003ealert(1)\\u003c/script\\u003e"');
});

test('sanitizeImageUrl accepte les couvertures locales et bloque le reste', () => {
  assert.equal(U.sanitizeImageUrl('covers/mne-bk-001.svg'), 'covers/mne-bk-001.svg');
  assert.equal(U.sanitizeImageUrl('icons/favicon.svg'), 'icons/favicon.svg');
  assert.equal(U.sanitizeImageUrl('https://exemple.ci/livre.jpg'), 'https://exemple.ci/livre.jpg');
  assert.equal(U.sanitizeImageUrl('javascript:alert(1)', 'covers/default.svg'), 'covers/default.svg');
  assert.equal(U.sanitizeImageUrl('covers/../.env', 'covers/default.svg'), 'covers/default.svg');
  assert.equal(U.sanitizeImageUrl('', 'covers/default.svg'), 'covers/default.svg');
});

test('formatFCFA formate les montants en francs CFA', () => {
  assert.equal(U.formatFCFA(3000), '3\u00a0000\u00a0FCFA');
  assert.equal(U.formatFCFA(0), '0\u00a0FCFA');
  assert.equal(U.formatFCFA(1250000), '1\u00a0250\u00a0000\u00a0FCFA');
  assert.equal(U.formatFCFA('abc'), '0\u00a0FCFA');
  assert.equal(U.formatFCFA(-2500), '-2\u00a0500\u00a0FCFA');
});

test('parseAmount accepte les formats saisis', () => {
  assert.equal(U.parseAmount('3 000 FCFA'), 3000);
  assert.equal(U.parseAmount('1500'), 1500);
  assert.equal(U.parseAmount(''), 0);
  assert.equal(U.parseAmount(undefined), 0);
  assert.equal(U.parseAmount(2500.6), 2501);
});

test('validation email', () => {
  ['client@mnservic.ci', 'noel.magbi+ebook@gmail.com', 'a_b@sub.domain.co.uk'].forEach((email) => {
    assert.equal(U.isValidEmail(email), true, `${email} devrait être valide`);
  });
  ['client@', '@gmail.com', 'client gmail.com', 'client@@gmail.com', 'client..x@gmail.com',
    'mail@domaine', '', null, 'a'.repeat(200) + '@x.ci'].forEach((email) => {
    assert.equal(U.isValidEmail(email), false, `${email} devrait être invalide`);
  });
});

test('normalisation des numéros ivoiriens', () => {
  assert.equal(U.normalizePhone('+225 05 46 42 88 48'), '0546428848');
  assert.equal(U.normalizePhone('2250546428848'), '0546428848');
  assert.equal(U.normalizePhone('0546428848'), '0546428848');
  assert.equal(U.normalizePhone('002250546428848'), '0546428848');
  assert.equal(U.normalizePhone('0708091011'), '0708091011');
  assert.equal(U.normalizePhone('0102030405'), '0102030405');
  assert.equal(U.normalizePhone('054642884'), null, '9 chiffres = invalide');
  assert.equal(U.normalizePhone('0946428848'), null, 'préfixe inconnu = invalide');
  assert.equal(U.normalizePhone(''), null);
  assert.equal(U.formatPhone('0546428848'), '+225 05 46 42 88 48');
  assert.equal(U.withCountryCode('0546428848'), '+2250546428848');
});

test('force des mots de passe', () => {
  assert.equal(U.checkPasswordStrength('abc').valid, false);
  assert.equal(U.checkPasswordStrength('MotDePasse@1').valid, true);
  assert.equal(U.checkPasswordStrength('motdepasse1').valid, false, 'majuscule manquante');
  assert.equal(U.checkPasswordStrength('MotDePasse').valid, false, 'chiffre manquant');
  assert.equal(U.checkPasswordStrength('MotDePasse@1').score, 5);
  assert.equal(U.checkPasswordStrength('MotDePasse1').label, 'Bon');
});

test('validation de l’âge et du nom', () => {
  assert.equal(U.isValidAge(25), true);
  assert.equal(U.isValidAge(9), false);
  assert.equal(U.isValidAge(121), false);
  assert.equal(U.isValidAge('25'), true);
  assert.equal(U.isValidFullName('Kouamé Jean-Marc'), true);
  assert.equal(U.isValidFullName('A'), false);
  assert.equal(U.isValidFullName('12345'), false);
});

test('prix unitaires et remise pack hybride', () => {
  const book = { digitalPrice: 3000, physicalPrice: 6500 };
  assert.equal(U.unitPrice(book, 'DIGITAL'), 3000);
  assert.equal(U.unitPrice(book, 'PHYSICAL'), 6500);
  assert.equal(U.unitPrice(book, 'HYBRID'), 8075, '3 000 + 6 500 - 15 %');
  assert.equal(U.unitPrice(null, 'DIGITAL'), 0);
  assert.equal(U.normalizeFormat('physical'), 'PHYSICAL');
  assert.equal(U.normalizeFormat('bidon'), 'DIGITAL');
});

test('frais de livraison selon la ville et le format', () => {
  assert.equal(U.shippingFeeFor('Abidjan', true), 1500);
  assert.equal(U.shippingFeeFor('Yamoussoukro', 'PHYSICAL'), 1000);
  assert.equal(U.shippingFeeFor('Interieur', 'HYBRID'), 2500);
  assert.equal(U.shippingFeeFor('International', true), 6000);
  assert.equal(U.shippingFeeFor('Ville inconnue', true), 1500);
  assert.equal(U.shippingFeeFor('Abidjan', false), 0, 'aucun frais pour le 100% numérique');
});

test('computeCartTotals recalcule les prix depuis le catalogue', () => {
  const books = [
    { id: 'a', digitalPrice: 3000, physicalPrice: 6500, stockQuantity: 10, isDigital: true, isPhysical: true },
    { id: 'b', digitalPrice: 2000, physicalPrice: 5000, stockQuantity: 0, isDigital: true, isPhysical: true }
  ];
  const totals = U.computeCartTotals([
    { bookId: 'a', format: 'DIGITAL', quantity: 2, price: 1 }, // prix falsifié ignoré
    { bookId: 'a', format: 'PHYSICAL', quantity: 1 }
  ], books, 'Abidjan');

  assert.equal(totals.subtotal, 12500);
  assert.equal(totals.shipping, 1500);
  assert.equal(totals.total, 14000);
  assert.equal(totals.quantity, 3);
  assert.equal(totals.hasPhysical, true);
  assert.equal(totals.items[0].price, 3000);
});

test('computeCartTotals ignore les lignes inconnues et borne les quantités', () => {
  const books = [{ id: 'a', digitalPrice: 1000, physicalPrice: 0, stockQuantity: 5 }];
  const totals = U.computeCartTotals([
    { bookId: 'inconnu', format: 'DIGITAL', quantity: 1 },
    { bookId: 'a', format: 'DIGITAL', quantity: 500 }
  ], books, 'Abidjan');
  assert.equal(totals.items.length, 1);
  assert.equal(totals.items[0].quantity, 99);
  assert.equal(totals.subtotal, 99000);
  assert.equal(totals.shipping, 0);
});

test('validation des fichiers e-book (1 Go max)', () => {
  assert.equal(U.validateUpload({ name: 'livre.pdf', size: 1024 }).valid, true);
  assert.equal(U.validateUpload({ name: 'livre.EPUB', size: 1024 }).valid, true);
  assert.equal(U.validateUpload({ name: 'livre.exe', size: 1024 }).valid, false);
  assert.equal(U.validateUpload({ name: 'livre.pdf', size: 0 }).valid, false);
  assert.equal(U.validateUpload({ name: 'livre.pdf', size: 1024 * 1024 * 1024 + 1 }).valid, false);
  assert.equal(U.validateUpload(null).valid, false);
  assert.equal(U.MAX_UPLOAD_BYTES, 1024 * 1024 * 1024);
});

test('disponibilité selon stock et format', () => {
  const book = { isDigital: true, isPhysical: true, stockQuantity: 2 };
  assert.equal(U.checkAvailability(book, 'DIGITAL').available, true);
  assert.equal(U.checkAvailability(book, 'PHYSICAL', 2).available, true);
  assert.equal(U.checkAvailability(book, 'PHYSICAL', 3).available, false);
  assert.equal(U.checkAvailability(book, 'HYBRID', 5).available, false);
  assert.equal(U.checkAvailability({ isDigital: true, isPhysical: false, stockQuantity: 0 }, 'PHYSICAL').available, false);
  assert.equal(U.checkAvailability(null, 'DIGITAL').available, false);
});

test('formatage des tailles de fichiers', () => {
  assert.equal(U.formatBytes(512 * 1024), '512.0 Ko');
  assert.equal(U.formatBytes(14.2 * 1024 * 1024), '14.2 Mo');
  assert.equal(U.formatBytes(1024 * 1024 * 1024), '1.00 Go');
  assert.equal(U.formatBytes(0), '0 Ko');
});

test('numéros de commande uniques et lisibles', () => {
  const first = U.generateOrderNumber(new Date('2026-01-05T10:00:00Z'));
  const second = U.generateOrderNumber(new Date('2026-01-05T10:00:00Z'));
  assert.match(first, /^MNE-2026-[0-9A-F]{6}$/);
  assert.notEqual(first, second);
});

test('safeJsonParse ne jette jamais', () => {
  assert.deepEqual(U.safeJsonParse('{"a":1}', {}), { a: 1 });
  assert.deepEqual(U.safeJsonParse('{oops', { fallback: true }), { fallback: true });
  assert.deepEqual(U.safeJsonParse(null, []), []);
});

test('slugify produit des identifiants propres', () => {
  assert.equal(U.slugify('Les Soleils des Indépendances'), 'les-soleils-des-independances');
  assert.equal(U.slugify('  Aya de Yopougon (Tome 1)  '), 'aya-de-yopougon-tome-1');
  assert.equal(U.slugify(''), '');
});
