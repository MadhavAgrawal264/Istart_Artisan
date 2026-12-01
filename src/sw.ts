/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

const CACHE_NAME = 'artisan-offline-v3';
const PRECACHE_ENTRIES = self.__WB_MANIFEST;

self.addEventListener('install', (event) => {
  const urls = PRECACHE_ENTRIES.map((entry) => entry.url);
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urls)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation fallback to cached app shell so deep SPA routes work offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          const indexUrl = new URL('index.html', self.registration.scope).href;
          return (await caches.match(indexUrl)) || Response.error();
        })
    );
    return;
  }

  // Cache-first for app assets & demo-craftsman.json with background revalidation
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);

      return cached || (networkFetch as Promise<Response>);
    })
  );
});
