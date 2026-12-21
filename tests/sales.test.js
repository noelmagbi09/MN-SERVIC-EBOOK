'use strict';

/**
 * Tests unitaires des indicateurs de vente du back-office.
 * Le module `js/core/sales.js` est pur : aucun DOM, aucun stockage.
 *
 *   node --test tests/sales.test.js
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const Sales = require(path.resolve(__dirname, '..', 'js', 'core', 'sales.js'));

const ORDERS = [
  {
    id: 'CMD-001',
    date: '05/11/2026 10:20',
    customer: { name: 'Awa Koné', email: 'awa@example.com' },
    items: [
      { bookId: 'mne-bk-001', title: 'Les Soleils des indépendances', format: 'DIGITAL', quantity: 1, price: 3000 },
      { bookId: 'mne-bk-002', title: 'Aya de Yopougon', format: 'PHYSICAL', quantity: 2, price: 7000 }
    ],
    subtotal: 17000,
    shippingFee: 1500,
    total: 18500,
    paymentStatus: 'Payé'
  },
  {
    id: 'CMD-002',
    date: '18/11/2026 16:05',
    customer: { name: 'Kouamé Jean-Marc', email: 'jean@example.com' },
    items: [{ bookId: 'mne-bk-001', title: 'Les Soleils des indépendances', format: 'DIGITAL', quantity: 2, price: 3000 }],
    subtotal: 6000,
    shippingFee: 0,
    total: 6000,
    paymentStatus: 'En attente de confirmation du paiement'
  },
  {
    id: 'CMD-003',
    date: '02/12/2026 08:00',
    customer: { name: 'Client Annulé', email: 'annule@example.com' },
    items: [{ bookId: 'mne-bk-003', title: 'Livre annulé', format: 'PHYSICAL', quantity: 1, price: 9000 }],
    total: 10500,
    paymentStatus: 'Annulé'
  },
  {
    id: 'CMD-004',
    date: '20/12/2026 19:45',
    customer: { name: 'Fatou Diome', email: 'fatou@example.com' },
    items: [{ bookId: 'mne-bk-004', title: 'Le Ventre de l’Atlantique', format: 'HYBRID', quantity: 1, price: 8500 }],
    total: 8500,
    paymentStatus: 'Payé'
  }
];

test('parseOrderDate accepte les formats français et ISO', () => {
  const french = Sales.parseOrderDate('05/11/2026 10:20');
  assert.ok(french instanceof Date);
  assert.equal(french.getFullYear(), 2026);
  assert.equal(french.getMonth(), 10);
  assert.equal(french.getDate(), 5);
  assert.equal(french.getHours(), 10);

  const iso = Sales.parseOrderDate('2026-12-21T09:00:00.000Z');
  assert.equal(iso.toISOString(), '2026-12-21T09:00:00.000Z');

  assert.equal(Sales.parseOrderDate(''), null);
  assert.equal(Sales.parseOrderDate(null), null);
});

test('orderStatus classe paiements, attentes et annulations', () => {
  assert.equal(Sales.orderStatus({ paymentStatus: 'Payé' }), 'paid');
  assert.equal(Sales.orderStatus({ paymentStatus: 'En attente de confirmation du paiement' }), 'pending');
  assert.equal(Sales.orderStatus({ paymentStatus: 'À payer à la livraison' }), 'pending');
  assert.equal(Sales.orderStatus({ paymentStatus: 'Annulé' }), 'cancelled');
  assert.equal(Sales.orderStatus({}), 'pending');
  assert.equal(Sales.isPaid({ paymentStatus: 'PAYÉ' }), true);
});

test('computeStats ignore les commandes annulées et distingue les revenus', () => {
  const stats = Sales.computeStats(ORDERS);

  assert.equal(stats.orders, 3);
  assert.equal(stats.paidOrders, 2);
  assert.equal(stats.cancelledOrders, 1);
  assert.equal(stats.revenue, 18500 + 6000 + 8500);
  assert.equal(stats.paidRevenue, 18500 + 8500);
  assert.equal(stats.pendingRevenue, 6000);
  assert.equal(stats.averageBasket, Math.round((33000) / 3));
  assert.equal(stats.digitalUnits, 3);
  assert.equal(stats.physicalUnits, 3, 'une commande HYBRID compte comme papier');
  assert.equal(stats.digitalRevenue, 9000);
  assert.equal(stats.physicalRevenue, 14000 + 8500);
  assert.equal(stats.digitalShare, Math.round((9000 / 31500) * 100));
});

test('computeStats reste sûr sans commande', () => {
  const stats = Sales.computeStats([]);
  assert.equal(stats.orders, 0);
  assert.equal(stats.revenue, 0);
  assert.equal(stats.averageBasket, 0);
  assert.equal(stats.digitalShare, 0);

  const broken = Sales.computeStats([null, undefined, { id: 'X' }]);
  assert.equal(broken.orders, 1);
  assert.equal(broken.revenue, 0);
});

test('monthlySeries produit six mois consécutifs et place les revenus', () => {
  const now = new Date(2026, 11, 21);
  const series = Sales.monthlySeries(ORDERS, 6, now);

  assert.equal(series.length, 6);
  assert.equal(series[0].key, '2026-07');
  assert.equal(series[5].key, '2026-12');
  assert.equal(series[4].key, '2026-11');
  assert.equal(series[4].revenue, 24500, 'novembre : commandes 001 et 002');
  assert.equal(series[4].orders, 2);
  assert.equal(series[5].revenue, 8500, 'décembre : commande payée');
  assert.equal(series[3].revenue, 0);
  assert.equal(series[4].share, 100);
  assert.equal(series[3].share, 0);
});

test('topBooks classe par chiffre d’affaires puis par quantité', () => {
  const top = Sales.topBooks(ORDERS, 3);
  assert.equal(top[0].bookId, 'mne-bk-002');
  assert.equal(top[0].revenue, 14000);
  assert.equal(top[0].units, 2);

  const soleils = top.find((entry) => entry.bookId === 'mne-bk-001');
  assert.equal(soleils.units, 3);
  assert.equal(soleils.revenue, 9000);

  assert.equal(top.some((entry) => entry.bookId === 'mne-bk-003'), false, 'livre annulé exclu');
  assert.equal(Sales.topBooks(ORDERS, 10).length, 3);
});

test('categoryRevenue calcule les parts par catégorie', () => {
  const books = [
    { id: 'mne-bk-001', categoryName: 'Littérature Africaine' },
    { id: 'mne-bk-002', categoryName: 'Bandes Dessinées' },
    { id: 'mne-bk-004', categoryName: 'Littérature Africaine' }
  ];
  const rows = Sales.categoryRevenue(ORDERS, books);

  assert.equal(rows.length, 2);
  assert.equal(rows[0].label, 'Littérature Africaine');
  assert.equal(rows[0].revenue, 9000 + 8500);
  assert.equal(rows[0].share, Math.round((17500 / 31500) * 100));
  assert.equal(rows[1].label, 'Bandes Dessinées');
});

test('stockState qualifie rupture, stock faible et numérique', () => {
  assert.equal(Sales.stockState({ isPhysical: true, stockQuantity: 0 }).level, 'out');
  assert.equal(Sales.stockState({ isPhysical: true, stockQuantity: 5 }).level, 'low');
  assert.equal(Sales.stockState({ isPhysical: true, stockQuantity: 6 }).level, 'ok');
  assert.equal(Sales.stockState({ isPhysical: false, stockQuantity: 0 }).level, 'digital');
  assert.equal(Sales.stockState(null).level, 'digital');
});

test('itemsSummary résume les lignes de commande', () => {
  const summary = Sales.itemsSummary(ORDERS[0], 1);
  assert.equal(summary, 'Les Soleils des indépendances ×1, +1 autre(s)');
  assert.equal(Sales.itemsSummary({}), '');
});
