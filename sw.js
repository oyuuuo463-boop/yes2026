const cacheName = 'yes-guest-simple-20261212';
const base = new URL(self.registration.scope);
const assets = ['./', './index.html', './guest-app.js', './activities.js', './styles.css', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const offlineFiles = new Set(assets.map((file) => new URL(file, base).href));

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const entries = await Promise.all(assets.map(async (file) => {
      const url = new URL(file, base);
      const download = new URL(url);
      download.searchParams.set('release', cacheName);
      const response = await fetch(download, { cache: 'reload' });
      if (!response.ok) throw new Error('Unable to cache ' + file);
      return [url.href, response];
    }));
    await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) =>
      /^(yes-guest-|yes-shell-|yes-rt-v1$)/.test(key) && key !== cacheName
    ).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isHome = request.mode === 'navigate' && url.origin === base.origin &&
    (url.pathname === base.pathname || url.pathname === new URL('index.html', base).pathname);
  if (!isHome && !offlineFiles.has(url.href)) return;
  const key = isHome ? base.href : url.href;
  event.respondWith(caches.open(cacheName).then(async (cache) => await cache.match(key) || fetch(request)));
});
