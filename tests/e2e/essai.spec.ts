import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sansDebordement, surveiller } from "./outils";

const ADRESSE = "/essai-accueil", scene = (p: Page) => p.locator(".chantier-scene").first();
/** Lance la 3D même sur un ordinateur d'essai sans carte graphique. */
const lancer3D = async (page: Page) => {
  const arret = page.getByRole("button", { name: "Arrêter la 3D" }), voir = page.getByRole("button", { name: "Voir en 3D" });
  await expect(arret.or(voir)).toBeVisible(); if (await arret.isVisible()) await arret.click(); await voir.click(); await expect(scene(page)).toHaveAttribute("data-pret", "true", { timeout: 30000 });
};
const defiler = async (page: Page, part: number) => { await page.evaluate((k) => { const s = document.querySelector<HTMLElement>(".chantier")!; scrollTo({ top: (s.offsetHeight - innerHeight) * k, behavior: "instant" }); }, part); await page.waitForTimeout(400); };

test("essai d'accueil : la 3D se lance, suit le défilement et s'arrête sans erreur", async ({ page }) => {
  const erreurs = surveiller(page); await page.goto(ADRESSE); await lancer3D(page); await expect(page.locator(".chantier canvas")).toHaveCount(1);
  const avant = await scene(page).screenshot();
  for (const k of [0.25, 0.5, 0.75, 0.97]) await defiler(page, k);
  await expect(page.getByRole("heading", { name: "Le soir, on rentre chez soi" })).toBeInViewport(); expect((await scene(page).screenshot()).equals(avant)).toBe(false);
  await page.getByRole("button", { name: "Arrêter la 3D" }).click(); await expect(page.locator(".chantier canvas")).toHaveCount(0); expect(await page.locator(".chantier picture").count()).toBe(5);
  expect(erreurs).toEqual([]);
});
test("essai d'accueil : lisible et accessible à chaque étape", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto(ADRESSE); await expect(page.getByRole("button", { name: "Voir en 3D" })).toBeVisible(); await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1); await sansDebordement(page);
  await expect(page.getByText("Modèle de démonstration").first()).toBeVisible();
  for (const k of [0, 0.5, 1]) { await defiler(page, k); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); expect(r.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]); }
  // Au clavier, le texte qui reçoit le curseur redevient visible.
  const lien = page.getByRole("link", { name: "Le génie civil" }); await lien.focus(); await expect(lien).toBeInViewport(); await expect.poll(() => lien.evaluate((e) => e.closest<HTMLElement>("[data-texte]")!.style.opacity)).toBe("1");
});
for (const [nom, preparer] of [
  ["animations réduites", (p: Page) => p.emulateMedia({ reducedMotion: "reduce" })],
  ["économie de données", (p: Page) => p.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" } }))],
  ["connexion très lente", (p: Page) => p.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: false, effectiveType: "2g" } }))],
  ["petit appareil", (p: Page) => p.addInitScript(() => Object.defineProperty(navigator, "deviceMemory", { value: 2 }))],
  ["pas de 3D dans le navigateur", (p: Page) => p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; })],
] as const) test(`essai d'accueil, ${nom} : des images remplacent la 3D`, async ({ page }) => {
  await preparer(page); let scripts = 0; page.on("response", async (r) => { if (r.url().endsWith(".js") && (await r.text().catch(() => "")).includes("WebGLRenderer")) scripts++; });
  await page.goto(ADRESSE); await expect(scene(page)).toHaveAttribute("data-vue", "images"); await expect(page.locator(".chantier canvas")).toHaveCount(0);
  await defiler(page, 0.97); await expect(page.locator(".chantier picture img").last()).toHaveJSProperty("complete", true); expect(await page.locator(".chantier picture img").last().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(400);
  if (!nom.startsWith("pas")) expect(scripts).toBe(0);
});
test("essai d'accueil : lisible sans JavaScript, hors des moteurs de recherche et du menu", async ({ browser, request }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage(); await page.goto(ADRESSE);
  for (const t of ["Construire, étudier, gérer votre bien à Lomé", "Tout commence par un plan", "Le soir, on rentre chez soi"]) await expect(page.getByRole("heading", { name: t })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/); await c.close();
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("essai"); expect(await (await request.get("/")).text()).not.toContain("essai-accueil");
});
