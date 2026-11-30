/* Keeps a copy of the Organizer so it opens without internet.
   Online: loads the newest version. Offline, slow, or host trouble: uses the saved copy.
   Your tasks and workouts are not handled here. */
const CACHE = 'organizer-app-v1';
const PAGE = new URL('./', self.location).href;

async function isApp(res) {
  return res.ok && !res.redirected && (await res.clone().text()).includes('<title>Organizer</title>');
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const res = await fetch(PAGE, { cache: 'reload' });
    if (!(await isApp(res))) throw new Error('App page not available');
    await (await caches.open(CACHE)).put(PAGE, res);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys())
      if (key.startsWith('organizer-app-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const url = event.request.url.split(/[?#]/)[0];
  if (event.request.method !== 'GET' || (url !== PAGE && url !== PAGE + 'index.html')) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(PAGE);
    const abort = new AbortController();
    const timer = saved && setTimeout(() => abort.abort(), 4000);
    try {
      const res = await fetch(url, { cache: 'no-cache', signal: abort.signal });
      if (await isApp(res)) {
        await cache.put(PAGE, res.clone()).catch(() => {});
        return res;
      }
      return saved || res;
    } catch (err) {
      if (saved) return saved;
      throw err;
    } finally {
      clearTimeout(timer);
    }
  })());
});
