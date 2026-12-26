import { beforeAll, describe, expect, it } from "vitest";
import { compte, service, visiteur, type Compte } from "../aide";

/** La tour : tout le monde la lit, seul l'administrateur l'écrit. */
const s = service();
let admin: Compte, immo: Compte, secretaire: Compte, client: Compte, tranche: string;

beforeAll(async () => {
  [admin, immo, secretaire, client] = await Promise.all([
    compte("admin", "ADMIN"), compte("immo", "CHEF_DEPARTEMENT", "IMMOBILIER"),
    compte("sec", "SECRETAIRE"), compte("cli", "CLIENT"),
  ]);
  const { data, error } = await s.from("tour_tranches").insert({ du_etage: 1, au_etage: 10, titre: "Étages d'essai" }).select("id").single();
  if (error) throw new Error(error.message);
  tranche = data.id as string;
});

describe("lecture des tranches d'étages", () => {
  it("un visiteur sans compte les lit", async () => {
    const { data, error } = await visiteur().from("tour_tranches").select("id").eq("id", tranche);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
  });
  it("un client les lit", async () => {
    const { data } = await client.c.from("tour_tranches").select("id").eq("id", tranche);
    expect(data).toHaveLength(1);
  });
});

describe("écriture des tranches d'étages", () => {
  it("un visiteur n'en crée pas", async () => {
    const { error } = await visiteur().from("tour_tranches").insert({ du_etage: 1, au_etage: 2, titre: "Pirate" });
    expect(error).not.toBeNull();
  });
  it("un chef de département n'en crée pas", async () => {
    const { error } = await immo.c.from("tour_tranches").insert({ du_etage: 1, au_etage: 2, titre: "Pirate" });
    expect(error?.code).toBe("42501");
  });
  it("une secrétaire ne modifie ni ne supprime", async () => {
    const { data } = await secretaire.c.from("tour_tranches").update({ titre: "Changé" }).eq("id", tranche).select("id");
    expect(data).toHaveLength(0);
    const { data: sup } = await secretaire.c.from("tour_tranches").delete().eq("id", tranche).select("id");
    expect(sup).toHaveLength(0);
  });
  it("l'administrateur crée, modifie et supprime", async () => {
    const { data, error } = await admin.c.from("tour_tranches").insert({ du_etage: 11, au_etage: 20, titre: "Étages hauts" }).select("id").single();
    expect(error).toBeNull();
    const { data: mod } = await admin.c.from("tour_tranches").update({ titre: "Étages hauts, vue mer" }).eq("id", data!.id).select("titre").single();
    expect(mod?.titre).toBe("Étages hauts, vue mer");
    const { data: sup } = await admin.c.from("tour_tranches").delete().eq("id", data!.id).select("id");
    expect(sup).toHaveLength(1);
  });
  it("le dernier étage ne peut pas être avant le premier", async () => {
    const { error } = await admin.c.from("tour_tranches").insert({ du_etage: 30, au_etage: 20, titre: "Impossible" });
    expect(error?.code).toBe("23514");
  });
});

describe("réglages de la tour dans les paramètres", () => {
  it("une secrétaire ne change pas le nombre d'étages", async () => {
    const { data } = await secretaire.c.from("parametres").update({ tour_etages: 2 }).eq("id", true).select("tour_etages");
    expect(data).toHaveLength(0);
  });
  it("l'administrateur change le nombre d'étages, entre 1 et 150", async () => {
    const { data, error } = await admin.c.from("parametres").update({ tour_etages: 45 }).eq("id", true).select("tour_etages").single();
    expect(error).toBeNull();
    expect(data?.tour_etages).toBe(45);
    const { error: trop } = await admin.c.from("parametres").update({ tour_etages: 500 }).eq("id", true);
    expect(trop?.code).toBe("23514");
    await admin.c.from("parametres").update({ tour_etages: 40 }).eq("id", true);
  });
});
