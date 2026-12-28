// Kallamo Companion app shell: API requests always bypass this cache.
// The production build replaces SHELL with the essential shell and default font.
const CACHE = 'kallamo-companion-shell-v5';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-192.png', '/icons/icon-maskable-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('kallamo-companion-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/desktop/')) return;
  if (url.pathname.startsWith('/api/')) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      const cached = await caches.match('/index.html');
      const network = fetch(event.request).catch(() => null);
      if (!cached) {
        const fresh = await network;
        return fresh || Response.error();
      }
      // Race network briefly so installed PWA launches hand off quickly from Android's
      // OS splash screen to Kallamo's own animated LaunchSplash over slow mobile/Tailscale links.
      const fast = await Promise.race([
        network,
        new Promise(resolve => setTimeout(() => resolve(null), 150)),
      ]);
      return fast || cached;
    })());
    return;
  }
  if (!SHELL.includes(url.pathname) && !url.pathname.startsWith('/assets/')) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (!response.ok) return response;
    try { await cache.put(event.request, response.clone()); } catch { /* Storage may be full. */ }
    return response;
  }));
});
