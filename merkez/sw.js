const AD = 'merkez-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== AD && x !== 'ayar').map(x => caches.delete(x)))).then(() => clients.claim())));
// Kapaklar önce hafızadan, gerisi önce internetten; internet yoksa son hali açılır
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  const kapak = /\/(kapak|profil)\/.*\.jpg$/.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(AD), eski = await c.match(e.request, { ignoreSearch: true });
    if (kapak && eski) return eski;
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch (h) { if (eski) return eski; throw h; }
  })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let L = [];
  try { const a = await (await (await caches.open('ayar')).match('/ayar')).json(); L = await (await fetch(a.API + '/zamani', { headers: { 'x-anahtar': a.anahtar } })).json(); } catch { }
  if (!L.length) L = [{ id: '', ha: 'Paylaşım Merkezi', b: 'Planına bak' }];
  await Promise.all(L.map(r => self.registration.showNotification(r.id ? `${r.ha}: paylaşım zamanı` : r.ha, { body: r.b, icon: 'ikon-192.png', badge: 'ikon-192.png', tag: r.id || 'genel', renotify: true, requireInteraction: true, data: r.id, ...(r.v && { image: `kapak/${r.v}.jpg` }) })));
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const id = e.notification.data;
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => { if (!l.length) return clients.openWindow('./' + (id ? '?p=' + id : '')); if (id) l[0].postMessage(id); return l[0].focus(); }));
});
