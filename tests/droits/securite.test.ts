import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { compte, local, service, visiteur, type Compte } from "../aide";

/** Protections générales : limites, taille des rapports, surveillance réservée à l'administrateur. */
const s = service();
let admin: Compte, chef: Compte, client: Compte, projet: string;

beforeAll(async () => {
  [admin, chef, client] = await Promise.all([compte("admin", "ADMIN"), compte("chef", "CHEF_CHANTIER"), compte("cli", "CLIENT")]);
  const { data, error } = await admin.c.from("projets").insert({ nom: "Chantier sécurité", statut: "EN_COURS", conducteur_id: chef.id }).select("id").single();
  if (error) throw new Error(error.message);
  projet = data.id as string;
});

describe("adresse du visiteur et limites d'envoi", () => {
  it("changer « x-forwarded-for » ne contourne plus la limite des messages de contact", async () => {
    // Six envois : le sixième doit être refusé, même avec une adresse différente à chaque fois.
    const refus: string[] = [];
    for (let i = 0; i < 6; i++) {
      const c = createClient(local().API_URL, local().PUBLISHABLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        // L'adresse posée par l'hébergeur ne bouge pas ; seule celle écrite par le robot change.
        global: { headers: { "cf-connecting-ip": "198.51.100.77", "x-forwarded-for": `203.0.113.${i}` } },
      });
      const { error } = await c.from("contacts").insert({ nom: "Robot", email: `robot${i}@test.local`, sujet: "Essai", message: "Bonjour, ceci est un essai de limite." });
      if (error) refus.push(error.message);
    }
    expect(refus.join(" ")).toMatch(/Trop de demandes/);
  });
});

describe("taille d'un rapport du soir", () => {
  it("un texte de plus de 5000 caractères est refusé", async () => {
    const { error } = await s.from("rapports_soir").insert({ projet_id: projet, jour: new Date().toISOString().slice(0, 10), travaux: "a".repeat(5001), auteur_id: chef.id, auteur_nom: "Chef Test" });
    expect(error?.code).toBe("23514");
  });
  it("un rapport de plusieurs méga-octets est refusé", async () => {
    const { error } = await s.from("rapports_soir").insert({ projet_id: projet, jour: "2026-12-01", travaux: "Travaux", note_interne: "b".repeat(1999), manquants: Array.from({ length: 41 }, (_, i) => ({ nom: `x${i}` })), auteur_id: chef.id, auteur_nom: "Chef Test" });
    expect(error?.code).toBe("23514");
  });
  it("un rapport normal passe", async () => {
    const { error } = await s.from("rapports_soir").insert({ projet_id: projet, jour: "2026-12-02", travaux: "Coulage de la dalle du rez-de-chaussée.", auteur_id: chef.id, auteur_nom: "Chef Test" });
    expect(error).toBeNull();
  });
});

describe("tableau de surveillance", () => {
  it("l'administrateur le lit", async () => {
    const { data, error } = await admin.c.rpc("surveillance");
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });
  it("un client n'y voit rien", async () => {
    const { data } = await client.c.rpc("surveillance");
    expect(data ?? []).toHaveLength(0);
  });
  it("un visiteur sans compte ne peut pas l'appeler", async () => {
    const { error } = await visiteur().rpc("surveillance");
    expect(error).not.toBeNull();
  });
});
