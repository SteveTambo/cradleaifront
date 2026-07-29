// Hand-written service worker (no build-time plugin/dependency needed —
// Vite's hashed JS/CSS bundle filenames change on every build, so rather
// than trying to precache a filename list that would go stale the moment
// this ships, static assets are cached lazily as the app actually requests
// them, and only a small set of stable, unhashed files are precached here).
//
// Bump this on any change to this file's caching behaviour — activate()
// uses it to clear out the previous version's cache.
const CACHE_VERSION = "v1";
const CACHE_NAME = `cradle-cache-${CACHE_VERSION}`;

// Stable (non-hashed) files that exist today under /public — safe to
// precache by exact path. The SPA shell itself ("/") is included so a
// fully offline first paint is possible after one successful visit.
const APP_SHELL = [
  "/",
  "/manifest.json",
  "/favicon.png",
  "/standalone.png",
  "/icon-192.png",
  "/icon-512.png",
  "/offline.html",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      // Activate this version immediately rather than waiting for every
      // open tab of the old version to close.
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only GET is cacheable/meaningfully retryable offline; let everything
  // else (POST /auth/login, /auth/register, etc.) go straight to the
  // network untouched.
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;

  // Listings, prices, auth state, reward balances — none of this should
  // ever be served from a stale cache. Explicitly bypass the API/auth
  // surface regardless of what caching strategy the rest of this file uses.
  if (isSameOrigin && (url.pathname.startsWith("/api") || url.pathname.startsWith("/auth"))) {
    return;
  }

  // Full-page navigations (typing a URL, refreshing, deep-linking into a
  // route): try the network first so users get the latest build while
  // online, but fall back to the cached shell so the SPA can still boot
  // and let React Router resolve the route client-side while offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          return response;
        })
        .catch(
          () =>
            caches.match(request).then(
              (cached) =>
                cached || caches.match("/") || caches.match("/offline.html"),
            ),
        ),
    );
    return;
  }

  // Don't try to cache third-party requests (Google Fonts, Chatwoot,
  // Solana RPC endpoints, the API host if it's on a different origin,
  // etc.) — only same-origin static assets get runtime-cached below.
  if (!isSameOrigin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
    }),
  );
});
