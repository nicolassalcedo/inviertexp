// InvierteXP Service Worker — offline real
// Sube CACHE_VERSION cada vez que publiques una nueva versión de index.html.
const CACHE_VERSION = "ixp-v2.7.0";
const APP_CACHE = `${CACHE_VERSION}-app`;
const FONT_CACHE = `${CACHE_VERSION}-fonts`;

const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./privacy.html",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(CACHE_VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // APIs en vivo (Wikipedia, CoinGecko): siempre a la red, nunca se cachean
  if (/wikipedia\.org$|coingecko\.com$/.test(url.hostname)) return;

  // Fuente opcional Nunito (Google Fonts): cache-first tras la primera visita con internet
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res.ok || res.type === "opaque") cache.put(req, res.clone());
          return res;
        } catch {
          return new Response("", { status: 503 });
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navegación: red primero (para recibir actualizaciones), caché como respaldo sin conexión
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(APP_CACHE).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(async () => (await caches.match("./index.html")) || caches.match("./"))
    );
    return;
  }

  // Resto de archivos propios: caché primero
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
