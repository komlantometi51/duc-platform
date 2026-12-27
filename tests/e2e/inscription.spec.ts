import { expect, test, type Page } from "@playwright/test";
import { local } from "../aide";
import { unique } from "./outils";
/** Lien contenu dans l'e-mail reçu par la boîte d'essai (Mailpit). Le site d'essai est sur le port 3100. */
async function lien(page: Page, email: string, sujet: string) {
  const mail = local().MAILPIT_URL;
  for (let i = 0; i < 40; i++) {
    const l = await (await page.request.get(`${mail}/api/v1/search?query=to:${email}`)).json(), m = l.messages?.find((x: { Subject: string }) => x.Subject === sujet);
    if (m) { const u = new URL(((await (await page.request.get(`${mail}/api/v1/message/${m.ID}`)).json()).HTML as string).match(/href="([^"]+)"/)![1].replace(/&amp;/g, "&")); return u.pathname + u.hash; }
    await page.waitForTimeout(250);
  }
  throw new Error(`e-mail « ${sujet} » absent`);
}
const CONFIRMER = "Confirmez votre adresse e-mail", OUBLIE = "Choisissez un nouveau mot de passe";
const adresse = () => `${unique("inscrit").replace(" ", "-").toLowerCase()}@test.local`;
async function remplir(page: Page, profil: string, email: string, mdp = "Premier-mot-2026") {
  await page.goto(`/inscription?profil=${profil}`);
  await page.getByLabel("Prénom").fill("Nadia"); await page.getByLabel("Nom", { exact: true }).fill("Essai"); await page.getByLabel("E-mail").fill(email); await page.getByLabel("Mot de passe", { exact: true }).fill(mdp);
  await page.getByRole("button", { name: "Créer mon espace" }).click();
}
async function entrer(page: Page, profil: string, email: string, mdp: string) {
  await page.goto(`/connexion?profil=${profil}`);
  await page.getByLabel("E-mail", { exact: true }).fill(email); await page.getByLabel("Mot de passe", { exact: true }).fill(mdp); await page.getByRole("button", { name: "Se connecter" }).click();
}
const sortir = async (page: Page) => { await page.goto("/espace/profil"); await page.getByRole("main").getByRole("button", { name: "Se déconnecter" }).click(); await page.waitForURL(/connexion/); };

for (const { profil, chez, autre } of [{ profil: "client", chez: "/client", autre: "/location" }, { profil: "location", chez: "/location", autre: "/client" }]) {
  test(`${profil} : inscription, confirmation, connexion et mot de passe oublié`, async ({ page, browser }) => {
    test.setTimeout(90000);
    const email = adresse(), dansSonEspace = async (p: Page) => { await expect(p).toHaveURL((u) => u.pathname === chez); await expect(p.getByRole("heading", { name: "Bonjour Nadia" })).toBeVisible(); };
    await remplir(page, profil, email, "court"); await expect(page.getByText("Au moins 10 caractères.")).toBeVisible();
    await remplir(page, profil, email); await expect(page.getByRole("heading", { name: "Ouvrez votre boîte e-mail" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Renvoyer l'e-mail \(dans \d+ s\)/ })).toBeDisabled();
    // Avant la confirmation : entrée refusée, avec de quoi recevoir un autre lien.
    await entrer(page, profil, email, "Premier-mot-2026"); await expect(page.getByText(/Confirmez d'abord votre adresse/)).toBeVisible(); await expect(page.getByRole("button", { name: "Renvoyer le lien de confirmation" })).toBeEnabled();
    // Le lien s'ouvre dans un autre navigateur, comme depuis l'application Gmail d'un téléphone.
    const c = await browser.newContext(), tel = await c.newPage(), l = await lien(page, email, CONFIRMER);
    await tel.goto(l); await tel.getByRole("link", { name: "Confirmer mon adresse" }).click(); await dansSonEspace(tel);
    await tel.goto(autre); await dansSonEspace(tel);
    await c.close();
    // Un lien ne sert qu'une fois.
    await page.goto(l); await page.reload(); await page.getByRole("link", { name: "Confirmer mon adresse" }).click(); await expect(page.getByText(/a expiré ou a déjà servi/)).toBeVisible();
    await entrer(page, profil, email, "Premier-mot-2026"); await dansSonEspace(page); await sortir(page);
    await page.goto("/mot-de-passe-oublie"); await page.getByLabel("E-mail").fill(email); await page.getByRole("button", { name: "Recevoir le lien" }).click(); await expect(page.getByRole("heading", { name: "Regardez votre boîte e-mail" })).toBeVisible();
    const d = await browser.newContext(), t2 = await d.newPage();
    await t2.goto(await lien(page, email, OUBLIE)); await t2.getByRole("link", { name: "Choisir mon mot de passe" }).click();
    await t2.getByLabel("Nouveau mot de passe").fill("Second-mot-2026"); await t2.getByLabel("Répétez le mot de passe").fill("Second-mot-2026"); await t2.getByRole("button", { name: "Enregistrer le mot de passe" }).click(); await dansSonEspace(t2); await d.close();
    await entrer(page, profil, email, "Premier-mot-2026"); await expect(page.getByText("Identifiant ou mot de passe incorrect.")).toBeVisible();
    await entrer(page, profil, email, "Second-mot-2026"); await dansSonEspace(page);
  });
}
test("l'e-mail d'origine de Supabase marche aussi, tant que les textes de DUC ne sont pas collés en ligne", async ({ page }) => {
  const email = adresse(); await remplir(page, "location", email); await expect(page.getByRole("heading", { name: "Ouvrez votre boîte e-mail" })).toBeVisible();
  const jeton = (await lien(page, email, CONFIRMER)).split("#signup.")[1], retour = encodeURIComponent("http://localhost:3100/auth/confirmer?suite=/espace");
  await page.goto(`${local().API_URL}/auth/v1/verify?token=${jeton}&type=signup&redirect_to=${retour}`); await expect(page).toHaveURL(/\/location$/);
});
const refuser = (page: Page, chemin: string, code: string, msg: string) => page.route(`**/auth/v1/${chemin}*`, (r) => r.request().method() === "POST" ? r.fulfill({ status: 429, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: 429, error_code: code, msg }) }) : r.continue());
test("limite d'e-mails du site : cause, heure de reprise, et saisie gardée", async ({ page }) => {
  await refuser(page, "signup", "over_email_send_rate_limit", "email rate limit exceeded");
  await remplir(page, "location", "essai@test.local");
  await expect(page.getByText(/a atteint sa limite d'envois pour cette heure/)).toBeVisible(); await expect(page.locator("[data-delai]")).toHaveText(/dans 1 heure au plus, vers \d\d\sh\s\d\d/);
  await expect(page.getByLabel("E-mail")).toHaveValue("essai@test.local"); await expect(page.getByRole("button", { name: "Créer mon espace" })).toBeEnabled();
});
test("même adresse trop vite : le délai exact défile, puis le bouton revient", async ({ page }) => {
  await refuser(page, "signup", "over_email_send_rate_limit", "For security purposes, you can only request this after 4 seconds.");
  await remplir(page, "client", "essai@test.local");
  await expect(page.locator("[data-delai]")).toHaveText(/dans [34] secondes/); await expect(page.getByRole("button", { name: "Créer mon espace" })).toBeDisabled();
  await expect(page.locator("[data-delai]")).toHaveText("Vous pouvez réessayer maintenant."); await expect(page.getByRole("button", { name: "Créer mon espace" })).toBeEnabled();
});
test("mot de passe oublié demandé deux fois : même écran, sans révéler que le compte existe", async ({ page }) => {
  await refuser(page, "recover", "over_email_send_rate_limit", "For security purposes, you can only request this after 41 seconds.");
  await page.goto("/mot-de-passe-oublie"); await page.getByLabel("E-mail").fill("essai@test.local"); await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.getByText(/Si un compte existe avec cette adresse/)).toBeVisible(); await expect(page.getByRole("button", { name: /Renvoyer le lien \(dans \d+ s\)/ })).toBeDisabled();
});
