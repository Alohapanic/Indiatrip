// Offline support: always try the network first so updates show straight away,
// and fall back to the last copy when there is no signal. Only this site's own
// files are handled; GitHub, maps, weather and fonts go straight to the network.
const CACHE = 'indiatrip-v1';
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'trip.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/favicon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Ignore cache-busting query strings when storing, so one copy per file.
  const key = new Request(url.origin + url.pathname);
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key).then((hit) => hit || caches.match('./')))
  );
});
