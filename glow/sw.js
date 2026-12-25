// Guarda la app para que abra rápido y sin señal. Los datos siempre vienen del servidor.
const V = 'glow-10', RAIZ = new URL(self.registration.scope);
// La base escribe los avisos pensando en barberías y en la raíz del sitio: aquí se llevan a esta app
const aqui = u => new URL(String(u || '#panel-agenda').replace(/^\//, ''), RAIZ), DICE = { '¿Te toca corte?': '¿Te toca una visita?', 'Nuevo cliente': 'Nueva clienta' };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('glow-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { }
  e.waitUntil(self.registration.showNotification(DICE[d.title] || d.title || 'Tu salón', { body: [d.body, d.shop].filter(Boolean).join('\n'), icon: aqui(d.icon || 'img/icon-192.png').href, badge: aqui('img/insignia.png').href, tag: d.tag, lang: 'es-CL', data: { url: d.url } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = aqui(e.notification.data?.url); if (u.origin !== location.origin) return;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => {
    const w = l.find(c => c.url.startsWith(RAIZ.href)); if (!w) return clients.openWindow(u.href);
    try { await w.focus(); if (!await w.navigate(u.href)) throw 0; } catch { return clients.openWindow(u.href); }
  }));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
