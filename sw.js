/* =========================================================
   SERVICE WORKER: keeps a copy of the app on the phone.
   - Cache first: files come from the phone's copy when it has them
     (fast second visit, works with no signal), else from the network
     (and are then saved).
   - Updates: js/boot.js checks version.json on every visit. When the
     version changed it deletes this cache and reloads once, so the
     new files come from the network.
   - Never saved: version.json, sw.js, other websites, partial (Range)
     requests, anything that isn't a plain GET.
   ========================================================= */
const CACHE = "fe-app";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  const rel = url.pathname.startsWith(scope.pathname) ? url.pathname.slice(scope.pathname.length) : null;
  if (rel === null || rel === "version.json" || rel === "sw.js") return;
  const nav = req.mode === "navigate";
  if (nav && rel !== "" && rel !== "index.html") return;
  // the page itself (with any ?options) is saved as index.html; files are saved without their ?query
  const key = nav ? new URL("index.html", scope).href : url.origin + url.pathname;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(key);
    if (hit) return hit;
    const res = await fetch(nav ? key : req.url, { cache: "no-cache", credentials: "same-origin" });
    if (res.ok && res.status === 200 && res.type === "basic") cache.put(key, res.clone()).catch(() => {});
    return res;
  })());
});
