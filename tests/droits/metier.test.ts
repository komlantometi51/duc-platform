import { beforeAll, describe, expect, it } from "vitest";
import { compte, filPrive, service, visiteur, type Compte } from "../aide";

/** Agence immobilière, transactions, tâches, messagerie privée et annonces d'affectation. */
let admin: Compte, btp: Compte, immo: Compte, chef: Compte, ouvrier: Compte, proprio: Compte, locataire: Compte, acheteur: Compte, autre: Compte;
let projet: string, bien: string, bien2: string, bail: string, employe: string;
const s = service();
const jour = (decalage = 0) => new Date(Date.now() + decalage * 864e5).toISOString().slice(0, 10);
const mois = jour().slice(0, 7) + "-01";

async function creer(c: Compte, table: string, valeurs: object) {
  const { data, error } = await c.c.from(table).insert(valeurs).select("id").single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data.id as string;
}
const lire = async (c: Compte, table: string, colonnes = "*") => ((await c.c.from(table).select(colonnes)).data ?? []) as unknown as Record<string, unknown>[];
const chiffres = async (c: Compte) => (await c.c.rpc("indicateurs_immobilier")).data as Record<string, number>;

beforeAll(async () => {
  [admin, btp, immo, chef, ouvrier, proprio, locataire, acheteur, autre] = await Promise.all([
    compte("admin", "ADMIN"), compte("btp", "CHEF_DEPARTEMENT", "BTP"), compte("immo", "CHEF_DEPARTEMENT", "IMMOBILIER"), compte("chef", "CHEF_CHANTIER"),
    compte("ouvrier", "EMPLOYE"), compte("proprio", "CLIENT"), compte("locataire", "CLIENT"), compte("acheteur", "CLIENT"), compte("autre", "CLIENT"),
  ]);
  projet = await creer(btp, "projets", { nom: "Chantier métier", client_id: null, conducteur_id: chef.id, statut: "EN_COURS", budget_total: 1000, localisation: "Lomé" });
  employe = await creer(admin, "employes", { prenom: "Kossi", nom: "Essai", specialite: "Maçon", profil_id: ouvrier.id });
  bien = await creer(immo, "biens", { titre: "Appartement", type: "APPARTEMENT", mode: "LOCATION", ville: "Lomé", zone: "Bè", loyer_mensuel: 100000, proprietaire_id: proprio.fiche });
  bien2 = await creer(immo, "biens", { titre: "Terrain", type: "TERRAIN", mode: "VENTE", ville: "Lomé", prix_vente: 5000000, proprietaire_id: proprio.fiche, publie: true });
});

describe("agence immobilière", () => {
  it("compte la commission une seule fois, sur un contrat valide et un bail actif", async () => {
    const avant = await chiffres(immo);
    // Contrat expiré : jamais compté.
    await creer(immo, "contrats_gestion", { bien_id: bien, pourcentage: 50, date_debut: jour(-400), date_fin: jour(-100) });
    bail = await creer(immo, "baux", { bien_id: bien, locataire_id: locataire.fiche, loyer_mensuel: 100000, date_debut: jour(-60) });
    const sans = await chiffres(immo);
    expect(sans.baux_actifs - avant.baux_actifs).toBe(1);
    expect(sans.commission_mensuelle).toBe(avant.commission_mensuelle);
    await creer(immo, "contrats_gestion", { bien_id: bien, pourcentage: 10, date_debut: jour(-90), date_fin: jour(90) });
    expect((await chiffres(immo)).commission_mensuelle - avant.commission_mensuelle).toBe(10000);
    // Un second contrat ou un second bail sur la même période est refusé.
    expect((await immo.c.from("contrats_gestion").insert({ bien_id: bien, pourcentage: 10, date_debut: jour() })).error?.code).toBe("23P01");
    expect((await immo.c.from("baux").insert({ bien_id: bien, locataire_id: autre.fiche, loyer_mensuel: 1, date_debut: jour() })).error?.code).toBe("23P01");
  });
  it("tient le statut du bien à jour", async () => {
    const statut = async (b: string) => (await s.from("biens").select("statut").eq("id", b).single()).data!.statut;
    expect(await statut(bien)).toBe("LOUE");
    const vente = await creer(immo, "ventes", { bien_id: bien2, acheteur_id: acheteur.fiche, prix: 5000000 });
    expect(await statut(bien2)).toBe("RESERVE");
    await immo.c.from("ventes").update({ statut: "CONCLUE" }).eq("id", vente);
    expect(await statut(bien2)).toBe("VENDU");
  });
  it("chacun ne voit que ses biens, baux et ventes", async () => {
    expect((await lire(locataire, "baux")).map((b) => b.id)).toEqual([bail]);
    expect((await lire(proprio, "baux")).map((b) => b.id)).toEqual([bail]);
    expect(await lire(autre, "baux")).toEqual([]);
    expect(await lire(chef, "baux")).toEqual([]);
    expect(await lire(btp, "baux")).toEqual([]);
    expect(await lire(acheteur, "ventes")).toHaveLength(1);
    expect(await lire(locataire, "ventes")).toEqual([]);
    expect((await lire(locataire, "biens", "id")).map((b) => b.id)).toContain(bien);
    expect((await lire(autre, "biens", "id")).map((b) => b.id)).not.toContain(bien);
    expect(await lire(locataire, "contrats_gestion")).toEqual([]);
    expect((await lire(proprio, "contrats_gestion")).length).toBe(2);
  });
  it("garde l'identité du propriétaire et la solvabilité privées", async () => {
    expect((await visiteur().from("biens").select("proprietaire_id")).error).toBeTruthy();
    expect((await immo.c.from("solvabilites").insert({ client_id: locataire.fiche, niveau: "BONNE" })).error).toBeNull();
    expect(await lire(locataire, "solvabilites")).toEqual([]);
    expect(await lire(btp, "solvabilites")).toEqual([]);
    expect(await lire(locataire, "clients")).toHaveLength(1);
  });
  it("le chef BTP ne gère pas l'immobilier, et inversement", async () => {
    expect((await btp.c.from("biens").insert({ titre: "Interdit", type: "MAISON", mode: "VENTE", ville: "Lomé", prix_vente: 1 })).error).toBeTruthy();
    expect((await immo.c.from("projets").insert({ nom: "Interdit" })).error).toBeTruthy();
    expect(await lire(immo, "projets")).toEqual([]);
    expect(await lire(immo, "machines")).toEqual([]);
  });
});

describe("transactions", () => {
  it("enregistre un loyer au nom du locataire avec sa commission", async () => {
    const { data, error } = await immo.c.from("paiements").insert({ nature: "LOYER", bail_id: bail, client_id: autre.fiche, montant: 100000, periode: mois, mode: "ESPECES", commission: 999 }).select().single();
    expect(error).toBeNull();
    expect(data).toMatchObject({ client_id: locataire.fiche, commission: 10000, statut: "VALIDE" });
    expect(data.numero).toMatch(/^REC-\d{4}-\d{4}$/);
    expect(await lire(locataire, "paiements")).toHaveLength(1);
    expect(await lire(proprio, "paiements")).toHaveLength(1);
    expect(await lire(autre, "paiements")).toEqual([]);
    expect(await lire(btp, "paiements")).toEqual([]);
  });
  it("garde l'historique d'une correction et d'une annulation, sans suppression possible", async () => {
    const id = (await lire(locataire, "paiements"))[0].id as string;
    expect((await immo.c.from("paiements").update({ montant: 90000 }).eq("id", id)).error?.message).toMatch(/motif/);
    expect((await immo.c.from("paiements").update({ montant: 90000, motif: "Erreur de saisie" }).eq("id", id)).error).toBeNull();
    expect((await immo.c.from("paiements").update({ statut: "ANNULE", motif: "Chèque sans provision" }).eq("id", id)).error).toBeNull();
    expect((await immo.c.from("paiements").update({ statut: "VALIDE", motif: "Je change d'avis" }).eq("id", id)).error).toBeTruthy();
    expect((await admin.c.from("paiements").delete().eq("id", id)).error).toBeTruthy();
    const { data } = await immo.c.from("historique_transactions").select("*").eq("ligne_id", id).order("id");
    expect(data!.map((h) => [h.action, h.avant.montant, h.apres.montant])).toEqual([["Modification", 100000, 90000], ["Annulation", 90000, 90000]]);
    expect((await admin.c.from("historique_transactions").update({ motif: "Effacé" }).gt("id", 0)).error).toBeTruthy();
    expect((await admin.c.from("historique_transactions").delete().gt("id", 0)).error).toBeTruthy();
    expect(await lire(locataire, "historique_transactions")).toEqual([]);
  });
  it("solde une facture par ses paiements et refuse un trop-perçu", async () => {
    const f = await creer(admin, "factures", { type: "FACTURE", projet_id: projet, objet: "Travaux" });
    await creer(admin, "lignes_facture", { facture_id: f, designation: "Lot", quantite: 1, prix_unitaire: 1000 });
    await admin.c.from("factures").update({ statut: "EN_ATTENTE" }).eq("id", f);
    const total = (await s.from("factures").select("total_ttc").eq("id", f).single()).data!.total_ttc as number;
    const payer = (montant: number) => admin.c.from("paiements").insert({ nature: "FACTURE", facture_id: f, montant, mode: "VIREMENT" }).select("id").single();
    const etat = async () => (await s.from("factures").select("statut, montant_paye").eq("id", f).single()).data;
    expect((await admin.c.from("factures").update({ statut: "PAYE" }).eq("id", f)).error).toBeTruthy();
    expect((await payer(total + 1)).error).toBeTruthy();
    const { data } = await payer(total);
    expect(await etat()).toEqual({ statut: "PAYE", montant_paye: total });
    await admin.c.from("paiements").update({ statut: "ANNULE", motif: "Virement rejeté" }).eq("id", data!.id);
    expect(await etat()).toEqual({ statut: "EN_ATTENTE", montant_paye: 0 });
  });
  it("les paies comptent dans le budget et ne sont vues que par la direction et l'intéressé", async () => {
    const p = { employe_id: employe, projet_id: projet, periode: mois, montant: 300, mode: "ESPECES" };
    expect((await btp.c.from("paies").insert(p)).error).toBeTruthy();
    const id = await creer(admin, "paies", p);
    const depense = async () => (await s.from("main_oeuvre").select("montant").eq("projet_id", projet).single()).data!.montant;
    expect(await depense()).toBe(300);
    // Le client du chantier ne lit pas la main-d'œuvre : elle est comptée à part des dépenses.
    expect((await s.from("projets").select("budget_depense").eq("id", projet).single()).data!.budget_depense).toBe(0);
    expect(await lire(btp, "main_oeuvre")).not.toEqual([]); for (const c of [ouvrier, autre, immo]) expect(await lire(c, "main_oeuvre")).toEqual([]);
    expect(await lire(ouvrier, "paies")).toHaveLength(1);
    for (const c of [btp, chef, immo, autre]) expect(await lire(c, "paies")).toEqual([]);
    await admin.c.from("paies").update({ statut: "ANNULE", motif: "Double saisie" }).eq("id", id);
    expect(await depense()).toBe(0);
  });
});

describe("affectations, tâches et messagerie", () => {
  it("annonce automatiquement une affectation, au personnel seulement", async () => {
    await creer(btp, "affectations", { employe_id: employe, projet_id: projet, fonction: "Maçonnerie" });
    const vues = async (c: Compte) => (await lire(c, "annonces")).filter((a) => a.type === "AFFECTATION" && a.projet_id === projet);
    for (const c of [admin, btp, immo, chef, ouvrier]) expect(await vues(c)).toHaveLength(1);
    for (const c of [proprio, locataire, acheteur, autre]) expect(await vues(c)).toEqual([]);
    expect((await vues(ouvrier))[0].contenu).toMatch(/Kossi Essai \(Maçon\) rejoint le chantier « Chantier métier »/);
    const client = await s.from("notifications").select("id").eq("utilisateur_id", autre.id).like("titre", "Affectation%");
    expect(client.data).toEqual([]);
    expect((await s.from("employes").select("disponibilite").eq("id", employe).single()).data!.disponibilite).toBe("EN_MISSION");
    expect(await lire(ouvrier, "affectations")).toHaveLength(1);
    expect(await lire(ouvrier, "projets")).toEqual([]);
  });
  it("l'ouvrier avance sa tâche sans pouvoir la réécrire", async () => {
    const t = await creer(chef, "taches", { titre: "Couler la dalle", projet_id: projet, employe_id: employe });
    await creer(immo, "taches", { titre: "Relancer les loyers", departement: "IMMOBILIER" });
    expect((await lire(ouvrier, "taches")).map((x) => x.id)).toEqual([t]);
    expect((await ouvrier.c.from("taches").update({ statut: "TERMINEE" }).eq("id", t)).error).toBeNull();
    expect((await ouvrier.c.from("taches").update({ titre: "Autre chose" }).eq("id", t)).error).toBeTruthy();
    expect((await lire(btp, "taches")).every((x) => x.departement === "BTP")).toBe(true);
    expect((await lire(immo, "taches")).every((x) => x.departement === "IMMOBILIER")).toBe(true);
  });
  it("une conversation privée n'est lue que par ses deux participants, même l'administrateur ne lit pas celle des autres", async () => {
    const f = await filPrive(admin, chef), g = await filPrive(locataire, admin);
    expect((await admin.c.from("messages").insert({ conversation_id: f, contenu: "Message privé" })).error).toBeNull();
    expect((await locataire.c.from("messages").insert({ conversation_id: g, contenu: "Message privé" })).error).toBeNull();
    expect((await locataire.c.rpc("ouvrir_conversation", { autre: ouvrier.id })).error).toBeTruthy();
    expect((await locataire.c.rpc("ouvrir_conversation", { autre: autre.id })).error).toBeTruthy();
    expect((await ouvrier.c.rpc("ouvrir_conversation", { autre: locataire.id })).error).toBeTruthy();
    const voit = async (c: Compte, x: string) => ((await c.c.from("messages").select("id").eq("conversation_id", x)).data ?? []).length;
    expect([await voit(admin, f), await voit(chef, f), await voit(admin, g), await voit(locataire, g)]).toEqual([1, 1, 1, 1]);
    for (const c of [btp, immo, ouvrier, autre]) {
      expect(await voit(c, f)).toBe(0); expect(await voit(c, g)).toBe(0);
      expect((await c.c.from("messages").insert({ conversation_id: g, contenu: "Intrusion" })).error).toBeTruthy();
    }
    const h = await filPrive(chef, btp);
    expect((await chef.c.from("messages").insert({ conversation_id: h, contenu: "Entre nous" })).error).toBeNull();
    expect(await voit(admin, h)).toBe(0);
    expect((await admin.c.from("messages").insert({ conversation_id: h, contenu: "Intrusion" })).error).toBeTruthy();
    expect((await admin.c.from("messages").delete().eq("conversation_id", h).select("id")).data).toEqual([]);
  });
  it("un document de bail n'est vu que par l'agence et son client", async () => {
    await creer(immo, "documents", { client_id: locataire.fiche, nom: "bail.pdf", type: "BAIL", lecteurs: ["CLIENT"], chemin: `${locataire.fiche}/${crypto.randomUUID()}.pdf` });
    expect(await lire(locataire, "documents")).toHaveLength(1);
    for (const c of [autre, proprio, btp, chef, ouvrier]) expect((await lire(c, "documents")).filter((d) => d.client_id)).toEqual([]);
    expect((await autre.c.from("documents").insert({ client_id: locataire.fiche, nom: "x", chemin: `${locataire.fiche}/x.pdf` })).error).toBeTruthy();
  });
  it("un chef de département ne change ni son rôle ni son département", async () => {
    await btp.c.from("profils").update({ role: "ADMIN" }).eq("id", btp.id);
    await btp.c.from("profils").update({ departement: "IMMOBILIER" }).eq("id", btp.id);
    expect((await s.from("profils").select("role, departement").eq("id", btp.id).single()).data).toEqual({ role: "CHEF_DEPARTEMENT", departement: "BTP" });
  });
  it("la fiche créée avant l'inscription est rattachée au compte confirmé", async () => {
    const email = `ancien-${crypto.randomUUID().slice(0, 6)}@test.local`;
    const f = await creer(immo, "clients", { nom: "Ancien", email: email.toUpperCase(), types: ["LOCATAIRE"] });
    const { data } = await s.auth.admin.createUser({ email, password: "Essai-local-2026", email_confirm: false });
    const lie = async () => (await s.from("clients").select("profil_id").eq("id", f).single()).data!.profil_id;
    expect(await lie()).toBeNull();
    await s.auth.admin.updateUserById(data.user!.id, { email_confirm: true });
    expect(await lie()).toBe(data.user!.id);
  });
});
