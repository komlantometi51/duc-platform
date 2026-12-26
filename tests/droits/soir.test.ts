import { beforeAll, describe, expect, it } from "vitest";
import { compte, service, visiteur, type Compte } from "../aide";
/** Rapport du soir : stock, relecture, envoi au client, et les droits de chacun. */
let admin: Compte, btp: Compte, immo: Compte, chef: Compte, responsable: Compte, ouvrier: Compte, exterieur: Compte, client: Compte, autre: Compte, secretaire: Compte;
let chantier: string, chantier2: string, eOuvrier: string, ciment: string, rapport: string;
const s = service(), TABLES = ["stock_chantier", "rapports_soir", "releves_stock", "demandes_materiaux", "rapports_client", "main_oeuvre"];
const jour = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
async function creer(c: Compte, table: string, v: object) { const { data, error } = await c.c.from(table).insert(v).select("id").single(); if (error) throw new Error(`${table}: ${error.message}`); return data.id as string; }
const lire = async (c: Compte, t: string) => ((await c.c.from(t).select("*")).data ?? []) as Record<string, unknown>[];
const envoyer = (c: Compte, r: object) => c.c.rpc("envoyer_rapport_soir", { r: { projet_id: chantier, jour: jour(), travaille: true, travaux: "Coulage de la dalle", ...r } });
const stock = async () => Number((await s.from("stock_chantier").select("quantite").eq("id", ciment).single()).data!.quantite);

beforeAll(async () => {
  [admin, btp, immo, chef, responsable, ouvrier, exterieur, client, autre, secretaire] = await Promise.all([compte("admin", "ADMIN"), compte("btp", "CHEF_DEPARTEMENT", "BTP"), compte("immo", "CHEF_DEPARTEMENT", "IMMOBILIER"), compte("chef", "CHEF_CHANTIER"), compte("resp", "EMPLOYE"), compte("ouv", "EMPLOYE"), compte("ext", "EMPLOYE"), compte("client", "CLIENT"), compte("autre", "CLIENT"), compte("sec", "SECRETAIRE")]);
  chantier = await creer(admin, "projets", { nom: "Chantier du soir", client_id: client.fiche, conducteur_id: chef.id, responsable_rapport_id: responsable.id, statut: "EN_COURS" });
  chantier2 = await creer(admin, "projets", { nom: "Autre chantier", client_id: autre.fiche, statut: "EN_COURS" });
  eOuvrier = await creer(admin, "employes", { prenom: "Yao", nom: "Soir", specialite: "Maçon", profil_id: ouvrier.id });
  const er = await creer(admin, "employes", { prenom: "Rita", nom: "Soir", specialite: "Ferrailleuse", profil_id: responsable.id });
  for (const e of [eOuvrier, er]) await creer(admin, "affectations", { employe_id: e, projet_id: chantier, fonction: "Gros œuvre", date_debut: jour(-20) });
  ciment = await creer(chef, "stock_chantier", { projet_id: chantier, nom: "Ciment", unite: "sacs", seuil_alerte: 20 });
  await creer(chef, "releves_stock", { stock_id: ciment, projet_id: chantier, jour: jour(-5), recu: 100 });
  await creer(admin, "stock_chantier", { projet_id: chantier2, nom: "Sable", unite: "m³" });
});

describe("qui écrit le rapport", () => {
  it("seul le responsable désigné l'envoie", async () => { for (const c of [chef, ouvrier, exterieur, btp, immo, client, autre, secretaire, admin]) expect((await envoyer(c, {})).error, c.email).toBeTruthy(); });
  it("seule la direction du chantier désigne le responsable", async () => {
    expect((await chef.c.from("projets").update({ responsable_rapport_id: chef.id }).eq("id", chantier)).error).toBeTruthy();
    expect((await admin.c.from("projets").update({ responsable_rapport_id: client.id }).eq("id", chantier)).error).toBeTruthy();
    expect((await btp.c.from("projets").update({ responsable_rapport_id: responsable.id }).eq("id", chantier)).error).toBeNull();
  });
  it("personne n'écrit directement dans les tables du rapport", async () => {
    for (const c of [admin, chef, responsable, client]) { expect((await c.c.from("rapports_soir").insert({ projet_id: chantier, jour: jour() })).error).toBeTruthy(); expect((await c.c.from("rapports_client").insert({ projet_id: chantier, rapport_id: crypto.randomUUID(), jour: jour(), travaux: "Faux" })).error).toBeTruthy(); }
    expect((await responsable.c.from("releves_stock").insert({ stock_id: ciment, projet_id: chantier, recu: 5 })).error).toBeTruthy();
  });
});
describe("calcul du stock", () => {
  it("reste = avant + reçu − utilisé, et l'écart est signalé", async () => {
    const r = await envoyer(responsable, { presents: [eOuvrier], autres_presents: 2, note_interne: "Salaire à revoir avec Yao", pannes: "Bétonnière", problemes: "Pluie", materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 20, utilise: 30, compte: 85 }, { nom: "Gravier", unite: "m³", recu: 10, utilise: 4 }], manquants: [{ nom: "Fer de 12", quantite: 40, unite: "barres" }] });
    expect(r.error).toBeNull(); rapport = r.data;
    const l = (await s.from("releves_stock").select("avant, recu, utilise, reste, compte, ecart").eq("rapport_id", rapport).eq("stock_id", ciment).single()).data;
    expect(l).toEqual({ avant: 100, recu: 20, utilise: 30, reste: 90, compte: 85, ecart: -5 });
    expect(await stock()).toBe(85);
    expect((await s.from("stock_chantier").select("quantite, unite").eq("projet_id", chantier).eq("nom", "Gravier").single()).data).toEqual({ quantite: 6, unite: "m³" });
    expect((await lire(admin, "notifications")).some((n) => /écart de stock/.test(String(n.corps)))).toBe(true);
    expect((await lire(chef, "demandes_materiaux")).map((x) => x.nom)).toContain("Fer de 12");
  });
  it("renvoyer le même jour remplace, sans doublon ni double comptage", async () => {
    const r = await envoyer(responsable, { presents: [eOuvrier], autres_presents: 2, note_interne: "Salaire à revoir avec Yao", materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 20, utilise: 40 }], manquants: [{ nom: "Fer de 12" }] });
    expect(r.data).toBe(rapport); expect(await stock()).toBe(80);
    expect((await s.from("rapports_soir").select("id").eq("projet_id", chantier)).data).toHaveLength(1);
    expect((await s.from("demandes_materiaux").select("id").eq("rapport_id", rapport)).data).toHaveLength(1);
  });
  it("un rapport d'un jour passé recalcule les jours suivants", async () => {
    expect((await envoyer(responsable, { jour: jour(-1), materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 0, utilise: 10 }] })).error).toBeNull();
    expect((await s.from("releves_stock").select("avant, reste").eq("rapport_id", rapport).eq("stock_id", ciment).single()).data).toEqual({ avant: 90, reste: 70 });
    expect(await stock()).toBe(70);
  });
  it("refuse d'utiliser plus que le disponible, un jour futur ou trop ancien, et la quantité ne se change pas à la main", async () => {
    const r = await envoyer(responsable, { materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 0, utilise: 500 }] }); expect(r.error!.message).toMatch(/Impossible d'en utiliser 500/);
    expect(await stock()).toBe(70);
    for (const n of [1, -10]) expect((await envoyer(responsable, { jour: jour(n) })).error).toBeTruthy();
    expect((await chef.c.from("stock_chantier").update({ quantite: 999 }).eq("id", ciment)).error).toBeTruthy(); expect(await stock()).toBe(70);
  });
  it("prévient quand le stock passe sous le seuil", async () => {
    await creer(chef, "releves_stock", { stock_id: ciment, projet_id: chantier, compte: 15 });
    expect(await stock()).toBe(15);
    for (const c of [btp, admin]) expect((await lire(c, "notifications")).some((n) => n.titre === "Stock bas : Ciment"), c.email).toBe(true);
  });
  it("n'accepte pas un ouvrier d'un autre chantier parmi les présents", async () => {
    const e = await creer(admin, "employes", { prenom: "Inconnu", nom: "Soir", specialite: "Peintre" });
    await envoyer(responsable, { jour: jour(-2), presents: [e, eOuvrier] });
    expect((await s.from("rapports_soir").select("presents").eq("projet_id", chantier).eq("jour", jour(-2)).single()).data!.presents).toEqual([eOuvrier]);
  });
});
describe("demandes de matériaux", () => {
  it("un ouvrier du chantier signale un manque, les autres non", async () => {
    const v = { projet_id: chantier, genre: "MANQUE", nom: "Gants" }, id = await creer(ouvrier, "demandes_materiaux", v);
    for (const c of [exterieur, client, autre, immo, secretaire]) expect((await c.c.from("demandes_materiaux").insert(v)).error, c.email).toBeTruthy();
    await ouvrier.c.from("demandes_materiaux").update({ statut: "LIVREE" }).eq("id", id);
    expect((await s.from("demandes_materiaux").select("statut").eq("id", id).single()).data!.statut).toBe("NOUVELLE");
    expect((await chef.c.from("demandes_materiaux").update({ statut: "COMMANDEE", reponse: "Demain matin" }).eq("id", id)).error).toBeNull();
    expect((await lire(ouvrier, "notifications")).some((n) => n.titre === "Gants : commandé")).toBe(true);
    expect((await ouvrier.c.from("demandes_materiaux").delete().eq("id", id).select("id")).data).toEqual([]);
  });
  it("l'ouvrier voit son chantier et son stock, sans le budget ni le client", async () => {
    const m = (await ouvrier.c.rpc("mes_chantiers")).data as Record<string, unknown>[]; expect(m.map((x) => x.id)).toEqual([chantier]); expect(Object.keys(m[0]).join()).not.toMatch(/budget|client/);
    expect(m[0].redige).toBe(false); expect(((await responsable.c.rpc("mes_chantiers")).data as Record<string, unknown>[])[0].redige).toBe(true);
    expect(new Set((await lire(ouvrier, "stock_chantier")).map((x) => x.projet_id))).toEqual(new Set([chantier]));
    expect((await exterieur.c.rpc("mes_chantiers")).data).toEqual([]); expect(await lire(exterieur, "stock_chantier")).toEqual([]);
    expect(await lire(ouvrier, "rapports_soir")).toEqual([]);
  });
});
describe("relecture et envoi au client", () => {
  const relire = (c: Compte, valide: boolean, motif?: string) => c.c.rpc("relire_rapport", { rapport, valide, motif });
  const auClient = (c: Compte, v: object = {}) => c.c.rpc("envoyer_au_client", { rapport, texte: "La dalle est coulée.", points: "", avec_materiaux: true, avec_effectif: true, photos: [], ...v });
  it("rien n'arrive au client avant l'envoi, et seul l'administrateur relit", async () => {
    for (const t of TABLES) for (const c of [client, autre]) expect(await lire(c, t), t).toEqual([]);
    for (const c of [btp, chef, responsable, client]) { expect((await relire(c, true)).error).toBeTruthy(); expect((await auClient(c)).error).toBeTruthy(); }
    expect((await auClient(admin)).error!.message).toMatch(/Validez/);
  });
  it("demande une correction, puis valide ; un rapport validé ne bouge plus", async () => {
    expect((await relire(admin, false, "")).error).toBeTruthy(); expect((await relire(admin, false, "Le ciment est à vérifier")).error).toBeNull();
    expect((await lire(responsable, "notifications")).some((n) => n.titre === "Rapport à corriger" && /vérifier/.test(String(n.corps)))).toBe(true);
    expect((await envoyer(responsable, { presents: [eOuvrier], autres_presents: 2, note_interne: "Salaire à revoir avec Yao", pannes: "Bétonnière", materiaux: [{ stock_id: ciment, nom: "Ciment", recu: 20, utilise: 35 }] })).error).toBeNull();
    expect((await s.from("rapports_soir").select("statut").eq("id", rapport).single()).data!.statut).toBe("A_RELIRE");
    expect((await relire(admin, true)).error).toBeNull(); expect((await envoyer(responsable, {})).error!.message).toMatch(/déjà validé/);
  });
  it("le client reçoit la copie choisie, sans note interne, panne, nom ni salaire", async () => {
    const chemin = `${chantier}/${crypto.randomUUID()}.webp`, cache = `${chantier}/${crypto.randomUUID()}.webp`;
    for (const f of [chemin, cache]) expect((await responsable.c.storage.from("photos-chantier").upload(f, new Blob(["x"], { type: "image/webp" }))).error).toBeNull();
    await s.from("rapports_soir").update({ photos: [chemin, cache] }).eq("id", rapport);
    expect((await client.c.storage.from("photos-chantier").download(chemin)).error).toBeTruthy();
    expect((await auClient(admin, { photos: [chemin, `${chantier2}/vol.webp`] })).error).toBeNull();
    const l = await lire(client, "rapports_client"); expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ travaux: "La dalle est coulée.", effectif: 3, photos: [chemin] });
    expect(l[0].materiaux).toEqual([expect.objectContaining({ nom: "Ciment", recu: 20, utilise: 35 })]);
    expect(JSON.stringify(l)).not.toMatch(/Salaire|Yao|Bétonnière/);
    for (const t of TABLES.filter((x) => x !== "rapports_client")) expect(await lire(client, t), t).toEqual([]);
    expect((await client.c.storage.from("photos-chantier").download(chemin)).error).toBeNull();
    expect((await client.c.storage.from("photos-chantier").download(cache)).error).toBeTruthy(); expect((await autre.c.storage.from("photos-chantier").download(chemin)).error).toBeTruthy();
    expect(await lire(autre, "rapports_client")).toEqual([]); expect(await lire({ c: visiteur() } as Compte, "rapports_client")).toEqual([]);
    expect((await lire(client, "notifications")).some((n) => n.titre === "Nouveau rapport de chantier")).toBe(true);
  });
  it("l'administrateur peut retirer l'envoi ; pas le client", async () => {
    expect((await client.c.from("rapports_client").delete().eq("rapport_id", rapport).select("id")).data).toEqual([]);
    expect((await admin.c.from("rapports_client").delete().eq("rapport_id", rapport).select("id")).data).toHaveLength(1);
    expect(await lire(client, "rapports_client")).toEqual([]); expect((await s.from("rapports_soir").select("statut").eq("id", rapport).single()).data!.statut).toBe("VALIDE");
  });
  it("un rapport de visite attend aussi l'envoi de l'administrateur", async () => {
    const id = await creer(chef, "rapports", { projet_id: chantier, date_visite: jour(), contenu: "Visite du chef de chantier.", envoye_le: new Date().toISOString() });
    expect(await lire(client, "rapports")).toEqual([]);
    expect((await chef.c.from("rapports").update({ envoye_le: new Date().toISOString() }).eq("id", id)).error).toBeTruthy();
    expect((await admin.c.from("rapports").update({ envoye_le: new Date().toISOString() }).eq("id", id)).error).toBeNull(); expect(await lire(client, "rapports")).toHaveLength(1);
    expect((await chef.c.from("rapports").update({ contenu: "Réécrit après l'envoi" }).eq("id", id)).error).toBeTruthy();
  });
});
describe("autres rôles", () => {
  it.each(TABLES)("le visiteur, l'immobilier et la secrétaire ne lisent rien dans %s", async (t) => { for (const c of [{ c: visiteur() } as Compte, immo, secretaire]) expect(await lire(c, t)).toEqual([]); });
});
describe("visites virtuelles", () => {
  it("seul l'administrateur les crée ; un visiteur voit seulement celles qui sont publiées", async () => {
    const bien = await creer(admin, "biens", { titre: "Bien 3D", type: "MAISON", mode: "VENTE", ville: "Lomé", prix_vente: 1, publie: true }), v = { titre: "Visite", genre: "MODELE_3D", bien_id: bien, scenes: [{ chemin: "x/y.glb", titre: "Maison" }] };
    for (const c of [btp, immo, chef, ouvrier, client]) expect((await c.c.from("visites").insert(v)).error, c.email).toBeTruthy();
    const id = await creer(admin, "visites", v), f = `${id}/maison.glb`, voir = async (c: Compte["c"]) => (await c.from("visites").select("id").eq("id", id)).data;
    expect((await admin.c.storage.from("visites").upload(f, new Blob(["glTF"], { type: "model/gltf-binary" }))).error).toBeNull();
    expect((await chef.c.storage.from("visites").upload(`${id}/autre.glb`, new Blob(["glTF"], { type: "model/gltf-binary" }))).error).toBeTruthy();
    expect(await voir(visiteur())).toEqual([]); expect((await visiteur().storage.from("visites").download(f)).error).toBeTruthy();
    await admin.c.from("visites").update({ publie: true }).eq("id", id);
    expect(await voir(visiteur())).toHaveLength(1); expect((await visiteur().storage.from("visites").download(f)).error).toBeNull();
    const p = await creer(admin, "visites", { titre: "Chantier 3D", genre: "MODELE_3D", projet_id: chantier, publie: true, scenes: v.scenes }), vu = async (c: Compte["c"]) => (await c.from("visites").select("id").eq("id", p)).data!.length;
    expect([await vu(visiteur()), await vu(autre.c), await vu(client.c), await vu(ouvrier.c)]).toEqual([0, 0, 1, 1]);
  });
  it("une demande de devis garde les finitions choisies, jamais autre chose", async () => {
    const v = { nom: `Devis ${crypto.randomUUID()}`, email: "devis@test.local", sujet: "Devis", message: "Je veux cette maison." }, v1 = visiteur(`essai-${crypto.randomUUID()}`);
    expect((await v1.from("contacts").insert({ ...v, choix_maison: "1-abc_def-012" })).error).toBeNull();
    expect((await admin.c.from("contacts").select("choix_maison").eq("nom", v.nom).single()).data).toEqual({ choix_maison: "1-abc_def-012" });
    for (const x of ["<script>", "2-abc", `1-${"a".repeat(1600)}`]) expect((await v1.from("contacts").insert({ ...v, choix_maison: x })).error?.code).toBe("23514");
  });
});
