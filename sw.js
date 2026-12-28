// ดึงจากเน็ตก่อน ถ้าออฟไลน์จึงใช้หน้าเว็บที่เก็บไว้ (ข้อมูลฐานข้อมูลไม่ถูกแคชที่นี่)
const CACHE = 'queue-v2';
const FILES = ['./', 'index.html', 'admin.html', 'style.css', 'supabase.js', 'config.js', 'common.js', 'store.js', 'admin.js', 'cover.svg', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('queue-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
