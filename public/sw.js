/* Acharya Dhunro Pasal — In-App Auto-Update Service Worker (iOS App & Android PWA) */
const CACHE_PREFIX = "adp-app-cache-";
const CURRENT_CACHE = `${CACHE_PREFIX}v1.7`;

self.addEventListener("install", () => {
  if (!self.registration.active) {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CURRENT_CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING" || data.type === "APPLY_IN_APP_UPDATE") {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
        await self.skipWaiting();
        const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of allClients) {
          client.postMessage({ type: "ADP_SW_UPDATED" });
        }
      })(),
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never serve stale version.json or HTML navigation documents
  if (
    url.pathname.endsWith("/version.json") ||
    url.pathname.endsWith("version.json") ||
    req.mode === "navigate"
  ) {
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(async () => {
        const cached = await caches.match(req);
        return cached || caches.match("./index.html") || Response.error();
      }),
    );
    return;
  }

  // Stale-while-revalidate for static assets (JS/CSS/images/icons)
  if (/\.(?:js|css|png|jpg|jpeg|svg|webp|woff2?|webmanifest)$/i.test(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CURRENT_CACHE);
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((resp) => {
            if (resp && resp.ok) {
              cache.put(req, resp.clone());
            }
            return resp;
          })
          .catch(() => null);
        if (cached) {
          void networkPromise;
          return cached;
        }
        const net = await networkPromise;
        return net || Response.error();
      })(),
    );
  }
});
