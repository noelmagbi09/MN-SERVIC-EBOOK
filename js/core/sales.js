/* ==========================================================================
   MN SERVIC EBOOK — INDICATEURS DE VENTE (module pur, testable)
   Aucune dépendance au DOM : utilisable dans le navigateur, dans les tests
   Node et côté serveur. Toutes les statistiques du back-office passent ici.
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MNSales = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  const CANCELLED_PATTERN = /annul|rembours|refus|échou|echou|failed|expir/i;
  const PENDING_PATTERN = /attente|à payer|a payer|non pay|en cours|pending|à confirmer/i;
  const PAID_PATTERN = /pay[ée]|payé|paid|confirm|réglé|regle|validé|valide/i;

  /** Convertit une date ISO ou « 21/12/2026 06:30 » en objet Date. */
  function parseOrderDate(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value === 'number' && Number.isFinite(value)) return new Date(value);
    if (typeof value !== 'string') return null;

    const trimmed = value.trim();
    if (!trimmed) return null;

    // Format français d'abord : `Date.parse('05/11/2026')` serait lu en mois/jour.
    const french = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2}))?/);
    if (french) {
      const date = new Date(
        Number(french[3]),
        Number(french[2]) - 1,
        Number(french[1]),
        Number(french[4] || 0),
        Number(french[5] || 0)
      );
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const iso = Date.parse(trimmed);
    return Number.isNaN(iso) ? null : new Date(iso);
  }

  /** Classe une commande : `paid`, `pending` ou `cancelled`. */
  function orderStatus(order) {
    const label = String((order && order.paymentStatus) || '');
    if (CANCELLED_PATTERN.test(label)) return 'cancelled';
    if (PENDING_PATTERN.test(label)) return 'pending';
    if (PAID_PATTERN.test(label)) return 'paid';
    return 'pending';
  }

  function isPaid(order) {
    return orderStatus(order) === 'paid';
  }

  function amount(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : 0;
  }

  function itemsOf(order) {
    return Array.isArray(order && order.items) ? order.items : [];
  }

  /** Statistiques globales (revenus confirmés, en attente, panier moyen…). */
  function computeStats(orders) {
    const list = (Array.isArray(orders) ? orders : []).filter(Boolean);
    const cancelled = list.filter((order) => orderStatus(order) === 'cancelled');
    const active = list.filter((order) => orderStatus(order) !== 'cancelled');
    const paid = active.filter((order) => orderStatus(order) === 'paid');

    let revenue = 0;
    let paidRevenue = 0;
    let digitalUnits = 0;
    let physicalUnits = 0;
    let digitalRevenue = 0;
    let physicalRevenue = 0;

    active.forEach((order) => {
      const total = amount(order.total);
      revenue += total;
      if (orderStatus(order) === 'paid') paidRevenue += total;

      itemsOf(order).forEach((item) => {
        const quantity = Math.max(0, Math.round(Number(item.quantity) || 0));
        const lineTotal = amount(item.price) * quantity || amount(item.totalPrice);
        const format = String(item.format || '').toUpperCase();
        if (format === 'DIGITAL') {
          digitalUnits += quantity;
          digitalRevenue += lineTotal;
        } else {
          physicalUnits += quantity;
          physicalRevenue += lineTotal;
        }
      });
    });

    const itemsBase = digitalRevenue + physicalRevenue;
    const digitalShare = itemsBase > 0 ? Math.round((digitalRevenue / itemsBase) * 100) : 0;

    return {
      orders: active.length,
      paidOrders: paid.length,
      cancelledOrders: cancelled.length,
      revenue: Math.round(revenue),
      paidRevenue: Math.round(paidRevenue),
      pendingRevenue: Math.round(Math.max(0, revenue - paidRevenue)),
      averageBasket: active.length ? Math.round(revenue / active.length) : 0,
      digitalUnits,
      physicalUnits,
      digitalRevenue: Math.round(digitalRevenue),
      physicalRevenue: Math.round(physicalRevenue),
      digitalShare
    };
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  /** Série mensuelle (par défaut les 6 derniers mois, mois courant inclus). */
  function monthlySeries(orders, months = 6, now = new Date()) {
    const count = Math.max(1, Math.min(24, Math.round(months) || 6));
    const buckets = [];
    const index = new Map();

    for (let offset = count - 1; offset >= 0; offset -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = monthKey(date);
      const bucket = {
        key,
        label: MONTHS_FR[date.getMonth()],
        year: date.getFullYear(),
        revenue: 0,
        orders: 0
      };
      buckets.push(bucket);
      index.set(key, bucket);
    }

    (Array.isArray(orders) ? orders : []).forEach((order) => {
      if (!order || orderStatus(order) === 'cancelled') return;
      const date = parseOrderDate(order.date) || parseOrderDate(order.createdAt);
      if (!date) return;
      const bucket = index.get(monthKey(date));
      if (!bucket) return;
      bucket.revenue += amount(order.total);
      bucket.orders += 1;
    });

    const max = buckets.reduce((peak, bucket) => Math.max(peak, bucket.revenue), 0);
    return buckets.map((bucket) => Object.assign({}, bucket, {
      revenue: Math.round(bucket.revenue),
      share: max > 0 ? Math.round((bucket.revenue / max) * 100) : 0
    }));
  }

  /** Classement des ouvrages par chiffre d'affaires. */
  function topBooks(orders, limit = 5) {
    const totals = new Map();

    (Array.isArray(orders) ? orders : []).forEach((order) => {
      if (!order || orderStatus(order) === 'cancelled') return;
      itemsOf(order).forEach((item) => {
        const id = String(item.bookId || item.id || '');
        if (!id) return;
        const quantity = Math.max(0, Math.round(Number(item.quantity) || 0));
        const revenue = amount(item.price) * quantity || amount(item.totalPrice);
        const current = totals.get(id) || { bookId: id, title: String(item.title || 'Livre'), units: 0, revenue: 0 };
        current.units += quantity;
        current.revenue += revenue;
        current.title = current.title || String(item.title || 'Livre');
        totals.set(id, current);
      });
    });

    return Array.from(totals.values())
      .map((entry) => Object.assign({}, entry, { revenue: Math.round(entry.revenue) }))
      .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
      .slice(0, Math.max(1, limit));
  }

  /** Chiffre d'affaires par catégorie (nécessite le catalogue pour les libellés). */
  function categoryRevenue(orders, books) {
    const catalogue = new Map((Array.isArray(books) ? books : []).map((book) => [book.id, book]));
    const totals = new Map();

    (Array.isArray(orders) ? orders : []).forEach((order) => {
      if (!order || orderStatus(order) === 'cancelled') return;
      itemsOf(order).forEach((item) => {
        const book = catalogue.get(String(item.bookId || ''));
        const label = (book && book.categoryName) || 'Autres';
        const quantity = Math.max(0, Math.round(Number(item.quantity) || 0));
        const revenue = amount(item.price) * quantity || amount(item.totalPrice);
        const current = totals.get(label) || { label, revenue: 0, units: 0 };
        current.revenue += revenue;
        current.units += quantity;
        totals.set(label, current);
      });
    });

    const rows = Array.from(totals.values()).map((entry) => Object.assign({}, entry, { revenue: Math.round(entry.revenue) }));
    const total = rows.reduce((sum, row) => sum + row.revenue, 0);
    return rows
      .map((row) => Object.assign({}, row, { share: total > 0 ? Math.round((row.revenue / total) * 100) : 0 }))
      .sort((a, b) => b.revenue - a.revenue);
  }

  /** Niveau de stock d'un livre papier. */
  function stockState(book, threshold = 5) {
    const stock = Math.max(0, Math.round(Number(book && book.stockQuantity) || 0));
    if (!book || !book.isPhysical) return { level: 'digital', stock, label: 'Numérique uniquement' };
    if (stock === 0) return { level: 'out', stock, label: 'Rupture de stock' };
    if (stock <= threshold) return { level: 'low', stock, label: `Stock faible : ${stock}` };
    return { level: 'ok', stock, label: `En stock : ${stock}` };
  }

  /** Résumé des lignes de commande (titre × quantité). */
  function itemsSummary(order, max = 3) {
    const items = itemsOf(order);
    const labels = items.slice(0, max).map((item) => `${item.title || 'Livre'} ×${Number(item.quantity) || 0}`);
    if (items.length > max) labels.push(`+${items.length - max} autre(s)`);
    return labels.join(', ');
  }

  return {
    MONTHS_FR,
    parseOrderDate,
    orderStatus,
    isPaid,
    computeStats,
    monthlySeries,
    topBooks,
    categoryRevenue,
    stockState,
    itemsSummary,
    monthKey
  };
});
