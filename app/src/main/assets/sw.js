const CACHE_NAME = 'friends-somity-v1.7.0';
const ASSETS = [
  './', './index.html', './style.css', './app.bundle.js', './manifest.json',
  './icon-192.png', './icon-512.png',
  './fonts/NotoSansBengali-Regular.woff2', './fonts/NotoSansBengali-Bold.woff2',
  './vendor/icons-offline.js', './vendor/charts-offline.js', './vendor/offline-xlsx.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).catch(() => caches.match('./index.html'))));
});
