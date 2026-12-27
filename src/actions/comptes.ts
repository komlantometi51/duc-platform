"use server";
import { rafraichir } from "@/lib/rafraichir";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { z } from "zod";
import { traduire } from "@/lib/erreurs";
import { RESSOURCES, erreursParChamp } from "@/lib/ressources";
import { exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
import type { Resultat } from "@/app/espace/actions";

export type Acces = { identifiant: string; motDePasse: string };
async function appeler<T>(corps: object): Promise<{ data: T } | { ok: false; message: string }> {
  const { data, error } = await (await supabaseServeur()).functions.invoke("creer-compte", { body: corps });
  if (!error) { rafraichir((corps as { action?: string }).action === "effacer" ? "biens" : undefined); return { data: data as T }; }
  const e = error instanceof FunctionsHttpError ? ((await error.context.json().catch(() => null)) as { erreur?: string } | null) : null;
  return { ok: false, message: e?.erreur ?? "Opération impossible pour le moment. Réessayez." };
}
/** Compte du personnel sans e-mail : identifiant et mot de passe temporaire, montrés une seule fois. */
export async function creerIdentifiant(employe: string | null, donnees: FormData): Promise<Resultat & { acces?: Acces }> {
  await exiger("ADMIN");
  const v = RESSOURCES.compte_equipe.safeParse(Object.fromEntries(donnees));
  if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
  if (employe !== null && !z.uuid().safeParse(employe).success) return { ok: false, message: "Élément inconnu." };
  const r = await appeler<Acces>({ action: "identifiant", ...v.data, employe_id: employe });
  return "data" in r ? { ok: true, message: "Compte créé.", acces: r.data } : r;
}
export async function reinitialiserAcces(id: string): Promise<Resultat & { acces?: Acces }> {
  await exiger("ADMIN");
  if (!z.uuid().safeParse(id).success) return { ok: false, message: "Élément inconnu." };
  const r = await appeler<Acces>({ action: "reinitialiser", id });
  return "data" in r ? { ok: true, message: "Nouveau mot de passe temporaire créé.", acces: r.data } : r;
}
export async function preparerTransfert(donnees: FormData): Promise<Resultat & { jeton?: string | null }> {
  await exiger("ADMIN");
  const v = RESSOURCES.transfert_admin.safeParse(Object.fromEntries(donnees));
  if (!v.success) return { ok: false, message: "Corrigez les champs signalés.", erreurs: erreursParChamp(v.error) };
  const r = await appeler<{ jeton: string | null }>({ action: "transfert", ...v.data });
  return "data" in r ? { ok: true, message: "Transfert préparé.", jeton: r.data.jeton } : r;
}
export async function annulerTransfert(): Promise<Resultat> {
  await exiger("ADMIN");
  const { error } = await (await supabaseServeur()).rpc("annuler_transfert");
  if (error) return { ok: false, message: traduire(error) };
  rafraichir();
  return { ok: true, message: "Transfert annulé. Le lien ne sert plus à rien." };
}
export async function accepterTransfert(): Promise<Resultat> {
  await exiger();
  const { error } = await (await supabaseServeur()).rpc("accepter_transfert");
  if (error) return { ok: false, message: traduire(error) };
  rafraichir();
  return { ok: true, message: "Vous êtes administrateur." };
}
export async function effacerDonneesTest(donnees: FormData): Promise<Resultat> {
  await exiger("ADMIN");
  const phrase = String(donnees.get("phrase") ?? "").trim();
  if (phrase !== "EFFACER LES DONNÉES DE TEST") return { ok: false, message: "Corrigez les champs signalés.", erreurs: { phrase: "Recopiez la phrase exactement, en majuscules." } };
  const r = await appeler({ action: "effacer", phrase, garder_vitrine: donnees.get("garder_vitrine") === "on" });
  return "data" in r ? { ok: true, message: "Données de test effacées." } : r;
}
