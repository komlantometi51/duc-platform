"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { supabaseServeur } from "@/lib/supabase/serveur";
import { exiger, maFiche } from "@/lib/session";
import { RESSOURCES, erreursParChamp, type NomRessource } from "@/lib/ressources";
import { traduire } from "@/lib/erreurs";
import type { Database } from "@/lib/base.types";

export type Resultat = { ok: true; message: string; id?: string } | { ok: false; message: string; erreurs?: Record<string, string> };
type Table = keyof Database["public"]["Tables"];
const uuid = z.uuid();

// Ressource du formulaire vers table de la base, avec la clé utilisée.
const TABLES: Partial<Record<NomRessource, Table>> = { comptes: "profils", suivi: "projets", demande_projet: "projets",
  correction_depense: "depenses", correction_paiement: "paiements", correction_paie: "paies", compte_employe: "employes" };
const MODIFIABLES_SEULEMENT: NomRessource[] = ["profils", "comptes", "parametres", "suivi", "documents", "correction_depense", "correction_paiement", "correction_paie", "compte_employe"];
// Ni paiement, ni paie, ni dépense : une transaction s'annule, elle ne s'efface pas.
const SUPPRIMABLES: Table[] = ["realisations", "biens", "clients", "contrats_gestion", "baux", "ventes", "taches", "projets", "jalons", "materiaux", "stock",
  "rapports", "documents", "machines", "employes", "affectations", "factures", "lignes_facture", "messages", "annonces", "contacts", "demandes_immo", "invitations", "notifications"];

/** Crée ou modifie une ligne. Les droits sont ceux de la personne connectée, contrôlés par la base. */
export async function enregistrer(ressource: NomRessource, id: string | null, donnees: FormData): Promise<Resultat> {
  const profil = await exiger();
  const schema = Object.hasOwn(RESSOURCES, ressource) ? RESSOURCES[ressource] : null;
  if (!schema || ressource === "contact" || ressource === "annulation") return { ok: false, message: "Formulaire inconnu." };
  if (id !== null && id !== "true" && !uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  if (id === null && MODIFIABLES_SEULEMENT.includes(ressource)) return { ok: false, message: "Création impossible." };

  const lecture = schema.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(lecture.error) };
  const valeurs: Record<string, unknown> = { ...(lecture.data as object) };
  if (ressource === "profils") id = profil.id;
  if (ressource === "demande_projet") Object.assign(valeurs, { client_id: (await maFiche())?.id, statut: "NOUVELLE_DEMANDE" });
  if (ressource === "demandes_immo") valeurs.utilisateur_id = profil.id;
  if (ressource === "invitations") valeurs.cree_par = profil.id;

  const s = await supabaseServeur();
  const table = TABLES[ressource] ?? (ressource as Table);
  const cle = table === "invitations" ? "email" : table === "solvabilites" ? "client_id" : "id";
  if (table === "solvabilites") {
    const { error } = await s.from("solvabilites").upsert(valeurs as never);
    if (error) return { ok: false, message: traduire(error) };
    revalidatePath("/espace", "layout");
    return { ok: true, message: "Enregistré." };
  }
  // Le nom de table est validé ci-dessus ; le typage générique n'apporte rien ici.
  const requete = id === null
    ? s.from(table).insert(valeurs as never).select(cle)
    : s.from(table).update(valeurs as never).eq(cle as never, id as never).select(cle);
  const { data, error } = await requete;
  if (error) return { ok: false, message: traduire(error) };
  if (!data?.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Enregistré.", id: String((data[0] as unknown as Record<string, unknown>)[cle]) };
}

export async function supprimer(table: string, id: string): Promise<Resultat> {
  await exiger();
  if (!SUPPRIMABLES.includes(table as Table)) return { ok: false, message: "Suppression impossible." };
  if (table !== "invitations" && !uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  const s = await supabaseServeur();

  if (table === "documents") {
    const { data: doc } = await s.from("documents").select("chemin").eq("id", id).maybeSingle();
    if (doc) await s.storage.from("documents").remove([doc.chemin]);
  }
  if (table === "biens" || table === "realisations" || table === "rapports") {
    const { data: ligne } = await s.from(table).select("photos").eq("id", id).maybeSingle();
    const { data, error } = await s.from(table).delete().eq("id", id).select("id");
    if (error) return { ok: false, message: traduire(error) };
    if (!data.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
    if (ligne?.photos.length) await s.storage.from(table === "rapports" ? "photos-chantier" : "vitrine").remove(ligne.photos);
  } else {
    const cle = table === "invitations" ? "email" : "id";
    const { data, error } = await s.from(table as Table).delete().eq(cle as never, id as never).select(cle);
    if (error) return { ok: false, message: traduire(error) };
    if (!data?.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Supprimé." };
}

const CHANGEMENTS = {
  jalons: z.object({ statut: RESSOURCES.jalons.shape.statut }),
  materiaux: z.object({ statut: RESSOURCES.materiaux.shape.statut }),
  documents: z.object({ statut: RESSOURCES.documents.shape.statut }),
  factures: z.object({ statut: z.enum(["EN_ATTENTE", "ANNULE"]) }),
  contacts: z.object({ statut: z.enum(["NOUVELLE", "TRAITEE"]) }),
  demandes_immo: z.object({ statut: z.enum(["NOUVELLE", "TRAITEE"]) }),
  taches: z.object({ statut: RESSOURCES.taches.shape.statut }),
} as const;

/** Change le statut d'une ligne en un clic. */
export async function changerStatut(table: keyof typeof CHANGEMENTS, id: string, statut: string): Promise<Resultat> {
  await exiger();
  const lecture = Object.hasOwn(CHANGEMENTS, table) ? CHANGEMENTS[table].safeParse({ statut }) : null;
  if (!lecture?.success || !uuid.safeParse(id).success) return { ok: false, message: "Changement impossible." };
  const s = await supabaseServeur();
  const { data, error } = await s.from(table).update(lecture.data as never).eq("id", id).select("id");
  if (error) return { ok: false, message: traduire(error) };
  if (!data.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/espace", "layout");
  return { ok: true, message: "Statut mis à jour." };
}

/** Annule un paiement, une paie ou une dépense. La ligne et son ancienne version restent dans l'historique. */
export async function annulerTransaction(table: string, id: string, donnees: FormData): Promise<Resultat> {
  await exiger();
  const lecture = RESSOURCES.annulation.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(lecture.error) };
  if (!["paiements", "paies", "depenses"].includes(table) || !uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  const s = await supabaseServeur();
  const { data, error } = await s.from(table as "paiements").update({ statut: "ANNULE", motif: lecture.data.motif }).eq("id", id).select("id");
  if (error) return { ok: false, message: traduire(error) };
  if (!data.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/espace", "layout");
  return { ok: true, message: "Transaction annulée. Elle reste visible dans l'historique." };
}

export async function repondreDevis(id: string, donnees: FormData): Promise<Resultat> {
  await exiger("CLIENT");
  const v = z.object({ reponse: z.enum(["ACCEPTE", "REFUSE"]), commentaire: z.string().trim().max(1000) }).safeParse(Object.fromEntries(donnees));
  if (!v.success || !uuid.safeParse(id).success) return { ok: false, message: "Réponse invalide." };
  const s = await supabaseServeur();
  const { error } = await s.from("reponses_devis").insert({ facture_id: id, client_id: (await maFiche())?.id ?? "", reponse: v.data.reponse, commentaire: v.data.commentaire || null });
  if (error) return { ok: false, message: traduire(error) };
  revalidatePath("/espace", "layout");
  return { ok: true, message: v.data.reponse === "ACCEPTE" ? "Devis accepté." : "Devis refusé." };
}

export async function toutMarquerLu(): Promise<Resultat> {
  const profil = await exiger();
  const s = await supabaseServeur();
  const { error } = await s.from("notifications").update({ lu: true }).eq("utilisateur_id", profil.id).eq("lu", false);
  if (error) return { ok: false, message: traduire(error) };
  revalidatePath("/espace", "layout");
  return { ok: true, message: "Tout est lu." };
}
