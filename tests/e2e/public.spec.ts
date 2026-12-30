import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { donnees, sansDebordement, surveiller, toutMontrer } from "./outils";

const PAGES = ["/", "/services", "/realisations", "/immobilier", "/immobilier?vue=carte", "/contact", "/mentions-legales", "/confidentialite", "/conditions", "/cookies", "/remboursement", "/connexion", "/inscription", "/mot-de-passe-oublie"];
for (const p of PAGES) test(`page publique ${p} : lisible, accessible, sans erreur`, async ({ page }) => {
  const erreurs = surveiller(page);
  expect((await page.goto(p))?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await sansDebordement(page);
  await toutMontrer(page);
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(r.violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  expect(erreurs).toEqual([]);
});
test("page 404, en-têtes de sécurité, sitemap et manifeste", async ({ page, request }) => {
  expect((await page.goto("/nexiste/pas"))?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Cette page n'existe pas" })).toBeVisible();
  const h = (await request.get("/")).headers();
  // Les pages publiques sont gardées en mémoire par le réseau : même contenu pour tous, sans nonce. Celles où l'on se connecte en exigent un.
  expect(h["content-security-policy"]).toContain("script-src-attr 'none'"); expect(h["content-security-policy"]).toContain("frame-ancestors 'none'"); expect(h["cache-control"]).toContain("s-maxage=60"); expect(h["set-cookie"]).toBeUndefined();
  for (const u of ["/connexion", "/mot-de-passe-oublie"]) {
    const p = (await request.get(u)).headers();
    expect(p["content-security-policy"], u).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/); expect(p["cache-control"], u).toContain("no-store");
  }
  expect(h["x-frame-options"]).toBe("DENY"); expect(h["x-content-type-options"]).toBe("nosniff"); expect(h["strict-transport-security"]).toContain("max-age"); expect(h["x-powered-by"]).toBeUndefined();
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/immobilier/");
  expect((await (await request.get("/manifest.webmanifest")).json()).icons.length).toBe(3);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /espace");
});
test("application installable et page hors connexion", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto("/services").catch(() => {});
  await expect(page.getByRole("heading", { name: "Vous êtes hors connexion" })).toBeVisible();
});
test("recherche d'un bien puis fiche", async ({ page }) => {
  await page.goto("/immobilier");
  await page.getByLabel("Ville ou quartier").fill("Adidogomé");
  await page.getByRole("button", { name: "Rechercher" }).click();
  await page.getByRole("link", { name: "Maison familiale à Adidogomé" }).first().click();
  await expect(page.getByText("250 000 FCFA par mois").first()).toBeVisible();
  await page.getByRole("link", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/connexion\?suite=/);
});
test("formulaire de contact : erreurs puis envoi", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Envoyer le message" }).click();
  await expect(page.getByText("Corrigez les champs signalés.")).toBeVisible();
  await page.getByLabel("Nom et prénom").fill("Visiteur Essai"); await page.getByLabel("E-mail").fill("visiteur@test.local");
  await page.getByLabel("Sujet").fill("Projet"); await page.getByLabel("Message").fill("Bonjour, je souhaite construire une villa.");
  await page.getByRole("button", { name: "Envoyer le message" }).click();
  // La limite de 5 messages par heure et par adresse IP peut déjà être atteinte par les autres navigateurs.
  await expect(page.getByText(/Votre message est arrivé|Trop de/).first()).toBeVisible();
});
test("mauvais mot de passe et redirection piégée refusés", async ({ page }) => {
  await page.goto("/connexion?profil=client&suite=//site-pirate.example");
  await page.getByLabel("E-mail").fill(donnees().client); await page.getByLabel("Mot de passe", { exact: true }).fill("Mauvais-mot-1"); await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Identifiant ou mot de passe incorrect.")).toBeVisible();
  await page.getByLabel("Mot de passe", { exact: true }).fill("Essai-local-2026"); await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/localhost:3100\/client$/);
});
test("quitter la page pendant le chargement de la carte ne provoque pas d'erreur", async ({ page }) => {
  const erreurs = surveiller(page);
  await page.goto("/immobilier?vue=carte");
  await page.locator(".leaflet-container").waitFor();
  await page.getByRole("link", { name: "Voir la liste" }).click();
  await expect(page.getByRole("link", { name: "Voir la carte" })).toBeVisible();
  await page.waitForTimeout(400);
  expect(erreurs).toEqual([]);
});
test("accueil : le fond défile, s'arrête et change à la demande", async ({ page }) => {
  await page.goto("/");
  const image = (n: number) => page.getByRole("button", { name: `Image ${n} sur 8`, exact: true });
  await expect(image(1)).toHaveAttribute("aria-current", "true");
  await expect(image(2)).toHaveAttribute("aria-current", "true", { timeout: 9000 });
  await page.getByRole("button", { name: "Arrêter le défilement" }).click();
  await page.waitForTimeout(6500);
  await expect(image(2)).toHaveAttribute("aria-current", "true");
  await image(6).click();
  await expect(page.getByAltText(/Chantier virtuel en 3D/)).toBeVisible();
  await page.goto("/realisations");
  await expect(page.getByRole("heading", { name: "Maquettes et chantiers virtuels" })).toBeVisible();
});
test("la tour en images : étage, jour et nuit, version légère", async ({ page }) => {
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  // La version en images : pour les téléphones modestes et les personnes qui refusent les animations.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tour");
  await expect(page.getByRole("button", { name: "Voir en 3D" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: /Tour de \d+ étages/ })).toBeVisible();
  await expect(page.getByText("Projet conceptuel", { exact: true })).toBeVisible();
  // Le bouton « Passer » mène droit au choix de l'étage.
  await page.getByRole("button", { name: "Passer au choix de l'étage" }).click();
  await expect(page.getByRole("heading", { name: "Choisissez un étage" })).toBeInViewport();
  const curseur = page.getByLabel(/Étage, de 1 à/);
  await curseur.fill("20");
  await expect(page.getByText("Étage 20", { exact: true })).toBeVisible();
  await expect(page.getByText(/Environ 70 m au-dessus du sol/)).toBeVisible();
  // Le dernier étage ne se dépasse pas.
  await page.getByRole("button", { name: "Étage du dessus" }).click();
  await expect(page.getByText("Étage 21", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Nuit" }).click();
  await expect(page.getByAltText(/salon de l'appartement, de nuit/)).toBeVisible();
  // Légère au départ ; la personne peut demander la complète, puis revenir.
  await page.getByRole("button", { name: "Version complète" }).click();
  await page.getByRole("button", { name: "Version légère" }).click();
  await expect(page.getByRole("button", { name: "Version complète" })).toBeVisible();
  // Les parties communes suivent le même bouton jour / nuit.
  await expect(page.getByAltText(/L'ascenseur panoramique de la tour, de nuit/)).toBeVisible();
  await page.getByRole("heading", { name: "Les parties communes" }).scrollIntoViewIfNeeded();
  for (const quoi of ["La piscine sur le toit", "La salle de sport", "Le salon des résidents", "Le parking"]) {
    await expect(page.getByAltText(`${quoi} de la tour, de nuit.`)).toBeVisible();
  }
  await page.getByRole("button", { name: "Jour" }).click();
  await expect(page.getByAltText("La piscine sur le toit de la tour, de jour.")).toBeVisible();
  expect(erreurs).toEqual([]);
});
