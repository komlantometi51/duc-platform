import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Etat = { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; DB_URL: string; MAILPIT_URL: string };
let etat: Etat | undefined;
/** Adresses et clés de la base LOCALE. Ces tests ne visent jamais la base en ligne. */
export function local(): Etat {
  if (etat) return etat;
  const brut = execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  etat = JSON.parse(brut.slice(brut.indexOf("{"))) as Etat;
  if (!/127\.0\.0\.1|localhost/.test(etat.API_URL)) throw new Error("Les tests refusent de tourner hors de la base locale.");
  return etat;
}
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = () => createClient(local().API_URL, local().SECRET_KEY, options);
export const visiteur = () => createClient(local().API_URL, local().PUBLISHABLE_KEY, options);

export const MOT_DE_PASSE = "Essai-local-2026";
export type Role = "ADMIN" | "CHEF_DEPARTEMENT" | "CHEF_CHANTIER" | "SECRETAIRE" | "EMPLOYE" | "CLIENT";
/** `fiche` : fiche du registre des clients créée avec le compte. */
export type Compte = { id: string; email: string; fiche: string; c: SupabaseClient };

export async function compte(etiquette: string, role: Role, departement: "BTP" | "IMMOBILIER" | null = null): Promise<Compte> {
  const email = `${etiquette}-${crypto.randomUUID().slice(0, 8)}@test.local`;
  const s = service();
  const { data, error } = await s.auth.admin.createUser({
    email, password: MOT_DE_PASSE, email_confirm: true, user_metadata: { prenom: etiquette, nom: "Test" },
  });
  if (error) throw error;
  const id = data.user.id;
  if (role !== "CLIENT") {
    const r = await s.from("profils").update({ role, departement }).eq("id", id);
    if (r.error) throw r.error;
  }
  const c = visiteur();
  const connexion = await c.auth.signInWithPassword({ email, password: MOT_DE_PASSE });
  if (connexion.error) throw connexion.error;
  const f = await s.from("clients").select("id").eq("profil_id", id).single();
  if (f.error) throw f.error;
  return { id, email, fiche: f.data.id, c };
}

/** Conversation d'un chantier : SUIVI avec le client, EQUIPE pour le personnel. */
export async function fil(projet: string, genre: "SUIVI" | "EQUIPE" = "SUIVI") {
  const { data, error } = await service().from("conversations").select("id").eq("projet_id", projet).eq("genre", genre).single();
  if (error) throw error;
  return data.id as string;
}
export async function filPrive(de: Compte, avec: Compte) {
  const { data, error } = await de.c.rpc("ouvrir_conversation", { autre: avec.id });
  if (error) throw error;
  return data as string;
}
