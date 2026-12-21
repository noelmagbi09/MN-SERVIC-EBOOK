'use strict';

/**
 * Catalogue serveur : source de vérité des prix et des stocks.
 * Le fichier catalog.json est généré depuis le catalogue front-end :
 *   npm run catalog
 * Le serveur ne fait jamais confiance aux prix envoyés par le client.
 */

const fs = require('node:fs');
const config = require('./config');

const SHIPPING_RATES = Object.freeze({
  Abidjan: 1500,
  Yamoussoukro: 1000,
  Interieur: 2500,
  International: 6000
});

const HYBRID_DISCOUNT = 0.15;
let catalogCache = null;

function load() {
  if (catalogCache) return catalogCache;
  let books = [];
  try {
    if (fs.existsSync(config.catalogPath)) {
      const parsed = JSON.parse(fs.readFileSync(config.catalogPath, 'utf8'));
      books = Array.isArray(parsed) ? parsed : parsed.books || [];
    }
  } catch (error) {
    console.error('[catalog] Lecture impossible :', error.message);
  }

  const map = new Map();
  books.forEach((book) => {
    if (!book || !book.id) return;
    map.set(String(book.id), {
      id: String(book.id),
      title: String(book.title || 'Livre'),
      author: String(book.author || ''),
      category: String(book.category || 'general'),
      categoryName: String(book.categoryName || ''),
      origin: String(book.origin || 'Africaine'),
      description: String(book.description || ''),
      cover: String(book.cover || ''),
      isDigital: book.isDigital !== false,
      isPhysical: Boolean(book.isPhysical),
      digitalPrice: Math.max(0, Math.round(Number(book.digitalPrice) || 0)),
      physicalPrice: Math.max(0, Math.round(Number(book.physicalPrice) || 0)),
      stockQuantity: Math.max(0, Math.round(Number(book.stockQuantity) || 0)),
      digitalFormat: String(book.digitalFormat || 'PDF'),
      digitalFileName: String(book.digitalFileName || '')
    });
  });

  // Les livres créés ou modifiés via l'API (collection éditable) ont priorité.
  try {
    const store = require('./store');
    store.all('books').forEach((book) => {
      if (!book || !book.id) return;
      const existing = map.get(String(book.id)) || {};
      map.set(String(book.id), Object.assign({}, existing, {
        id: String(book.id),
        title: String(book.title || existing.title || 'Livre'),
        author: String(book.author || existing.author || ''),
        category: String(book.category || existing.category || 'general'),
        categoryName: String(book.categoryName || existing.categoryName || ''),
        origin: String(book.origin || existing.origin || 'Africaine'),
        description: String(book.description || existing.description || ''),
        cover: String(book.cover || existing.cover || ''),
        isDigital: book.isDigital !== undefined ? Boolean(book.isDigital) : existing.isDigital !== false,
        isPhysical: book.isPhysical !== undefined ? Boolean(book.isPhysical) : Boolean(existing.isPhysical),
        digitalPrice: Math.max(0, Math.round(Number(book.digitalPrice ?? existing.digitalPrice) || 0)),
        physicalPrice: Math.max(0, Math.round(Number(book.physicalPrice ?? existing.physicalPrice) || 0)),
        stockQuantity: Math.max(0, Math.round(Number(book.stockQuantity ?? existing.stockQuantity) || 0)),
        digitalFormat: String(book.digitalFormat || existing.digitalFormat || 'PDF'),
        digitalFileName: String(book.digitalFileName || existing.digitalFileName || '')
      }));
    });
  } catch (error) {
    console.error('[catalog] Fusion des livres éditables impossible :', error.message);
  }

  catalogCache = map;
  return map;
}

function reload() {
  catalogCache = null;
  return load();
}

function getBook(id) {
  return load().get(String(id || '')) || null;
}

function listBooks() {
  return Array.from(load().values());
}

function unitPrice(book, format) {
  if (!book) return null;
  const normalized = String(format || '').toUpperCase();
  if (normalized === 'DIGITAL') return book.isDigital ? book.digitalPrice : null;
  if (normalized === 'PHYSICAL') return book.isPhysical ? book.physicalPrice : null;
  if (normalized === 'HYBRID') {
    if (!book.isDigital || !book.isPhysical) return null;
    return Math.round((book.digitalPrice + book.physicalPrice) * (1 - HYBRID_DISCOUNT));
  }
  return null;
}

function shippingFee(city, hasPhysical) {
  if (!hasPhysical) return 0;
  return SHIPPING_RATES[city] !== undefined ? SHIPPING_RATES[city] : SHIPPING_RATES.Abidjan;
}

/**
 * Recalcule une commande à partir du catalogue.
 * @returns {{ok:boolean, error?:string, items?:Array, subtotal?:number, shipping?:number, total?:number, hasPhysical?:boolean}}
 */
function priceOrder(rawItems, city) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: 'Le panier est vide.' };
  }
  if (rawItems.length > 30) {
    return { ok: false, error: 'Trop d’articles dans une même commande (30 maximum).' };
  }

  const items = [];
  let subtotal = 0;
  let hasPhysical = false;

  for (const raw of rawItems) {
    const book = getBook(raw && (raw.bookId || raw.id));
    if (!book) return { ok: false, error: `Livre inconnu : ${raw && (raw.bookId || raw.id)}` };

    const format = String((raw && raw.format) || 'DIGITAL').toUpperCase();
    const price = unitPrice(book, format);
    if (price === null) return { ok: false, error: `Format indisponible pour « ${book.title} ».` };

    const quantity = Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1)));
    if (format !== 'DIGITAL') {
      if (book.stockQuantity < quantity) {
        return { ok: false, error: `Stock insuffisant pour « ${book.title} » (${book.stockQuantity} restant).` };
      }
      hasPhysical = true;
    }

    subtotal += price * quantity;
    items.push({
      bookId: book.id,
      title: book.title,
      format,
      quantity,
      unitPrice: price,
      totalPrice: price * quantity
    });
  }

  const shipping = shippingFee(city, hasPhysical);
  return { ok: true, items, subtotal, shipping, total: subtotal + shipping, hasPhysical };
}

module.exports = {
  SHIPPING_RATES,
  load,
  reload,
  getBook,
  listBooks,
  unitPrice,
  shippingFee,
  priceOrder
};
