#!/usr/bin/env node
/**
 * Génère `backend/catalog.json` à partir de `js/books-data.js`.
 * L'API n'accepte jamais les prix annoncés par le client : elle recalcule
 * chaque commande à partir de ce catalogue.
 *
 *   npm run catalog
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'js', 'books-data.js');
const TARGET = path.join(ROOT, 'backend', 'catalog.json');

function main() {
  const source = fs.readFileSync(SOURCE, 'utf8');
  const sandbox = { console };
  const extraction = `${source}\n;({ books: INITIAL_BOOKS, categories: CATEGORIES, adminEmail: DEFAULT_ADMIN.email })`;
  const data = vm.runInNewContext(extraction, sandbox, { filename: 'books-data.js' });

  if (!Array.isArray(data.books) || data.books.length === 0) {
    throw new Error('Aucun livre trouvé dans js/books-data.js');
  }

  const catalog = data.books.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    category: book.category,
    categoryName: book.categoryName,
    origin: book.origin,
    description: book.description || '',
    cover: book.cover || '',
    isDigital: Boolean(book.isDigital),
    isPhysical: Boolean(book.isPhysical),
    digitalPrice: Number(book.digitalPrice) || 0,
    physicalPrice: Number(book.physicalPrice) || 0,
    stockQuantity: Number(book.stockQuantity) || 0,
    digitalFormat: book.digitalFormat || 'PDF',
    digitalFileName: book.digitalFileName || ''
  }));

  const payload = {
    generatedAt: new Date().toISOString(),
    source: 'js/books-data.js',
    categories: data.categories.map(({ id, name }) => ({ id, name })),
    books: catalog
  };

  fs.writeFileSync(TARGET, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`✔ backend/catalog.json généré : ${catalog.length} livres.`);
}

try {
  main();
} catch (error) {
  console.error('❌ Génération du catalogue impossible :', error.message);
  process.exit(1);
}
