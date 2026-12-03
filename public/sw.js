const CACHE_PREFIX = 'obelisk-one-';
const CACHE_VERSION = 'f0e8cca32ac5b67c';
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
const HOME = '/';
const LANGUAGE_HOMES = [HOME, '/en/', '/de/'];
const MANIFESTS = LANGUAGE_HOMES.map((home) => `${home}manifest.webmanifest`);
const OFFLINE_FILES = [
  ...LANGUAGE_HOMES,
  ...MANIFESTS,
  '/privacy/',
  '/en/privacy/',
  '/datenschutz/',
  '/assets/js/boot.js?v=82cb13b04f71',
  '/assets/css/style.css?v=41d6f8f45482',
  '/assets/js/app.js?v=2415534bbf29',
  '/assets/icons/favicon.svg',
  '/assets/icons/apple-touch-icon.png',
  '/assets/icons/icon-192.png',
  '/assets/icons/icon-512.png',
  '/assets/icons/icon-maskable-512.png',
  '/assets/fonts/forum-cyrillic-400.woff2',
  '/assets/fonts/forum-latin-400.woff2',
  '/assets/fonts/golos-text-cyrillic-400.woff2',
  '/assets/fonts/golos-text-latin-400.woff2',
  '/assets/fonts/golos-text-cyrillic-500.woff2',
  '/assets/fonts/golos-text-latin-500.woff2',
  '/assets/fonts/golos-text-cyrillic-600.woff2',
  '/assets/fonts/golos-text-latin-600.woff2',
  '/assets/fonts/ibm-plex-mono-cyrillic-400.woff2',
  '/assets/fonts/ibm-plex-mono-latin-400.woff2',
  '/assets/fonts/ibm-plex-mono-cyrillic-500.woff2',
  '/assets/fonts/ibm-plex-mono-latin-500.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(OFFLINE_FILES.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function fetchAndCache(request, cache, options) {
  const response = await fetch(request, options);
  if (response.ok && response.type === 'basic') {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

function localizedHome(pathname) {
  const [, language] = pathname.split('/');
  const candidate = `/${language}/`;
  return LANGUAGE_HOMES.includes(candidate) ? candidate : null;
}

function offlineHome(request) {
  const { pathname } = new URL(request.url);
  if (pathname === HOME || pathname === '/index.html') return HOME;
  const destination = localizedHome(pathname);
  if (destination) return destination;
  if (request.referrer.startsWith(`${self.location.origin}/`)) {
    return localizedHome(new URL(request.referrer).pathname) ?? HOME;
  }
  return HOME;
}

async function serveNavigation(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    return await fetchAndCache(request, cache, { cache: 'no-cache' });
  } catch {
    return await cache.match(request)
      || await cache.match(offlineHome(request))
      || await cache.match(HOME)
      || Response.error();
  }
}

async function serveAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  return await cache.match(request) || fetchAndCache(request, cache);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(serveNavigation(request));
  } else if (url.pathname.startsWith('/assets/') || MANIFESTS.includes(url.pathname)) {
    event.respondWith(serveAsset(request));
  }
});
