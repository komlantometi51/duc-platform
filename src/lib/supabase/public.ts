import "server-only";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/base.types";
import { SUPABASE_CLE, SUPABASE_URL } from "@/lib/config";

/** Lecture des données publiques, sans session, gardée 60 secondes en mémoire. */
export const supabasePublic = () => createClient<Database>(SUPABASE_URL, SUPABASE_CLE, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (u, o) => fetch(u, { ...o, cache: undefined, next: { revalidate: 60, tags: ["vitrine"] } }) },
});
export const COLONNES_BIEN = "id, titre, type, mode, statut, adresse, ville, zone, latitude, longitude, loyer_mensuel, prix_vente, superficie, chambres, description, photos, publie, created_at";
export type Parametres = Database["public"]["Tables"]["parametres"]["Row"];
export const lireParametres = cache(async (): Promise<Partial<Parametres>> => (await supabasePublic().from("parametres").select("*").maybeSingle()).data ?? {});
/** La maison témoin est montrée tant que l'administrateur ne l'a pas retirée. */
export const temoinVisible = (p: Partial<Parametres>) => p.maison_temoin !== false;
/** La tour conceptuelle est montrée tant que l'administrateur ne l'a pas retirée. */
export const tourVisible = (p: Partial<Parametres>) => p.tour_visible !== false;
export const photoPublique = (chemin: string) => `${SUPABASE_URL}/storage/v1/object/public/vitrine/${chemin}`;
