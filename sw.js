/* يخلي الموقع يفتح ويشتغل بدون إنترنت بعد أول زيارة */
const V = 'e58413dd03';
const SHELL = 'yes-shell-' + V, RT = 'yes-rt-v1';
const PRECACHE = ["./", "index.html", "app.js", "agent.js", "data.js", "asr-worker.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "guest/index.html", "img/p024edc.jpg", "img/p0c3d2c.jpg", "img/p1177c7.jpg", "img/p1a4695.jpg", "img/p2005ae.jpg", "img/p38a898.jpg", "img/p3d97fd.jpg", "img/p4169d3.jpg", "img/p45de28.jpg", "img/p4a1a37.jpg", "img/p587b67.jpg", "img/p5d85cb.jpg", "img/p6c84ec.jpg", "img/p79185c.jpg", "img/p849950.jpg", "img/p88759c.jpg", "img/p9ca107.jpg", "img/pa4ee44.jpg", "img/pa6f727.jpg", "img/pa9cc10.jpg", "img/paa48cb.jpg", "img/pab14ba.jpg", "img/pb7c999.jpg", "img/pba119a.jpg", "img/pc18b78.jpg", "img/pdaf6ff.jpg", "img/pdd601f.jpg", "img/pdf9f00.jpg", "img/pe39053.jpg", "img/pe434b1.jpg", "img/pe6a689.jpg", "img/pe787f7.jpg", "img/pe7fded.jpg", "img/pec2de3.jpg", "img/pec85b9.jpg", "img/pef0ad3.jpg", "img/pf30af6.jpg", "img/pf55cea.jpg", "img/pf710ec.jpg", "img/pfc6058.jpg", "img/pffcc6f.jpg"];
const RT_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', (e) => {
  // نجيب كل ملف من الشبكة مباشرة (مو من كاش المتصفح أو الـCDN) حتى التحديث يوصل كامل
  const fresh = async (c, u) => {
    const r = await fetch(new Request(u + (u.includes('?') ? '&' : '?') + 'v=' + V, { cache: 'reload' }));
    if (!r.ok) throw new Error('precache ' + u + ' ' + r.status);
    await c.put(u, r);
  };
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all(PRECACHE.map((u) => fresh(c, u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('yes-shell-') && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // الصفحات: الشبكة أولاً (حتى توصل التحديثات)، وإذا ماكو نت من المخزن
    if (req.mode === 'navigate') {
      e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(SHELL).then((c) => c.put(req, cp)); return r; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match(url.pathname.includes('/guest/') ? 'guest/index.html' : 'index.html'))));
      return;
    }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(SHELL).then((c) => c.put(req, cp)); } return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (RT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(RT).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
  }
});
