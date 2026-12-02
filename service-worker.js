const CACHE_NAME = 'masarat-fleet-v2.2.0';
const ASSETS = [
  './',
  './index.html',
  './summary.html',
  './purchases.html',
  './settlements.html',
  './vouchers.html',
  './drivers.html',
  './driver-details.html',
  './cars.html',
  './car-details.html',
  './contracts.html',
  './violations.html',
  './maintenance.html',
  './inventory.html',
  './settings.html',
  './driver-vouchers-print.html',
  './invoice-print.html',
  './voucher-print.html',
  './invoices.html',
  './debts.html',
  './update.html',
  './downtime.html',
  './treasury.html',
  './js/db.js',
  './js/tailwind.js',
  './css/style.css',
  './manifest.json',
  './logo.png',
  './tauri.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network-First Strategy for fresh UI updates while preserving offline support
self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (!url.startsWith('http') && !url.startsWith(self.location.origin)) {
    return;
  }

  // Do not intercept API mock endpoints
  if (url.includes('/api/')) {
    return;
  }

  e.respondWith(
    fetch(e.request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200) {
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(e.request, responseToCache);
        });
      }
      return networkResponse;
    }).catch(() => {
      return caches.match(e.request, { ignoreSearch: true });
    })
  );
});
