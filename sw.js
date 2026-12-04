const cacheName = 'ensaio-v2';
const assets = ['./', './index.html', './style.css', './app.js', './app.webmanifest',
  './icon-192.png', './icon-512.png', './demo.webp'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('ensaio-') && key !== cacheName)
      .map((key) => caches.delete(key))
  )));
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isAsset = assets.some((asset) => url.href === new URL(asset, self.registration.scope).href);
  if (event.request.method !== 'GET' || !isAsset) return;
  event.respondWith(fetch(event.request).catch(async () =>
    (await caches.open(cacheName)).match(event.request)));
});
