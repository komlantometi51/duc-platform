// Garde seulement la page « hors connexion » et le logo. Aucune donnée personnelle n'est enregistrée sur l'appareil.
const CACHE = "duc-v1";
const FICHIERS = ["/hors-ligne.html", "/logo/duc-ingenierie-clair.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("/hors-ligne.html")));
  else if (new URL(e.request.url).pathname === FICHIERS[1]) e.respondWith(caches.match(FICHIERS[1]).then((r) => r ?? fetch(e.request)));
});
