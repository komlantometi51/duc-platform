import { beforeAll, describe, expect, it } from "vitest";
import { compte, fil, filPrive, service, visiteur, type Compte } from "../aide";

/** Espace administrateur : secrétariat, équipes, transferts, accusés de lecture, versions, stock, pannes, comptes. */
let admin: Compte, btp: Compte, immo: Compte, chef: Compte, secretaire: Compte, macon: Compte, plombier: Compte, client: Compte, locataire: Compte, locataire2: Compte, proprio: Compte;
let chantier: string, chantier2: string, eMacon: string, ePlombier: string, bien: string, bien2: string, bail: string, affectation: string;
const s = service(), PDF = new Blob(["%PDF-1.4\n%test\n"], { type: "application/pdf" });
const jour = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function creer(c: Compte, table: string, v: object) {
  const { data, error } = await c.c.from(table).insert(v).select("id").single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data.id as string;
}
const lire = async (c: Compte, table: string) => ((await c.c.from(table).select("*")).data ?? []) as Record<string, unknown>[];

beforeAll(async () => {
  [admin, btp, immo, chef, secretaire, macon, plombier, client, locataire, locataire2, proprio] = await Promise.all([
    compte("admin", "ADMIN"), compte("btp", "CHEF_DEPARTEMENT", "BTP"), compte("immo", "CHEF_DEPARTEMENT", "IMMOBILIER"), compte("chef", "CHEF_CHANTIER"), compte("sec", "SECRETAIRE"),
    compte("macon", "EMPLOYE"), compte("plombier", "EMPLOYE"), compte("client", "CLIENT"), compte("loc1", "CLIENT"), compte("loc2", "CLIENT"), compte("prop", "CLIENT"),
  ]);
  chantier = await creer(admin, "projets", { nom: "École", client_id: client.fiche, conducteur_id: chef.id, statut: "EN_COURS", budget_total: 1000, localisation: "Kara", latitude: 9.55, longitude: 1.19 });
  chantier2 = await creer(admin, "projets", { nom: "Marché", statut: "EN_COURS", budget_total: 1000, latitude: 6.1, longitude: 1.2 });
  eMacon = await creer(admin, "employes", { prenom: "Edem", nom: "Maçon", specialite: "Maçon", profil_id: macon.id });
  ePlombier = await creer(admin, "employes", { prenom: "Kodjo", nom: "Plombier", specialite: "Plombier", profil_id: plombier.id });
  bien = await creer(immo, "biens", { titre: "Villa A", type: "MAISON", mode: "LOCATION", ville: "Lomé", loyer_mensuel: 100, proprietaire_id: proprio.fiche });
  bien2 = await creer(immo, "biens", { titre: "Villa B", type: "MAISON", mode: "LOCATION", ville: "Lomé", loyer_mensuel: 100 });
  bail = await creer(immo, "baux", { bien_id: bien, locataire_id: locataire.fiche, loyer_mensuel: 100, date_debut: jour(-40) });
  await creer(immo, "baux", { bien_id: bien2, locataire_id: locataire2.fiche, loyer_mensuel: 100, date_debut: jour(-40) });
});

describe("affectations", () => {
  it("prévient l'ouvrier en privé, l'annonce au personnel et lui donne la position du chantier", async () => {
    affectation = await creer(btp, "affectations", { employe_id: eMacon, projet_id: chantier, fonction: "Murs" });
    const f = await filPrive(macon, btp);
    const { data } = await macon.c.from("messages").select("contenu, auteur_id").eq("conversation_id", f);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ auteur_id: btp.id, contenu: expect.stringContaining("affecté au chantier « École », Kara") });
    expect(await lire(macon, "affectations")).toMatchObject([{ projet_latitude: 9.55, projet_longitude: 1.19 }]);
    expect(await lire(plombier, "affectations")).toEqual([]);
    expect(await lire(macon, "projets")).toEqual([]);
  });
  it("signale un conflit de dates, sauf si le responsable l'accepte", async () => {
    const r = await btp.c.from("affectations").insert({ employe_id: eMacon, projet_id: chantier2, fonction: "Murs" });
    expect(r.error?.hint).toBe("CONFLIT");
    expect(r.error?.message).toMatch(/Edem Maçon est déjà sur le chantier « École »/);
    const { data } = await btp.c.from("affectations").insert({ employe_id: eMacon, projet_id: chantier2, fonction: "Murs", conflit_accepte: true }).select("id").single();
    expect(data).toBeTruthy();
    await btp.c.from("affectations").delete().eq("id", data!.id);
  });
  it("transfère un ouvrier : fin de l'ancienne mission, nouvelle mission, message et annonce", async () => {
    const t = (c: Compte) => c.c.rpc("transferer_ouvrier", { affectation, vers: chantier2, le: jour(3), fonction_: "Fondations" });
    for (const c of [macon, chef, client, secretaire]) expect((await t(c)).error).toBeTruthy();
    expect((await t(btp)).error).toBeNull();
    expect((await s.from("affectations").select("date_fin").eq("id", affectation).single()).data!.date_fin).toBe(jour(2));
    const { data } = await btp.c.from("annonces").select("titre, contenu").eq("projet_id", chantier2).like("titre", "Transfert%").single();
    expect(data!.contenu).toMatch(/quitte le chantier « École » et rejoint le chantier « Marché »/);
    const m = await macon.c.from("messages").select("contenu").like("contenu", "%Vous quittez le chantier « École »%");
    expect(m.data).toHaveLength(1);
    expect((await btp.c.rpc("transferer_ouvrier", { affectation, vers: chantier, le: jour(5), fonction_: "X y" })).error).toBeTruthy();
  });
});

describe("groupes de chantier et pièces jointes", () => {
  it("l'équipe, son chef et la direction échangent ; ni le client, ni un ouvrier d'ailleurs, ni un ancien membre", async () => {
    const f = await fil(chantier, "EQUIPE");
    expect((await macon.c.from("messages").insert({ conversation_id: f, contenu: "Le ciment est arrivé" })).error).toBeNull();
    const n = async (c: Compte) => (await c.c.from("messages").select("id").eq("conversation_id", f)).data!.length;
    for (const c of [admin, btp, chef, macon]) expect(await n(c)).toBe(1);
    for (const c of [client, plombier, immo, secretaire, locataire]) expect(await n(c)).toBe(0);
    await s.from("affectations").update({ date_debut: jour(-10), date_fin: jour(-1) }).eq("id", affectation);
    expect(await n(macon)).toBe(0);
    await s.from("affectations").update({ date_debut: jour(-10), date_fin: jour(2) }).eq("id", affectation);
    expect(await n(macon)).toBe(1);
    // L'échange avec le client reste fermé à l'équipe.
    const suivi = await fil(chantier);
    await client.c.from("messages").insert({ conversation_id: suivi, contenu: "Bonjour" });
    expect((await macon.c.from("messages").select("id").eq("conversation_id", suivi)).data).toEqual([]);
  });
  it("une pièce jointe est contrôlée, puis lisible par les participants seulement", async () => {
    const f = await filPrive(locataire, secretaire), chemin = `${f}/${crypto.randomUUID()}.pdf`;
    expect((await locataire.c.storage.from("messages").upload(chemin, PDF, { contentType: "application/pdf" })).error).toBeNull();
    const { data: p } = await locataire.c.from("pieces_jointes").insert({ conversation_id: f, nom: "recu.pdf", chemin, mime: "application/pdf", verifie: true }).select().single();
    expect(p.verifie).toBe(false);
    const message = () => locataire.c.from("messages").insert({ conversation_id: f, contenu: "", piece_id: p.id }).select().single();
    expect((await message()).error).toBeTruthy();
    expect((await locataire2.c.functions.invoke("verifier-fichier", { body: { id: p.id, sorte: "piece" } })).error).toBeTruthy();
    expect((await locataire.c.functions.invoke("verifier-fichier", { body: { id: p.id, sorte: "piece" } })).data).toEqual({ verifie: true });
    expect((await message()).data).toMatchObject({ piece_nom: "recu.pdf" });
    expect((await secretaire.c.storage.from("messages").download(chemin)).error).toBeNull();
    for (const c of [admin, locataire2, macon]) { expect((await c.c.storage.from("messages").download(chemin)).error).toBeTruthy(); expect((await c.c.from("pieces_jointes").select("id").eq("id", p.id)).data).toEqual([]); }
    expect((await locataire2.c.storage.from("messages").upload(`${f}/x.pdf`, PDF, { contentType: "application/pdf" })).error).toBeTruthy();
    // La pièce d'une conversation ne peut pas être glissée dans une autre.
    expect((await locataire.c.from("messages").insert({ conversation_id: await filPrive(locataire, admin), contenu: "x", piece_id: p.id })).error).toBeTruthy();
  });
  it("les conversations sont classées et les non lus comptés pour chacun", async () => {
    const mes = async (c: Compte) => (await c.c.rpc("mes_conversations")).data as { categorie: string; titre: string; non_lus: number }[];
    expect((await mes(secretaire)).find((x) => x.titre === "loc1 Test")).toMatchObject({ categorie: "LOCATAIRES", non_lus: 1 });
    expect((await mes(btp)).filter((x) => x.categorie === "OUVRIERS").map((x) => x.titre)).toContain("macon Test");
    expect((await mes(locataire)).every((x) => x.categorie === "RESPONSABLES")).toBe(true);
    expect((await mes(locataire2))).toEqual([]);
    const contacts = (await plombier.c.rpc("contacts_messagerie")).data as { role: string }[];
    expect(contacts.length).toBeGreaterThan(0);
    expect(contacts.some((x) => ["CLIENT", "EMPLOYE"].includes(x.role))).toBe(false);
  });
});

describe("annonces", () => {
  it("vise tout le monde par défaut, compte les lecteurs, et « Clients » reste entre clients", async () => {
    const a = await creer(secretaire, "annonces", { titre: "Congés", contenu: "Le bureau ferme lundi." });
    expect((await s.from("annonces").select("audience").eq("id", a).single()).data!.audience).toBe("TOUS");
    for (const c of [macon, client]) expect((await c.c.from("lectures_annonces").insert({ annonce_id: a })).error).toBeNull();
    expect((await macon.c.from("lectures_annonces").insert({ annonce_id: a, utilisateur_id: plombier.id })).error).toBeTruthy();
    const bilan = ((await admin.c.rpc("bilan_annonces")).data as { annonce_id: string; lus: number; total: number }[]).find((x) => x.annonce_id === a)!;
    expect(bilan.lus).toBe(2); expect(bilan.total).toBeGreaterThan(2);
    const l = (await admin.c.rpc("lecteurs_annonce", { annonce: a })).data as { nom: string; lu_le: string | null }[];
    expect(l.filter((x) => x.lu_le).map((x) => x.nom).sort()).toEqual(["client Test", "macon Test"]);
    for (const c of [macon, client]) { expect((await c.c.rpc("lecteurs_annonce", { annonce: a })).data).toEqual([]); expect((await c.c.rpc("bilan_annonces")).data).toEqual([]); }
    const b = await creer(admin, "annonces", { titre: "Offre", contenu: "Pour les clients.", audience: "CLIENTS" });
    const voit = async (c: Compte) => (await c.c.from("annonces").select("id").eq("id", b)).data!.length;
    expect([await voit(client), await voit(macon), await voit(chef)]).toEqual([1, 0, 0]);
    expect((await macon.c.from("annonces").insert({ titre: "Fausse", contenu: "Fausse" })).error).toBeTruthy();
  });
});

describe("documents", () => {
  const doc = (c: Compte, v: Record<string, unknown>) => { const d = v.projet_id ?? v.client_id ?? v.bien_id; return creer(c, "documents", { nom: "essai", chemin: `${d}/${crypto.randomUUID()}.pdf`, mime: "application/pdf", ...v }); };
  const voit = async (c: Compte, id: string) => (await c.c.from("documents").select("id").eq("id", id)).data!.length;
  it("respecte les personnes choisies pour un chantier", async () => {
    const plan = await doc(chef, { projet_id: chantier, lecteurs: ["EQUIPE"], type: "ARCHITECTURE" }), interne = await doc(chef, { projet_id: chantier }), contrat = await doc(chef, { projet_id: chantier, lecteurs: ["CLIENT"] });
    expect([await voit(macon, plan), await voit(client, plan), await voit(plombier, plan)]).toEqual([1, 0, 0]);
    expect([await voit(macon, interne), await voit(client, interne), await voit(secretaire, interne)]).toEqual([0, 0, 1]);
    expect([await voit(macon, contrat), await voit(client, contrat)]).toEqual([0, 1]);
  });
  it("respecte les personnes choisies pour un bien, jamais un autre locataire", async () => {
    const etat = await doc(immo, { bien_id: bien, lecteurs: ["LOCATAIRE"] }), mandat = await doc(secretaire, { bien_id: bien, lecteurs: ["PROPRIETAIRE"] });
    expect([await voit(locataire, etat), await voit(locataire2, etat), await voit(proprio, etat), await voit(btp, etat), await voit(macon, etat)]).toEqual([1, 0, 0, 0, 0]);
    expect([await voit(locataire, mandat), await voit(proprio, mandat), await voit(locataire2, mandat)]).toEqual([0, 1, 0]);
    expect((await locataire.c.from("documents").insert({ bien_id: bien, nom: "x", chemin: `${bien}/x.pdf` })).error).toBeTruthy();
  });
  it("garde les versions et ferme aussi les anciennes quand l'accès change", async () => {
    const v1 = await doc(chef, { projet_id: chantier, lecteurs: ["CLIENT"] }), v2 = await doc(chef, { projet_id: chantier, lecteurs: ["CLIENT"], serie: v1 });
    const etat = async () => (await s.from("documents").select("version, derniere").eq("serie", v1).order("version")).data;
    expect(await etat()).toEqual([{ version: 1, derniere: false }, { version: 2, derniere: true }]);
    await chef.c.from("documents").update({ lecteurs: [] }).eq("id", v2);
    expect([await voit(client, v1), await voit(client, v2)]).toEqual([0, 0]);
    expect((await chef.c.from("documents").insert({ projet_id: chantier2, nom: "x", chemin: `${chantier2}/x.pdf`, serie: v1 })).error).toBeTruthy();
    expect((await client.c.from("documents").insert({ projet_id: chantier, nom: "x", chemin: `${chantier}/x.pdf`, serie: v1 })).error).toBeTruthy();
    await chef.c.from("documents").delete().eq("id", v2);
    expect(await etat()).toEqual([{ version: 1, derniere: true }]);
  });
});

describe("secrétaire", () => {
  it("saisit un paiement sans pouvoir le corriger ni l'annuler", async () => {
    const id = await creer(secretaire, "paiements", { nature: "LOYER", bail_id: bail, montant: 100, periode: jour().slice(0, 7) + "-01", mode: "ESPECES" });
    expect((await secretaire.c.from("paiements").select("id").eq("id", id)).data).toHaveLength(1);
    expect((await secretaire.c.from("paiements").update({ montant: 1, motif: "Je corrige" }).eq("id", id).select("id")).data).toEqual([]);
  });
  it("classe les documents sans pouvoir effacer ceux des autres, ni la fiche ni le fichier", async () => {
    const chemin = `${chantier}/${crypto.randomUUID()}.pdf`;
    await chef.c.storage.from("documents").upload(chemin, PDF, { contentType: "application/pdf" });
    const id = await creer(chef, "documents", { projet_id: chantier, nom: "marche.pdf", chemin, mime: "application/pdf" });
    expect((await secretaire.c.from("documents").update({ lecteurs: ["CLIENT"] }).eq("id", id).select("id")).data).toHaveLength(1);
    expect((await secretaire.c.from("documents").delete().eq("id", id).select("id")).data).toEqual([]);
    await secretaire.c.storage.from("documents").remove([chemin]);
    expect((await s.storage.from("documents").download(chemin)).error).toBeNull();
  });
  it("ne touche ni aux comptes, ni aux rôles, ni aux budgets", async () => {
    await secretaire.c.from("profils").update({ role: "ADMIN" }).eq("id", secretaire.id);
    await secretaire.c.from("profils").update({ role: "ADMIN" }).eq("id", client.id);
    const { data } = await s.from("profils").select("role").in("id", [secretaire.id, client.id]);
    expect(data!.map((x) => x.role).sort()).toEqual(["CLIENT", "SECRETAIRE"]);
    expect((await secretaire.c.from("invitations").insert({ email: "x@test.local", role: "ADMIN" })).error).toBeTruthy();
    for (const t of ["projets", "depenses", "paies", "journal", "invitations", "solvabilites", "contrats_gestion", "historique_transactions", "stock", "machines", "employes"]) expect(await lire(secretaire, t), t).toEqual([]);
    expect(((await secretaire.c.rpc("dossiers_chantiers")).data as object[]).every((x) => Object.keys(x).join() === "id,nom,reference")).toBe(true);
    expect((await locataire.c.rpc("dossiers_chantiers")).data).toEqual([]);
  });
});

describe("stock et machines", () => {
  it("compte les entrées et les sorties, refuse de passer sous zéro et alerte au seuil", async () => {
    const x = await creer(btp, "stock", { nom: "Ciment", unite: "sacs", quantite: 100, seuil_alerte: 20 });
    const m = (c: Compte, v: object) => c.c.from("mouvements_stock").insert({ stock_id: x, ...v });
    const reste = async () => Number((await s.from("stock").select("quantite").eq("id", x).single()).data!.quantite);
    expect((await m(btp, { sens: "ENTREE", quantite: 50 })).error).toBeNull();
    expect((await m(chef, { sens: "SORTIE", quantite: 135, projet_id: chantier })).error).toBeNull();
    expect(await reste()).toBe(15);
    expect((await s.from("notifications").select("id").eq("utilisateur_id", btp.id).eq("titre", "Stock bas : Ciment")).data).toHaveLength(1);
    expect((await m(btp, { sens: "SORTIE", quantite: 16 })).error?.message).toMatch(/Il ne reste que 15 sacs/);
    expect((await m(chef, { sens: "SORTIE", quantite: 1, projet_id: chantier2 })).error).toBeTruthy();
    expect((await m(chef, { sens: "ENTREE", quantite: 1 })).error).toBeTruthy();
    await btp.c.from("stock").update({ quantite: 9999 }).eq("id", x); expect(await reste()).toBe(15);
    expect((await m(btp, { sens: "INVENTAIRE", quantite: 12 })).error).toBeNull(); expect(await reste()).toBe(12);
    expect((await btp.c.from("mouvements_stock").delete().eq("stock_id", x)).error).toBeTruthy();
    for (const c of [macon, client, secretaire, immo]) expect(await lire(c, "mouvements_stock")).toEqual([]);
  });
  it("une panne change l'état de la machine jusqu'à la réparation", async () => {
    const x = await creer(btp, "machines", { type: "Grue", projet_id: chantier });
    const etat = async () => (await s.from("machines").select("etat").eq("id", x).single()).data!.etat;
    const p = await creer(chef, "interventions_machine", { machine_id: x, genre: "PANNE", description: "Câble rompu" });
    expect(await etat()).toBe("EN_PANNE");
    expect((await chef.c.from("interventions_machine").insert({ machine_id: x, genre: "PANNE", description: "Encore" })).error).toBeTruthy();
    await chef.c.from("interventions_machine").update({ date_fin: jour(), cout: 5000 }).eq("id", p); expect(await etat()).toBe("FONCTIONNEL");
    for (const c of [macon, client, secretaire]) expect((await c.c.from("interventions_machine").insert({ machine_id: x, genre: "PANNE", description: "Fausse panne" })).error).toBeTruthy();
  });
});

describe("création de compte", () => {
  const demander = async (c: Compte, corps: object) => (await c.c.functions.invoke("creer-compte", { body: corps }));
  it("réservée à l'administrateur, par lien à usage unique et sans mot de passe par défaut", async () => {
    const email = `nouveau-${crypto.randomUUID().slice(0, 8)}@test.local`, corps = { email, role: "SECRETAIRE", prenom: "Ama", nom: "Nouvelle" };
    for (const c of [secretaire, btp, client, macon]) expect((await demander(c, corps)).error).toBeTruthy();
    expect((await s.from("profils").select("id").eq("email", email)).data).toEqual([]);
    const { data } = await demander(admin, corps);
    const role = async () => (await s.from("profils").select("role, nom").eq("email", email).single()).data;
    expect(await role()).toEqual({ role: "CLIENT", nom: "Nouvelle" });
    const v = visiteur(), r = await v.auth.verifyOtp({ type: "invite", token_hash: data.jeton });
    expect(r.error).toBeNull(); expect(await role()).toMatchObject({ role: "SECRETAIRE" });
    expect((await visiteur().auth.verifyOtp({ type: "invite", token_hash: data.jeton })).error).toBeTruthy();
    // Un compte activé ne reçoit plus jamais de lien.
    expect((await demander(admin, corps)).error).toBeTruthy();
  });
  it("neutralise le mot de passe d'un compte commencé par un inconnu", async () => {
    const email = `piege-${crypto.randomUUID().slice(0, 8)}@test.local`;
    await visiteur().auth.signUp({ email, password: "Mot-du-pirate-1" });
    const { data } = await demander(admin, { email, role: "EMPLOYE", prenom: "Vrai", nom: "Ouvrier" });
    expect((await visiteur().auth.verifyOtp({ type: "invite", token_hash: data.jeton })).error).toBeNull();
    expect((await visiteur().auth.signInWithPassword({ email, password: "Mot-du-pirate-1" })).error).toBeTruthy();
  });
});
it("les anciens onglets de l'équipe restent fermés à l'ouvrier sans mission", async () => {
  expect(ePlombier).toBeTruthy();
  for (const t of ["conversations", "affectations", "documents", "projets", "machines"]) expect(await lire(plombier, t), t).toEqual([]);
});
