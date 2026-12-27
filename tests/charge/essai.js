// Essai de charge k6, sur la base et le site LOCAUX, avec des comptes fictifs (voir docs/RAPPORT-CHARGE.md).
// Un utilisateur virtuel = une personne : elle ouvre le site, se connecte, change de page, lit et écrit des
// messages, joint des photos, et garde le temps réel ouvert comme le fait son navigateur.
import http from "k6/http";
import exec from "k6/execution";
import { Counter, Gauge, Rate, Trend } from "k6/metrics";
import { WebSocket } from "k6/websockets";
import { clearInterval, setInterval, setTimeout } from "k6/timers";
import encoding from "k6/encoding";
import crypto from "k6/crypto";

const a = JSON.parse(open("./.acces.json")), GENS = Number(__ENV.GENS || 100), RAMPE = Number(__ENV.RAMPE || 40), PALIER = Number(__ENV.PALIER || 90), PAUSE = Number(__ENV.PAUSE || 20);
const SITES = (__ENV.SITES || "http://localhost:3100").split(","), ANCIEN = __ENV.COMPORTEMENT === "ancien", NOM = __ENV.NOM || `essai-${GENS}`;
for (const u of [a.api, ...SITES]) if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(u)) throw new Error("Refusé : cet essai ne vise que cette machine.");
const PHOTO = crypto.randomBytes(Number(__ENV.PHOTO || 220) * 1024); new Uint8Array(PHOTO).set([0xff, 0xd8, 0xff, 0xe0]);

const D = ["p(50)", "p(95)", "p(99)", "max", "count"];
export const options = {
  scenarios: { gens: { executor: "per-vu-iterations", vus: GENS, iterations: 1, maxDuration: `${RAMPE + PALIER + 45}s`, gracefulStop: "5s" } },
  summaryTrendStats: D, discardResponseBodies: false, noCookiesReset: true, setupTimeout: "10s",
  thresholds: { erreurs: ["rate<0.01"], reponses: ["p(95)<2000"], "duree_connexion": ["p(95)<2000"], duree_page_privee: ["p(95)<2000"], duree_page_publique: ["p(95)<2000"], duree_message: ["p(95)<2000"], duree_fichier: ["p(95)<2000"] },
};
const erreurs = new Rate("erreurs"), reponses = new Trend("reponses", true), reel = new Trend("delai_temps_reel", true), ouverts = new Gauge("temps_reel_ouverts"), refus = new Counter("temps_reel_refus"), connectes = new Counter("personnes_connectees"), reprises = new Counter("reprises_connexion");
const T = {}; for (const n of ["connexion", "page_privee", "page_publique", "message", "fichier", "actualisation", "compteurs"]) T[n] = new Trend(`duree_${n}`, true);
const pannes = {}; for (const n of ["connexion", "page_privee", "page_publique", "message", "fichier", "actualisation", "compteurs"]) pannes[n] = new Counter(`pannes_${n}`);

const PUBLIQUES = ["/", "/services", "/immobilier", "/realisations", "/contact", "/tour"];
const PAGES = {
  client: ["", "/chantiers", "/annonces", "/documents", "/factures", "/paiements", "/rapports", "/notifications"], location: ["", "/logements", "/mon-bail", "/loyers", "/annonces", "/notifications"],
  employe: ["", "/mon-chantier", "/taches", "/annonces", "/calendrier"], chef: ["", "/chantiers", "/equipes", "/moyens", "/carte", "/documents"],
  btp: ["", "/chantiers", "/equipes", "/clients", "/factures"], immo: ["", "/biens", "/contrats", "/demandes", "/finances"], secretaire: ["", "/documents", "/finances", "/annonces"],
};
const LOTS = [["client", 600], ["location", 250], ["employe", 120], ["chef", 20], ["btp", 2], ["immo", 2], ["secretaire", 6]];
function personne(vu) { let i = (vu * 611) % 1000; for (const [g, n] of LOTS) { if (i < n) return { genre: g, email: `${g}${i + 1}@charge.test`, base: g === "client" || g === "location" ? `/${g}` : "/equipe" }; i -= n; } }
const attendre = (s) => new Promise((r) => setTimeout(r, s * 1000)), hasard = (l) => l[Math.floor(Math.random() * l.length)];

export default async function () {
  const vu = exec.vu.idInTest, site = SITES[vu % SITES.length], moi = personne(vu), debut = exec.scenario.startTime, fin = debut + (RAMPE + PALIER) * 1000;
  let jeton = "", id = "", cookie = "", ici = moi.base, finSession = false;
  const noter = (genre, r, bon) => { const ok = bon === undefined ? r.status >= 200 && r.status < 300 : bon; T[genre].add(r.timings.duration); reponses.add(r.timings.duration); erreurs.add(!ok); if (!ok) { pannes[genre].add(1); if (__ENV.DETAIL) console.error(genre, r.status, r.url, String(r.error || r.body).slice(0, 200)); } return ok; };
  const page = async (chemin, genre, plus = {}) => { const r = await http.asyncRequest("GET", site + chemin, null, { headers: Object.assign(cookie ? { cookie } : {}, plus), redirects: 0, timeout: "30s", tags: { name: chemin.split("?")[0] } }); return noter(genre, r, r.status === 200 && String(r.body).includes('id="contenu"')); };
  const api = (methode, chemin, corps, plus) => http.asyncRequest(methode, a.api + chemin, corps, { headers: Object.assign({ apikey: a.cle, authorization: `Bearer ${jeton}`, "content-type": "application/json", prefer: "return=representation" }, plus), timeout: "30s", tags: { name: chemin.split("?")[0].split("/").slice(0, 5).join("/") } });

  await attendre((RAMPE * (vu - 1)) / GENS);
  // 1. Accueil du site, formulaire de connexion, connexion, tableau de bord.
  await page("/", "page_publique"); await attendre(1 + Math.random() * 2);
  await page(`/connexion?profil=${moi.base === "/equipe" ? "employe" : moi.genre}`, "page_publique"); await attendre(2 + Math.random() * 3);
  // Le nouveau formulaire réessaie tout seul quand le service est débordé (quatre fois au plus). La durée comptée va du premier clic à la réussite.
  const clic = Date.now(); let c;
  for (let essai = 0; ; essai++) {
    c = await http.asyncRequest("POST", `${a.api}/auth/v1/token?grant_type=password`, JSON.stringify({ email: moi.email, password: a.secret }), { headers: { apikey: a.cle, "content-type": "application/json" }, timeout: "30s", tags: { name: "/auth/v1/token" } });
    if (c.status === 200 || ANCIEN || essai === 4 || !(c.status === 0 || c.status === 429 || c.status >= 500)) break;
    reprises.add(1); await attendre(1 + (c.status === 429 ? 4 : 2) * Math.pow(1.8, essai) * (0.6 + Math.random() * 0.8));
  }
  const total = Date.now() - clic; T.connexion.add(total); reponses.add(total); erreurs.add(c.status !== 200);
  if (c.status !== 200) { pannes.connexion.add(1); if (__ENV.DETAIL) console.error("connexion", c.status, String(c.error || c.body).slice(0, 200)); return; }
  connectes.add(1);
  const s = c.json(); jeton = s.access_token; id = s.user.id;
  const v = `base64-${encoding.b64encode(c.body, "rawurl")}`; cookie = v.length <= 3180 ? `sb-127-auth-token=${v}` : v.match(/.{1,3180}/g).map((x, i) => `sb-127-auth-token.${i}=${x}`).join("; ");
  await page(moi.base, "page_privee");
  const fils = await api("POST", "/rest/v1/rpc/mes_conversations", "{}"), liste = fils.status === 200 ? fils.json() : [], fil = moi.genre === "client" ? liste.find((f) => f.genre === "SUIVI") : liste.find((f) => f.genre === "PRIVEE" || f.genre === "SUIVI");

  // 2. Temps réel : une seule prise par personne, avec une ou plusieurs écoutes, comme la bibliothèque Supabase.
  let prise = null, ref = 0; // Une actualisation ne demande que les données de la page (« RSC »), pas le document entier.
  const actualiser = async () => { const r = await http.asyncRequest("GET", `${site}${ici}${ici.includes("?") ? "&" : "?"}_rsc=`, null, { headers: { cookie, rsc: "1" }, redirects: 0, timeout: "30s", tags: { name: "actualisation" } }); return noter("actualisation", r, r.status === 200); };
  const envoyer = (o) => { if (prise && prise.readyState === 1) prise.send(JSON.stringify(o)); };
  const ouvrir = () => new Promise((pret) => {
    prise = new WebSocket(`${a.api.replace("http", "ws")}/realtime/v1/websocket?apikey=${a.cle}&vsn=1.0.0`);
    let battement; const ma = prise;
    ma.onopen = () => { ouverts.add(1); battement = setInterval(() => { if (ma.readyState === 1) ma.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: `${++ref}` })); }, 25000); pret(); };
    ma.onclose = () => { clearInterval(battement); if (prise === ma) prise = null; };
    ma.onerror = (e) => { refus.add(1); if (__ENV.DETAIL) console.error("ws", e.error); pret(); };
    ma.onmessage = (e) => {
      const m = JSON.parse(e.data); if (finSession) return;
      if (m.event === "phx_reply" && m.payload.status === "error") { refus.add(1); if (__ENV.DETAIL) console.error("ws", e.data.slice(0, 300)); }
      if (m.event !== "postgres_changes") return;
      const l = m.payload.data.record;
      if (m.payload.data.table === "messages") { const t = /^Essai (\d+)/.exec(l.contenu); if (t) reel.add(Date.now() - Number(t[1])); if (ANCIEN) void lu().then(actualiser); else if (l.auteur_id !== id) void lu().then(() => compter(true)); }
      else if (ANCIEN) void actualiser(); else if (!String(l.lien).includes(fil.id)) { relire(); void compter(true); }
    };
  });
  // Nouveau comportement : nombres du menu au plus toutes les 30 secondes, page relue au plus toutes les 5 secondes.
  let compte = Date.now(), relu = 0, attend = false;
  const compter = async (force) => { if (!force && Date.now() - compte < 30000) return; compte = Date.now(); noter("compteurs", await api("POST", "/rest/v1/rpc/compteurs", "{}")); };
  const relire = () => { if (attend) return; attend = true; setTimeout(() => { attend = false; relu = Date.now(); if (!finSession && prise) void actualiser(); }, Math.max(300, 5000 - (Date.now() - relu))); };
  const ecouter = (nom, ...tables) => envoyer({ topic: `realtime:${nom}`, event: "phx_join", ref: `${++ref}`, join_ref: `${ref}`, payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "", enabled: false }, postgres_changes: tables.map(([table, filter]) => ({ event: "INSERT", schema: "public", table, filter })), private: false }, access_token: jeton } });
  const quitter = (nom) => envoyer({ topic: `realtime:${nom}`, event: "phx_leave", payload: {}, ref: `${++ref}` });
  const lu = () => api("POST", "/rest/v1/lectures?on_conflict=fil,utilisateur_id", JSON.stringify({ fil: fil.id, utilisateur_id: id, lu_le: new Date().toISOString() }), { prefer: "resolution=merge-duplicates,return=minimal" });
  if (ANCIEN) { await ouvrir(); ecouter(`notifications-${id}`, ["notifications", `utilisateur_id=eq.${id}`]); }

  // 3. Lecture et écriture jusqu'à la fin du palier.
  while (Date.now() < fin) {
    await attendre(PAUSE * (0.5 + Math.random())); if (Date.now() >= fin) break;
    const de = Math.random();
    if (de < 0.12) await page(hasard(PUBLIQUES), "page_publique");
    else if (de < 0.72 || !fil) { ici = moi.base + hasard(PAGES[moi.genre]); await page(ici, "page_privee"); if (!ANCIEN) await compter(); }
    else {
      ici = `${moi.base}/messages?fil=${fil.id}`; await page(ici, "page_privee");
      if (!ANCIEN) await ouvrir();
      if (ANCIEN) { ecouter(`fil-${fil.id}`, ["messages", `conversation_id=eq.${fil.id}`]); await lu(); await actualiser(); }
      else { ecouter(`fil-${fil.id}`, ["messages", `conversation_id=eq.${fil.id}`], ["notifications", `utilisateur_id=eq.${id}`]); await api("GET", `/rest/v1/messages?select=id,contenu&conversation_id=eq.${fil.id}&created_at=gte.${new Date(Date.now() - 10000).toISOString()}&order=created_at&limit=200`); await lu(); await compter(true); }
      await attendre(4 + Math.random() * 6);
      let piece = null;
      if (de > 0.92) {
        const chemin = `${fil.id}/${crypto.randomUUID ? crypto.randomUUID() : uuid()}.jpg`, t = Date.now();
        const r1 = await http.asyncRequest("POST", `${a.api}/storage/v1/object/messages/${chemin}`, PHOTO, { headers: { apikey: a.cle, authorization: `Bearer ${jeton}`, "content-type": "image/jpeg" }, timeout: "30s", tags: { name: "/storage/v1/object/messages" } });
        const r2 = r1.status === 200 ? await api("POST", "/rest/v1/pieces_jointes?select=id", JSON.stringify({ conversation_id: fil.id, nom: "photo.jpg", chemin, taille: PHOTO.byteLength, mime: "image/jpeg" })) : r1;
        const r3 = r2.status === 201 ? await api("POST", "/functions/v1/verifier-fichier", JSON.stringify({ id: r2.json()[0].id, sorte: "piece" })) : r2;
        const ok = r3.status === 200; T.fichier.add(Date.now() - t); erreurs.add(!ok); if (ok) piece = r2.json()[0].id; else { pannes.fichier.add(1); if (__ENV.DETAIL) console.error("fichier", r1.status, r2.status, r3.status, String(r3.body).slice(0, 200)); }
      }
      noter("message", await api("POST", "/rest/v1/messages?select=*", JSON.stringify({ conversation_id: fil.id, contenu: `Essai ${Date.now()}`, piece_id: piece })));
      await attendre(4 + Math.random() * 6);
      if (ANCIEN) quitter(`fil-${fil.id}`); else if (prise) { ouverts.add(0); prise.close(); }
    }
  }
  finSession = true; if (prise) prise.close();
}
const uuid = () => "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

export function handleSummary(d) {
  const m = d.metrics, v = (n, k) => { const x = m[n] && m[n].values[k]; return x === undefined ? null : Math.round(x * 100) / 100; };
  const lignes = Object.keys(T).filter((n) => v(`duree_${n}`, "count")).map((n) => ({ quoi: n, nombre: v(`duree_${n}`, "count"), median: v(`duree_${n}`, "p(50)"), p95: v(`duree_${n}`, "p(95)"), p99: v(`duree_${n}`, "p(99)"), max: v(`duree_${n}`, "max"), pannes: v(`pannes_${n}`, "count") || 0 }));
  const r = { nom: NOM, gens: GENS, rampe: RAMPE, palier: PALIER, pause: PAUSE, connectes: v("personnes_connectees", "count"), erreurs_pour_cent: Math.round((v("erreurs", "rate") || 0) * 10000) / 100, reponses_p95: v("reponses", "p(95)"), requetes: v("http_reqs", "count"), par_seconde: v("http_reqs", "rate"), temps_reel: { p50: v("delai_temps_reel", "p(50)"), p95: v("delai_temps_reel", "p(95)"), recus: v("delai_temps_reel", "count"), refus: v("temps_reel_refus", "count") || 0 }, reprises_connexion: v("reprises_connexion", "count") || 0, lignes };
  let t = `\n${NOM} : ${r.connectes}/${GENS} connectés, erreurs ${r.erreurs_pour_cent} %, p95 ${r.reponses_p95} ms, ${r.requetes} requêtes (${r.par_seconde}/s), temps réel p95 ${r.temps_reel.p95} ms (${r.temps_reel.recus} reçus, ${r.temps_reel.refus} refus), connexions réessayées ${r.reprises_connexion}\n`;
  for (const l of lignes) t += `  ${l.quoi.padEnd(14)} n=${String(l.nombre).padEnd(6)} médiane=${l.median} p95=${l.p95} p99=${l.p99} max=${l.max} pannes=${l.pannes}\n`;
  return { stdout: t, [`/essai/resultats/${NOM}.json`]: JSON.stringify(r, null, 1) };
}
