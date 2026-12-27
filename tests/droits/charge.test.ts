import { beforeAll, describe, expect, it } from "vitest";
import { compte, fil, filPrive, service, visiteur, type Compte } from "../aide";

/** Fonctions ajoutées pour la rapidité : elles ne doivent jamais montrer plus que les règles d'origine. */
let admin: Compte, secretaire: Compte, chef: Compte, client: Compte, autre: Compte, chantier: string, prive: string, groupe: string;
type Fil = { id: string; dernier: string; non_lus: number };
const s = service(), mois = { debut: "2031-03-01", fin: "2031-04-01" };
const compteurs = async (c: Compte) => (await c.c.rpc("compteurs")).data as Record<string, number>;
const fils = async (c: Compte, o: object = {}) => ((await c.c.rpc("mes_conversations", o)).data ?? []) as Fil[];

beforeAll(async () => {
  [admin, secretaire, chef, client, autre] = await Promise.all([compte("admin", "ADMIN"), compte("sec", "SECRETAIRE"), compte("chef", "CHEF_CHANTIER"), compte("client", "CLIENT"), compte("autre", "CLIENT")]);
  const { data } = await admin.c.from("projets").insert({ nom: "Dépôt rapide", client_id: client.fiche, conducteur_id: chef.id, statut: "EN_COURS", budget_total: 1000 }).select("id").single();
  chantier = data!.id; groupe = await fil(chantier); prive = await filPrive(admin, client);
});

describe("compteurs du menu", () => {
  it("un visiteur n'y a pas accès", async () => {
    for (const f of ["compteurs", "mes_conversations", "contacts_messagerie", "bilan_annonces"]) expect((await visiteur().rpc(f)).error, f).toBeTruthy();
    expect((await visiteur().rpc("totaux_mois", { source: "paiements", ...mois })).error).toBeTruthy();
  });
  it("compte les messages reçus, pas les siens, et s'arrête une fois lus", async () => {
    const [avant, avantAutre] = await Promise.all([compteurs(client), compteurs(autre)]);
    await admin.c.from("messages").insert([{ conversation_id: prive, contenu: "Un" }, { conversation_id: prive, contenu: "Deux" }]);
    await client.c.from("messages").insert({ conversation_id: prive, contenu: "Réponse" });
    expect((await compteurs(client)).messages).toBe(avant.messages + 2);
    expect((await compteurs(autre)).messages).toBe(avantAutre.messages);
    await client.c.from("lectures").upsert({ fil: prive, utilisateur_id: client.id, lu_le: new Date(Date.now() + 1000).toISOString() });
    expect((await compteurs(client)).messages).toBe(avant.messages);
  });
  it("les rapports à relire ne sont comptés que pour l'administrateur", async () => {
    for (const c of [secretaire, chef, client]) expect((await compteurs(c)).relire).toBe(0);
  });
});
describe("conversations", () => {
  it("chacun ne trouve que les siennes, même en demandant un identifiant précis", async () => {
    expect((await fils(client, { seule: prive })).map((f) => f.id)).toContain(prive);
    expect(await fils(autre, { seule: prive })).toEqual([]);
    expect(await fils(autre, { seule: groupe })).toEqual([]);
    expect((await fils(chef, { seule: prive })).map((f) => f.id)).not.toContain(prive);
    expect((await fils(chef)).map((f) => f.id)).toContain(groupe);
  });
  it("la recherche porte sur ses seules conversations et respecte la limite", async () => {
    expect((await fils(client, { cherche: "dépôt rapide" })).map((f) => f.id)).toContain(groupe);
    expect((await fils(autre, { cherche: "Dépôt rapide" })).map((f) => f.id)).not.toContain(groupe);
    expect((await fils(admin, { limite: 1 })).length).toBeLessThanOrEqual(1);
  });
  it("la date du dernier message suit les envois et les suppressions, et personne ne l'écrit", async () => {
    const lire = async () => (await s.from("conversations").select("dernier_message").eq("id", groupe).single()).data!.dernier_message;
    const { data: a } = await chef.c.from("messages").insert({ conversation_id: groupe, contenu: "A" }).select("created_at").single();
    const { data: b } = await chef.c.from("messages").insert({ conversation_id: groupe, contenu: "B" }).select("id, created_at").single();
    expect(await lire()).toBe(b!.created_at);
    await chef.c.from("messages").delete().eq("id", b!.id);
    expect(await lire()).toBe(a!.created_at);
    await client.c.from("conversations").update({ dernier_message: "2040-01-01" }).eq("id", groupe);
    expect(await lire()).toBe(a!.created_at);
  });
  it("les contacts proposés à un client restent ceux de son équipe", async () => {
    const vus = ((await client.c.rpc("contacts_messagerie", { cherche: null, limite: 2000 })).data ?? []) as { id: string }[];
    expect(vus.map((v) => v.id)).not.toContain(autre.id);
    expect(((await admin.c.rpc("contacts_messagerie", { limite: 3 })).data ?? []).length).toBeLessThanOrEqual(3);
  });
});
describe("totaux du mois", () => {
  it("la base additionne tout le mois ; un client n'obtient que ses paiements", async () => {
    const p = (client_id: string, montant: number, statut = "VALIDE") => ({ client_id, nature: "AUTRE", montant, mode: "ESPECES", date_paiement: "2031-03-10", statut });
    const r = await admin.c.from("paiements").insert([p(client.fiche, 1000), p(autre.fiche, 500)]).select("id");
    expect(r.error).toBeNull();
    const total = async (c: Compte, source = "paiements") => (await c.c.rpc("totaux_mois", { source, ...mois })).data as { montant: number; nombre: number }[];
    const tout = await total(admin), sien = await total(client), secretariat = await total(secretaire);
    expect(Number(tout[0].montant)).toBeGreaterThanOrEqual(1500); expect(Number(secretariat[0].montant)).toBe(Number(tout[0].montant));
    expect(Number(sien[0].montant)).toBe(1000);
    for (const source of ["paies", "depenses"]) expect(Number((await total(client, source))[0].montant)).toBe(0);
    expect(await total(admin, "profils")).toEqual([]);
  });
});
