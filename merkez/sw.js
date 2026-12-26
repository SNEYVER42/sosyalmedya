const AD = 'merkez-v5';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== AD && x !== 'ayar').map(x => caches.delete(x)))).then(() => clients.claim())));
// Kapaklar ve sürümlü dosyalar (?v=) önce hafızadan. Gerisi internetten; internet 4 saniyede cevap vermezse son hali açılır, ekran boş kalmaz.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk')) return;
  const surumlu = u.searchParams.has('v'), sabit = surumlu || /\/(kapak|profil)\/.*\.jpg$/.test(u.pathname);
  e.respondWith((async () => {
    const c = await caches.open(AD), yer = surumlu ? u.href : u.origin + u.pathname, eski = await c.match(yer);
    if (sabit && eski) return eski;
    // no-cache: GitHub Pages 10 dakika eski dosya verebiliyor
    const ag = fetch(u.href, { cache: sabit ? 'default' : 'no-cache' }).then(r => { if (r.ok) c.put(yer, r.clone()); return r; });
    return eski ? Promise.race([ag.then(r => r.ok ? r : eski, () => eski), new Promise(o => setTimeout(o, 4000, eski))]) : ag;
  })());
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let L = [];
  try { const a = await (await (await caches.open('ayar')).match('/ayar')).json(); L = await (await fetch(a.API + '/zamani', { headers: { 'x-anahtar': a.anahtar } })).json(); } catch { }
  if (!L.length) L = [{ id: '', ha: 'Paylaşım Merkezi', b: 'Planına bak' }];
  await Promise.all(L.map(r => self.registration.showNotification(r.bs || r.ha, { body: r.b, icon: 'ikon-192.png', badge: 'ikon-192.png', tag: r.id || 'genel', renotify: true, requireInteraction: true, data: r.id, ...(r.v && { image: `kapak/${r.v}.jpg` }) })));
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const id = e.notification.data;
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => { if (!l.length) return clients.openWindow('./' + (id ? '?p=' + id : '')); if (id) l[0].postMessage(id); return l[0].focus(); }));
});
