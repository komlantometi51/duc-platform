"use server";
import { revalidatePath } from "next/cache";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseServeur } from "@/lib/supabase/serveur";
import { exiger, maFiche } from "@/lib/session";
import { RESSOURCES, erreursParChamp, type NomRessource } from "@/lib/ressources";
import { traduire } from "@/lib/erreurs";
import type { Database } from "@/lib/base.types";
import type { SceneVisite } from "@/lib/visite/glb";

export type Resultat = { ok: true; message: string; id?: string } | { ok: false; message: string; erreurs?: Record<string, string> };
type Table = keyof Database["public"]["Tables"];
const uuid = z.uuid();

// Ressource du formulaire vers table de la base, avec la clé utilisée.
const TABLES: Partial<Record<NomRessource, Table>> = { comptes: "profils", suivi: "projets", demande_projet: "projets", tour: "parametres",
  correction_depense: "depenses", correction_paiement: "paiements", correction_paie: "paies", compte_employe: "employes",
  fiche_stock: "stock", fin_intervention: "interventions_machine", livraison: "releves_stock", comptage: "releves_stock", reponse_materiel: "demandes_materiaux" };
const MODIFIABLES_SEULEMENT: NomRessource[] = ["profils", "comptes", "parametres", "tour", "suivi", "documents", "correction_depense", "correction_paiement", "correction_paie", "compte_employe", "fiche_stock", "fin_intervention", "reponse_materiel"];
// Ni paiement, ni paie, ni dépense : une transaction s'annule, elle ne s'efface pas.
const SUPPRIMABLES: Table[] = ["tour_tranches", "realisations", "biens", "clients", "contrats_gestion", "baux", "ventes", "taches", "projets", "jalons", "materiaux", "stock", "interventions_machine",
  "rapports", "documents", "machines", "employes", "affectations", "factures", "lignes_facture", "messages", "annonces", "contacts", "demandes_immo", "invitations", "notifications", "visites", "stock_chantier", "demandes_materiaux"];

/** Crée ou modifie une ligne. Les droits sont ceux de la personne connectée, contrôlés par la base. */
export async function enregistrer(ressource: NomRessource, id: string | null, donnees: FormData): Promise<Resultat> {
  const profil = await exiger();
  const schema = Object.hasOwn(RESSOURCES, ressource) ? RESSOURCES[ressource] : null;
  if (!schema || ["contact", "annulation", "transfert", "invitations", "compte_equipe", "transfert_admin"].includes(ressource)) return { ok: false, message: "Formulaire inconnu." };
  if (id !== null && id !== "true" && !uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  if (id === null && MODIFIABLES_SEULEMENT.includes(ressource)) return { ok: false, message: "Création impossible." };

  const lecture = schema.safeParse(Object.fromEntries(donnees));
  if (!lecture.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(lecture.error) };
  const valeurs: Record<string, unknown> = { ...(lecture.data as object) };
  if (ressource === "profils") id = profil.id;
  if (ressource === "demande_projet") Object.assign(valeurs, { client_id: (await maFiche())?.id, statut: "NOUVELLE_DEMANDE" });
  if (ressource === "demandes_immo") valeurs.utilisateur_id = profil.id;

  const s = await supabaseServeur();
  const table = TABLES[ressource] ?? (ressource as Table);
  const cle = table === "invitations" ? "email" : table === "solvabilites" ? "client_id" : "id";
  if (table === "solvabilites") {
    const { error } = await s.from("solvabilites").upsert(valeurs as never);
    if (error) return { ok: false, message: traduire(error) };
    revalidatePath("/", "layout");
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
  if (table === "visites") {
    const { data: v } = await s.from("visites").select("scenes").eq("id", id).maybeSingle();
    if (v) await s.storage.from("visites").remove((v.scenes as SceneVisite[]).map((x) => x.chemin));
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
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
  return { ok: true, message: "Transaction annulée. Elle reste visible dans l'historique." };
}

/** Termine la mission actuelle et en ouvre une autre. La base prévient l'ouvrier et le personnel. */
export async function transferer(affectation: string, donnees: FormData): Promise<Resultat> {
  await exiger();
  const v = RESSOURCES.transfert.safeParse(Object.fromEntries(donnees));
  if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
  if (!uuid.safeParse(affectation).success) return { ok: false, message: "Élément inconnu." };
  const s = await supabaseServeur(), x = v.data as { projet_id: string; fonction: string; date_debut: string; date_fin: string | null };
  const { error } = await s.rpc("transferer_ouvrier", { affectation, vers: x.projet_id, le: x.date_debut, fonction_: x.fonction, fin: x.date_fin ?? undefined });
  if (error) return { ok: false, message: traduire(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Transfert enregistré. La personne et l'équipe sont prévenues." };
}

/** Crée un compte. Renvoie un lien d'activation à usage unique, que l'administrateur transmet lui-même. */
export async function creerCompte(donnees: FormData): Promise<Resultat & { jeton?: string }> {
  await exiger("ADMIN");
  const v = RESSOURCES.invitations.safeParse(Object.fromEntries(donnees));
  if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
  const s = await supabaseServeur();
  const { data, error } = await s.functions.invoke("creer-compte", { body: v.data });
  if (error) {
    const corps = error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => null)) as { erreur?: string } | null) : null;
    return { ok: false, message: corps?.erreur ?? "Création impossible pour le moment. Réessayez." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Compte créé.", jeton: (data as { jeton: string }).jeton };
}
export async function activerCompte(id: string, actif: boolean): Promise<Resultat> {
  await exiger("ADMIN");
  if (!uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  const s = await supabaseServeur(), { data, error } = await s.from("profils").update({ actif }).eq("id", id).select("id");
  if (error) return { ok: false, message: traduire(error) };
  if (!data.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/", "layout");
  return { ok: true, message: actif ? "Compte réactivé." : "Compte désactivé. Cette personne n'a plus accès à rien." };
}

export async function repondreDevis(id: string, donnees: FormData): Promise<Resultat> {
  await exiger("CLIENT");
  const v = z.object({ reponse: z.enum(["ACCEPTE", "REFUSE"]), commentaire: z.string().trim().max(1000) }).safeParse(Object.fromEntries(donnees));
  if (!v.success || !uuid.safeParse(id).success) return { ok: false, message: "Réponse invalide." };
  const s = await supabaseServeur();
  const { error } = await s.from("reponses_devis").insert({ facture_id: id, client_id: (await maFiche())?.id ?? "", reponse: v.data.reponse, commentaire: v.data.commentaire || null });
  if (error) return { ok: false, message: traduire(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: v.data.reponse === "ACCEPTE" ? "Devis accepté." : "Devis refusé." };
}

export async function toutMarquerLu(): Promise<Resultat> {
  const profil = await exiger();
  const s = await supabaseServeur();
  const { error } = await s.from("notifications").update({ lu: true }).eq("utilisateur_id", profil.id).eq("lu", false);
  if (error) return { ok: false, message: traduire(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Tout est lu." };
}

const cibleVisite = z.string().regex(/^(bien|projet|realisation):[0-9a-f-]{36}$/, "Choisissez un bien, un chantier ou une réalisation.");
/** Visite virtuelle : les fichiers sont déjà dans le stockage, sous le dossier de la visite. */
export async function enregistrerVisite(id: string, nouvelle: boolean, donnees: FormData): Promise<Resultat> {
  await exiger("ADMIN");
  let scenes: unknown = null; try { scenes = JSON.parse(String(donnees.get("scenes"))); } catch { /* refusé ci-dessous */ }
  const v = z.object({
    titre: z.string().trim().min(2, "Donnez un titre.").max(150), genre: z.enum(["MODELE_3D", "PHOTOS_360"]), cible: cibleVisite,
    scenes: z.array(z.object({ chemin: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(glb|webp)$/), titre: z.string().trim().min(1, "Donnez un nom à chaque pièce.").max(60) })).min(1, "Ajoutez un fichier.").max(12),
  }).safeParse({ titre: donnees.get("titre"), genre: donnees.get("genre"), cible: donnees.get("cible"), scenes });
  if (!v.success) return { ok: false, message: v.error.issues[0]?.message ?? "Corrigez les champs." };
  if (!uuid.safeParse(id).success || v.data.scenes.some((x) => !x.chemin.startsWith(`${id}/`))) return { ok: false, message: "Fichier inconnu." };
  const [t, sur] = v.data.cible.split(":"), s = await supabaseServeur();
  const valeurs = { titre: v.data.titre, genre: v.data.genre, scenes: v.data.scenes, reel: donnees.get("reel") === "on", publie: donnees.get("publie") === "on", bien_id: t === "bien" ? sur : null, projet_id: t === "projet" ? sur : null, realisation_id: t === "realisation" ? sur : null };
  const avant = nouvelle ? null : (await s.from("visites").select("scenes").eq("id", id).maybeSingle()).data;
  const { data, error } = nouvelle ? await s.from("visites").insert({ id, ...valeurs }).select("id") : await s.from("visites").update(valeurs).eq("id", id).select("id");
  if (error) return { ok: false, message: traduire(error) };
  if (!data.length) return { ok: false, message: "Vous n'avez pas le droit de faire cette action." };
  const retires = ((avant?.scenes ?? []) as SceneVisite[]).map((x) => x.chemin).filter((c) => !valeurs.scenes.some((x) => x.chemin === c));
  if (retires.length) await s.storage.from("visites").remove(retires);
  revalidatePath("/", "layout");
  return { ok: true, message: valeurs.publie ? "Visite publiée." : "Visite enregistrée, pas encore publiée." };
}
export async function publierVisite(id: string, publie: boolean): Promise<Resultat> {
  await exiger("ADMIN");
  if (!uuid.safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  const { data, error } = await (await supabaseServeur()).from("visites").update({ publie: publie === true }).eq("id", id).select("id");
  if (error || !data.length) return { ok: false, message: error ? traduire(error) : "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/", "layout");
  return { ok: true, message: publie ? "Visite publiée." : "Visite retirée." };
}
export async function basculerMaisonTemoin(visible: boolean): Promise<Resultat> {
  await exiger("ADMIN");
  const { data, error } = await (await supabaseServeur()).from("parametres").update({ maison_temoin: visible === true }).eq("id", true).select("id");
  if (error || !data.length) return { ok: false, message: error ? traduire(error) : "Vous n'avez pas le droit de faire cette action." };
  revalidatePath("/", "layout");
  return { ok: true, message: visible ? "Maison témoin publiée." : "Maison témoin retirée du site." };
}
