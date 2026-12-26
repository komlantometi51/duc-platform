import { mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { adminLocal, codeTotp, MOT_DE_PASSE } from "../aide";
export const donnees = () => JSON.parse(readFileSync("tests/e2e/.donnees.json", "utf8")) as Record<string, string>;
export const ESPACES: Record<string, string> = { admin: "/admin", btp: "/equipe", immo: "/equipe", chef: "/equipe", secretaire: "/equipe", ouvrier: "/equipe", candidat: "/location" };
export async function connecter(page: Page, qui: string, suite?: string) {
  const chez = ESPACES[qui] ?? (suite?.startsWith("/equipe") ? "/equipe" : "/client"), vers = (suite ?? chez).replace(/^\/espace(?=[/?]|$)/, chez).replace("/mon-travail", "/mon-chantier");
  const entrer = async () => {
    // La connexion commence par les trois portes : le personnel passe par la sienne, les autres par « Client ».
    const personnel = ESPACES[qui] === "/equipe" || qui === "admin";
    await page.goto(`/connexion?suite=${encodeURIComponent(vers)}`);
    await page.getByRole("link", { name: personnel ? "Employé / Ouvrier" : "Client", exact: false }).first().click();
    await page.getByLabel(personnel ? "E-mail ou identifiant" : "E-mail", { exact: true }).fill(donnees()[qui] ?? qui);
    await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: "Se connecter" }).click();
    if (qui === "admin") { await page.getByLabel("Code à 6 chiffres").fill(codeTotp(adminLocal().secret)); await page.getByRole("button", { name: "Vérifier le code" }).click(); }
    await page.waitForURL((u) => u.pathname + u.search === vers);
  };
  // Un seul administrateur, une seule entrée à la fois : valider un code ferme ses autres connexions restées sans code.
  if (qui === "admin") await chacunSonTour(entrer); else await entrer();
}
const VERROU = "tests/e2e/.entree-admin";
async function chacunSonTour(faire: () => Promise<void>) {
  for (;;) {
    try { mkdirSync(VERROU); break; } catch { if (Date.now() - (statSync(VERROU, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 30_000) rmSync(VERROU, { recursive: true, force: true }); await new Promise((r) => setTimeout(r, 150)); }
  }
  try { await faire(); } finally { rmSync(VERROU, { recursive: true, force: true }); }
}
/** Échoue si la page déborde en largeur. */
export async function sansDebordement(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
/** Parcourt la page jusqu'en bas et attend la fin des apparitions : les contrôles portent sur la page telle qu'on la lit. */
export async function toutMontrer(page: Page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight), pas = page.viewportSize()!.height * 0.7;
  for (let y = 0; y < h; y += pas) { await page.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y); await page.waitForTimeout(50); }
  await expect(page.locator("[data-attente]")).toHaveCount(0);
  await page.evaluate(() => { scrollTo({ top: 0, behavior: "instant" }); });
  await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSTransition && a.playState !== "finished").length)).toBe(0);
}
/** Relève les erreurs de la page, sauf les images de carte (réseau extérieur). */
export function surveiller(page: Page) {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url.includes("openstreetmap") && !/ERR_TUNNEL|ERR_NAME|net::ERR_INTERNET/.test(m.text())) erreurs.push(m.text()); });
  return erreurs;
}
export const unique = (t: string) => `${t} ${crypto.randomUUID().slice(0, 6)}`;
