// Rapport du soir sans connexion : brouillons et photos gardés sur le téléphone, page gardée en cache, envoi au retour du réseau.
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { traduire } from "@/lib/erreurs";
import type { Json } from "@/lib/base.types";

export type LigneMateriau = { stock_id: string | null; nom: string; unite: string; recu: string; utilise: string; compte: string };
export type Saisie = {
  travaille: boolean; travaux: string; presents: string[]; autres: string; materiaux: LigneMateriau[]; manquants: { nom: string; quantite: string }[];
  pannes: string; problemes: string; note: string; photos: { chemin: string; envoyee: boolean }[];
};
export type Brouillon = { cle: string; moi: string; chantier: string; nom: string; jour: string; saisie: Saisie; aEnvoyer: boolean; refus?: string };

const PAGES = "duc-rapport", BASE = "duc-rapports";
function ouvrir(): Promise<IDBDatabase> {
  return new Promise((ok, non) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("brouillons", { keyPath: "cle" }); r.result.createObjectStore("photos"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error);
  });
}
async function agir<T>(magasin: "brouillons" | "photos", mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await ouvrir();
  try {
    return await new Promise<T>((ok, non) => { const t = db.transaction(magasin, mode), r = f(t.objectStore(magasin)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => non(t.error); });
  } finally { db.close(); }
}
export const cleBrouillon = (moi: string, chantier: string, jour: string) => `${moi}:${chantier}:${jour}`;
export const lireBrouillon = (cle: string) => agir<Brouillon | undefined>("brouillons", "readonly", (s) => s.get(cle)).catch(() => undefined);
let ecriture: Promise<unknown> = Promise.resolve();
/** Une écriture après l'autre : la dernière frappe est toujours celle qui reste. */
export function ecrireBrouillon(b: Brouillon) {
  const suite = ecriture.then(() => agir("brouillons", "readwrite", (s) => s.put(b)));
  ecriture = suite.catch(() => undefined);
  return suite;
}
export const garderPhoto = async (chemin: string, b: Blob) => { const octets = await b.arrayBuffer(); await agir("photos", "readwrite", (s) => s.put(octets, chemin)); };
export const lirePhoto = async (chemin: string) => { const o = await agir<ArrayBuffer | undefined>("photos", "readonly", (s) => s.get(chemin)).catch(() => undefined); return o && new Blob([o], { type: "image/webp" }); };
export const oublierPhoto = (chemin: string) => agir("photos", "readwrite", (s) => s.delete(chemin)).catch(() => undefined);
export async function effacerBrouillon(b: Brouillon) {
  await agir("brouillons", "readwrite", (s) => s.delete(b.cle));
  for (const p of b.saisie.photos) await oublierPhoto(p.chemin);
}
export const enAttente = async (moi: string) => (await agir<Brouillon[]>("brouillons", "readonly", (s) => s.getAll()).catch(() => [])).filter((b) => b.moi === moi && b.aEnvoyer);

/** « 12,5 » devient 12.5 ; vide devient `null`. */
export const enNombre = (v: string) => { const n = Number(v.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".")); return v.trim() && Number.isFinite(n) ? n : null; };
export type Envoi = { etat: "envoye" } | { etat: "attente" } | { etat: "refuse"; message: string };
let enCours: Promise<unknown> = Promise.resolve();
/** Envoie les photos puis le rapport. Répéter l'envoi du même brouillon ne crée jamais de doublon. */
export function envoyer(cle: string): Promise<Envoi> {
  const suite = enCours.then(() => tenter(cle), () => tenter(cle));
  enCours = suite;
  return suite;
}
async function tenter(cle: string): Promise<Envoi> {
  const b = await lireBrouillon(cle);
  if (!b) return { etat: "envoye" };
  if (!navigator.onLine) return { etat: "attente" };
  const s = supabaseNavigateur(), x = b.saisie;
  try {
    for (const p of x.photos) if (!p.envoyee) {
      const blob = await lirePhoto(p.chemin);
      if (blob) {
        const { error } = await s.storage.from("photos-chantier").upload(p.chemin, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error && !/exist|duplicate/i.test(error.message)) {
          const code = "status" in error ? Number(error.status) : 0;
          if (code >= 400 && code < 500 && code !== 401 && code !== 408 && code !== 429) return refuser(b, "Une photo n'a pas pu être envoyée. Retirez-la et réessayez.");
          return { etat: "attente" };
        }
      }
      p.envoyee = true;
      await ecrireBrouillon(b);
    }
    const r = {
      projet_id: b.chantier, jour: b.jour, travaille: x.travaille, travaux: x.travaux, presents: x.travaille ? x.presents : [], autres_presents: x.travaille ? Math.round(enNombre(x.autres) ?? 0) : 0,
      materiaux: x.materiaux.filter((m) => m.nom.trim() && [m.recu, m.utilise, m.compte].some((v) => enNombre(v) !== null)).map((m) => ({ stock_id: m.stock_id, nom: m.nom.trim(), unite: m.unite.trim(), recu: enNombre(m.recu) ?? 0, utilise: enNombre(m.utilise) ?? 0, compte: enNombre(m.compte) })),
      manquants: x.manquants.filter((m) => m.nom.trim().length > 1).map((m) => ({ nom: m.nom.trim(), quantite: enNombre(m.quantite), unite: enNombre(m.quantite) === null && m.quantite.trim() ? m.quantite.trim().slice(0, 30) : null })),
      pannes: x.pannes, problemes: x.problemes, note_interne: x.note, photos: x.photos.map((p) => p.chemin),
    };
    const { error } = await s.rpc("envoyer_rapport_soir", { r: r as unknown as Json });
    if (!error) { await effacerBrouillon(b); return { etat: "envoye" }; }
    // Sans code, la requête n'est pas arrivée : on garde tout et on recommence plus tard.
    if (!error.code || /^(PGRST30|08|5)/.test(error.code)) return { etat: "attente" };
    return refuser(b, traduire(error));
  } catch { return { etat: "attente" }; }
}
async function refuser(b: Brouillon, message: string): Promise<Envoi> {
  await ecrireBrouillon({ ...b, aEnvoyer: false, refus: message });
  return { etat: "refuse", message };
}
/** Garde la page du rapport et ses fichiers pour l'ouvrir sans réseau. Effacée à la déconnexion. */
export async function garderPage(chemin: string) {
  if (!("caches" in window) || process.env.NODE_ENV !== "production") return;
  try {
    const c = await caches.open(PAGES), r = await fetch(chemin, { headers: { accept: "text/html" } });
    if (!r.ok || r.redirected) return;
    await c.put(chemin, r);
    const fichiers = [...new Set(performance.getEntriesByType("resource").map((e) => e.name).filter((n) => n.startsWith(`${location.origin}/_next/static/`)))];
    await Promise.all(fichiers.map(async (f) => { if (!(await c.match(f))) await c.add(f).catch(() => {}); }));
  } catch { /* Sans réseau, la version déjà gardée reste valable. */ }
}
export async function oublierPages() { if ("caches" in window) await caches.delete(PAGES).catch(() => false); }
