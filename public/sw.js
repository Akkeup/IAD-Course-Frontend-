const VERSION = 'andromeda-stars-v3';
const scopeUrl = new URL(self.registration.scope);
const asset = (path) => new URL(path, scopeUrl).toString();
const APP_SHELL = [
  asset('./'), asset('manifest.webmanifest'), asset('favicon.svg'), asset('media/default-star.svg'),
  asset('media/andromeda-horizontal.jpg'), asset('media/andromeda-vertical.jpg'),
  asset('media/andromeda-stars.png'), asset('media/alpheratz.jpg'), asset('media/andromeda-core.jpg'),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      const copy = response.clone();
      void caches.open(VERSION).then((cache) => cache.put(asset('./'), copy));
      return response;
    }).catch(() => caches.match(asset('./'))));
    return;
  }

  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
    if (response.ok && !url.pathname.includes('/api/') && !url.pathname.includes('/s3/')) {
      const copy = response.clone();
      void caches.open(VERSION).then((cache) => cache.put(event.request, copy));
    }
    return response;
  })));
});
