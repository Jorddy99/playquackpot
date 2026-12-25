/* Keeps a copy of the game on the device, so it opens without a signal.
   Always asks the network first: a new version shows up on the next launch. */
const NAME = 'quackpot-3.4.0-ae4fc00d';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const PATIENCE = 3500; // ms to wait for a slow network before using the saved copy

self.addEventListener('install', (e) =>
  e.waitUntil(
    caches
      .open(NAME)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  )
);
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((all) =>
        Promise.all(all.filter((k) => k.startsWith('quackpot-') && k !== NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  )
);
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request.url;
  const saved = () => caches.match(key, { ignoreSearch: true });
  const fresh = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => {
    if (r.ok) {
      const copy = r.clone();
      e.waitUntil(caches.open(NAME).then((c) => c.put(key, copy)));
    }
    return r;
  });
  const slow = new Promise((done) => setTimeout(() => saved().then((r) => r && done(r)), PATIENCE));
  e.respondWith(Promise.race([fresh, slow]).catch(() => saved().then((r) => r || Response.error())));
});
