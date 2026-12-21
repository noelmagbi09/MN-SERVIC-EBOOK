'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Isole les données de test hors du dépôt.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mne-data-'));
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mne-uploads-'));

const catalog = require('../lib/catalog');

test('le catalogue serveur contient les livres du catalogue front-end', () => {
  const books = catalog.listBooks();
  assert.ok(books.length >= 12, `catalogue trop petit : ${books.length}`);
  const first = catalog.getBook('mne-bk-001');
  assert.ok(first, 'mne-bk-001 introuvable');
  assert.equal(first.title, 'Les Soleils des Indépendances');
  assert.equal(first.digitalPrice, 3000);
  assert.equal(first.physicalPrice, 6500);
});

test('prix e-book : livraison offerte', () => {
  const priced = catalog.priceOrder([
    { bookId: 'mne-bk-001', format: 'DIGITAL', quantity: 2 }
  ], 'Abidjan');

  assert.equal(priced.ok, true);
  assert.equal(priced.subtotal, 6000);
  assert.equal(priced.shipping, 0);
  assert.equal(priced.total, 6000);
  assert.equal(priced.hasPhysical, false);
});

test('prix papier : frais de livraison selon la ville', () => {
  const abidjan = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'PHYSICAL', quantity: 1 }], 'Abidjan');
  assert.equal(abidjan.subtotal, 6500);
  assert.equal(abidjan.shipping, 1500);
  assert.equal(abidjan.total, 8000);

  const yakro = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'PHYSICAL', quantity: 1 }], 'Yamoussoukro');
  assert.equal(yakro.shipping, 1000);

  const international = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'PHYSICAL', quantity: 1 }], 'International');
  assert.equal(international.shipping, 6000);

  const inconnue = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'PHYSICAL', quantity: 1 }], 'Ville inconnue');
  assert.equal(inconnue.shipping, 1500, 'repli Abidjan');
});

test('pack hybride : 15 % de remise', () => {
  const priced = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'HYBRID', quantity: 1 }], 'Abidjan');
  assert.equal(priced.items[0].unitPrice, 8075);
  assert.equal(priced.total, 8075 + 1500);
});

test('les prix envoyés par le client sont ignorés', () => {
  const priced = catalog.priceOrder([
    { bookId: 'mne-bk-006', format: 'DIGITAL', quantity: 1, unitPrice: 1, price: 1 }
  ], 'Abidjan');
  assert.equal(priced.ok, true);
  assert.equal(priced.subtotal, 4500);
});

test('stock insuffisant refusé', () => {
  const book = catalog.getBook('mne-bk-009'); // stock 10
  const priced = catalog.priceOrder([
    { bookId: 'mne-bk-009', format: 'PHYSICAL', quantity: book.stockQuantity + 1 }
  ], 'Abidjan');
  assert.equal(priced.ok, false);
  assert.match(priced.error, /Stock insuffisant/);
});

test('livre inconnu refusé', () => {
  const priced = catalog.priceOrder([{ bookId: 'inconnu', format: 'DIGITAL', quantity: 1 }], 'Abidjan');
  assert.equal(priced.ok, false);
  assert.match(priced.error, /inconnu/i);
});

test('panier vide ou quantités aberrantes', () => {
  assert.equal(catalog.priceOrder([], 'Abidjan').ok, false);
  assert.equal(catalog.priceOrder(null, 'Abidjan').ok, false);

  const priced = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'DIGITAL', quantity: 999 }], 'Abidjan');
  assert.equal(priced.ok, true);
  assert.equal(priced.items[0].quantity, 20, 'quantité plafonnée à 20');
});

test('format indisponible refusé', () => {
  // mne-bk-001 est disponible dans les deux formats ; on teste un format inventé.
  const priced = catalog.priceOrder([{ bookId: 'mne-bk-001', format: 'AUDIO', quantity: 1 }], 'Abidjan');
  assert.equal(priced.ok, false);
});
