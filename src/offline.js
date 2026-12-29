const prefix = 'sound-pocket:' + self.registration.scope + ':';
const name = prefix + version;
self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.addAll(
        assets.map((a) => new Request(new URL(a, self.registration.scope), { cache: 'reload' })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('message', (e) => {
  if (e.data === 'check' && e.ports[0])
    e.waitUntil(
      (async () => {
        const cache = await caches.open(name);
        const keys = new Set((await cache.keys()).map((k) => k.url));
        e.ports[0].postMessage(
          assets.every((a) => keys.has(new URL(a, self.registration.scope).href)),
        );
      })(),
    );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  if (new URL(req.url).pathname.startsWith('/.netlify/functions/')) return;
  const key =
    req.mode === 'navigate' && !new URL(req.url).pathname.endsWith('licenses.txt')
      ? './index.html'
      : req;
  e.respondWith(
    (async () => {
      const cache = await caches.open(name);
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
      return fetch(req);
    })(),
  );
});
