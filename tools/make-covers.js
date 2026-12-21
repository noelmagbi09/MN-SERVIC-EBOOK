#!/usr/bin/env node
/**
 * Génère les couvertures locales des livres (SVG vectoriel).
 *
 * Objectif : des couvertures nettes, homogènes et disponibles hors connexion.
 * Chaque fichier est déterministe : relancer le script ne change rien.
 *
 *   npm run covers
 *
 * Les visuels sont écrits dans `covers/<id>.svg` et référencés par
 * `js/books-data.js`. Une couverture générique `covers/default.svg` sert de
 * repli lorsqu'une image est absente ou invalide.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT, 'covers');

const WIDTH = 600;
const HEIGHT = 880;

/** Palette par catégorie : fond dégradé, accent et halo. */
const SUBTITLES = {
  africaine: 'Littérature & essais',
  europeenne: 'Littérature & essais',
  bd: 'Album illustré',
  'dev-perso': 'Ouvrage de référence',
  sante: 'Guide pratique',
  cuisine: 'Recettes & savoir-faire',
  spiritualite: 'Méditation & foi',
  dictionnaire: 'Ouvrage de référence',
  default: 'Édition officielle'
};

const PALETTES = {
  africaine: { from: '#065f46', to: '#022c22', accent: '#fbbf24', label: 'LITTÉRATURE AFRICAINE' },
  europeenne: { from: '#312e81', to: '#0f172a', accent: '#fbbf24', label: 'LITTÉRATURE EUROPÉENNE' },
  bd: { from: '#9a3412', to: '#431407', accent: '#fde68a', label: 'BD & JEUNESSE' },
  'dev-perso': { from: '#0f766e', to: '#042f2e', accent: '#5eead4', label: 'FORMATION & ENTREPRENEURIAT' },
  sante: { from: '#9d174d', to: '#4c0519', accent: '#fbcfe8', label: 'SANTÉ & BIEN-ÊTRE' },
  cuisine: { from: '#c2410c', to: '#431407', accent: '#fed7aa', label: 'CUISINE & SAVEURS' },
  spiritualite: { from: '#5b21b6', to: '#2e1065', accent: '#ddd6fe', label: 'SPIRITUALITÉ & FOI' },
  dictionnaire: { from: '#334155', to: '#0f172a', accent: '#cbd5e1', label: 'DICTIONNAIRES & RÉFÉRENCE' },
  default: { from: '#0f766e', to: '#0f172a', accent: '#fbbf24', label: 'MN SERVIC EBOOK' }
};

function escapeXml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Découpe un texte en lignes d'une largeur approximative (en pixels). */
function wrapText(text, maxWidth, fontSize, factor = 0.52) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  const widthOf = (value) => value.length * fontSize * factor;

  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (widthOf(candidate) <= maxWidth || !current) {
      current = candidate;
      return;
    }
    lines.push(current);
    current = word;
  });
  if (current) lines.push(current);
  return lines;
}

function fitText(text, maxWidth, fontSize, factor, minSize = 12) {
  let size = fontSize;
  while (size > minSize && text.length * size * factor > maxWidth) size -= 0.5;
  return size;
}

/** Titre : adapte la taille et renvoie aussi la position de fin de bloc. */
function titleBlock(title, maxLines = 5) {
  let fontSize = title.length > 58 ? 32 : title.length > 40 ? 38 : title.length > 26 ? 44 : 50;
  let lines = wrapText(title, 430, fontSize, 0.54);

  while (lines.length > maxLines && fontSize > 26) {
    fontSize -= 2;
    lines = wrapText(title, 430, fontSize, 0.54);
  }

  const lineHeight = fontSize * 1.16;
  const startY = 336 - ((lines.length - 1) * lineHeight) / 2;
  const lastBaseline = startY + (lines.length - 1) * lineHeight;

  const markup = lines.map((line, index) => (
    `<text x="76" y="${(startY + index * lineHeight).toFixed(1)}"` +
    ` font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}"` +
    ` font-weight="700" fill="#ffffff" letter-spacing="-0.4">${escapeXml(line)}</text>`
  )).join('\n    ');

  return { markup, lastBaseline, fontSize };
}

/** Auteur : réduit la taille, puis coupe sur « & » si nécessaire. */
function authorBlock(author) {
  const text = String(author).toUpperCase();
  const factor = 0.62;
  if (text.length * 19 * factor <= 430) {
    return { markup: `<text x="76" y="0" font-family="'Helvetica Neue', Arial, sans-serif" font-size="19" font-weight="600" letter-spacing="1.4" fill="#ffffff" fill-opacity="0.92">${escapeXml(text)}</text>`, lines: 1 };
  }

  const parts = text.split(/\s*&\s*/);
  if (parts.length === 2) {
    const size = Math.min(
      fitText(parts[0], 430, 18, factor, 13),
      fitText(parts[1], 430, 18, factor, 13)
    );
    return {
      markup: parts.map((part, index) => (
        `<text x="76" y="${index === 0 ? 0 : 30}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="${size}" font-weight="600" letter-spacing="1.2" fill="#ffffff" fill-opacity="0.92">${escapeXml(part)}</text>`
      )).join('\n    '),
      lines: 2
    };
  }

  const size = fitText(text, 430, 19, factor, 13);
  return { markup: `<text x="76" y="0" font-family="'Helvetica Neue', Arial, sans-serif" font-size="${size}" font-weight="600" letter-spacing="1.2" fill="#ffffff" fill-opacity="0.92">${escapeXml(text)}</text>`, lines: 1 };
}

function buildCover({ title, author, category, label, subtitle }) {
  const palette = PALETTES[category] || PALETTES.default;
  const categoryLabel = escapeXml(label || palette.label);
  const tagline = escapeXml(subtitle || SUBTITLES[category] || SUBTITLES.default);

  const titlePart = titleBlock(title);
  const ruleY = Math.min(titlePart.lastBaseline + 48, 560);
  const authorPart = authorBlock(author);
  const authorY = ruleY + 46;
  const subtitleY = authorY + (authorPart.lines === 2 ? 58 : 36);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="Couverture : ${escapeXml(title)}">
  <title>${escapeXml(title)} — ${escapeXml(author)}</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.from}" />
      <stop offset="100%" stop-color="${palette.to}" />
    </linearGradient>
    <linearGradient id="spine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.55" />
      <stop offset="60%" stop-color="#ffffff" stop-opacity="0.10" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.25" />
    </linearGradient>
    <radialGradient id="glow" cx="78%" cy="12%" r="70%">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.32" />
      <stop offset="100%" stop-color="${palette.accent}" stop-opacity="0" />
    </radialGradient>
    <pattern id="lines" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="18" stroke="#ffffff" stroke-opacity="0.05" stroke-width="1" />
    </pattern>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)" />
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#lines)" />
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)" />

  <circle cx="${WIDTH - 40}" cy="120" r="190" fill="none" stroke="${palette.accent}" stroke-opacity="0.16" stroke-width="1.5" />
  <circle cx="${WIDTH - 40}" cy="120" r="120" fill="none" stroke="${palette.accent}" stroke-opacity="0.12" stroke-width="1.5" />
  <path d="M0 700 C 160 640, 300 760, ${WIDTH} 690 L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z" fill="#000000" fill-opacity="0.22" />

  <!-- tranche du livre -->
  <rect x="0" y="0" width="26" height="${HEIGHT}" fill="url(#spine)" />
  <line x1="26" y1="0" x2="26" y2="${HEIGHT}" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1" />

  <!-- cadre intérieur -->
  <rect x="26" y="0" width="${WIDTH - 26}" height="${HEIGHT}" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="2" />

  <!-- marque éditoriale -->
  <g transform="translate(76, 96)">
    <rect width="34" height="34" rx="8" fill="${palette.accent}" fill-opacity="0.18" stroke="${palette.accent}" stroke-opacity="0.55" />
    <text x="17" y="23" text-anchor="middle" font-family="Georgia, serif" font-size="15" font-weight="700" fill="${palette.accent}">MN</text>
  </g>
  <text x="122" y="108" font-family="'Helvetica Neue', Arial, sans-serif" font-size="12" letter-spacing="3.4" fill="#ffffff" fill-opacity="0.72">MN SERVIC EBOOK</text>
  <text x="122" y="130" font-family="'Helvetica Neue', Arial, sans-serif" font-size="10.5" letter-spacing="2.6" fill="${palette.accent}">${categoryLabel}</text>

  <!-- titre -->
  ${titlePart.markup}

  <!-- filet doré -->
  <rect x="76" y="${ruleY}" width="74" height="4" rx="2" fill="${palette.accent}" />

  <!-- auteur -->
  <g transform="translate(0, ${authorY})">
    ${authorPart.markup}
  </g>

  <!-- accroche -->
  <text x="76" y="${subtitleY}" font-family="'Helvetica Neue', Arial, sans-serif" font-size="14" fill="#ffffff" fill-opacity="0.62">${tagline} · Côte d’Ivoire</text>

  <!-- filigrane latéral -->
  <text transform="translate(${WIDTH - 22}, 470) rotate(-90)" text-anchor="middle"
    font-family="'Helvetica Neue', Arial, sans-serif" font-size="11" letter-spacing="4.5"
    fill="#ffffff" fill-opacity="0.22">MN SERVIC EBOOK · LIBRAIRIE HYBRIDE</text>

  <!-- pied de couverture -->
  <rect x="76" y="792" width="180" height="2" fill="#ffffff" fill-opacity="0.28" />
  <text x="76" y="824" font-family="'Helvetica Neue', Arial, sans-serif" font-size="11" letter-spacing="2.2" fill="#ffffff" fill-opacity="0.6">LIBRAIRIE HYBRIDE · ABIDJAN</text>
  <text x="${WIDTH - 76}" y="824" text-anchor="end" font-family="Georgia, serif" font-size="13" fill="${palette.accent}">2026</text>
</svg>
`;
}

function loadBooks() {
  const source = fs.readFileSync(path.join(ROOT, 'js', 'books-data.js'), 'utf8');
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(`${source}\n;globalThis.__books = INITIAL_BOOKS; globalThis.__categories = CATEGORIES;`, sandbox);
  return { books: sandbox.__books || [], categories: sandbox.__categories || [] };
}

function main() {
  const { books, categories } = loadBooks();
  if (!Array.isArray(books) || !books.length) {
    throw new Error('Aucun livre trouvé dans js/books-data.js');
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));

  books.forEach((book) => {
    const svg = buildCover({
      title: book.title,
      author: book.author,
      category: book.category,
      label: book.categoryName || categoryNames.get(book.category)
    });
    const file = path.join(OUTPUT_DIR, `${book.id}.svg`);
    fs.writeFileSync(file, svg, 'utf8');
  });

  // Couverture de repli
  fs.writeFileSync(path.join(OUTPUT_DIR, 'default.svg'), buildCover({
    title: 'MN SERVIC EBOOK',
    author: 'Noel Magbi',
    category: 'default',
    label: 'LIBRAIRIE HYBRIDE',
    subtitle: 'E-books & livres papier'
  }), 'utf8');

  console.log(`✅ ${books.length + 1} couvertures générées dans covers/`);
}

if (require.main === module) {
  main();
}

module.exports = { buildCover, wrapText, escapeXml, PALETTES };
