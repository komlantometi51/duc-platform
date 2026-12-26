import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServeur } from "@/lib/supabase/serveur";
import type { Database } from "@/lib/base.types";

export type Role = Database["public"]["Enums"]["role_utilisateur"];
export type Profil = Database["public"]["Tables"]["profils"]["Row"];

export const profilActuel = cache(async (): Promise<Profil | null> => {
  const s = await supabaseServeur();
  const { data } = await s.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) return null;
  const { data: profil } = await s.from("profils").select("*").eq("id", id).maybeSingle();
  return profil;
});

/** À appeler en tête de chaque page de l'espace. Redirige si la personne n'a pas le bon rôle. */
export async function exiger(...roles: Role[]): Promise<Profil> {
  const profil = await profilActuel();
  if (!profil) redirect("/connexion");
  if (!profil.actif) redirect("/compte-desactive");
  if (roles.length && !roles.includes(profil.role)) redirect("/espace");
  return profil;
}

/** Accès résumés de la personne. La base applique les mêmes règles : ceci ne sert qu'à l'affichage. */
export function droits(p: Pick<Profil, "role" | "departement">) {
  const admin = p.role === "ADMIN";
  const btp = admin || (p.role === "CHEF_DEPARTEMENT" && p.departement === "BTP");
  const immo = admin || (p.role === "CHEF_DEPARTEMENT" && p.departement === "IMMOBILIER");
  return { admin, btp, immo, chef: p.role === "CHEF_CHANTIER", encadreBtp: btp || p.role === "CHEF_CHANTIER", employe: p.role === "EMPLOYE", secretaire: p.role === "SECRETAIRE", client: p.role === "CLIENT", personnel: p.role !== "CLIENT" };
}
export type Droits = ReturnType<typeof droits>;
/** Pour les pages réservées : `avoir("immo")` accepte l'administrateur et le chef du département immobilier. */
export async function avoir(...cles: (keyof Droits)[]) {
  const profil = await exiger();
  const d = droits(profil);
  if (!cles.some((c) => d[c])) redirect("/espace");
  return { profil, d };
}
/** Fiche de la personne dans le registre des clients. */
export const maFiche = cache(async () => {
  const p = await profilActuel();
  if (!p) return null;
  const s = await supabaseServeur();
  return (await s.from("clients").select("*").eq("profil_id", p.id).maybeSingle()).data;
});
