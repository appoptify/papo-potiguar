/* Papo Potiguar — service worker (generowany przy buildzie z src/sw-template.js) */
const VERSION = '__VERSION__';
const APP_CACHE = 'papo-app-' + VERSION;
const AUDIO_CACHE = 'papo-audio-v1';
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('papo-app-') && k !== APP_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Nagrania: cache leniwy (przy pierwszym odtworzeniu), potem z cache.
  if (url.pathname.includes('/audio/')) {
    e.respondWith(
      caches.open(AUDIO_CACHE).then(async (c) => {
        const hit = await c.match(req, { ignoreSearch: true, ignoreVary: true });
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok && res.status === 200) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // Strona i dane: najpierw sieć (świeże), offline z cache.
  if (req.mode === 'navigate' || url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(APP_CACHE).then((c) => c.put(req.mode === 'navigate' ? './' : req, copy)); }
          return res;
        })
        .catch(async () => (await caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true, ignoreVary: true })) || caches.match('./'))
    );
    return;
  }

  // Reszta (pliki z hashem, ikony): najpierw cache.
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req)));
});
