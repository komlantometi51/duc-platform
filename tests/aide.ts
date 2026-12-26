import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
/** `adresse` : adresse réseau simulée, pour ne pas dépendre des envois des autres tests (l'antispam compte par adresse). */
export const visiteur = (adresse?: string) => createClient(local().API_URL, local().PUBLISHABLE_KEY, adresse ? { ...options, global: { headers: { "cf-connecting-ip": adresse } } } : options);

export const MOT_DE_PASSE = "Essai-local-2026";
export type Role = "ADMIN" | "CHEF_DEPARTEMENT" | "CHEF_CHANTIER" | "SECRETAIRE" | "EMPLOYE" | "CLIENT";
/** `fiche` : fiche du registre des clients créée avec le compte. */
export type Compte = { id: string; email: string; fiche: string; c: SupabaseClient };

/** Code à six chiffres d'une application d'authentification (RFC 6238). */
export function codeTotp(secret: string, decalage = 0) {
  const bits = [...secret.replace(/=+$/, "")].map((x) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(x).toString(2).padStart(5, "0")).join("");
  const cle = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2))), t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + decalage));
  const h = createHmac("sha1", cle).update(t).digest(), o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
export async function doubler(c: SupabaseClient): Promise<string> {
  const { data, error } = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: crypto.randomUUID() }); if (error) throw error;
  const v = await c.auth.mfa.challengeAndVerify({ factorId: data.id, code: codeTotp(data.totp.secret) }); if (v.error) throw v.error;
  return data.totp.secret;
}
const FICHIER_ADMIN = "tests/.admin.json";
export const adminLocal = () => JSON.parse(readFileSync(FICHIER_ADMIN, "utf8")) as { id: string; email: string; secret: string };
/** Il n'y a qu'un administrateur : tous les tests partagent le même, avec sa double authentification. */
async function administrateur(etiquette: string): Promise<Compte> {
  const s = service(), { data: actuel } = await s.from("profils").select("id").eq("role", "ADMIN").maybeSingle();
  if (existsSync(FICHIER_ADMIN) && adminLocal().id === actuel?.id) {
    const a = adminLocal(), c = visiteur(), r = await c.auth.signInWithPassword({ email: a.email, password: MOT_DE_PASSE }); if (r.error) throw r.error;
    const v = await c.auth.mfa.challengeAndVerify({ factorId: r.data.user.factors![0].id, code: codeTotp(a.secret) }); if (v.error) throw v.error;
    await s.from("profils").update({ prenom: etiquette, nom: "Test" }).eq("id", a.id);
    // L'effacement des essais retire aussi cette fiche : elle est alors refaite.
    const fiche = (await s.from("clients").select("id").eq("profil_id", a.id).maybeSingle()).data ?? (await s.from("clients").insert({ prenom: etiquette, nom: "Test", email: a.email, profil_id: a.id }).select("id").single()).data!;
    return { id: a.id, email: a.email, fiche: fiche.id, c };
  }
  if (actuel) await s.from("profils").update({ role: "CLIENT" }).eq("id", actuel.id);
  const a = await compte(etiquette, "CLIENT"), r = await s.from("profils").update({ role: "ADMIN" }).eq("id", a.id); if (r.error) throw r.error;
  writeFileSync(FICHIER_ADMIN, JSON.stringify({ id: a.id, email: a.email, secret: await doubler(a.c) }));
  return a;
}
/** Après un essai de transfert : le prochain test créera un nouvel administrateur. */
export const oublierAdmin = () => rmSync(FICHIER_ADMIN, { force: true });

export async function compte(etiquette: string, role: Role, departement: "BTP" | "IMMOBILIER" | null = null): Promise<Compte> {
  if (role === "ADMIN") return administrateur(etiquette);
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
