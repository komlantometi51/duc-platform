import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createElement, type ComponentType } from "react";
import { espacesDe, type Espace } from "@/lib/espaces";
import { supabaseServeur } from "@/lib/supabase/serveur";
import type { Database } from "@/lib/base.types";

export type Role = Database["public"]["Enums"]["role_utilisateur"];
export type Profil = Database["public"]["Tables"]["profils"]["Row"];

/** Session en cours : profil, double authentification faite ou non, code saisi il y a moins de dix minutes. */
export const sessionActuelle = cache(async () => {
  const s = await supabaseServeur(), { data } = await s.auth.getClaims(), c = data?.claims;
  if (!c?.sub) return null;
  const { data: profil } = await s.from("profils").select("*").eq("id", c.sub).maybeSingle();
  const codes = (Array.isArray(c.amr) ? c.amr : []) as { method?: string; timestamp?: number }[];
  return { profil: profil as Profil | null, double: c.aal === "aal2", codeRecent: c.aal === "aal2" && codes.some((x) => typeof x === "object" && !!x.method?.includes("totp") && Number(x.timestamp) > Date.now() / 1000 - 540) };
});
export const profilActuel = async (): Promise<Profil | null> => (await sessionActuelle())?.profil ?? null;

/** À appeler en tête de chaque page de l'espace. Redirige si la personne n'a pas le bon rôle. */
export async function exiger(...roles: Role[]): Promise<Profil> {
  const session = await sessionActuelle();
  if (!session) redirect("/connexion");
  const { profil } = session;
  // Compte effacé alors que son navigateur était encore connecté.
  if (!profil) redirect("/auth/sortir");
  if (!profil.actif) redirect("/compte-desactive");
  if (profil.mot_de_passe_temporaire) redirect("/nouveau-mot-de-passe");
  if (profil.role === "ADMIN" && !session.double) redirect("/double-authentification");
  if (roles.length && !roles.includes(profil.role)) redirect("/espace");
  return profil;
}
/** Une personne qui ouvre la page d'un autre espace est ramenée dans le sien. */
export async function exigerEspace(espace: Espace) {
  const profil = await exiger(), miens = espacesDe(profil);
  if (!miens.includes(espace)) redirect(`/${miens[0]}`);
  return profil;
}
/** Chaque page contrôle elle-même l'espace : le cadre autour d'elle n'est pas recalculé à chaque visite. */
export function pourEspace<P extends object>(espace: Espace, Ecran: ComponentType<P>) {
  return async function Page(props: P) { await exigerEspace(espace); return createElement(Ecran, props); };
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
