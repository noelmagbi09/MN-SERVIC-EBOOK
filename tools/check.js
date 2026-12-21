#!/usr/bin/env node
/**
 * Contrôle qualité du dépôt - MN SERVIC EBOOK
 * Zéro dépendance : vérifie la syntaxe JS, la validité des JSON, la présence
 * des ressources locales référencées et l'absence de secrets versionnés.
 *
 *   npm run lint
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const IGNORED_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'out', 'coverage',
  'backend/uploads', 'backend/data', 'icons'
]);

const errors = [];
const warnings = [];
const checked = { js: 0, json: 0, assets: 0, covers: 0 };

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function walk(dir, files = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  entries.forEach((entry) => {
    const absolute = path.join(dir, entry.name);
    const relative = path.relative(ROOT, absolute);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(relative) || IGNORED_DIRS.has(entry.name)) return;
      if (entry.name.startsWith('.') && entry.name !== '.github') return;
      walk(absolute, files);
    } else {
      files.push(absolute);
    }
  });
  return files;
}

function checkJs(file) {
  const source = fs.readFileSync(file, 'utf8');
  const relative = path.relative(ROOT, file);
  try {
    // Vérifie uniquement la syntaxe, sans exécuter le code.
    new vm.Script(source, { filename: relative });
    checked.js += 1;
  } catch (error) {
    fail(`[JS] ${relative} : ${error.message}`);
  }

  const debuggerPattern = new RegExp(`\\bdebug${'ger'}\\b`);
  if (debuggerPattern.test(source)) {
    warn(`[JS] ${relative} contient une instruction de débogage.`);
  }
  if (/console\.log\(/.test(source) && ['js/admin.js', 'js/app.js', 'js/checkout.js', 'js/reader.js'].includes(relative)) {
    warn(`[JS] ${relative} contient des console.log de debug.`);
  }
}

function checkJson(file) {
  const relative = path.relative(ROOT, file);
  try {
    JSON.parse(fs.readFileSync(file, 'utf8'));
    checked.json += 1;
  } catch (error) {
    fail(`[JSON] ${relative} invalide : ${error.message}`);
  }
}

function checkManifest() {
  const manifestPath = path.join(ROOT, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    fail('[PWA] manifest.json est absent.');
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  ['name', 'short_name', 'start_url', 'display', 'icons'].forEach((key) => {
    if (!manifest[key]) fail(`[PWA] manifest.json : propriété "${key}" manquante.`);
  });
  (manifest.icons || []).forEach((icon) => {
    const src = String(icon.src || '');
    if (/^https?:/i.test(src)) {
      fail(`[PWA] L'icône "${src}" doit être hébergée localement (hors-ligne).`);
      return;
    }
    const iconPath = path.join(ROOT, src.replace(/^\.?\//, ''));
    if (!fs.existsSync(iconPath)) fail(`[PWA] Icône introuvable : ${src}`);
  });
  const has192 = (manifest.icons || []).some((icon) => String(icon.sizes).includes('192'));
  const has512 = (manifest.icons || []).some((icon) => String(icon.sizes).includes('512'));
  if (!has192 || !has512) fail('[PWA] manifest.json doit déclarer des icônes 192x192 et 512x512.');
}

function checkHtmlAssets() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const references = [];
  const regex = /(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    references.push(match[1]);
  }

  references.forEach((reference) => {
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/i.test(reference)) return;
    if (reference.startsWith('//')) return;
    const clean = reference.split('?')[0].split('#')[0];
    if (!clean) return;
    const assetPath = path.join(ROOT, clean.replace(/^\.?\//, ''));
    checked.assets += 1;
    if (!fs.existsSync(assetPath)) {
      fail(`[HTML] Ressource locale introuvable : ${reference}`);
    }
  });

  if (/user-scalable\s*=\s*no/i.test(html)) {
    fail('[A11Y] index.html interdit le zoom utilisateur (maximum-scale / user-scalable=no).');
  }
  if (!/<html[^>]+lang=/i.test(html)) {
    fail('[A11Y] index.html doit déclarer la langue (attribut lang).');
  }
  if (!/<main[\s>]/i.test(html)) {
    warn('[A11Y] index.html ne contient pas de repère <main>.');
  }
}

function checkServiceWorkerAssets() {
  const swPath = path.join(ROOT, 'sw.js');
  if (!fs.existsSync(swPath)) {
    fail('[PWA] sw.js est absent.');
    return;
  }
  const source = fs.readFileSync(swPath, 'utf8');
  const blockMatch = /PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/.exec(source);
  if (!blockMatch) return;
  const entries = blockMatch[1].match(/['"][^'"]+['"]/g) || [];
  entries.forEach((entry) => {
    const clean = entry.slice(1, -1).replace(/^\.?\//, '');
    if (!clean) return;
    if (!fs.existsSync(path.join(ROOT, clean))) {
      fail(`[PWA] sw.js met en cache un fichier inexistant : ${entry}`);
    }
  });
}

function checkCovers() {
  const source = path.join(ROOT, 'js', 'books-data.js');
  if (!fs.existsSync(source)) return;
  const content = fs.readFileSync(source, 'utf8');
  const references = content.match(/covers\/[A-Za-z0-9._-]+/g) || [];
  const unique = Array.from(new Set(references));
  unique.forEach((reference) => {
    checked.covers += 1;
    if (!fs.existsSync(path.join(ROOT, reference))) {
      fail(`[COUVERTURE] Image locale introuvable : ${reference} (lancez « npm run covers »).`);
    }
  });
}

function checkSecrets(files) {
  const secretPatterns = [
    { name: 'mot de passe en clair dans le code', regex: /password\s*:\s*["'][^"']{6,}["']/i },
    { name: 'clé AWS', regex: /AKIA[0-9A-Z]{16}/ },
    { name: 'clé privée', regex: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/ },
    { name: 'secret JWT en dur', regex: /JWT_SECRET\s*=\s*["']?[A-Za-z0-9_\-!@#$%^&*]{16,}/ }
  ];

  files.forEach((file) => {
    const relative = path.relative(ROOT, file);
    if (relative.includes('node_modules')) return;
    if (/\.(png|jpg|jpeg|webp|gif|ico|woff2?|pdf|mp3|zip)$/i.test(relative)) return;

    const source = fs.readFileSync(file, 'utf8');
    secretPatterns.forEach(({ name, regex }) => {
      if (!regex.test(source)) return;
      // .env.example contient volontairement des valeurs fictives.
      if (relative === 'backend/.env.example') return;
      if (relative === 'tools/check.js') return;
      if (/(^|\/)tests\//.test(relative)) return;
      fail(`[SECRET] ${relative} : ${name} détecté(e).`);
    });

    if (relative === 'tools/check.js' || /(^|\/)tests\//.test(relative)) return;
    if (new RegExp(`${'noel'}4545@`, 'i').test(source)) {
      fail(`[SECRET] ${relative} contient le mot de passe administrateur historique.`);
    }
  });

  const envPath = path.join(ROOT, 'backend/.env');
  if (fs.existsSync(envPath)) {
    warn('[SECRET] backend/.env est présent localement : vérifiez qu\'il est ignoré par Git.');
  }
}

function checkGitignore() {
  const gitignorePath = path.join(ROOT, '.gitignore');
  if (!fs.existsSync(gitignorePath)) {
    fail('[GIT] .gitignore est absent.');
    return;
  }
  const content = fs.readFileSync(gitignorePath, 'utf8');
  ['node_modules', '.env', 'backend/uploads'].forEach((entry) => {
    if (!content.includes(entry)) fail(`[GIT] .gitignore devrait ignorer "${entry}".`);
  });
}

function main() {
  const files = walk(ROOT);

  files.filter((file) => file.endsWith('.js')).forEach(checkJs);
  files.filter((file) => file.endsWith('.json')).forEach(checkJson);

  checkManifest();
  checkHtmlAssets();
  checkServiceWorkerAssets();
  checkCovers();
  checkSecrets(files);
  checkGitignore();

  console.log('---------------------------------------------------------');
  console.log(`Fichiers JS analysés    : ${checked.js}`);
  console.log(`Fichiers JSON validés   : ${checked.json}`);
  console.log(`Ressources HTML locales : ${checked.assets}`);
  console.log(`Couvertures vérifiées   : ${checked.covers}`);
  console.log('---------------------------------------------------------');

  if (warnings.length) {
    console.log(`⚠️  ${warnings.length} avertissement(s) :`);
    warnings.forEach((message) => console.log(`   - ${message}`));
  }

  if (errors.length) {
    console.log(`❌ ${errors.length} erreur(s) :`);
    errors.forEach((message) => console.log(`   - ${message}`));
    process.exit(1);
  }

  console.log('✅ Contrôles réussis.');
}

main();
