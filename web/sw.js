// The build supplies REVISION. Keep distinct installations on the same origin isolated.
const prefix = 'last-connection:' + self.registration.scope + ':';
const name = prefix + REVISION;
const assets = [
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
];
const url = (file) => new URL(file, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      const requests = assets.map(
        (file) => new Request(url(file), { cache: 'reload', redirect: 'error' }),
      );
      const response = await fetch(requests[0]);
      if (!response.ok) throw Error('Missing planner');
      const bytes = await response.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const headers = new Headers(response.headers);
      headers.delete('content-encoding');
      headers.delete('content-length');

      const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join(
        '',
      );
      if (hash !== REVISION) throw Error('Release changed during install');
      await cache.addAll(requests.slice(1));
      await cache.put(requests[0], new Response(bytes, { headers }));
    })(),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener('message', (e) => {
  if (e.data === 'activate') e.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  target.search = '';
  const file =
    target.href === self.registration.scope
      ? 'index.html'
      : assets.find((f) => target.href === url(f));
  if (!file) return;
  event.respondWith(
    caches.match(url(file), { cacheName: name }).then((hit) => hit || fetch(request)),
  );
});
