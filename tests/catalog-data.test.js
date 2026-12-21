'use strict';

/**
 * Vérifie l'intégrité du catalogue embarqué dans le front-end
 * (js/books-data.js) sans navigateur : identifiants, prix, catégories…
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'js', 'books-data.js'), 'utf8');
const data = vm.runInNewContext(
  `${source}\n;({ books: INITIAL_BOOKS, categories: CATEGORIES, admin: DEFAULT_ADMIN, fallback: FALLBACK_COVER })`,
  { console },
  { filename: 'books-data.js' }
);

const { books, categories, admin } = data;

test('le catalogue contient au moins 12 livres', () => {
  assert.ok(Array.isArray(books));
  assert.ok(books.length >= 12, `seulement ${books.length} livres`);
});

test('identifiants uniques et valides', () => {
  const ids = new Set();
  books.forEach((book) => {
    assert.match(book.id, /^[A-Za-z0-9_-]{1,64}$/, `identifiant invalide : ${book.id}`);
    assert.equal(ids.has(book.id), false, `identifiant dupliqué : ${book.id}`);
    ids.add(book.id);
  });
});

test('champs obligatoires renseignés', () => {
  books.forEach((book) => {
    assert.ok(book.title && book.title.length <= 255, `titre invalide : ${book.id}`);
    assert.ok(book.author, `auteur manquant : ${book.id}`);
    assert.ok(book.description && book.description.length > 20, `description trop courte : ${book.id}`);
    assert.ok(book.excerpt && book.excerpt.length > 40, `extrait trop court : ${book.id}`);
    assert.ok(['Africaine', 'Européenne', 'Internationale'].includes(book.origin), `origine invalide : ${book.id}`);
  });
});

test('catégories cohérentes avec la liste officielle', () => {
  const allowed = categories.map((category) => category.id).filter((id) => id !== 'all');
  books.forEach((book) => {
    assert.ok(allowed.includes(book.category), `catégorie inconnue (${book.category}) pour ${book.id}`);
    assert.ok(book.categoryName, `nom de catégorie manquant pour ${book.id}`);
  });
});

test('prix en FCFA cohérents', () => {
  books.forEach((book) => {
    if (book.isDigital) {
      assert.ok(Number.isInteger(book.digitalPrice) && book.digitalPrice > 0, `prix numérique invalide : ${book.id}`);
    }
    if (book.isPhysical) {
      assert.ok(Number.isInteger(book.physicalPrice) && book.physicalPrice > 0, `prix papier invalide : ${book.id}`);
      assert.ok(Number.isInteger(book.stockQuantity) && book.stockQuantity >= 0, `stock invalide : ${book.id}`);
    }
  });
});

test('couvre un format numérique reconnu', () => {
  books.filter((book) => book.isDigital).forEach((book) => {
    assert.ok(['PDF', 'EPUB', 'MOBI', 'AUDIO'].includes(book.digitalFormat), `format inconnu : ${book.id}`);
    assert.ok(book.digitalFileName, `nom de fichier manquant : ${book.id}`);
  });
});

test('couvertures locales présentes et sûres', () => {
  books.forEach((book) => {
    assert.match(book.cover, /^(https:\/\/|covers\/[a-z0-9-]+\.svg$)/i, `couverture non autorisée : ${book.id}`);
    if (book.cover.startsWith('covers/')) {
      assert.ok(
        fs.existsSync(path.join(__dirname, '..', book.cover)),
        `fichier de couverture manquant : ${book.cover}`
      );
    }
  });
});

test('aucun mot de passe administrateur dans le code source', () => {
  assert.equal('password' in admin, false, 'DEFAULT_ADMIN ne doit contenir aucun mot de passe');
  assert.equal('hash' in admin, false, 'le hachage ne doit pas être livré avec le code');
  assert.match(admin.email, /^[^@]+@[^@]+\.[a-z]{2,}$/);
  assert.equal(new RegExp(`noel${'4545'}@`, 'i').test(source), false);
});

test('les identifiants produits par l’interface restent sûrs', () => {
  // Un livre ajouté par l'administrateur reçoit un identifiant simple,
  // ce qui permet de l'injecter sans risque dans un attribut HTML.
  books.forEach((book) => {
    assert.equal(/['"<>\s]/.test(book.id), false, `identifiant exploitable : ${book.id}`);
  });
});
