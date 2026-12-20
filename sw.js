// 앱 화면 파일·지도 조각을 저장해 두고(지하·오프라인에서도 열리게), 경로·검색은 늘 네트워크에서 받는다
const CACHE = 'fbm-v15';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 지도 조각은 따로 모아 두고(지하·오프라인용) 먼저 저장본을 쓴다. 너무 많아지면 오래된 것부터 지운다
const TILES = 'fbm-tiles', TILE_MAX = 1500;
async function trimTiles() { const c = await caches.open(TILES), ks = await c.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - TILE_MAX))) await c.delete(k); }
async function tile(req) {
  const c = await caches.open(TILES), hit = await c.match(req.url);
  if (hit) return hit;
  try { const r = await fetch(req); if (r.ok || r.type === 'opaque') { c.put(req.url, r.clone()); } return r; } catch { return hit || Response.error(); }
}
self.addEventListener('message', e => {
  if (e.data?.type !== 'tiles') return;
  e.waitUntil((async () => {
    const c = await caches.open(TILES);
    for (const u of e.data.urls || []) { if (!(await c.match(u))) { try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch {} } }
    await trimTiles();
  })());
});
// 다른 곳의 화면 재료(지도 라이브러리, 글씨체)는 받은 것을 저장해 두고, 연결이 없을 때 쓴다
const LIBS = /^(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com)$/;
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') { e.respondWith(tile(e.request)); return; }
  if (LIBS.test(u.hostname)) { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); return; }
  if (u.origin !== location.origin) return;
  // 새 버전을 먼저 받고, 연결이 없을 때만 저장본을 쓴다
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
// 알림을 누르면 열려 있는 앱으로 돌아간다
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs[0] ? cs[0].focus() : self.clients.openWindow('./'))); });
