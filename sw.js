/* GYMVERSE service worker — offline after first load */
const CACHE = 'gymverse-motion-v7';
let IS_UPDATE = false;
const ASSETS = [
  './', './index.html', './css/app.v7.css', './css/app.css',
  './js/app.v7.js', './js/app.js', './js/rig.js', './js/exercises.js', './js/plan.js',
  './manifest.webmanifest', './assets/logo.png', './media/exercises/lat_pulldown.mp4', './media/exercises/back_squat.mp4', './media/exercises/dead_bug.mp4',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    IS_UPDATE = (await caches.keys()).some(k => k !== CACHE);
    const c = await caches.open(CACHE);
    await Promise.all(ASSETS.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
    if (!IS_UPDATE) return;
    const wins = await self.clients.matchAll({ type: 'window' });
    for (const w of wins) {
      try { if (typeof w.navigate === 'function') { await w.navigate(w.url); continue; } } catch (err) {}
      try { w.postMessage('gv-reload'); } catch (err) {}
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match('./index.html') || await c.match('./');
      try {
        const net = await fetch(req, { cache: 'no-store' });
        if (net && net.ok) c.put('./index.html', net.clone());
        return net;
      } catch (err) {
        return hit || new Response('<h1>GYMVERSE</h1><p>افتح التطبيق مرة واحدة وأنت متصل بالنت.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) {
      const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range') || '');
      if (!r || !new URL(req.url).pathname.endsWith('.mp4')) return hit;
      const source = await hit.arrayBuffer(), lo = Number(r[1]), hi = Math.min(r[2] ? Number(r[2]) : source.byteLength - 1, source.byteLength - 1);
      if (lo > hi) return new Response(null, {status:416, headers:{'Content-Range':`bytes */${source.byteLength}`}});
      return new Response(source.slice(lo,hi+1), {status:206, headers:{'Content-Type':'video/mp4','Content-Length':String(hi-lo+1),'Content-Range':`bytes ${lo}-${hi}/${source.byteLength}`,'Accept-Ranges':'bytes'}});
    }
    try {
      const net = await fetch(req);
      if (net && net.ok && new URL(req.url).origin === location.origin) c.put(req, net.clone());
      return net;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
