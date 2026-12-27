import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/base.types";
import { SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

/** Lecture des données publiques, sans session, gardée 60 secondes en mémoire, ou jusqu'à une modification faite par l'équipe. */
export const supabasePublic = () => createClient<Database>(SUPABASE_URL, SUPABASE_CLE, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (u, o) => fetch(u, { ...o, cache: undefined, next: { revalidate: 60, tags: ["vitrine"] } }) },
});
export const COLONNES_BIEN = "id, titre, type, mode, statut, adresse, ville, zone, latitude, longitude, loyer_mensuel, prix_vente, superficie, chambres, description, photos, publie, created_at";
export type Parametres = Database["public"]["Tables"]["parametres"]["Row"];
/**
 * Réponse d'une lecture publique. Si la base ne répond pas, on arrête là : le réseau continue de montrer la dernière bonne page,
 * au lieu de la remplacer par une page vide. Pendant la construction du site, une page vide est acceptée : elle est refaite une minute après.
 */
export function publique<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error && process.env.NEXT_PHASE !== "phase-production-build") throw new Error(r.error.message);
  return r.data;
}
export const lireParametres = cache(async (): Promise<Partial<Parametres>> => publique(await supabasePublic().from("parametres").select("*").maybeSingle()) ?? {});
/** La maison témoin est montrée tant que l'administrateur ne l'a pas retirée. */
export const temoinVisible = (p: Partial<Parametres>) => p.maison_temoin !== false;
/** La tour conceptuelle est montrée tant que l'administrateur ne l'a pas retirée. */
export const tourVisible = (p: Partial<Parametres>) => p.tour_visible !== false;
export const photoPublique = (chemin: string) => `${SUPABASE_URL}/storage/v1/object/public/vitrine/${chemin}`;
