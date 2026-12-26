import { beforeAll, describe, expect, it } from "vitest";
import { compte, fil, service, visiteur, type Compte } from "../aide";

let admin: Compte, chefA: Compte, chefB: Compte, clientA: Compte, clientB: Compte;
let projetA: string, projetB: string, factureA: string, devisA: string, brouillonA: string, bien: string;
const s = service();
const PDF = new Blob(["%PDF-1.4\n%test\n"], { type: "application/pdf" });

async function creer<T extends object>(c: Compte, table: string, valeurs: T) {
  const { data, error } = await c.c.from(table).insert(valeurs).select("id").single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data.id as string;
}
async function emettre(type: "DEVIS" | "FACTURE") {
  const id = await creer(admin, "factures", { type, projet_id: projetA, objet: "Gros œuvre", tva_taux: 18 });
  await creer(admin, "lignes_facture", { facture_id: id, designation: "Béton", quantite: 10, prix_unitaire: 1000 });
  const { error } = await admin.c.from("factures").update({ statut: "EN_ATTENTE" }).eq("id", id);
  if (error) throw error;
  return id;
}

beforeAll(async () => {
  [admin, chefA, chefB, clientA, clientB] = await Promise.all([
    compte("admin", "ADMIN"), compte("chefa", "CHEF_CHANTIER"), compte("chefb", "CHEF_CHANTIER"),
    compte("clienta", "CLIENT"), compte("clientb", "CLIENT"),
  ]);
  projetA = await creer(admin, "projets", { nom: "Chantier A", client_id: clientA.fiche, conducteur_id: chefA.id, statut: "EN_COURS", budget_total: 1000000 });
  projetB = await creer(admin, "projets", { nom: "Chantier B", client_id: clientB.fiche, conducteur_id: chefB.id, statut: "EN_COURS", budget_total: 2000000 });
  for (const p of [projetA, projetB]) {
    await creer(admin, "jalons", { projet_id: p, nom: "Fondations" });
    await creer(admin, "depenses", { projet_id: p, libelle: "Ciment", montant: 5000 });
    await creer(admin, "materiaux", { projet_id: p, nom: "Ciment", quantite: 5, unite: "sacs" });
    const r = await creer(admin, "rapports", { projet_id: p, date_visite: "2026-01-01", contenu: "Visite de contrôle effectuée." });
    expect((await admin.c.from("rapports").update({ envoye_le: new Date().toISOString() }).eq("id", r)).error).toBeNull();
    await creer(admin, "messages", { conversation_id: await fil(p), contenu: "Bonjour" });
    await creer(admin, "documents", { projet_id: p, nom: "plan.pdf", lecteurs: ["CLIENT"], chemin: `${p}/${crypto.randomUUID()}.pdf`, mime: "application/pdf" });
  }
  factureA = await emettre("FACTURE");
  devisA = await emettre("DEVIS");
  brouillonA = await creer(admin, "factures", { type: "FACTURE", projet_id: projetA, objet: "Brouillon" });
  bien = await creer(admin, "biens", { titre: "Bien test", type: "MAISON", mode: "VENTE", ville: "Lomé", prix_vente: 1, publie: true });
});

const liees = ["jalons", "depenses", "materiaux", "rapports", "conversations", "documents", "factures"];

describe("visiteur non connecté", () => {
  it.each(["profils", "projets", "invitations", "contacts", "demandes_immo", "clients", "solvabilites", "ventes", "taches", "paiements", "paies", "historique_transactions", "contrats_gestion", "stock", "machines", "employes",
    "affectations", "lignes_facture", "reponses_devis", "lectures", "annonces", "notifications", "journal", "messages", "pieces_jointes", "lectures_annonces", "mouvements_stock", "interventions_machine", ...liees])("ne lit rien dans %s", async (t) => {
    const { data } = await visiteur().from(t).select("*");
    expect(data ?? []).toEqual([]);
  });
  it("ne voit aucun bail", async () => { expect((await visiteur().from("baux").select("*")).data ?? []).toEqual([]); });
  it("voit seulement les biens publiés", async () => {
    await creer(admin, "biens", { titre: "Caché", type: "MAISON", mode: "VENTE", ville: "Lomé", prix_vente: 1 });
    const { data } = await visiteur().from("biens").select("publie");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((b) => b.publie)).toBe(true);
  });
  it("ne modifie ni les biens ni les paramètres", async () => {
    expect((await visiteur().from("biens").update({ prix_vente: 0 }).eq("id", bien)).error).toBeTruthy();
    expect((await visiteur().from("parametres").update({ email: "x" }).eq("id", true)).error).toBeTruthy();
  });
  it("est limité à 5 messages de contact par heure", async () => {
    const v = visiteur();
    const m = { nom: "Visiteur", email: "v@test.local", sujet: "Question", message: "Bonjour, une question." };
    const r = [];
    for (let i = 0; i < 7; i++) r.push((await v.from("contacts").insert(m)).error);
    expect(r.at(-1)?.hint).toBe("LIMITE");
  });
});

describe("cloisonnement des clients", () => {
  it.each(liees)("le client A ne lit que ses lignes dans %s", async (t) => {
    const { data, error } = await clientA.c.from(t).select("projet_id");
    expect(error).toBeNull();
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((l) => l.projet_id === projetA)).toBe(true);
  });
  it("le client A ne voit que son chantier", async () => {
    expect((await clientA.c.from("projets").select("id")).data).toEqual([{ id: projetA }]);
  });
  it("le client A ne voit pas le compte du client B", async () => {
    const { data } = await clientA.c.from("profils").select("id");
    expect(data!.map((p) => p.id).sort()).toEqual([clientA.id, chefA.id].sort());
  });
  it.each(["solvabilites", "contrats_gestion", "paies", "taches", "historique_transactions", "stock", "machines", "employes", "affectations", "journal", "invitations", "contacts"])(
    "le client ne lit rien dans %s", async (t) => { expect((await clientA.c.from(t).select("*")).data ?? []).toEqual([]); });
  it("le client ne voit pas un brouillon de facture", async () => {
    const { data } = await clientA.c.from("factures").select("id");
    expect(data!.map((f) => f.id).sort()).toEqual([factureA, devisA].sort());
    expect(data!.map((f) => f.id)).not.toContain(brouillonA);
  });
  it("le client B ne voit pas les lignes de la facture A", async () => {
    expect((await clientB.c.from("lignes_facture").select("*").eq("facture_id", factureA)).data).toEqual([]);
  });
  it("le client n'écrit pas dans le chantier d'un autre", async () => {
    expect((await clientA.c.from("messages").insert({ conversation_id: await fil(projetB), contenu: "Intrusion" })).error).toBeTruthy();
    expect((await clientA.c.from("documents").insert({ projet_id: projetB, nom: "x", chemin: `${projetB}/x.pdf` })).error).toBeTruthy();
  });
  it("le client ne modifie ni avancement, ni jalon, ni dépense, ni facture", async () => {
    for (const [t, v] of [["projets", { avancement: 99 }], ["jalons", { nom: "Piraté" }], ["depenses", { montant: 1 }], ["factures", { objet: "Piraté" }]] as const) {
      const { data } = await clientA.c.from(t).update(v).neq("id", crypto.randomUUID()).select("id");
      expect(data ?? []).toEqual([]);
    }
  });
  it("le client crée une demande, jamais un chantier déjà validé ni au nom d'un autre", async () => {
    expect((await clientB.c.from("projets").insert({ nom: "Ma villa", client_id: clientB.fiche })).error).toBeNull();
    expect((await clientB.c.from("projets").insert({ nom: "Triche", client_id: clientB.fiche, statut: "EN_COURS" })).error).toBeTruthy();
    expect((await clientB.c.from("projets").insert({ nom: "Triche", client_id: clientA.fiche })).error).toBeTruthy();
  });
  it("les notifications sont personnelles et les expéditeurs impossibles à usurper", async () => {
    const { data } = await clientA.c.from("notifications").select("utilisateur_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((n) => n.utilisateur_id === clientA.id)).toBe(true);
    const { data: m } = await clientA.c.from("messages").insert({ conversation_id: await fil(projetA), contenu: "Test", auteur_id: admin.id, auteur_nom: "Directeur" }).select().single();
    expect(m).toMatchObject({ auteur_id: clientA.id, auteur_nom: "clienta Test" });
  });
  it("un bail n'est visible que par son locataire", async () => {
    await creer(admin, "baux", { bien_id: bien, locataire_id: clientA.fiche, loyer_mensuel: 1, date_debut: "2026-01-01" });
    expect((await clientA.c.from("baux").select("id")).data).toHaveLength(1);
    expect((await clientB.c.from("baux").select("id")).data).toHaveLength(0);
    expect((await chefA.c.from("baux").select("id")).data).toHaveLength(0);
  });
});

describe("rôles", () => {
  it.each([["client", () => clientA], ["conducteur", () => chefA], ["administrateur", () => admin]] as const)("un %s ne change pas son propre rôle", async (_n, qui) => {
    const c = qui();
    for (const role of ["ADMIN", "CHEF_CHANTIER", "CLIENT"]) await c.c.from("profils").update({ role }).eq("id", c.id);
    const attendu = c === admin ? "ADMIN" : c === chefA ? "CHEF_CHANTIER" : "CLIENT";
    expect((await s.from("profils").select("role").eq("id", c.id).single()).data!.role).toBe(attendu);
  });
  it("un conducteur ne change le rôle de personne", async () => {
    await chefA.c.from("profils").update({ role: "ADMIN" }).eq("id", clientA.id);
    expect((await s.from("profils").select("role").eq("id", clientA.id).single()).data!.role).toBe("CLIENT");
  });
  it("un rôle demandé à l'inscription est ignoré", async () => {
    const { data } = await s.auth.admin.createUser({ email: `pirate-${Date.now()}@test.local`, password: "Essai-local-2026", email_confirm: true, user_metadata: { role: "ADMIN", prenom: "P" } });
    expect((await s.from("profils").select("role").eq("id", data.user!.id).single()).data!.role).toBe("CLIENT");
  });
  it("une invitation ne s'applique qu'après confirmation de l'adresse", async () => {
    const email = `invite-${Date.now()}@test.local`;
    expect((await admin.c.from("invitations").insert({ email: email.toUpperCase(), role: "CHEF_CHANTIER" })).error).toBeNull();
    const { data } = await s.auth.admin.createUser({ email, password: "Essai-local-2026", email_confirm: false });
    const role = async () => (await s.from("profils").select("role").eq("id", data.user!.id).single()).data!.role;
    expect(await role()).toBe("CLIENT");
    await s.auth.admin.updateUserById(data.user!.id, { email_confirm: true });
    expect(await role()).toBe("CHEF_CHANTIER");
  });
  it("un client ne crée pas d'invitation", async () => {
    expect((await clientA.c.from("invitations").insert({ email: "a@test.local", role: "ADMIN" })).error).toBeTruthy();
  });
  it("l'administrateur change un rôle ; un compte désactivé perd tout accès", async () => {
    const x = await compte("temp", "CLIENT");
    expect((await admin.c.from("profils").update({ role: "CHEF_CHANTIER" }).eq("id", x.id)).error).toBeNull();
    expect((await x.c.from("machines").select("id")).error).toBeNull();
    await creer(admin, "stock", { nom: "Sable", prix_unitaire: 1 });
    expect((await x.c.from("stock").select("id")).data!.length).toBeGreaterThan(0);
    await admin.c.from("profils").update({ actif: false }).eq("id", x.id);
    expect((await x.c.from("stock").select("id")).data).toEqual([]);
    expect((await admin.c.from("profils").update({ actif: false }).eq("id", admin.id)).error).toBeTruthy();
  });
});

describe("conducteur de travaux", () => {
  it.each(liees)("ne voit que ses chantiers dans %s", async (t) => {
    const { data } = await chefA.c.from(t).select("projet_id");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((l) => l.projet_id === projetA)).toBe(true);
  });
  it("gère son chantier mais pas celui d'un autre", async () => {
    expect((await chefA.c.from("jalons").insert({ projet_id: projetA, nom: "Élévation" })).error).toBeNull();
    expect((await chefA.c.from("jalons").insert({ projet_id: projetB, nom: "Intrusion" })).error).toBeTruthy();
  });
  it("ne change ni le budget, ni le client, ni le conducteur", async () => {
    for (const v of [{ budget_total: 1 }, { client_id: clientB.fiche }, { conducteur_id: chefB.id }])
      expect((await chefA.c.from("projets").update(v).eq("id", projetA)).error).toBeTruthy();
  });
  it("ne déplace pas une ligne vers un autre chantier", async () => {
    expect((await chefA.c.from("jalons").update({ projet_id: projetB }).eq("projet_id", projetA)).error).toBeTruthy();
  });
  it("ne crée pas de facture et ne lit pas le journal", async () => {
    expect((await chefA.c.from("factures").insert({ type: "FACTURE", projet_id: projetA, objet: "Fausse" })).error).toBeTruthy();
    expect((await chefA.c.from("journal").select("*")).data ?? []).toEqual([]);
  });
});

describe("calculs et factures", () => {
  it("calcule avancement et dépenses", async () => {
    const p = await creer(admin, "projets", { nom: "Calculs", statut: "EN_COURS", budget_total: 100 });
    await admin.c.from("jalons").insert([{ projet_id: p, nom: "J1", statut: "TERMINE" }, { projet_id: p, nom: "J2", statut: "EN_COURS" }]);
    await admin.c.from("depenses").insert([{ projet_id: p, libelle: "D1", montant: 30 }, { projet_id: p, libelle: "D2", montant: 12 }]);
    await admin.c.from("projets").update({ budget_depense: 0 }).eq("id", p);
    expect((await admin.c.from("projets").select("avancement,budget_depense").eq("id", p).single()).data).toEqual({ avancement: 75, budget_depense: 42 });
  });
  it("numérote, totalise avec TVA et verrouille une facture émise", async () => {
    const { data: f } = await admin.c.from("factures").select("*").eq("id", factureA).single();
    expect(f.numero).toMatch(/^FAC-\d{4}-\d{4}$/);
    expect(f.total_ht).toBe(10000); expect(f.total_ttc).toBe(11800);
    expect((await admin.c.from("factures").update({ objet: "Autre" }).eq("id", factureA)).error).toBeTruthy();
    expect((await admin.c.from("lignes_facture").update({ prix_unitaire: 1 }).eq("facture_id", factureA)).error).toBeTruthy();
    expect((await admin.c.from("factures").delete().eq("id", factureA)).error).toBeTruthy();
  });
  it("n'émet pas une facture vide", async () => {
    expect((await admin.c.from("factures").update({ statut: "EN_ATTENTE" }).eq("id", brouillonA)).error).toBeTruthy();
  });
  it("seul le client concerné répond à un devis, une seule fois", async () => {
    expect((await clientB.c.from("reponses_devis").insert({ facture_id: devisA, reponse: "ACCEPTE" })).error).toBeTruthy();
    expect((await clientA.c.from("reponses_devis").insert({ facture_id: factureA, reponse: "ACCEPTE" })).error).toBeTruthy();
    expect((await clientA.c.from("reponses_devis").insert({ facture_id: devisA, reponse: "PAYE" })).error).toBeTruthy();
    expect((await clientA.c.from("reponses_devis").insert({ facture_id: devisA, reponse: "ACCEPTE" })).error).toBeNull();
    expect((await clientA.c.from("reponses_devis").insert({ facture_id: devisA, reponse: "REFUSE" })).error).toBeTruthy();
    expect((await admin.c.from("factures").select("statut").eq("id", devisA).single()).data!.statut).toBe("ACCEPTE");
  });
  it("journalise les actions sans permettre de les effacer", async () => {
    const { data } = await admin.c.from("journal").select("acteur_id").eq("objet", "Chantier").limit(5);
    expect(data!.length).toBeGreaterThan(0);
    expect((await admin.c.from("journal").delete().gt("id", 0)).error).toBeTruthy();
  });
});

describe("fichiers", () => {
  const deposer = async (c: Compte, projet: string, contenu: Blob, mime = "application/pdf") => {
    const chemin = `${projet}/${crypto.randomUUID()}.pdf`;
    const envoi = await c.c.storage.from("documents").upload(chemin, contenu, { contentType: mime });
    if (envoi.error) return { erreur: envoi.error, chemin };
    const { data, error } = await c.c.from("documents").insert({ projet_id: projet, nom: "essai.pdf", chemin, mime, verifie: true, lecteurs: ["CLIENT"] }).select().single();
    return { erreur: error, chemin, doc: data };
  };
  it("le client dépose un PDF, contrôlé puis téléchargeable par son conducteur, jamais par un autre client", async () => {
    const { erreur, chemin, doc } = await deposer(clientA, projetA, PDF);
    expect(erreur).toBeNull();
    expect(doc).toMatchObject({ verifie: false, statut: "EN_ATTENTE" });
    expect((await chefA.c.storage.from("documents").download(chemin)).error).toBeTruthy();
    const r = await clientA.c.functions.invoke("verifier-fichier", { body: { id: doc.id } });
    expect(r.data).toEqual({ verifie: true });
    expect((await chefA.c.storage.from("documents").download(chemin)).error).toBeNull();
    expect((await clientB.c.storage.from("documents").download(chemin)).error).toBeTruthy();
    expect((await visiteur().storage.from("documents").download(chemin)).error).toBeTruthy();
    expect((await clientB.c.functions.invoke("verifier-fichier", { body: { id: doc.id } })).error).toBeTruthy();
  });
  it("supprime un faux PDF", async () => {
    const { doc } = await deposer(clientA, projetA, new Blob(["MZ programme"], { type: "application/pdf" }));
    expect((await clientA.c.functions.invoke("verifier-fichier", { body: { id: doc.id } })).error).toBeTruthy();
    expect((await admin.c.from("documents").select("id").eq("id", doc.id)).data).toEqual([]);
  });
  it("refuse un type interdit et le dossier d'un autre chantier", async () => {
    expect((await deposer(clientA, projetA, new Blob(["<script>"], { type: "text/html" }), "text/html")).erreur).toBeTruthy();
    expect((await deposer(clientA, projetB, PDF)).erreur).toBeTruthy();
  });
  it("un document interne reste invisible pour le client", async () => {
    const { chemin, doc } = await deposer(chefA, projetA, PDF);
    await chefA.c.functions.invoke("verifier-fichier", { body: { id: doc.id } });
    await chefA.c.from("documents").update({ lecteurs: [] }).eq("id", doc.id);
    expect((await clientA.c.from("documents").select("id").eq("id", doc.id)).data).toEqual([]);
    expect((await clientA.c.storage.from("documents").download(chemin)).error).toBeTruthy();
    expect(((await clientA.c.storage.from("documents").list(projetA)).data ?? []).map((f) => `${projetA}/${f.name}`)).not.toContain(chemin);
  });
  it("seul l'administrateur ajoute des photos à la vitrine", async () => {
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" });
    expect((await clientA.c.storage.from("vitrine").upload(`biens/${Date.now()}.png`, png)).error).toBeTruthy();
    expect((await admin.c.storage.from("vitrine").upload(`biens/${Date.now()}.png`, png)).error).toBeNull();
  });
});

describe("temps réel", () => {
  it("un message arrive chez le client du chantier et pas chez un autre", async () => {
    const recus = { a: 0, b: 0 }, canal = await fil(projetA);
    const ecouter = (c: Compte, cle: "a" | "b") => new Promise<void>((ok, ko) => {
      c.c.channel(`t-${cle}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => { recus[cle]++; })
        .subscribe((etat) => { if (etat === "SUBSCRIBED") ok(); if (etat === "CHANNEL_ERROR") ko(new Error("canal")); });
    });
    await Promise.all([clientA, clientB].map(async (c) => c.c.realtime.setAuth((await c.c.auth.getSession()).data.session!.access_token)));
    await Promise.all([ecouter(clientA, "a"), ecouter(clientB, "b")]);
    for (let i = 0; i < 20 && recus.a === 0; i++) {
      await chefA.c.from("messages").insert({ conversation_id: canal, contenu: "Temps réel" });
      await new Promise((r) => setTimeout(r, 700));
    }
    await Promise.all([clientA.c.removeAllChannels(), clientB.c.removeAllChannels()]);
    expect(recus.a).toBeGreaterThan(0);
    expect(recus.b).toBe(0);
  }, 30000);
});
