// Lets ChessApp be installed as an app and open with no network.
// On install it saves every app file (the list comes from precache.json). After that: network first (so updates always show up), the saved copy only when the network fails. API calls are never cached.
const CACHE = 'chessapp-v2';
async function precache() {
  try {
    const j = await (await fetch('/web/precache.json', { cache: 'no-store' })).json(), c = await caches.open(CACHE);
    await Promise.all(j.urls.map(u => fetch(u, { cache: 'reload' }).then(r => { if (r.ok) return c.put(u, r); }).catch(() => { })));
    return j.version;
  } catch (e) { return null; }
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(precache()); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.cmd === 'precache') e.waitUntil(precache()); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/bench' || u.pathname.startsWith('/music/') || r.headers.has('range')) return;   // /bench: the server must see who opens it (a page, not a frame inside a book); a re-sent request hides that
  e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); } return res; }).catch(() => caches.match(r).then(m => m || (r.mode !== 'navigate' ? undefined : r.destination === 'document' ? caches.match('/') : new Response('<p style="font:16px sans-serif;padding:20px">This page is not saved for offline use. Start Fianchetto (START-Fianchetto.bat) and open it again.</p>', { headers: { 'Content-Type': 'text/html' } })))));   // a book in the reader's frame must not get the whole app
});
