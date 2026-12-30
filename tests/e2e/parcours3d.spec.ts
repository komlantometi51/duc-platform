import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sansDebordement, surveiller } from "./outils";
// La machine de test n'a pas de carte graphique : le temps de la visite avance par petits pas, sans attendre chaque image.
type Noyau = { image: number; temps: number; calculer: (dt: number) => void; tourner: (dt: number) => void; pos: { x: number; y: number; z: number } };
type Fenetre = Window & { __visite?: { n: Noyau } };
test.describe.configure({ mode: "parallel" });
async function ouvrir(page: Page, adresse: string) {
  test.setTimeout(150000); await page.addInitScript(() => { Object.assign(window, { __essai: true }); Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 8 }); Object.defineProperty(navigator, "deviceMemory", { get: () => 8 }); });
  await page.goto(adresse); const s = page.locator("[data-parcours]"); await expect(s).toHaveAttribute("data-pret", "true", { timeout: 60000 }); return s;
}
/** Avance la visite jusqu'à l'état voulu et rend les étapes traversées. */
const avancer = (page: Page, lieu: string, action: string, max = 90) => page.evaluate(async ([lieu, action, max]) => {
  const n = (window as Fenetre).__visite!.n, d = document.querySelector<HTMLElement>("[data-parcours]")!.dataset, t0 = n.temps, fin = Date.now() + 60000, suite: string[] = []; cancelAnimationFrame(n.image);
  while (n.temps - t0 < Number(max) && Date.now() < fin) { for (let i = 0; i < 4; i++) { n.calculer(0.05); await Promise.resolve(); } await new Promise((r) => setTimeout(r)); const e = `${d.lieu} ${d.action}`; if (suite.at(-1) !== e) suite.push(e); if (d.lieu === lieu && d.action === action) break; }
  n.tourner(0.02); return suite;
}, [lieu, action, String(max)]);
const place = (page: Page) => page.evaluate(() => { const p = (window as Fenetre).__visite!.n.pos; return { x: p.x, y: p.y, z: p.z }; });

test("la tour en 3D : le visiteur entre, prend l'ascenseur, visite l'appartement et monte au toit", async ({ page }) => {
  const erreurs = surveiller(page), s = await ouvrir(page, "/tour"); await expect(page.getByText("Projet conceptuel", { exact: true })).toBeVisible(); await sansDebordement(page);
  await page.getByRole("button", { name: "Entrer dans la tour" }).click(); expect((await avancer(page, "hall", "arret")).at(-1)).toBe("hall arret"); expect((await place(page)).y).toBeLessThan(1);
  const etapes = await avancer(page, "salon", "arret"); expect(etapes).toContain("hall montee"); expect(etapes.at(-1)).toBe("salon arret"); expect((await place(page)).y).toBeGreaterThan(100);
  for (const c of ["balcon", "chambre", "bain", "cuisine", "piscine", "bord"]) expect((await avancer(page, c, "arret")).at(-1)).toBe(`${c} arret`);
  await avancer(page, "fin", "fin", 12); await expect(s).toHaveAttribute("data-guidee", "false"); expect(erreurs).toEqual([]);
});
test("la tour en 3D : changer d'étage, passer à la nuit, revenir au hall", async ({ page }) => {
  const erreurs = surveiller(page), s = await ouvrir(page, "/tour"); await page.getByRole("button", { name: "Entrer dans la tour" }).click(); await avancer(page, "hall", "arret"); await page.getByRole("button", { name: "Pause" }).click(); await expect(s).toHaveAttribute("data-guidee", "false");
  await page.getByRole("button", { name: "Étage du dessous" }).click(); await expect(page.getByRole("heading", { name: "L'étage 39" })).toBeVisible();
  await page.getByRole("button", { name: "Cuisine", exact: true }).click(); expect((await avancer(page, "cuisine", "arret")).at(-1)).toMatch(/^cuisine/); expect((await place(page)).y).toBeGreaterThan(100);
  await page.getByRole("button", { name: "Nuit", exact: true }).click(); await expect(page.getByRole("button", { name: "Nuit", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 40000 });
  await page.getByRole("button", { name: "Hall", exact: true }).click(); await avancer(page, "hall", "arret"); expect((await place(page)).y).toBeLessThan(1);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]); expect(erreurs).toEqual([]);
});
test("l'immeuble en 3D : jardin, hall, escalier, appartement et balcon", async ({ page }) => {
  const erreurs = surveiller(page), s = await ouvrir(page, "/visite-virtuelle"); await expect(page.getByText("Modèle de démonstration", { exact: true }).first()).toBeVisible(); await sansDebordement(page);
  await page.getByRole("button", { name: "Entrer dans l'immeuble" }).click(); expect((await avancer(page, "hall", "arret")).at(-1)).toBe("hall arret"); const etapes = await avancer(page, "salon", "arret"); expect(etapes).toContain("escalier montee"); expect((await place(page)).y).toBeCloseTo(3.6, 1);
  for (const c of ["balcon", "cuisine", "chambre", "chambre2"]) expect((await avancer(page, c, "arret")).at(-1)).toBe(`${c} arret`); await avancer(page, "fin", "fin", 12); await expect(s).toHaveAttribute("data-guidee", "false"); expect(erreurs).toEqual([]);
});
test("l'immeuble en 3D : toucher le sol, avancer au clavier, redescendre au jardin, demander un devis", async ({ page }) => {
  const erreurs = surveiller(page), s = await ouvrir(page, "/visite-virtuelle"); await page.getByRole("button", { name: "Entrer dans l'immeuble" }).click(); await avancer(page, "hall", "arret"); await page.getByRole("button", { name: "Pause" }).click();
  const avant = await place(page); await page.getByRole("application").focus(); await page.keyboard.down("ArrowUp"); await page.evaluate(() => { const n = (window as Fenetre).__visite!.n; for (let i = 0; i < 12; i++) n.calculer(0.05); }); await page.keyboard.up("ArrowUp"); const apres = await place(page); expect(Math.hypot(apres.x - avant.x, apres.z - avant.z)).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Jardin", exact: true }).click(); expect((await avancer(page, "jardin", "arret")).at(-1)).toMatch(/^jardin/); const b = (await s.boundingBox())!, la = await place(page); await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * 0.8); await avancer(page, "fin", "fin", 5); const ici = await place(page); expect(Math.hypot(ici.x - la.x, ici.z - la.z)).toBeGreaterThan(0.2);
  await expect(page.getByLabel("Nom et prénom")).toBeVisible(); expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]); expect(erreurs).toEqual([]);
});
test("sans animation, l'immeuble se visite en images ; l'ancien lien de la maison témoin fonctionne", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/visite-virtuelle"); await expect(page.locator("[data-photos] img").first()).toBeVisible(); await expect(page.getByRole("button", { name: "Lancer la visite en 3D" })).toBeVisible(); await sansDebordement(page);
  await page.goto("/visite-virtuelle?pour=location&choix=1-test"); await expect(page).toHaveURL(/\/visite-virtuelle\/maison\?pour=location&choix=1-test/);
});
