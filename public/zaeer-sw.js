/*
 * زئير's service worker. Its only job is to make the app installable and to let the phone
 * open it with no signal: a NAVIGATION to /zaeer that fails is answered with the last copy
 * of the app shell. It never answers anything else — not an RSC request (`RSC: 1` /
 * `_rsc=`; handing the App Router an HTML page there hangs it for ever — see CLAUDE.md,
 * tareeq-sw), not audio, not the API.
 */
const SHELL = 'zaeer-shell-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const url = new URL(req.url);
  if (url.pathname !== '/zaeer' || url.searchParams.has('_rsc') || req.headers.get('RSC')) return;
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && !res.redirected) {
        const copy = res.clone();
        // Caching must never decide what the caller receives.
        caches.open(SHELL).then(c => c.put('/zaeer', copy)).catch(() => {});
      }
      return res;
    } catch {
      const cached = await caches.match('/zaeer');
      return cached || Response.error();
    }
  })());
});
