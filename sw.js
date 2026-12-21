/* ==============================================================================
   SERVICE WORKER - MN SERVIC EBOOK
   Stratégies :
   - Navigations : réseau d'abord, puis cache, puis page hors-ligne
   - Ressources locales : stale-while-revalidate (rapide + mise à jour)
   - CDN connus (Tailwind, Lucide, polices, images) : cache d'abord
   - Appels API et requêtes non-GET : jamais mis en cache
   ============================================================================== */

const CACHE_VERSION = 'mn-servic-ebook-v4';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const PRECACHE_URLS = [
  './',
  './index.html',
  './offline.html',
  './css/styles.css',
  './js/core/utils.js',
  './js/core/security.js',
  './js/core/sales.js',
  './js/core/ebook-store.js',
  './js/ui.js',
  './js/books-data.js',
  './js/reader.js',
  './js/checkout.js',
  './js/admin.js',
  './js/app.js',
  './manifest.json',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon-180.png',
  './covers/default.svg',
  './covers/mne-bk-001.svg',
  './covers/mne-bk-002.svg',
  './covers/mne-bk-003.svg',
  './covers/mne-bk-004.svg',
  './covers/mne-bk-005.svg',
  './covers/mne-bk-006.svg',
  './covers/mne-bk-007.svg',
  './covers/mne-bk-008.svg',
  './covers/mne-bk-009.svg',
  './covers/mne-bk-010.svg',
  './covers/mne-bk-011.svg',
  './covers/mne-bk-012.svg',
];

const CDN_HOSTS = [
  'cdn.tailwindcss.com',
  'unpkg.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'images.unsplash.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(STATIC_CACHE);
    await Promise.all(PRECACHE_URLS.map(async (url) => {
      try {
        await cache.add(new Request(url, { cache: 'reload' }));
      } catch (error) {
        console.warn('[SW] Ressource non mise en cache :', url);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => !key.startsWith(CACHE_VERSION))
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isCdnRequest(url) {
  return CDN_HOSTS.includes(url.hostname);
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  return cached || (await network) || Response.error();
}

async function navigationResponse(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(STATIC_CACHE);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const offline = await cache.match('./offline.html');
    if (offline) return offline;
    return new Response(
      '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Hors ligne</title><body style="font-family:system-ui;padding:2rem"><h1>Vous êtes hors ligne</h1><p>Reconnectez-vous à Internet pour accéder à MN SERVIC EBOOK.</p></body></html>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.pathname.endsWith('/sw.js')) return;
  if (url.pathname.startsWith('/api/') || url.pathname.includes('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigationResponse(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (isCdnRequest(url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
  // Les autres domaines ne sont pas interceptés.
});
