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

// Safari pyta o dźwięk kawałkami (Range) i oczekuje odpowiedzi 206 — wycinamy je z całego pliku w cache.
async function ranged(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2]) || res.status !== 200) return res;
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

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
        if (hit) return ranged(req, hit);
        // Pobieramy cały plik (bez nagłówka Range) — tylko pełną odpowiedź 200 da się zapisać.
        const res = await fetch(url.href);
        if (res.status === 200) e.waitUntil(c.put(url.href, res.clone()).catch(() => {}));
        return ranged(req, res);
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
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => (hit ? ranged(req, hit) : fetch(req))));
});
