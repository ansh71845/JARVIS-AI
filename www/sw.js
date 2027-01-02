// J.A.R.V.I.S. Mark IX PWA service worker
// Network-first navigation; same-origin app-shell fallback; private, one-time share handoff.
const CACHE_NAME = 'jarvis-mark9-aurora-v5';
const SHARE_CACHE_NAME = 'jarvis-mark7-share-inbox-v1';
const APP_SHELL = [
  './',
  './index.html',
  './app.js',
  './tailwind.generated.css',
  './mark-ix.css',
  './mark-ix.js',
  './command-routing.js',
  './exosuit-3d.js',
  './safe-math.js',
  './pwa-runtime.js',
  './network-diagnostics.js',
  './ad-config.js',
  './daily-briefing.js',
  './location-runtime.js',
  './manifest.json',
  './favicon.png',
  './icon-512.png',
  './privacy.html',
  './terms.html',
  './404.html'
];

function shareRequestForId(id) {
  return new Request(new URL('/__jarvis_share__/' + encodeURIComponent(id), self.location.origin));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('jarvis-mark') && key !== CACHE_NAME && key !== SHARE_CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// The share target uses POST so shared text and links are not put into a URL
// or browser history. The service worker holds one short-lived, one-time item.
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    event.respondWith((async () => {
      try {
        const form = await request.formData();
        const readText = (name, max) => {
          const value = form.get(name);
          return typeof value === 'string' ? value.trim().slice(0, max) : '';
        };
        const payload = {
          title: readText('title', 180),
          text: readText('text', 5000),
          url: readText('url', 2048),
          receivedAt: Date.now()
        };
        if (!payload.title && !payload.text && !payload.url) {
          return new Response('No shareable text or link was received.', {
            status: 400,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        }

        const cache = await caches.open(SHARE_CACHE_NAME);
        // Keep only the newest pending share. Older, unclaimed data is discarded.
        await Promise.all((await cache.keys()).map(key => cache.delete(key)));
        const id = crypto.randomUUID();
        await cache.put(
          shareRequestForId(id),
          new Response(JSON.stringify(payload), {
            headers: { 'Content-Type': 'application/json; charset=utf-8' }
          })
        );

        const destination = new URL('./', self.registration.scope);
        destination.searchParams.set('pwa_share_id', id);
        return Response.redirect(destination.toString(), 303);
      } catch (error) {
        return new Response('J.A.R.V.I.S. could not receive this shared item.', {
          status: 400,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  if (request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === 'basic') {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('./index.html', response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request)) ||
          (await cache.match('./index.html')) ||
          new Response('J.A.R.V.I.S. is offline. This page is not available in the offline cache.', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const fresh = await fetch(request);
      if (fresh && fresh.ok && fresh.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, fresh.clone());
      }
      return fresh;
    } catch {
      return new Response('J.A.R.V.I.S. is offline and this resource is not cached.', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    }
  })());
});

// Read and delete a pending share through a MessageChannel. The payload is not
// saved to localStorage, sent to Gemini, or automatically inserted into chat.
self.addEventListener('message', event => {
  const message = event.data;
  const port = event.ports && event.ports[0];
  if (!port || message?.type !== 'JARVIS_READ_SHARED_CONTENT') return;

  event.waitUntil((async () => {
    const id = String(message.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      port.postMessage({ ok: false });
      return;
    }

    const cache = await caches.open(SHARE_CACHE_NAME);
    const key = shareRequestForId(id);
    const response = await cache.match(key);
    if (!response) {
      port.postMessage({ ok: false });
      return;
    }

    const payload = await response.json();
    await cache.delete(key);
    const fresh = Number.isFinite(payload.receivedAt) &&
      Date.now() - payload.receivedAt <= 30 * 60 * 1000;
    port.postMessage({ ok: fresh, payload: fresh ? payload : null });
  })().catch(() => port.postMessage({ ok: false })));
});
