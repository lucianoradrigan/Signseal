// Service worker: caché por hash de /artifacts/ (la misma que usa la página; ver packages/vision/src/artifacts.ts).
// Solo sirve desde la caché lo que la página ya verificó por SHA-256; el resto va a la red sin tocarse.
const CACHE = "signseal-artifacts-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || !u.pathname.startsWith("/artifacts/") || !u.searchParams.has("sha256")) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request)) ?? fetch(e.request)));
});
