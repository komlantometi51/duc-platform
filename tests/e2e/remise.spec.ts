import { expect, test, type Page } from "@playwright/test";
import { adminLocal, codeTotp, MOT_DE_PASSE, oublierAdmin, service } from "../aide";
import { connecter, sansDebordement, unique } from "./outils";
/** Passe en dernier : efface les essais puis transfère l'administration de la base LOCALE. */
test("remise du site : effacement des essais, transfert, ancien accès retiré", async ({ page, browser }) => {
  test.setTimeout(120000); const ancien = adminLocal(), email = `${unique("proprio").replace(" ", "-")}@test.local`, d = page.getByRole("dialog");
  await service().from("parametres").update({ mise_en_service: null }).eq("id", true); await connecter(page, "admin", "/admin/remise"); await sansDebordement(page);
  await page.getByRole("button", { name: "Effacer les données de test" }).click(); await d.getByLabel(/Pour confirmer/).fill("effacer"); await d.getByRole("button", { name: "Effacer définitivement" }).click(); await expect(d.getByText("Corrigez les champs signalés.").first()).toBeVisible();
  await d.getByLabel(/Pour confirmer/).fill("EFFACER LES DONNÉES DE TEST"); await d.getByRole("button", { name: "Effacer définitivement" }).click(); await expect(d).toHaveCount(0, { timeout: 30000 }); await expect(page.getByText("Chantiers", { exact: true }).and(page.locator("dt"))).toHaveCount(0);
  const annuler = page.getByRole("button", { name: "Annuler le transfert" }); if (await annuler.isVisible()) await annuler.click(); // Reste d'un essai interrompu.
  await page.getByRole("button", { name: "Préparer le transfert" }).click(); await d.getByLabel("E-mail du propriétaire").fill(email); await d.getByLabel("Prénom").fill("Nana"); await d.getByLabel("Nom (facultatif)", { exact: true }).fill("Propriétaire"); await d.getByRole("button", { name: "Créer le lien" }).click();
  const message = await d.getByLabel("Message").inputValue(), lien = message.match(/https?:\/\/\S+/)![0]; await expect(d.getByRole("link", { name: "Ouvrir ma messagerie" })).toHaveAttribute("href", new RegExp(`^mailto:${encodeURIComponent(email)}`));
  const c = await browser.newContext(), p: Page = await c.newPage(); await p.goto(lien); await p.getByRole("link", { name: "Choisir mon mot de passe" }).click();
  await p.locator("input[type=password]").first().waitFor(); for (const x of await p.locator("input[type=password]").all()) await x.fill("Proprietaire-2026"); await p.getByRole("button", { name: /Enregistrer|Changer/ }).click(); await p.waitForURL(/transfert|double-authentification/);
  await p.getByRole("button", { name: "L'application est installée" }).click(); await p.getByText("Je lis cette page sur le même téléphone").click(); await p.getByLabel("Code à 6 chiffres").fill(codeTotp((await p.locator("[data-cle]").textContent())!)); await p.getByRole("button", { name: "Vérifier le code" }).click();
  await p.getByRole("button", { name: "Devenir administrateur" }).click(); await p.waitForURL(/\/admin$/); await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
  await p.goto("/admin/journal"); await expect(p.getByText("Transfert terminé").first()).toBeVisible(); await p.goto("/admin/remise"); await expect(p.getByText(/Le site est en service/)).toBeVisible();
  // Droits perdus tout de suite, même dans la page déjà ouverte, puis à la connexion suivante.
  await page.goto("/admin/finances"); await expect(page).toHaveURL(/\/(client|connexion)/); await page.goto("/auth/sortir"); await page.goto("/connexion?profil=employe"); await page.getByLabel("E-mail ou identifiant").fill(ancien.email); await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE); await page.getByRole("button", { name: "Se connecter" }).click(); await page.getByLabel("Code à 6 chiffres").fill(codeTotp(ancien.secret)); await page.getByRole("button", { name: "Vérifier le code" }).click(); await page.waitForURL(/\/client/); await page.goto("/admin/finances"); await expect(page).toHaveURL(/\/client/);
  await c.close(); oublierAdmin();
});
