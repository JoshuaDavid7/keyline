// Offline support: network-first for app files (so updates arrive), cache fallback when offline.
const CACHE = 'keyline-v18';
const SHELL = ['./', 'index.html', 'styles.css', 'app.mjs', 'finance.mjs', 'store.mjs', 'seed.mjs', 'ui.mjs', 'lab.mjs', 'views.mjs', 'dialogs.mjs', 'tour.mjs', 'agent.mjs', 'charts.mjs', 'map.mjs', 'realdata.mjs', 'propdata.mjs', 'prefs.mjs', 'clients.mjs', 'calendar.mjs', 'deals.mjs', 'cma.mjs', 'csv.mjs', 'units.mjs', 'buyers.mjs', 'ledger.mjs', 'alerts.mjs', 'reports.mjs', 'data.mjs', 'icon.svg', 'manifest.webmanifest', 'assets/house-1.jpg', 'assets/house-2.jpg', 'assets/house-3.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
