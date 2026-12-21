'use strict';

/**
 * Garde-fous d'adaptation multi-écrans (téléphone / tablette / ordinateur).
 * Ces tests vérifient les règles structurantes de la feuille de styles et du
 * balisage : ils échouent si une future modification casse la mise en page
 * mobile (barre de navigation, cibles tactiles, tableaux, modales, zoom iOS).
 *
 *   node --test tests/responsive.test.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const CSS = fs.readFileSync(path.join(ROOT, 'css', 'styles.css'), 'utf8');
const ADMIN = fs.readFileSync(path.join(ROOT, 'js', 'admin.js'), 'utf8');

test('viewport : largeur de l’appareil, encoches autorisées, zoom conservé', () => {
  const meta = HTML.match(/<meta name="viewport" content="([^"]+)"/);
  assert.ok(meta, 'balise viewport présente');
  assert.match(meta[1], /width=device-width/);
  assert.match(meta[1], /initial-scale=1/);
  assert.match(meta[1], /viewport-fit=cover/, 'safe-area disponible sur iPhone');
  assert.doesNotMatch(meta[1], /user-scalable=no|maximum-scale=1/, 'le zoom utilisateur reste possible');
});

test('navigation : barre basse jusqu’à 1023 px, en-tête complet au-delà', () => {
  assert.match(HTML, /id="mobile-bottom-nav"[^>]*class="lg:hidden/, 'barre basse visible sur téléphone et tablette');
  assert.match(HTML, /class="header-mobile-search lg:hidden/, 'recherche pleine largeur sur téléphone et tablette');
  assert.match(HTML, /hidden lg:flex flex-1 max-w-md/, 'recherche intégrée à l’en-tête sur ordinateur');
  assert.match(CSS, /@media \(min-width: 1024px\)\s*\{[^}]*body\s*\{\s*padding-bottom: 0/s, 'espace réservé libéré sur ordinateur');
});

test('cibles tactiles : au moins 44 px là où l’on touche', () => {
  assert.match(CSS, /--touch-target: 44px/);
  assert.match(CSS, /@media \(pointer: coarse\)/);
  assert.match(CSS, /\.mobile-nav-btn[^}]*min-height: 46px/s);
  assert.match(CSS, /#header-cart-btn,[\s\S]{0,120}min-height: var\(--touch-target\)/);
  assert.match(CSS, /\.admin-btn,[\s\S]{0,120}min-height: var\(--touch-target\)/);
});

test('champs de formulaire : 16 px minimum sous 1024 px (pas de zoom iOS)', () => {
  assert.match(CSS, /@media \(max-width: 1023px\)/);
  assert.match(CSS, /input:not\(\[type="checkbox"\]\)[\s\S]{0,220}font-size: 16px/);
  assert.match(CSS, /select,\s*textarea\s*\{\s*font-size: 16px/s);
});

test('modales : feuilles plein écran sur téléphone et hauteur dynamique', () => {
  assert.match(CSS, /@media \(max-width: 639px\)/);
  assert.match(CSS, /#book-detail-modal > div[\s\S]{0,400}max-height: calc\(100dvh - 1rem\)/);
  assert.match(CSS, /#reader-modal > div\s*\{\s*height: 94dvh/s);
  assert.match(CSS, /padding-bottom: var\(--safe-bottom\)/);
});

test('tableaux du back-office : cartes étiquetées sur téléphone', () => {
  assert.match(CSS, /@media \(max-width: 760px\)/);
  assert.match(CSS, /\.admin-table tbody td::before\s*\{\s*content: attr\(data-label\)/s);
  const labels = ADMIN.match(/data-label="/g) || [];
  assert.ok(labels.length >= 18, `libellés de colonnes présents (${labels.length}/18)`);
  assert.match(ADMIN, /data-label="Actions"/);
  assert.match(ADMIN, /data-label="Stock"/);
  assert.match(ADMIN, /data-label="Client"/);
});

test('barre de navigation basse et bouton WhatsApp protégés par les safe-area', () => {
  assert.match(CSS, /#mobile-bottom-nav\s*\{\s*padding-bottom: calc\(0\.4rem \+ var\(--safe-bottom\)\)/s);
  assert.match(CSS, /#whatsapp-floating-btn\s*\{\s*bottom: calc\(5\.1rem \+ var\(--safe-bottom\)\)/s);
  assert.match(CSS, /#cart-drawer-footer\s*\{\s*padding-bottom: calc\(1\.25rem \+ var\(--safe-bottom\)\)/s);
});

test('grilles : catalogue et bannière s’adaptent du téléphone au grand écran', () => {
  assert.match(CSS, /\.books-grid\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/s, 'une colonne par défaut');
  assert.match(CSS, /@media \(min-width: 560px\)[\s\S]{0,160}repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(CSS, /@media \(min-width: 900px\)[\s\S]{0,160}repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(CSS, /@media \(min-width: 1180px\)[\s\S]{0,160}repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(CSS, /@media \(min-width: 860px\)[\s\S]{0,200}\.hero-inner/);
  assert.match(HTML, /grid-cols-1 sm:grid-cols-2 lg:grid-cols-4/, 'pied de page lisible sur tablette');
});

test('aucun débordement horizontal volontairement masqué sans garde-fou', () => {
  assert.match(CSS, /body\s*\{[^}]*overflow-x: hidden/s);
  assert.match(CSS, /img,\s*svg,\s*video,\s*canvas,\s*iframe\s*\{\s*max-width: 100%/s);
  assert.doesNotMatch(CSS, /position:\s*fixed;\s*width:\s*[3-9]\d{2,}px/, 'pas de largeur fixe supérieure à la largeur d’un téléphone');
});
