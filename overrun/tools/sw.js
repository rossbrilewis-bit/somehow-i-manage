// Keeps the game on the phone after the first visit, so that it opens without the internet. vite.config.ts fills in the two versions: the code changes with every build, the big files only when one of them does.
const APP = 'overrun-app-__APP__', FILES = 'overrun-files-__FILES__';
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('overrun-') && k !== APP && k !== FILES).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; const page = e.request.mode === 'navigate';
  e.respondWith(caches.open(/\/(a|basis)\//.test(u.pathname) ? FILES : APP).then(async c => {
    if (page) { /* the page itself: the newest there is, unless the internet does not answer within three seconds */ const have = await c.match('./'); const net = fetch(e.request).then(r => { if (r.ok) c.put('./', r.clone()); return r; }); return have ? Promise.race([net.catch(() => have), new Promise(ok => setTimeout(() => ok(have), 3000))]) : net; }
    const have = await c.match(e.request); if (have) return have; const r = await fetch(e.request); if (r.status === 200) c.put(e.request, r.clone()); return r;
  }));
});
