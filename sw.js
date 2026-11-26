const prefix = `lexica:${self.registration.scope}:`;
const version = `${prefix}1.0.1`;
const shell = [
  './index.html', './style.css', './app.js', './data.js', './sound.js', './manifest.json',
  './assets/icons.js', './assets/icon.svg', './assets/icon-180.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/prompt.txt',
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    shell.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })),
  )));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const versions = await caches.keys();
    await Promise.all(versions.filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const navigation = request.mode === 'navigate';
  const url = navigation ? new URL('./index.html', self.registration.scope).href : request.url;
  event.respondWith(caches.open(version).then(async cache => {
    const cached = await cache.match(url);
    return cached ?? fetch(request);
  }));
});
