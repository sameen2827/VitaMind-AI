const CACHE = "vitamind-shell-v1";
const SHELL = ["/offline", "/icon.svg", "/icon-maskable.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API responses or authenticated wellness pages.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/trackers/") ||
      url.pathname.startsWith("/wellness/") || url.pathname.startsWith("/settings/") ||
      url.pathname.startsWith("/dashboard")) return;
  event.respondWith(fetch(request).catch(() => caches.match("/offline")));
});
