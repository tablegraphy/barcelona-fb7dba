// 인터넷이 없어도 열리게 화면 파일을 담아 둔다. 담아 둔 것을 먼저 보여 주고 뒤에서 새로 받는다. 지도 타일·저장 서버는 담지 않는다.
const BOX = 'bcn-v1';
const FILES = ['./', 'index.html', 'core.js', 'exif.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icon-180.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(BOX).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(BOX).then(async (c) => {
    const kept = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (kept) { e.waitUntil(fresh.catch(() => {})); return kept; }
    return fresh;
  }));
});
