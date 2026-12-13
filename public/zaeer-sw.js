/*
 * زئير's service worker (scope /zaeer). It makes the app installable and lets it run with
 * NO signal:
 *
 *  1. A NAVIGATION to /zaeer: network first, the last good copy of the page when offline.
 *  2. /_next/static/* (hashed, immutable): cache first — without the JS the cached page
 *     cannot start offline.
 *  3. Covers (/api/media/thumb, /zaeer/*.png|webp): served from cache, refreshed in background.
 *  4. Saved audio: /api/media/<id>/stream is answered from the `zaeer-audio` cache when the
 *     app saved that track, INCLUDING Range requests (an <audio> element asks for ranges,
 *     and a cached 200 handed to a range request will not seek). The page saves tracks
 *     itself (ZaeerApp → saveTrack); this worker only reads them.
 *
 * It never answers an RSC request (`RSC: 1` / `_rsc=`): handing the App Router an HTML
 * document there hangs it for ever (see CLAUDE.md, tareeq-sw). Nothing else is touched.
 */
const SHELL = 'zaeer-shell-v2';
const STATIC = 'zaeer-static-v1';
const IMG = 'zaeer-img-v1';
const AUDIO = 'zaeer-audio-v1';
const KEEP = [SHELL, STATIC, IMG, AUDIO];
// Every deploy brings new hashed chunks and every cover is a new URL: without a cap these
// two caches grow for ever. Keys come back in insertion order, so the oldest go first.
const CAP = { [STATIC]: 250, [IMG]: 300 };
async function trim(name) {
  const max = CAP[name]; if (!max) return;
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

// The page itself is kept at INSTALL, not only when a later launch passes through here: the
// first launch is never controlled by the worker (it is the one that registers it), so a
// listener who opened the app once and then lost signal used to get the browser's own
// "no internet" page.
self.addEventListener('install', e => e.waitUntil((async () => {
  try {
    const res = await fetch('/zaeer', { credentials: 'include' });
    if (res.ok && !res.redirected) await (await caches.open(SHELL)).put('/zaeer', res);
  } catch { /* offline at install: the next launch keeps it */ }
  await self.skipWaiting();
})()));

// The page tells the worker which scripts and styles it loaded before the worker took
// control — those are exactly the files the cached page needs to start with no signal.
self.addEventListener('message', e => {
  const d = e.data;
  if (!d || d.type !== 'warm' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(STATIC);
    for (const u of d.urls.slice(0, 200)) {
      try {
        const url = new URL(u, self.location.origin);
        if (url.origin !== self.location.origin || !url.pathname.startsWith('/_next/static/')) continue;
        if (await cache.match(url.href)) continue;
        const res = await fetch(url.href);
        if (res.ok) await cache.put(url.href, res);
      } catch { /* one file missing must not stop the rest */ }
    }
    await trim(STATIC);
  })());
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('zaeer-') && !KEEP.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

const STREAM = /^\/api\/media\/(\d+)\/stream$/;

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('_rsc') || req.headers.get('RSC')) return;

  if (req.mode === 'navigate') {
    if (url.pathname !== '/zaeer') return;
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(SHELL).then(c => c.put('/zaeer', copy)).catch(() => {}); }
        return res;
      } catch {
        return (await caches.match('/zaeer', { cacheName: SHELL })) || Response.error();
      }
    })());
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(STATIC, req));
    return;
  }
  if (url.pathname === '/api/media/thumb' || (url.pathname.startsWith('/zaeer/') && /\.(png|webp)$/.test(url.pathname))) {
    event.respondWith(staleWhileRevalidate(IMG, req));
    return;
  }
  if (STREAM.test(url.pathname)) {
    event.respondWith((async () => (await fromAudioCache(req, url.pathname)) || fetch(req))());
  }
});

async function cacheFirst(name, req) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && !res.redirected) cache.put(req, res.clone()).then(() => trim(name)).catch(() => {});
  return res;
}

async function staleWhileRevalidate(name, req) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const net = fetch(req).then(res => { if (res.ok && !res.redirected) cache.put(req, res.clone()).then(() => trim(name)).catch(() => {}); return res; });
  if (hit) { net.catch(() => {}); return hit; }
  return net;
}

/** A saved track, sliced to the requested range. */
async function fromAudioCache(req, key) {
  const cache = await caches.open(AUDIO);
  const hit = await cache.match(key);
  if (!hit) return null;
  const range = req.headers.get('range');
  const type = hit.headers.get('content-type') || 'audio/mpeg';
  const blob = await hit.blob();
  const size = blob.size;
  if (!range) {
    return new Response(blob, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
  }
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = m && m[1] ? Number(m[1]) : (m && m[2] ? size - Number(m[2]) : 0);
  let end = m && m[1] && m[2] ? Number(m[2]) : size - 1;
  start = Math.max(0, start); end = Math.min(size - 1, end);
  if (start > end || start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}
