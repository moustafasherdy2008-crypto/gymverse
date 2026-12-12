/* GYMVERSE service worker — offline after first load */
const CACHE = 'gymverse-stills-v2';
let IS_UPDATE = false;
const ASSETS = [
  './',
  './index.html',
  './css/app.css',
  './css/app.v8.css',
  './js/app.js',
  './js/app.v8.js',
  './js/rig.js',
  './js/exercises.js',
  './js/plan.js',
  './manifest.webmanifest',
  './assets/logo.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './media/exercises/bench_press.webp',
  './media/exercises/incline_press.webp',
  './media/exercises/db_bench.webp',
  './media/exercises/push_up.webp',
  './media/exercises/bench_dips.webp',
  './media/exercises/db_fly.webp',
  './media/exercises/chest_press_machine.webp',
  './media/exercises/lat_pulldown.webp',
  './media/exercises/pull_up.webp',
  './media/exercises/barbell_row.webp',
  './media/exercises/one_arm_row.webp',
  './media/exercises/seated_row.webp',
  './media/exercises/deadlift.webp',
  './media/exercises/rdl.webp',
  './media/exercises/face_pull.webp',
  './media/exercises/ohp.webp',
  './media/exercises/db_shoulder_press.webp',
  './media/exercises/lateral_raise.webp',
  './media/exercises/rear_delt_fly.webp',
  './media/exercises/front_raise.webp',
  './media/exercises/upright_row.webp',
  './media/exercises/barbell_curl.webp',
  './media/exercises/hammer_curl.webp',
  './media/exercises/concentration_curl.webp',
  './media/exercises/pushdown.webp',
  './media/exercises/overhead_ext.webp',
  './media/exercises/skull_crusher.webp',
  './media/exercises/diamond_pushup.webp',
  './media/exercises/back_squat.webp',
  './media/exercises/leg_press.webp',
  './media/exercises/leg_extension.webp',
  './media/exercises/leg_curl.webp',
  './media/exercises/lunges.webp',
  './media/exercises/calf_raise.webp',
  './media/exercises/air_squat.webp',
  './media/exercises/good_morning.webp',
  './media/exercises/hip_thrust.webp',
  './media/exercises/glute_bridge.webp',
  './media/exercises/cable_kickback.webp',
  './media/exercises/bulgarian.webp',
  './media/exercises/plank.webp',
  './media/exercises/crunch.webp',
  './media/exercises/hanging_leg_raise.webp',
  './media/exercises/russian_twist.webp',
  './media/exercises/dead_bug.webp',
  './media/exercises/mountain_climbers.webp',
  './media/exercises/inverted_row.webp',
  './media/exercises/pike_pushup.webp',
  './media/exercises/superman.webp',
  './media/exercises/jumping_jack.webp',
  './media/exercises/sl_rdl.webp'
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
