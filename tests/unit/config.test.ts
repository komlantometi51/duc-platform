import { describe, expect, it } from "vitest";
import { problemeDeReglages } from "@/lib/config";

/** Les réglages du site : un oubli doit arrêter le serveur, pas donner un site à moitié cassé. */
describe("contrôle des réglages", () => {
  const bon = ["https://abc.supabase.co", "sb_publishable_xyz", "https://site.example"] as const;
  it("accepte des réglages corrects", () => expect(problemeDeReglages(...bon)).toBeNull());
  it("accepte le local en http", () => expect(problemeDeReglages("http://127.0.0.1:54321", "sb_publishable_xyz", "http://localhost:3000")).toBeNull());
  it("signale une adresse manquante", () => expect(problemeDeReglages("", "sb_publishable_xyz", "https://site.example")).toMatch(/NEXT_PUBLIC_SUPABASE_URL/));
  it("signale une clé manquante", () => expect(problemeDeReglages("https://abc.supabase.co", "", "https://site.example")).toMatch(/PUBLISHABLE_KEY/));
  it("signale une adresse sans http", () => expect(problemeDeReglages("abc.supabase.co", "sb_publishable_xyz", "https://site.example")).toMatch(/http/));
  it("refuse une clé secrète", () => expect(problemeDeReglages("https://abc.supabase.co", "sb_secret_abc", "https://site.example")).toMatch(/clé secrète/));
  it("refuse service_role", () => expect(problemeDeReglages("https://abc.supabase.co", "eyJ.service_role.x", "https://site.example")).toMatch(/clé secrète/));
  it("exige https pour le site en production", () => expect(problemeDeReglages("https://abc.supabase.co", "sb_publishable_xyz", "http://site.example")).toMatch(/https/));
  it("n'affiche jamais le contenu d'une clé", () => expect(problemeDeReglages("https://abc.supabase.co", "sb_secret_TRES-SECRET", "https://site.example")).not.toContain("TRES-SECRET"));
});
