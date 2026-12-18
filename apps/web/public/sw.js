// Service worker: caché por hash de /artifacts/ (la misma que usa la página; ver packages/vision/src/artifacts.ts).
// Solo sirve desde la caché lo que la página ya verificó por SHA-256; el resto va a la red sin tocarse.
// I3.1 (D-I3.1-06): BUILD lo reescribe infra/build-site.mjs con el hash del build → cada build instala un SW nuevo y
// borra las cachés "signseal-app-*" de builds anteriores. La caché de artefactos no se borra: está direccionada por
// SHA-256 (?sha256=…), nunca puede servir una versión vieja, y vaciarla obligaría a volver a descargar los modelos.
const BUILD = "dev";
const CACHE = "signseal-artifacts-v1";
const APP_CACHE = `signseal-app-${BUILD}`;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("signseal-app-") && k !== APP_CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || !u.pathname.startsWith("/artifacts/") || !u.searchParams.has("sha256")) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request)) ?? fetch(e.request)));
});
