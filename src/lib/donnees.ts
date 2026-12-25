import "server-only";
import type { Option } from "@/components/ui/types";
import { aujourdhui } from "@/lib/format";
import { supabaseServeur } from "@/lib/supabase/serveur";

type Personne = { prenom?: string | null; nom?: string | null; email?: string | null } | null | undefined;
export const nomDe = (p: Personne, defaut = "Non renseigné") => [p?.prenom, p?.nom].filter(Boolean).join(" ") || p?.email || defaut;
const versOptions = <T extends { id: string }>(l: T[] | null, f: (x: T) => string): Option[] => (l ?? []).map((x) => ({ valeur: x.id, libelle: f(x) }));

export async function optionsProjets() {
  const s = await supabaseServeur();
  return versOptions((await s.from("projets").select("id, nom, reference").neq("statut", "ANNULE").order("created_at", { ascending: false }).limit(500)).data, (p) => `${p.nom} (${p.reference})`);
}
export async function optionsClients() {
  const s = await supabaseServeur();
  return versOptions((await s.from("clients").select("id, prenom, nom, telephone").order("nom").limit(1000)).data, (c) => nomDe(c) + (c.telephone ? `, ${c.telephone}` : ""));
}
export async function optionsChefs() {
  const s = await supabaseServeur();
  return versOptions((await s.from("profils").select("id, prenom, nom, email").eq("role", "CHEF_CHANTIER").eq("actif", true).order("nom")).data, (c) => nomDe(c));
}
export async function optionsEmployes() {
  const s = await supabaseServeur();
  return versOptions((await s.from("employes").select("id, prenom, nom, specialite").order("nom").limit(1000)).data, (e) => `${nomDe(e)}, ${e.specialite}`);
}
export async function optionsBiens(mode?: "LOCATION" | "VENTE") {
  const s = await supabaseServeur();
  let q = s.from("biens").select("id, titre, ville, zone").order("titre").limit(1000);
  if (mode) q = q.eq("mode", mode);
  return versOptions((await q).data, (b) => `${b.titre}, ${b.zone ?? b.ville}`);
}
/** Texte de recherche sans les caractères réservés des filtres. */
export const termes = (v: unknown) => (typeof v === "string" ? v.replace(/[^\p{L}\p{N} @._+'-]/gu, "").trim().slice(0, 60) : "");
export const choix = <T extends string>(v: unknown, liste: readonly T[]): T => (liste.includes(v as T) ? (v as T) : liste[0]);
export type Recherche = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export type Fil = { id: string; titre: string; detail: string; prive: boolean; dernier?: string; le?: string; nonLus: number };
/** Conversations accessibles, avec le nombre de messages non lus. */
export async function lireFils(moi: string, admin: boolean, prive: boolean): Promise<Fil[]> {
  const s = await supabaseServeur();
  const [{ data: messages }, { data: lectures }, { data: projets }, { data: profils }] = await Promise.all([
    s.from("messages").select("fil, projet_id, auteur_id, contenu, created_at").order("created_at", { ascending: false }).limit(500),
    s.from("lectures").select("fil, lu_le"),
    s.from("projets").select("id, nom, reference").neq("statut", "ANNULE").order("created_at", { ascending: false }).limit(200),
    admin ? s.from("profils").select("id, prenom, nom, email").eq("actif", true).neq("role", "EMPLOYE").neq("id", moi).limit(1000) : Promise.resolve({ data: [] }),
  ]);
  const lu = new Map((lectures ?? []).map((l) => [l.fil, l.lu_le]));
  const infos = new Map<string, Pick<Fil, "dernier" | "le" | "nonLus">>();
  for (const m of messages ?? []) {
    if (!m.fil) continue;
    const i = infos.get(m.fil) ?? { dernier: m.contenu, le: m.created_at, nonLus: 0 };
    if (m.auteur_id !== moi && m.created_at > (lu.get(m.fil) ?? "")) i.nonLus++;
    infos.set(m.fil, i);
  }
  const vide = { nonLus: 0 };
  const fils: Fil[] = [
    ...(prive && !admin ? [{ id: moi, titre: "La direction", detail: "Conversation privée", prive: true, ...(infos.get(moi) ?? vide) }] : []),
    ...(profils ?? []).filter((p) => infos.has(p.id)).map((p) => ({ id: p.id, titre: nomDe(p), detail: "Conversation privée", prive: true, ...infos.get(p.id)! })),
    ...(projets ?? []).map((p) => ({ id: p.id, titre: p.nom, detail: `Chantier ${p.reference}`, prive: false, ...(infos.get(p.id) ?? vide) })),
  ];
  return fils.sort((a, b) => (b.le ?? "").localeCompare(a.le ?? ""));
}

/** Lignes d'une requête. Une erreur de la base affiche la page d'erreur au lieu d'une liste vide trompeuse. */
export function lignes<T>(r: { data: T[] | null; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(r.error.message);
  return r.data ?? [];
}
export const moisCourant = () => `${aujourdhui().slice(0, 7)}-01`;
/** Loyers attendus pour un mois : un bail actif par ligne, avec ce qui a été payé. */
export async function loyersDuMois(mois: string) {
  const s = await supabaseServeur();
  const fin = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const [baux, paiements] = await Promise.all([
    s.from("baux").select("id, loyer_mensuel, biens(id, titre, zone, ville), clients(id, prenom, nom, telephone, profil_id)").eq("statut", "ACTIF").lte("date_debut", fin).or(`date_fin.is.null,date_fin.gte.${mois}`).limit(1000),
    s.from("paiements").select("bail_id, montant").eq("nature", "LOYER").eq("statut", "VALIDE").eq("periode", mois).limit(1000),
  ]);
  const payes = new Map<string, number>();
  for (const p of lignes(paiements)) if (p.bail_id) payes.set(p.bail_id, (payes.get(p.bail_id) ?? 0) + Number(p.montant));
  return lignes(baux).map((b) => ({ ...b, paye: payes.get(b.id) ?? 0, reste: Math.max(0, Number(b.loyer_mensuel) - (payes.get(b.id) ?? 0)) })).sort((a, b) => b.reste - a.reste);
}
