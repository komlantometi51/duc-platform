import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { adminLocal, codeTotp, MOT_DE_PASSE } from "../aide";
export const donnees = () => JSON.parse(readFileSync("tests/e2e/.donnees.json", "utf8")) as Record<string, string>;
export const ESPACES: Record<string, string> = { admin: "/admin", btp: "/equipe", immo: "/equipe", chef: "/equipe", secretaire: "/equipe", ouvrier: "/equipe" };
export async function connecter(page: Page, qui: string, suite?: string) {
  const chez = ESPACES[qui] ?? (suite?.startsWith("/equipe") ? "/equipe" : "/client"), vers = (suite ?? chez).replace(/^\/espace(?=[/?]|$)/, chez).replace("/mon-travail", "/mon-chantier");
  await page.goto(`/connexion?suite=${encodeURIComponent(vers)}`);
  await page.getByLabel("E-mail ou identifiant").fill(donnees()[qui] ?? qui);
  await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  if (qui === "admin") { await page.getByLabel("Code à 6 chiffres").fill(codeTotp(adminLocal().secret)); await page.getByRole("button", { name: "Vérifier le code" }).click(); }
  await page.waitForURL((u) => u.pathname + u.search === vers);
}
/** Échoue si la page déborde en largeur. */
export async function sansDebordement(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
/** Relève les erreurs de la page, sauf les images de carte (réseau extérieur). */
export function surveiller(page: Page) {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url.includes("openstreetmap") && !/ERR_TUNNEL|ERR_NAME|net::ERR_INTERNET/.test(m.text())) erreurs.push(m.text()); });
  return erreurs;
}
export const unique = (t: string) => `${t} ${crypto.randomUUID().slice(0, 6)}`;
