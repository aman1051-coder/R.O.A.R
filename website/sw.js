// ROAR service worker: lets members install the site as an app and open it without a connection.
// Pages and files always come fresh from the network when online (so updates show at once);
// the last copy is kept only as an offline fallback. The database, chat pictures and membership documents are never
// cached. Founder and Community photos and Academy files are kept in FILES, so they download once, not at every visit.
const CACHE = 'roar-v37';
const FILES = 'roar-files-v2';   // photos and study files already downloaded; signing out deletes it
const CORE = ['./', './index.html', './styles.css', './ui.css', './favicon.svg', './js/layout.js', './js/inbox.js', './js/theme.js', './js/config.js',
  './main.js', './assets/icons/icon-192.png', './404.html', './vendor/supabase-2.45.4.min.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => { })).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Files from the 'community', 'academy' and 'academy-images' stores. Their links change every time (a new signature),
// so the browser's own cache can't help: the copy is filed under the path alone.
const DAY = 864e5;
const STORE = /^\/storage\/v1\/object\/(?:sign\/|authenticated\/)?(community|academy|academy-images)\/(.+)$/;
// The Academy index is checked with the server every time (the saved copy is only for offline use), so an upload shows at once
const keep = p => (p === 'academy/index.json' ? 0 : /^academy\/.*\.json$/.test(p) ? 7 * DAY : 30 * DAY);
async function stored(req, path) {
  const c = await caches.open(FILES), key = self.registration.scope + '__files/' + path;
  const hit = await c.match(key);
  if (hit && Date.now() - Number(hit.headers.get('x-saved')) < keep(path)) return hit;
  let res;
  const how = /^academy\/.*\.json$/.test(path) ? { cache: 'no-cache' } : undefined;   // unchanged files come back as a short "not modified"
  try { res = req.headers.has('authorization') ? await fetch(req, how) : await fetch(req.url, { mode: 'cors', credentials: 'omit' }); }
  catch (err) { if (hit) return hit; throw err; }
  if (res.status !== 200) return hit && res.status >= 500 ? hit : res;
  const body = await res.blob();
  const make = () => new Response(body, { headers: { 'content-type': res.headers.get('content-type') || body.type, 'x-saved': String(Date.now()), 'access-control-allow-origin': '*' } });
  try {
    if (path === 'academy/index.json' && hit && (await hit.clone().text()) !== (await body.text())) {   // a new version was uploaded: drop the old one
      await Promise.all((await c.keys()).filter(k => k.url.includes('/__files/academy/')).map(k => c.delete(k)));
    }
    await c.put(key, make());
    const all = await c.keys();
    if (all.length > 900) await Promise.all(all.slice(0, all.length - 800).map(k => c.delete(k)));
  } catch (err) { /* device full: carry on without keeping it */ }
  return make();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const file = url.hostname.endsWith('.supabase.co') && !req.headers.has('range') && url.pathname.match(STORE);
  if (file && (url.searchParams.has('token') || req.headers.has('authorization'))) return e.respondWith(stored(req, file[1] + '/' + file[2]));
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
