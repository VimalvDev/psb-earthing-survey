// v2: a new name makes "activate" delete v1, which saved private pages (any page opened while online)
const CACHE_NAME = "psb-survey-v2";
// Pages saved for offline use. Both are the same static shell for every user and hold no data:
// the survey form saves its draft on the device, and the login page lets someone sign back in.
const OFFLINE_PAGES = ["/dashboard/survey", "/login"];
const STATIC_ASSETS = [
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/psb_logo.png",
  "/structureindia.png",
  "/psb-header-green.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    // The login page is saved up front so the installed app always opens, even offline
    caches.open(CACHE_NAME).then((cache) => cache.addAll([...STATIC_ASSETS, "/login"])).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API routes or Next.js RSC/data payloads
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for immutable Next.js static assets and public images
  if (
    url.pathname.startsWith("/_next/static/") ||
    STATIC_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok && response.type === "basic") {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // Page navigations: always the network. Only the offline pages above are saved, so a
  // private page (records, reports, admin) is never kept on the device after logout.
  if (request.mode === "navigate") {
    const saveable = OFFLINE_PAGES.includes(url.pathname);
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (saveable && response && response.ok && !response.redirected) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() =>
          caches.match(saveable ? url.pathname : "/login").then((cached) => cached || caches.match("/login"))
        )
    );
  }
});
