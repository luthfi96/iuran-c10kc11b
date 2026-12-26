// Service Worker sederhana untuk mengaktifkan mode Installable PWA
const CACHE_NAME = 'iuran-gcc2-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Biarkan request jaringan tetap real-time (penting untuk Firebase Firestore)
self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});