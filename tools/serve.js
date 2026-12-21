#!/usr/bin/env node
/**
 * Serveur statique de développement - MN SERVIC EBOOK
 * Zéro dépendance. Sert le site sur http://0.0.0.0:PORT (défaut 4173).
 *
 *   npm start
 *   PORT=8080 npm start
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.epub': 'application/epub+zip',
  '.mp3': 'audio/mpeg',
  '.xml': 'application/xml; charset=utf-8'
};

const BLOCKED_FILES = new Set([
  '.git', '.env', '.gitignore', 'package-lock.json', 'node_modules'
]);

// Répertoires qui ne font pas partie du site public : ils contiennent le code
// serveur, les e-books téléversés et les données locales.
const BLOCKED_PREFIXES = new Set([
  'backend', 'database', 'tests', 'tools', 'prisma', '.github', 'node_modules'
]);

function isInsideRoot(filePath) {
  const relative = path.relative(ROOT, filePath);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, Object.assign({
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Content-Type-Options': 'nosniff'
  }, headers));
  res.end(body);
}

function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, 'Méthode non autorisée', { Allow: 'GET, HEAD' });
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname);
  } catch (error) {
    return send(res, 400, 'Requête invalide');
  }

  const segments = pathname.split('/').filter(Boolean);
  if (segments.some((segment) => segment.startsWith('.') || BLOCKED_FILES.has(segment))) {
    return send(res, 403, 'Accès refusé');
  }
  if (segments.length && BLOCKED_PREFIXES.has(segments[0].toLowerCase())) {
    return send(res, 403, 'Accès refusé');
  }

  let filePath = path.join(ROOT, pathname);
  if (!isInsideRoot(filePath)) return send(res, 403, 'Accès refusé');

  fs.stat(filePath, (statError, stats) => {
    if (!statError && stats.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      if (fs.existsSync(indexPath)) {
        return serveFile(req, res, indexPath, true);
      }
      return send(res, 404, 'Page introuvable');
    }

    if (statError) {
      const isRouteLike = !path.extname(pathname);
      if (isRouteLike) {
        return serveFile(req, res, path.join(ROOT, 'index.html'), false);
      }
      return send(res, 404, 'Ressource introuvable');
    }

    return serveFile(req, res, filePath, true);
  });
}

function serveFile(req, res, filePath, cacheable) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (error, content) => {
    if (error) return send(res, 404, 'Ressource introuvable');

    const headers = {
      'Content-Type': type,
      'Content-Length': content.length,
      'Cache-Control': cacheable ? 'no-cache' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    };

    // Les service workers ne doivent jamais être servis depuis un cache intermédiaire.
    if (filePath.endsWith('sw.js')) headers['Cache-Control'] = 'no-store';

    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : content);
  });
}

const server = http.createServer(handler);

server.on('clientError', (error, socket) => {
  if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
});

server.listen(PORT, HOST, () => {
  console.log('=========================================================');
  console.log('📚  MN SERVIC EBOOK — serveur de développement');
  console.log(`🌍  http://localhost:${PORT}`);
  console.log(`📂  Racine : ${ROOT}`);
  console.log('⛔  Ctrl+C pour arrêter');
  console.log('=========================================================');
});

function shutdown(signal) {
  console.log(`\n${signal} reçu — arrêt du serveur.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
