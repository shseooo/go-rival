// 첫 방문 때 앱 전체를 저장한다. 온라인이면 새 파일을 받고, 오프라인이면 저장본으로 연다.
const CACHE = 'baduk-v8';
const FILES = ['/', '/style.css', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/manifest.webmanifest', '/fonts/hahmlet.woff2',
  '/js/app.js', '/js/board.js', '/js/lessons.js', '/js/terms.js', '/js/tsumego.js', '/js/tsumego-data.js', '/js/mcts.js', '/js/profile.js', '/js/worker.js'];
addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? '/' : url.pathname;
    try {
      const r = await fetch(e.request, { signal: AbortSignal.timeout(4000) });
      if (r.ok) cache.put(key, r.clone());
      return r;
    } catch {
      return (await cache.match(key)) || Response.error();
    }
  })());
});
