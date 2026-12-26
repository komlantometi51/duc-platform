import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { codeTotp, compte, doubler, local, MOT_DE_PASSE, oublierAdmin, service, visiteur, adminLocal, type Compte } from "../aide";
/** Administrateur unique, double authentification, mot de passe temporaire, transfert et effacement des essais. */
let admin: Compte, employe: Compte, client: Compte, fiche: string;
const s = service(), jetonDe = async (c: Compte["c"]) => (await c.auth.getSession()).data.session!.access_token;
const appeler = async (c: Compte["c"], corps: object) => { const r = await fetch(`${local().API_URL}/functions/v1/creer-compte`, { method: "POST", headers: { apikey: local().PUBLISHABLE_KEY, Authorization: `Bearer ${await jetonDe(c)}`, "Content-Type": "application/json" }, body: JSON.stringify(corps) }); return { status: r.status, ...(await r.json()) } as { status: number; erreur?: string; jeton?: string | null; identifiant?: string; motDePasse?: string }; };
const entrer = async (email: string, password: string) => { const c = visiteur(), r = await c.auth.signInWithPassword({ email, password }); return { c, erreur: r.error, id: r.data.user?.id }; };
const role = async (id: string) => (await s.from("profils").select("role").eq("id", id).single()).data?.role;

beforeAll(async () => {
  [admin, employe, client] = await Promise.all([compte("admin", "ADMIN"), compte("emp", "EMPLOYE"), compte("cli", "CLIENT")]);
  await s.from("parametres").update({ mise_en_service: null }).eq("id", true); await s.from("transferts_admin").delete().eq("statut", "EN_ATTENTE");
  const { data, error } = await admin.c.from("employes").insert({ prenom: "Éric", nom: "N'Dri", specialite: "Maçon" }).select("id").single(); if (error) throw error; fiche = data.id;
});
afterAll(async () => { oublierAdmin(); await s.from("parametres").update({ mise_en_service: null }).eq("id", true); });

describe("un seul administrateur", () => {
  it("personne d'autre ne peut le devenir, même nommé par l'administrateur", async () => {
    expect((await admin.c.from("profils").update({ role: "ADMIN" }).eq("id", employe.id)).error).toBeTruthy(); expect((await employe.c.from("profils").update({ role: "ADMIN" }).eq("id", employe.id)).error).toBeTruthy();
    expect((await admin.c.from("invitations").insert({ email: "second@test.local", role: "ADMIN" })).error).toBeTruthy(); expect((await appeler(admin.c, { action: "inviter", email: "second@test.local", role: "ADMIN", prenom: "A", nom: "B" })).status).toBe(400);
    expect((await s.from("profils").update({ role: "ADMIN" }).eq("id", employe.id)).error).toBeTruthy(); expect(await role(employe.id)).toBe("EMPLOYE");
  });
  it("le mot de passe seul ne donne aucun droit d'administrateur", async () => {
    const { c } = await entrer(admin.email, MOT_DE_PASSE);
    for (const t of ["employes", "clients", "projets", "journal", "transferts_admin", "invitations"]) expect((await c.from(t).select("*")).data ?? [], t).toEqual([]);
    expect((await c.from("parametres").update({ slogan: "x" }).eq("id", true).select("id")).data ?? []).toEqual([]);
    expect((await appeler(c, { action: "inviter", email: "z@test.local", role: "CLIENT" })).status).toBe(403); expect((await c.rpc("inventaire")).error).toBeTruthy();
    // Sans le premier téléphone, impossible d'en relier un nouveau ni de changer le mot de passe.
    const ajout = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: "Pirate" }); expect(ajout.error).toBeTruthy(); expect((await c.auth.updateUser({ password: "Pirate-2026-xx" })).error).toBeTruthy();
  });
});
describe("compte sans e-mail", () => {
  let a: { identifiant: string; motDePasse: string }, id: string;
  it("reçoit un identifiant et un mot de passe temporaire à changer", async () => {
    const r = await appeler(admin.c, { action: "identifiant", role: "EMPLOYE", prenom: "Éric", nom: "N'Dri", employe_id: fiche });
    expect(r.status).toBe(200); expect(r.identifiant).toMatch(/^eric\.n-dri\d*$/); expect(r.motDePasse!.length).toBeGreaterThan(12); a = r as typeof a;
    const e = await entrer(`${a.identifiant}@compte.invalid`, a.motDePasse); id = e.id!; expect(e.erreur).toBeNull();
    expect((await e.c.from("employes").select("id")).data).toEqual([]);
    expect((await e.c.from("profils").update({ mot_de_passe_temporaire: false }).eq("id", id).select("id")).error).toBeTruthy();
    expect((await e.c.auth.updateUser({ password: "Nouveau-mot-2026" })).error).toBeNull();
    expect((await e.c.from("employes").select("id")).data).toEqual([{ id: fiche }]); expect(await role(id)).toBe("EMPLOYE");
  });
  it("se réinitialise : l'ancien mot de passe et les anciennes sessions tombent", async () => {
    const avant = (await entrer(`${a.identifiant}@compte.invalid`, "Nouveau-mot-2026")).c, r = await appeler(admin.c, { action: "reinitialiser", id });
    expect(r).toMatchObject({ status: 200, identifiant: a.identifiant }); expect((await avant.from("employes").select("id")).data).toEqual([]); expect((await avant.auth.refreshSession()).error).toBeTruthy();
    expect((await entrer(`${a.identifiant}@compte.invalid`, "Nouveau-mot-2026")).erreur).toBeTruthy(); expect((await entrer(`${a.identifiant}@compte.invalid`, r.motDePasse!)).erreur).toBeNull();
  });
  it("seul l'administrateur agit, et seulement sur le personnel", async () => {
    for (const c of [employe, client]) for (const x of ["identifiant", "reinitialiser", "transfert", "effacer"]) expect((await appeler(c.c, { action: x, id, role: "EMPLOYE", prenom: "A", nom: "B" })).status).toBe(403);
    for (const x of [admin.id, client.id]) expect((await appeler(admin.c, { action: "reinitialiser", id: x })).status).toBe(403);
    expect((await employe.c.rpc("marquer_temporaire", { compte: client.id })).error).toBeTruthy(); expect((await appeler(admin.c, { action: "identifiant", role: "ADMIN", prenom: "A", nom: "B" })).status).toBe(400);
  });
  it("se désactive : tout accès s'arrête", async () => {
    await admin.c.from("profils").update({ actif: false }).eq("id", employe.id);
    expect((await employe.c.from("annonces").select("id")).data).toEqual([]); expect((await employe.c.auth.refreshSession()).error).toBeTruthy();
  });
});
describe("effacement des essais", () => {
  it("demande l'administrateur, la phrase exacte, et s'arrête à la mise en service", async () => {
    expect((await client.c.rpc("effacer_donnees_test", { phrase: "EFFACER LES DONNÉES DE TEST", garder_vitrine: false })).error).toBeTruthy(); expect((await appeler(admin.c, { action: "effacer", phrase: "effacer" })).status).toBe(409);
    await s.from("parametres").update({ mise_en_service: new Date().toISOString() }).eq("id", true); expect((await appeler(admin.c, { action: "effacer", phrase: "EFFACER LES DONNÉES DE TEST" })).status).toBe(409);
    expect((await s.from("employes").select("id").eq("id", fiche)).data).toHaveLength(1); await s.from("parametres").update({ mise_en_service: null }).eq("id", true);
  });
  it("efface les données, les fichiers et les comptes, mais garde l'administrateur, les réalisations et le journal", async () => {
    const r = await s.from("realisations").insert({ titre: "À garder", categorie: "Villa", publie: true }).select("id").single(); expect(r.error).toBeNull();
    const seau = s.storage.from("messages"); await seau.upload("essai/x.pdf", new Blob(["%PDF-1.4"], { type: "application/pdf" }));
    expect(await appeler(admin.c, { action: "effacer", phrase: "EFFACER LES DONNÉES DE TEST", garder_vitrine: true })).toMatchObject({ status: 200 });
    for (const t of ["projets", "employes", "clients", "messages", "paiements", "rapports_soir", "stock_chantier"]) expect((await s.from(t).select("*")).data, t).toEqual([]);
    expect((await s.from("profils").select("id")).data).toEqual([{ id: admin.id }]); expect((await s.from("realisations").select("id").eq("id", r.data!.id)).data).toHaveLength(1);
    expect((await seau.list("essai")).data).toEqual([]); expect((await admin.c.from("journal").select("action").eq("action", "Données de test effacées")).data!.length).toBeGreaterThan(0);
  });
});
describe("transfert de l'administration", () => {
  const vers = `proprio-${crypto.randomUUID().slice(0, 8)}@test.local`;
  let nouveau: Compte["c"], nouveauId: string, projet: string;
  it("demande un code récent, et peut s'annuler", async () => {
    projet = (await admin.c.from("projets").insert({ nom: "Chantier conservé" }).select("id").single()).data!.id;
    const r = await appeler(admin.c, { action: "transfert", email: vers, prenom: "Nana", nom: "Propriétaire" }); expect(r.status).toBe(200); expect(r.jeton).toBeTruthy();
    expect((await admin.c.rpc("annuler_transfert")).error).toBeNull(); expect((await s.from("transferts_admin").select("statut").eq("vers_email", vers).single()).data!.statut).toBe("ANNULE");
  });
  it("n'aboutit qu'avec la bonne adresse, un mot de passe et la double authentification", async () => {
    const r = await appeler(admin.c, { action: "transfert", email: vers }), autre = await compte("curieux", "CLIENT"); await doubler(autre.c); await autre.c.auth.refreshSession();
    expect((await autre.c.from("transferts_admin").select("id")).data).toEqual([]); expect((await autre.c.rpc("accepter_transfert")).error!.message).toMatch(/Aucun transfert/);
    nouveau = visiteur(); const v = await nouveau.auth.verifyOtp({ token_hash: r.jeton!, type: "invite" }); expect(v.error).toBeNull(); nouveauId = v.data.user!.id;
    expect((await nouveau.rpc("accepter_transfert")).error).toBeTruthy(); expect((await nouveau.auth.updateUser({ password: "Proprietaire-2026" })).error).toBeNull();
    expect((await nouveau.rpc("accepter_transfert")).error!.message).toMatch(/double authentification/); expect(await role(admin.id)).toBe("ADMIN");
    await doubler(nouveau); expect((await nouveau.rpc("accepter_transfert")).error).toBeNull();
  });
  it("retire l'ancien accès, garde les données et note l'opération", async () => {
    expect([await role(nouveauId), await role(admin.id)]).toEqual(["ADMIN", "CLIENT"]); expect((await s.from("profils").select("id").eq("role", "ADMIN")).data).toHaveLength(1);
    expect((await admin.c.from("projets").select("id")).data).toEqual([]); expect((await admin.c.auth.refreshSession()).error).toBeTruthy(); expect((await admin.c.rpc("inventaire")).error).toBeTruthy();
    expect((await nouveau.from("projets").select("id").eq("id", projet)).data).toHaveLength(1);
    const j = (await nouveau.from("journal").select("action, resume").eq("objet", "Administration")).data!.map((x) => x.action); for (const x of ["Transfert préparé", "Transfert annulé", "Transfert terminé"]) expect(j).toContain(x);
    expect((await s.from("parametres").select("mise_en_service").single()).data!.mise_en_service).toBeTruthy(); expect((await nouveau.rpc("accepter_transfert")).error).toBeTruthy();
    const { c, id } = await entrer(admin.email, MOT_DE_PASSE), f = (await c.auth.mfa.listFactors()).data!.totp[0]; expect(id).toBe(admin.id); await c.auth.mfa.challengeAndVerify({ factorId: f.id, code: codeTotp(adminLocal().secret) }); expect((await c.from("projets").select("id")).data).toEqual([]);
  });
});
