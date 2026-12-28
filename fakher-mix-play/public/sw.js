// يخزّن الملفات الثابتة فقط. لا يخزّن /api ولا /ws إطلاقًا.
const C = 'fmp-2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api') || u.pathname === '/ws') return;
  if (/^\/(assets|art)\//.test(u.pathname)) e.respondWith(caches.open(C).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).then((r) => { if (r.ok && u.pathname === '/') { const k = r.clone(); caches.open(C).then((c) => c.put('/', k)); } return r; }).catch(() => caches.match('/')));
});
