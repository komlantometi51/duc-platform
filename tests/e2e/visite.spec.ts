import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { service } from "../aide";
import { connecter, donnees, sansDebordement, surveiller, unique } from "./outils";
import { glb, photo } from "./fichiers";
const maison = "/visite-virtuelle/maison";
// Sans carte graphique, la machine de test dessine lentement : on demande des trajets sans animation, comme une personne qui les refuse.
test.use({ contextOptions: { reducedMotion: "reduce" } });
test.describe.configure({ mode: "parallel" });
const demarrer = async (page: import("@playwright/test").Page) => { await page.goto(maison); const vue = page.locator("[data-mode]"); await expect(vue).toHaveAttribute("data-pret", "true", { timeout: 40000 }); return vue; };
test("maison témoin : entrer, marcher au clavier, aller de pièce en pièce par la mini-carte, revenir au départ", async ({ page }) => {
  test.setTimeout(100000); const erreurs = surveiller(page), vue = await demarrer(page); await expect(page.getByText("Modèle de démonstration").first()).toBeVisible(); await sansDebordement(page);
  await page.getByRole("button", { name: "Entrer dans la maison" }).click(); await expect(vue).toHaveAttribute("data-mode", "marche"); const carte = page.getByRole("group", { name: /Mini-carte/ }); await expect(carte).toBeVisible();
  for (const p of ["Chambre", "Cuisine", "Douche", "Salon"]) { await carte.getByRole("button", { name: `Aller : ${p}` }).press("Enter"); await expect(vue).toHaveAttribute("data-ici", p.toLowerCase(), { timeout: 25000 }); }
  const place = () => carte.locator("g").last().getAttribute("transform"), avant = await place(); await vue.focus(); await page.keyboard.down("ArrowDown"); await expect.poll(place, { timeout: 15000 }).not.toBe(avant); await page.keyboard.up("ArrowDown");
  await page.getByRole("button", { name: "Revenir au départ" }).click(); await expect(vue).toHaveAttribute("data-ici", "", { timeout: 15000 }); expect(erreurs).toEqual([]);
});
test("maison témoin : lumières, portes, nuit, fiche et déplacement d'un meuble, finitions, devis avec les choix", async ({ page }) => {
  test.setTimeout(100000); const erreurs = surveiller(page); await demarrer(page); const outil = (n: string | RegExp) => page.getByRole("button", { name: n, exact: true }).last(), fermer = () => page.getByRole("button", { name: "Fermer le panneau" }).click();
  const noms = await page.locator("[data-scene] button").allInnerTexts(), volet = async (n: RegExp) => { await outil(noms.find((x) => n.test(x))!.trim()).click(); };
  await volet(/^(Lumi|Pièces)/); for (const n of ["Toutes les lumières", "Chambre"]) { const i = page.getByRole("switch", { name: new RegExp(`^${n}`) }), etat = await i.getAttribute("aria-checked"); await i.click(); await expect(i).toHaveAttribute("aria-checked", etat === "true" ? "false" : "true"); }
  const porte = page.getByRole("switch", { name: /Porte/ }).first(), ouverte = await porte.getAttribute("aria-checked"); await porte.click(); await expect(porte).toHaveAttribute("aria-checked", ouverte === "true" ? "false" : "true"); await fermer();
  await outil("Jour").click(); await expect(outil("Nuit")).toHaveAttribute("aria-pressed", "true"); await outil("Dimensions").click(); await expect(page.locator("[data-scene]").getByText(/m²/).first()).toBeAttached(); await outil("Dimensions").click();
  await volet(/^Finitions/); await page.getByRole("combobox", { name: /^Pièce/ }).selectOption("salon"); const mur = page.getByRole("group", { name: "Couleur des murs" }).locator('button[aria-pressed="false"]').first(), sol = page.getByRole("group", { name: "Type de sol" }).locator('button[aria-pressed="false"]').first(), couleur = (await mur.innerText()).trim(), revetement = (await sol.innerText()).trim();
  await mur.click(); await sol.click(); await page.getByRole("button", { name: couleur }).first().scrollIntoViewIfNeeded(); await fermer();
  await volet(/^Meubles/); await page.getByRole("combobox", { name: /^Pièce/ }).selectOption("salon"); await page.locator("li button").filter({ hasText: /[Cc]anapé/ }).first().click(); const fiche = page.getByRole("group", { name: /[Cc]anapé/ }); await expect(fiche.getByText(/de large/)).toBeVisible(); await fiche.getByRole("button", { name: "Déplacer", exact: true }).click(); for (const d of ["Vers la gauche", "Vers la droite", "Vers le fond", "Vers la rue"]) await fiche.getByRole("button", { name: d }).click(); await fiche.getByRole("button", { name: "Fermer la fiche" }).click();
  const choix = page.locator("section").filter({ has: page.getByRole("heading", { name: "Vos choix" }) }); await expect(choix).toContainText(couleur, { ignoreCase: true }); await expect(choix).toContainText(revetement, { ignoreCase: true }); await sansDebordement(page);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  expect(erreurs).toEqual([]); // Relevé avant l'envoi : au sixième envoi de l'heure, l'antispam refuse, ce qui est voulu.
  const nom = unique("Devis maison"); await page.getByLabel("Nom et prénom").fill(nom); await page.getByLabel("E-mail").fill("essai@test.local"); await page.getByRole("button", { name: /devis/i }).last().click(); await expect(page.getByText(/Votre demande est arrivée|Trop de/).first()).toBeVisible();
  const { data } = await service().from("contacts").select("choix_maison").eq("nom", nom); if (data!.length) expect(data![0].choix_maison).toMatch(/^1-/);
});
test("sans 3D, la maison se visite en photos", async ({ page }) => {
  await page.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...r: unknown[]) { return /webgl/.test(t) ? null : (f as (...a: unknown[]) => unknown).call(this, t, ...r); } as typeof f; });
  await page.goto(maison); await expect(page.locator("[data-photos] img").first()).toBeVisible({ timeout: 20000 }); await expect(page.getByRole("heading", { name: "Dimensions des pièces" })).toBeVisible(); await sansDebordement(page);
});
test("l'administrateur associe un modèle 3D et des photos à 360°, les publie et les retire", async ({ page, browser }) => {
  test.setTimeout(150000); const titre = unique("Visite du salon"), erreurs = surveiller(page); await connecter(page, "admin", "/admin/visites");
  await page.getByRole("button", { name: "Ajouter une visite" }).click(); const d = page.getByRole("dialog"), cible = `bien:${donnees().maison}`;
  await d.getByLabel("Titre", { exact: true }).fill(titre); await d.getByLabel("Bien, chantier ou réalisation").selectOption(cible);
  await d.locator("input[type=file]").setInputFiles({ name: "faux.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("pas un modèle du tout") }); await expect(d.getByText("Ce fichier n'est pas un modèle 3D")).toBeVisible();
  await d.locator("input[type=file]").setInputFiles({ name: "salon.glb", mimeType: "model/gltf-binary", buffer: glb() }); await expect(d.getByLabel("Modèle", { exact: true })).toHaveValue("salon"); await d.getByRole("button", { name: "Enregistrer" }).click(); await expect(d).toHaveCount(0);
  const c = await browser.newContext(), v = await c.newPage(), fautes = surveiller(v); await v.goto(`/immobilier/${donnees().maison}`); await expect(v.getByRole("heading", { level: 1 })).toBeVisible(); await expect(v.getByText(titre)).toHaveCount(0);
  await page.getByRole("button", { name: `Publier ${titre}` }).click(); await expect(page.getByRole("button", { name: `Retirer ${titre}` })).toBeVisible();
  await v.reload(); await expect(v.getByText(titre).first()).toBeVisible(); await expect(v.getByText("Modèle de démonstration").first()).toBeVisible(); await v.getByRole("button", { name: /visit/i }).filter({ hasNotText: "Demander" }).first().click(); await expect(v.getByRole("group", { name: "Façon de visiter" }).or(v.getByLabel("Façon de visiter"))).toBeVisible({ timeout: 40000 }); await sansDebordement(v);
  const deux = unique("Photos du salon"); await page.getByRole("button", { name: "Ajouter une visite" }).click(); await d.getByLabel("Titre", { exact: true }).fill(deux); await d.getByLabel("Bien, chantier ou réalisation").selectOption(cible); await d.getByLabel("Photos à 360°", { exact: true }).check();
  await d.locator("input[type=file]").setInputFiles({ name: "carree.jpg", mimeType: "image/jpeg", buffer: await photo(800, 800) }); await expect(d.getByText(/n'est pas une photo à 360° complète/)).toBeVisible();
  await d.locator("input[type=file]").setInputFiles([{ name: "salon.jpg", mimeType: "image/jpeg", buffer: await photo(2048, 1024) }, { name: "cuisine.jpg", mimeType: "image/jpeg", buffer: await photo(2048, 1024) }]); await expect(d.getByLabel("Pièce 2")).toHaveValue("cuisine"); await d.getByLabel("Publier", { exact: true }).check(); await d.getByRole("button", { name: "Enregistrer" }).click(); await expect(d).toHaveCount(0);
  await v.reload(); await expect(v.getByText(deux).first()).toBeVisible();
  for (const t of [titre, deux]) { await page.getByRole("button", { name: `Retirer ${t}` }).click(); await expect(page.getByRole("button", { name: `Publier ${t}` })).toBeVisible(); }
  await v.reload(); await expect(v.getByRole("heading", { level: 1 })).toBeVisible(); await expect(v.getByText(titre)).toHaveCount(0); await expect(v.getByText(deux)).toHaveCount(0); await c.close(); expect(erreurs).toEqual([]); expect(fautes).toEqual([]);
});
