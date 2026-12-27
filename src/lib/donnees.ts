import "server-only";
import { cache } from "react";
import type { Option } from "@/components/ui/types";
import { AUCUN, type Compteurs } from "@/lib/compteurs";
import { aujourdhui } from "@/lib/format";
import { adresseVisible } from "@/lib/identifiants";
import type { RUBRIQUES } from "@/lib/libelles";
import { supabaseServeur } from "@/lib/supabase/serveur";

type Personne = { prenom?: string | null; nom?: string | null; email?: string | null } | null | undefined;
export const nomDe = (p: Personne, defaut = "Non renseigné") => [p?.prenom, p?.nom].filter(Boolean).join(" ") || (p?.email && adresseVisible(p.email)) || defaut;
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
/** Personnes qui peuvent envoyer le rapport du soir : chefs de chantier et employés qui ont un compte. */
export async function optionsResponsables() {
  const s = await supabaseServeur();
  return versOptions((await s.from("profils").select("id, prenom, nom, email, role").in("role", ["CHEF_CHANTIER", "EMPLOYE"]).eq("actif", true).order("nom").limit(500)).data, (c) => `${nomDe(c)}, ${c.role === "EMPLOYE" ? "employé" : "chef de chantier"}`);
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

export type Fil = { id: string; genre: "EQUIPE" | "SUIVI" | "PRIVEE"; projet: string | null; titre: string; detail: string; categorie: keyof typeof RUBRIQUES; dernier?: string; le?: string; nonLus: number };
/** Nombres du menu et du tableau de bord, en une seule demande. En cas de panne, la page s'affiche sans eux. */
export const lireCompteurs = cache(async () => ({ ...AUCUN, ...((await (await supabaseServeur()).rpc("compteurs")).data as Partial<Compteurs> | null) }) as Compteurs & { redige?: number; types?: string[] | null });
/** Conversations de la personne connectée, les plus récentes d'abord, avec le nombre de messages non lus. `seule` : une conversation précise. */
export const lireFils = cache(async (limite = 60, cherche = "", seule = ""): Promise<Fil[]> => {
  const s = await supabaseServeur();
  return lignes(await s.rpc("mes_conversations", { limite, cherche: cherche || undefined, seule: seule || undefined })).map((c) => ({ id: c.id, genre: c.genre, projet: c.projet_id, titre: c.titre, detail: c.detail, categorie: c.categorie as Fil["categorie"], dernier: c.dernier ?? undefined, le: c.le ?? undefined, nonLus: c.non_lus }));
});
/** Chantiers visibles dans les documents, y compris pour la secrétaire et l'équipe : nom et référence seulement. */
export async function optionsDossiers() {
  const s = await supabaseServeur();
  return versOptions(lignes(await s.rpc("dossiers_chantiers")), (p) => `${p.nom} (${p.reference})`);
}

/** Lignes d'une requête. Une erreur de la base affiche la page d'erreur au lieu d'une liste vide trompeuse. */
export function lignes<T>(r: { data: T[] | null; error: { message: string } | null }): T[] {
  if (r.error) throw new Error(r.error.message);
  return r.data ?? [];
}
export const moisSuivant = (mois: string) => new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5, 7)), 1)).toISOString().slice(0, 10);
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
