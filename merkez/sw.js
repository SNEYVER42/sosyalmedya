self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = e.notification.data;
  e.waitUntil(clients.matchAll({type: 'window'}).then(l => {
    if (!l.length) return clients.openWindow('./#p=' + id);
    l[0].postMessage(id);
    return l[0].focus();
  }));
});
