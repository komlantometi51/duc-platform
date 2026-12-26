"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { traduire } from "@/lib/erreurs";
import { cheminPhoto } from "@/lib/ressources";
import { exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
import type { Resultat } from "@/app/espace/actions";

const uuid = z.uuid(), inconnu: Resultat = { ok: false, message: "Élément inconnu." };
const fini = (error: Parameters<typeof traduire>[0] | null, message: string): Resultat => { if (error) return { ok: false, message: traduire(error) }; revalidatePath("/", "layout"); return { ok: true, message }; };

export async function validerRapport(id: string): Promise<Resultat> {
  await exiger("ADMIN"); if (!uuid.safeParse(id).success) return inconnu;
  return fini((await (await supabaseServeur()).rpc("relire_rapport", { rapport: id, valide: true })).error, "Rapport validé.");
}
export async function demanderCorrection(id: string, donnees: FormData): Promise<Resultat> {
  await exiger("ADMIN"); if (!uuid.safeParse(id).success) return inconnu;
  const motif = String(donnees.get("motif") ?? "").trim().slice(0, 1000);
  if (motif.length < 5) return { ok: false, message: "Corrigez les champs signalés.", erreurs: { motif: "Expliquez ce qu'il faut corriger." } };
  return fini((await (await supabaseServeur()).rpc("relire_rapport", { rapport: id, valide: false, motif })).error, "Demande envoyée au responsable.");
}
export async function envoyerAuClient(id: string, donnees: FormData): Promise<Resultat> {
  await exiger("ADMIN"); if (!uuid.safeParse(id).success) return inconnu;
  const v = z.object({ travaux: z.string().trim().min(2, "Écrivez ce que le client doit savoir.").max(5000), points: z.string().trim().max(2000), photos: z.array(cheminPhoto).max(12) })
    .safeParse({ travaux: donnees.get("travaux"), points: donnees.get("points") ?? "", photos: donnees.getAll("photos") });
  if (!v.success) return { ok: false, message: v.error.issues[0].message };
  return fini((await (await supabaseServeur()).rpc("envoyer_au_client", { rapport: id, texte: v.data.travaux, points: v.data.points, avec_materiaux: donnees.get("materiaux") === "on", avec_effectif: donnees.get("effectif") === "on", photos: v.data.photos })).error, "Rapport envoyé au client.");
}
export async function retirerAuClient(id: string): Promise<Resultat> {
  await exiger("ADMIN"); if (!uuid.safeParse(id).success) return inconnu;
  const { data, error } = await (await supabaseServeur()).from("rapports_client").delete().eq("rapport_id", id).select("id");
  return error || data.length ? fini(error, "Rapport retiré de l'espace du client.") : inconnu;
}
/** Rapport de visite : visible par le client seulement après cet envoi. */
export async function publierVisiteChantier(id: string, envoye: boolean): Promise<Resultat> {
  await exiger("ADMIN"); if (!uuid.safeParse(id).success) return inconnu;
  const { data, error } = await (await supabaseServeur()).from("rapports").update({ envoye_le: envoye ? new Date().toISOString() : null }).eq("id", id).select("id");
  return error || data.length ? fini(error, envoye ? "Rapport envoyé au client." : "Rapport retiré de l'espace du client.") : inconnu;
}
