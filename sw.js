/* keeps the whole map on the phone; only ever touches its own store (this address is shared with other small sites) */
const V = 'ef666f26', T = '637301ad', NAME = 'bible-map-' + V, TEXT = 'bible-map-text-' + T; // the text has a store of its own: it stays when only the map has changed
const FILES = ['./', `app.css?v=${V}`, `app.js?v=${V}`, 'vendor/maplibre-gl.mjs', 'vendor/maplibre-gl-worker.mjs', `data/base.json?v=${V}`, `data/db.json?v=${V}`, `data/py.json?v=${V}`, `data/relief.webp?v=${V}`, `data/relief.json?v=${V}`, 'fonts/serif-b.woff2', 'fonts/serif-m.woff2', 'icons/favicon.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NAME);
  await Promise.all(FILES.map(async f => { const r = await fetch(new Request(f, { cache: f.includes('?v=') ? 'default' : 'no-cache' })); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(f, r); }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bible-map-') && k !== NAME && k !== TEXT) await caches.delete(k);
  await self.clients.claim();
})()));
/** all 66 books, one after the other; what is there already is not fetched again */
let busy = null; const keep = async () => {
  const c = await caches.open(TEXT); for (let i = 0; i < 66; i++) { const f = `data/t/${i}.json?v=${T}`; if (await c.match(f)) continue; const r = await fetch(f); if (!r.ok) return; await c.put(f, r); }
  for (const w of await self.clients.matchAll()) w.postMessage('kept');
};
self.addEventListener('message', e => { if (e.data === 'keep the text') e.waitUntil(busy ||= keep().catch(() => { }).finally(() => busy = null)); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (u.pathname.startsWith(new URL('place/', self.registration.scope).pathname)) return; // the pages about places are ordinary pages; only the map is kept
  if (r.mode === 'navigate') {
    // the page itself: the newest one when there is a network, the kept one when there is not
    e.respondWith((async () => {
      const c = await caches.open(NAME);
      try { const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 4000), n = await fetch(r.url.split('#')[0], { signal: ctl.signal, cache: 'no-cache' }); clearTimeout(t); if (n.ok && !u.search) c.put('./', n.clone()); if (n.ok) return n; } catch { }
      return (await c.match('./')) || Response.error();
    })()); return;
  }
  e.respondWith((async () => { const c = await caches.open(u.pathname.includes('/data/t/') ? TEXT : NAME), h = await c.match(r); if (h) return h; const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; })());
});
