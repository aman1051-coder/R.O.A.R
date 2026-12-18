// ROAR service worker: lets members install the site as an app and open it without a connection.
// Pages and files always come fresh from the network when online (so updates show at once);
// the last copy is kept only as an offline fallback. The database and photo storage are never cached.
const CACHE = 'roar-v13';
const CORE = ['./', './index.html', './styles.css', './favicon.svg', './js/layout.js', './js/theme.js', './js/config.js',
  './main.js', './assets/icons/icon-192.png', './404.html', './vendor/supabase-2.45.4.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => { })).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin && !/fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$/.test(url.hostname)) return;   // never touch Supabase
  e.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res.ok && (res.type === 'basic' || res.type === 'cors')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await caches.match('./index.html')) || Response.error();
      throw err;
    }
  })());
});

// Phone and desktop notifications from ROAR Community (sent by the send-push Edge Function)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'ROAR', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'ROAR', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    icon: './assets/icons/icon-192.png',
    data: { url: new URL(d.url || 'portal/#community/notifications', self.registration.scope).href },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = wins.find(w => w.url.split('#')[0] === url.split('#')[0]);
    if (same) { await same.focus(); return same.navigate ? same.navigate(url).catch(() => same.postMessage({ roarGo: url })) : same.postMessage({ roarGo: url }); }
    return self.clients.openWindow(url);
  })());
});
