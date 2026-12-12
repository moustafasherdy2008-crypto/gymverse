/* GYMVERSE service worker — offline after first load */
const CACHE = 'gymverse-v3';
const ASSETS = [
  './', './index.html', './css/app.css',
  './js/app.js', './js/rig.js', './js/exercises.js', './js/plan.js',
  './manifest.webmanifest', './assets/logo.png',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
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
        const net = await fetch(req);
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
    if (hit) return hit;
    try {
      const net = await fetch(req);
      if (net && net.ok && new URL(req.url).origin === location.origin) c.put(req, net.clone());
      return net;
    } catch (err) {
      return new Response('', { status: 504 });
    }
  })());
});
