import { expect, test, type Page } from "@playwright/test";
import { connecter, sansDebordement, surveiller, toutMontrer } from "./outils";

const surOrdinateur = (page: Page) => page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches);
const styleDe = (page: Page, sel: string, prop: string, pseudo?: string) => page.locator(sel).first().evaluate((e, [p, ps]) => getComputedStyle(e, ps || null).getPropertyValue(p!), [prop, pseudo ?? ""]);

test("souris : bouton magnétique, halo, cartes inclinées et curseur, sur ordinateur seulement", async ({ page }) => {
  const erreurs = surveiller(page); await page.goto("/");
  if (!(await surOrdinateur(page))) { await page.waitForLoadState("networkidle"); await expect(page.locator(".curseur")).toHaveCount(0); return; }
  await expect(page.locator(".curseur")).toHaveCount(1);
  const bouton = page.getByRole("link", { name: "Parler de mon projet" }), r = (await bouton.boundingBox())!;
  await page.mouse.move(r.x + r.width - 6, r.y + r.height / 2, { steps: 4 });
  await expect.poll(() => bouton.evaluate((e) => parseFloat(getComputedStyle(e).translate))).toBeGreaterThan(3);
  expect(await bouton.evaluate((e) => parseFloat(getComputedStyle(e).translate))).toBeLessThanOrEqual(5);
  await expect(page.locator(".curseur")).toHaveAttribute("data-etat", "lien");
  await expect.poll(() => styleDe(page, "section[data-halo]", "opacity", "::before")).toBe("1");
  const carte = page.locator("[data-incliner]").first(); await carte.scrollIntoViewIfNeeded(); await expect(carte).not.toHaveAttribute("data-attente", ""); await page.waitForTimeout(900);
  const c = (await carte.boundingBox())!; await page.mouse.move(c.x + 20, c.y + 20, { steps: 4 });
  await expect.poll(() => carte.evaluate((e) => getComputedStyle(e).transform)).toMatch(/^matrix3d/);
  await page.mouse.move(2, 300, { steps: 3 }); await expect(carte).not.toHaveAttribute("data-suivi", ""); await expect(bouton).not.toHaveAttribute("data-suivi", "");
  expect(erreurs).toEqual([]);
});
test("les éléments apparaissent au défilement et rien ne reste caché", async ({ page }) => {
  await page.goto("/"); const attente = page.locator("[data-attente]");
  await expect.poll(() => attente.count()).toBeGreaterThan(3);
  await toutMontrer(page);
  await expect(attente).toHaveCount(0); await sansDebordement(page);
});
test("menu compact, puis retour en haut", async ({ page }) => {
  await page.goto("/"); const barre = page.locator(".en-tete-barre"), haut = page.getByRole("button", { name: "Retour en haut" });
  await expect(haut).toHaveCount(0); expect((await barre.boundingBox())!.height).toBe(72);
  const avant = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => scrollTo({ top: innerHeight * 2, behavior: "instant" }));
  await expect.poll(async () => (await barre.boundingBox())!.height).toBe(52); expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(avant);
  await haut.click(); await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(haut).toHaveCount(0); await expect.poll(async () => (await barre.boundingBox())!.height).toBe(72);
});
test("menu déroulant au clavier, à la souris et au doigt", async ({ page }) => {
  await page.goto("/"); const mobile = await page.getByRole("button", { name: "Ouvrir le menu" }).isVisible();
  if (mobile) await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  const bouton = page.getByRole("button", { name: "Sous-menu Immobilier" }), louer = page.getByRole("link", { name: "À louer" });
  await expect(louer).toHaveCount(0);
  await bouton.focus(); await page.keyboard.press("ArrowDown"); await expect(louer).toBeFocused(); await expect(bouton).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowDown"); await expect(page.getByRole("link", { name: "À vendre" })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(bouton).toBeFocused(); await expect(louer).toHaveCount(0);
  if (!mobile && (await surOrdinateur(page))) { await page.getByRole("navigation").getByRole("link", { name: "Immobilier", exact: true }).hover(); await expect(louer).toBeVisible(); await page.mouse.move(5, 500); await expect(louer).toHaveCount(0); }
  await bouton.click(); await louer.click(); await expect(page).toHaveURL(/\/immobilier\?mode=LOCATION$/); await expect(louer).toHaveCount(0);
});
test("dans les espaces : ni halo, ni inclinaison, ni curseur, ni bouton magnétique", async ({ page }) => {
  await connecter(page, "client"); await page.waitForLoadState("networkidle"); await page.mouse.move(400, 300);
  for (const s of [".curseur", "[data-halo]", "[data-incliner]", ".reveler", "[data-suivi]"]) await expect(page.locator(s)).toHaveCount(0);
  expect(await styleDe(page, "html", "scroll-behavior")).toBe("auto");
});
test.describe("réduire les animations", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("aucun effet, tout est visible tout de suite", async ({ page }) => {
    await page.goto("/"); await page.waitForLoadState("networkidle");
    await expect(page.locator(".curseur")).toHaveCount(0); await expect(page.locator("[data-attente]")).toHaveCount(0); expect(await styleDe(page, "html", "scroll-behavior")).toBe("auto");
  });
});
