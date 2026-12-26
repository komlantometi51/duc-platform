// Garde la page « hors connexion », le logo, et la page du rapport du soir si la personne l'a déjà ouverte.
// Aucune autre page de l'espace n'est enregistrée. La page du rapport est effacée à la déconnexion.
const CACHE = "duc-v2", RAPPORT = "duc-rapport";
const FICHIERS = ["/hors-ligne.html", "/logo/duc-ingenierie-clair.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE && n !== RAPPORT).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(async () => {
    const page = u.pathname.startsWith("/equipe/rapport-du-soir/") && (await caches.open(RAPPORT).then((c) => c.match(u.pathname, { ignoreSearch: true, ignoreVary: true })));
    return page || caches.match("/hors-ligne.html");
  }));
  else if (u.pathname === FICHIERS[1]) e.respondWith(caches.match(FICHIERS[1]).then((r) => r ?? fetch(e.request)));
  // Les fichiers du site portent une empreinte : la version gardée est toujours la bonne.
  else if (u.pathname.startsWith("/_next/static/")) e.respondWith(fetch(e.request).catch(() => caches.open(RAPPORT).then((c) => c.match(e.request, { ignoreVary: true })).then((r) => r ?? Response.error())));
});
