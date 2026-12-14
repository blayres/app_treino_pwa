/*
 * FIT service worker. Minimal on purpose (see src/services/serviceWorker.ts):
 * - makes the PWA installable on Android (Chrome asks for one with a fetch handler);
 * - page navigations always go to the network first, exactly as without a
 *   service worker, so a deploy is seen on the next opening (no stale app);
 * - only when offline, the last index.html seen is used instead of the
 *   browser's error page. Everything else (JS, images, Supabase) is untouched.
 * Served with Cache-Control: no-cache (vercel.json) so updates are picked up.
 */
const CACHE = 'fit-shell-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        // Every route serves index.html (vercel.json rewrite): keep the latest one.
        const html = (response.headers.get('content-type') || '').includes('text/html');
        // Only the app's HTML (not /robots.txt, /manifest.json… opened in a tab).
        if (response.ok && html && response.type === 'basic' && !response.redirected) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put('/', copy)).catch(() => {}));
        }
        return response;
      } catch (error) {
        const cached = await caches.match('/');
        if (cached) return cached;
        throw error;
      }
    })(),
  );
});
