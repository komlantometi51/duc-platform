import { beforeAll, describe, expect, it } from "vitest";
import { MOT_DE_PASSE, compte, service, visiteur, type Compte } from "../aide";

/** Espaces client et location : c'est la base qui les ouvre, jamais le bouton choisi par le navigateur. */
const s = service();
const jour = (n = 0) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const acces = async (id: string) => (await s.from("profils").select("role, espace_client, espace_location").eq("id", id).single()).data;

/** Inscription publique, exactement comme le formulaire du site. */
async function sinscrire(profil: string) {
  const email = `ins-${crypto.randomUUID().slice(0, 8)}@test.local`;
  const { data, error } = await visiteur(`10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`)
    .auth.signUp({ email, password: MOT_DE_PASSE, options: { data: { prenom: "Ins", nom: "Test", profil } } });
  if (error) throw error;
  return data.user!.id;
}

let admin: Compte, immo: Compte, locataire: Compte, client: Compte, ouvrier: Compte, bien: string;
beforeAll(async () => {
  [admin, immo, locataire, client, ouvrier] = await Promise.all([
    compte("admin", "ADMIN"), compte("immo", "CHEF_DEPARTEMENT", "IMMOBILIER"),
    compte("loc", "CLIENT"), compte("cli", "CLIENT"), compte("ouv", "EMPLOYE"),
  ]);
  const { data, error } = await immo.c.from("biens").insert({ titre: "Studio", type: "APPARTEMENT", mode: "LOCATION", ville: "Lomé", loyer_mensuel: 60000 }).select("id").single();
  if (error) throw new Error(error.message);
  bien = data.id as string;
});

describe("ce que le bouton de l'inscription demande", () => {
  it("« location » ouvre l'espace location seul, et le rôle reste CLIENT", async () => {
    expect(await acces(await sinscrire("location"))).toEqual({ role: "CLIENT", espace_client: false, espace_location: true });
  });
  it("« client » ouvre l'espace client seul", async () => {
    expect(await acces(await sinscrire("client"))).toEqual({ role: "CLIENT", espace_client: true, espace_location: false });
  });
  it("un mot inventé par le navigateur ne donne rien de plus", async () => {
    for (const triche of ["admin", "employe", "ADMIN", "location ", "{}"]) {
      expect(await acces(await sinscrire(triche))).toEqual({ role: "CLIENT", espace_client: true, espace_location: false });
    }
  });
});

describe("qui change ces accès", () => {
  it("personne n'ouvre son propre espace location", async () => {
    const { error } = await locataire.c.from("profils").update({ espace_location: true }).eq("id", locataire.id);
    expect(error?.code).toBe("42501");
    expect(await acces(locataire.id)).toMatchObject({ espace_location: false });
  });
  it("un client n'ouvre pas l'espace d'un autre", async () => {
    const { data } = await client.c.from("profils").update({ espace_location: true }).eq("id", locataire.id).select("id");
    expect(data).toEqual([]);
    expect(await acces(locataire.id)).toMatchObject({ espace_location: false });
  });
  it("l'administrateur ouvre puis ferme l'espace location", async () => {
    expect((await admin.c.from("profils").update({ espace_location: true }).eq("id", client.id).select("id")).data).toHaveLength(1);
    expect(await acces(client.id)).toMatchObject({ espace_client: true, espace_location: true });
    await admin.c.from("profils").update({ espace_location: false }).eq("id", client.id);
    expect(await acces(client.id)).toMatchObject({ espace_location: false });
  });
  it("un bail enregistré ouvre l'espace location du locataire", async () => {
    const { error } = await immo.c.from("baux").insert({ bien_id: bien, locataire_id: locataire.fiche, loyer_mensuel: 60000, date_debut: jour(-10) });
    expect(error).toBeNull();
    expect(await acces(locataire.id)).toMatchObject({ role: "CLIENT", espace_location: true });
  });
  it("un employé garde l'espace équipe même si les deux colonnes sont ouvertes", async () => {
    await s.from("profils").update({ espace_client: true, espace_location: true }).eq("id", ouvrier.id);
    expect(await acces(ouvrier.id)).toMatchObject({ role: "EMPLOYE" });
    // Le code lit le rôle d'abord : voir espacesDe() dans src/lib/espaces.ts (testé dans tests/unit).
  });
});
