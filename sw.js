// Service Worker: speichert die App beim ersten Öffnen, danach läuft sie komplett offline.
// Bei jeder neuen Version VERSION erhöhen, dann holt sich die App die neuen Dateien.
const VERSION = 'gymtracker-v14';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/coach.js', 'js/figure.js', 'js/icons.js', 'js/store.js',
  'data/library.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

// cache: 'reload' holt die Dateien wirklich neu vom Server. Sonst landen bis zu 10 Minuten alte Dateien
// aus dem Zwischenspeicher des Browsers in der neuen Version.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Nur aus dem Speicher (schnell, offline, alle Dateien aus derselben Version). Neues kommt über eine neue VERSION.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: true });
      return cached || fetch(req).catch(() => cache.match('index.html'));
    }),
  );
});
