/* Hifz offline shell service worker.
 * Caches the static app shell; API and uploads always go to the network.
 */
'use strict';

const CACHE = 'hifz-shell-v1';
const SHELL = [
  '/app.html',
  '/checkout.html',
  '/styles.css',
  '/feedback.css',
  '/apple.css',
  '/pricing.css',
  '/checkout.css',
  '/digits.js',
  '/chem.js',
  '/learning.js',
  '/sounds.js',
  '/feedback.js',
  '/pricing.js',
  '/plans.js',
  '/app.js',
  '/checkout.js',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
  '/mark.svg',
  '/plus-jakarta-sans.ttf',
  '/fonts/amiri-arabic-400.woff2',
  '/fonts/amiri-arabic-700.woff2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          let shell = '';
          if (url.pathname === '/checkout' || url.pathname === '/checkout/' || url.pathname === '/checkout.html') {
            shell = '/checkout.html';
          } else if (url.pathname === '/' || url.pathname === '/app.html' || url.pathname === '/app') {
            shell = '/app.html';
          }
          if (shell) {
            const page = await caches.match(shell);
            if (page) return page;
          }
        }
        return new Response('Offline', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
  );
});
