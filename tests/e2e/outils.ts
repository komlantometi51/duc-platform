import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { MOT_DE_PASSE } from "../aide";
export const donnees = () => JSON.parse(readFileSync("tests/e2e/.donnees.json", "utf8")) as Record<string, string>;
export async function connecter(page: Page, qui: string, suite = "/espace") {
  await page.goto(`/connexion?suite=${encodeURIComponent(suite)}`);
  await page.getByLabel("E-mail").fill(donnees()[qui]);
  await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => u.pathname + u.search === suite);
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
