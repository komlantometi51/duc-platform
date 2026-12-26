import { expect, test, type Browser } from "@playwright/test";
import sharp from "sharp";
import { compte, service } from "../aide";
import { connecter, donnees, sansDebordement, surveiller, unique } from "./outils";
/** Un chantier neuf par test : les navigateurs tournent ensemble sur la même base. */
async function chantier() {
  const s = service(), resp = await compte("Kodjo", "EMPLOYE"), client = await compte("Mia", "CLIENT"), nom = unique("Chantier du soir");
  const creer = async (t: string, v: object) => { const { data, error } = await s.from(t).insert(v).select("id").single(); if (error) throw new Error(`${t} ${error.message}`); return data.id as string; };
  const id = await creer("projets", { nom, statut: "EN_COURS", client_id: client.fiche, responsable_rapport_id: resp.id, localisation: "Tokoin, Lomé", latitude: 6.15, longitude: 1.21 });
  const e = await creer("employes", { prenom: "Kodjo", nom: "Test", specialite: "Chef d'équipe", profil_id: resp.id }); await creer("affectations", { employe_id: e, projet_id: id, fonction: "Gros œuvre" });
  const ciment = await creer("stock_chantier", { projet_id: id, nom: "Ciment", unite: "sacs", seuil_alerte: 5 }); await creer("releves_stock", { stock_id: ciment, projet_id: id, recu: 50, jour: new Date(Date.now() - 864e5).toISOString().slice(0, 10) });
  return { id, nom, resp, client };
}
const ouvrir = async (b: Browser, email: string, suite: string) => { const c = await b.newContext(), p = await c.newPage(); await connecter(p, email, suite); return { c, p }; };

test.describe.configure({ mode: "parallel" });
test("rapport du soir : saisie, reste calculé, relecture, correction, envoi au client avec PDF", async ({ page, browser }) => {
  test.setTimeout(120000);
  const { id, nom, resp, client } = await chantier(), erreurs = surveiller(page);
  await connecter(page, resp.email, "/equipe/mon-chantier");
  await expect(page.getByRole("heading", { name: nom })).toBeVisible(); await expect(page.getByRole("link", { name: /Itinéraire/ }).first()).toHaveAttribute("href", /6\.15/); await sansDebordement(page);
  await page.getByRole("link", { name: "Faire le rapport du soir" }).click();
  await page.getByLabel("Qu'est-ce qui a été fait aujourd'hui ?").fill("Élévation du mur nord");
  await page.getByRole("checkbox", { name: /Kodjo Test/ }).setChecked(true, { force: true }); await page.getByLabel("Autres personnes présentes").fill("2");
  const l = page.locator('[data-materiau="Ciment"]'); await l.getByLabel("Reçu").fill("10"); await l.getByLabel("Utilisé").fill("25"); await expect(l.locator("[data-reste]")).toHaveText("35");
  await l.getByLabel(/Compté/).fill("33"); await expect(l.getByText(/Écart : −2 sacs/)).toBeVisible();
  await page.getByRole("button", { name: "Signaler un manque" }).click(); await page.getByLabel("Il manque").fill("Gravier"); await page.getByLabel("Combien").fill("3");
  await page.getByLabel("Machine ou outil en panne").fill("Vibreur cassé"); await page.getByLabel("Réservée à la direction").fill("Prime à prévoir pour Kodjo");
  await page.locator('input[type="file"]').setInputFiles({ name: "mur.jpg", mimeType: "image/jpeg", buffer: await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#b98f62" } }).jpeg().toBuffer() }); await expect(page.getByAltText("Photo 1")).toBeVisible();
  await sansDebordement(page); await page.getByRole("button", { name: "Envoyer le rapport" }).click(); await expect(page.getByRole("heading", { name: "Rapport envoyé" })).toBeVisible();

  // Rien chez le client tant que l'administrateur n'a pas envoyé.
  const c = await ouvrir(browser, client.email, "/client/rapports"); await expect(c.p.getByText("Aucun rapport reçu")).toBeVisible();
  const a = await ouvrir(browser, "admin", "/admin/rapports"); await a.p.getByRole("link", { name: nom }).click(); await expect(a.p.getByText("Prime à prévoir pour Kodjo")).toBeVisible(); await expect(a.p.getByText("Un écart de stock", { exact: false })).toBeVisible();
  await a.p.getByRole("button", { name: "Demander une correction" }).click(); await a.p.getByRole("dialog").getByRole("textbox").fill("Précisez la hauteur du mur"); await a.p.getByRole("dialog").getByRole("button", { name: "Envoyer la demande" }).click(); await expect(a.p.getByRole("dialog")).toHaveCount(0);

  await page.goto("/equipe/rapport-du-soir"); await page.goto(`/equipe/rapport-du-soir/${id}`); await expect(page.getByText("Précisez la hauteur du mur")).toBeVisible(); await expect(l.getByLabel("Utilisé")).toHaveValue("25");
  await page.getByLabel("Qu'est-ce qui a été fait aujourd'hui ?").fill("Élévation du mur nord, 1,80 m"); await page.getByRole("button", { name: "Envoyer le rapport" }).click(); await expect(page.getByRole("heading", { name: "Rapport envoyé" })).toBeVisible();

  await a.p.reload(); await a.p.getByRole("button", { name: "Valider le rapport" }).click(); await a.p.getByRole("button", { name: "Envoyer au client" }).click();
  const d = a.p.getByRole("dialog"); await d.getByLabel("Travaux réalisés").fill("Le mur nord atteint 1,80 m."); await d.getByLabel("Matériaux").check(); await d.getByRole("button", { name: "Envoyer au client" }).click(); await expect(d).toHaveCount(0); await expect(a.p.getByRole("link", { name: "PDF du client" })).toBeVisible();
  expect((await (await a.p.request.get((await a.p.getByRole("link", { name: "PDF interne" }).getAttribute("href"))!)).body()).subarray(0, 5).toString()).toBe("%PDF-");

  await c.p.reload(); await expect(c.p.getByText("Le mur nord atteint 1,80 m.")).toBeVisible(); await expect(c.p.getByText("3 personnes présentes")).toBeVisible(); await expect(c.p.getByText(/Ciment : 10 sacs reçus, 25 utilisés, reste 33/)).toBeVisible();
  const html = await c.p.content(); for (const t of ["Prime à prévoir", "Vibreur", "Kodjo"]) expect(html).not.toContain(t); await sansDebordement(c.p);
  const pdf = (await c.p.getByRole("link", { name: "PDF" }).getAttribute("href"))!; expect((await (await c.p.request.get(pdf)).body()).subarray(0, 5).toString()).toBe("%PDF-");
  const x = await ouvrir(browser, "autre", "/client/rapports"); expect((await x.p.request.get(pdf)).status()).toBe(404); await expect(x.p.getByText("Le mur nord")).toHaveCount(0);
  await a.p.getByRole("button", { name: "Retirer au client" }).click(); await expect(a.p.getByRole("link", { name: "PDF du client" })).toHaveCount(0); await c.p.reload(); await expect(c.p.getByText("Aucun rapport reçu")).toBeVisible();
  for (const o of [a, c, x]) await o.c.close(); expect(erreurs).toEqual([]);
});
test("rapport du soir sans réseau : brouillon gardé, page rouverte, envoi au retour", async ({ page, context }) => {
  test.setTimeout(90000);
  const { id, resp } = await chantier(), adresse = `/equipe/rapport-du-soir/${id}`, compter = async () => (await service().from("rapports_soir").select("travaux").eq("projet_id", id)).data!;
  await connecter(page, resp.email, adresse); const texte = page.getByLabel("Qu'est-ce qui a été fait aujourd'hui ?"); await expect(texte).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined)); await expect.poll(() => page.evaluate(async (a) => !!(await caches.match(a)), adresse), { timeout: 20000 }).toBe(true);
  await texte.fill("Coffrage des poteaux"); await expect(page.getByText("Brouillon gardé sur ce téléphone.")).toBeVisible(); await page.reload(); await expect(texte).toHaveValue("Coffrage des poteaux");
  await context.setOffline(true);
  await page.goto(adresse); await expect(texte).toHaveValue("Coffrage des poteaux"); await texte.fill("Coffrage des poteaux, côté sud"); await page.getByRole("button", { name: "Envoyer le rapport" }).click(); await expect(page.getByText("Pas de réseau.")).toBeVisible();
  expect(await compter()).toEqual([]);
  await context.setOffline(false); await expect.poll(compter, { timeout: 30000 }).toEqual([{ travaux: "Coffrage des poteaux, côté sud" }]);
});
test("un ouvrier signale un manque, le chef répond, l'ouvrier est prévenu", async ({ page, browser }) => {
  const nom = unique("Gants de travail"); await connecter(page, "ouvrier", "/equipe/mon-chantier");
  await page.getByRole("button", { name: "Il manque quelque chose" }).first().click(); await page.getByRole("dialog").getByLabel("Matériau").fill(nom); await page.getByRole("dialog").getByRole("button", { name: "Envoyer" }).click(); await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page.getByText(nom).first()).toBeVisible();
  const c = await ouvrir(browser, "chef", `/equipe/chantiers/${donnees().chantier}?onglet=stock`); await c.p.locator("tr, li").filter({ hasText: nom }).getByRole("button", { name: "Répondre" }).first().click();
  const d = c.p.getByRole("dialog"); await d.locator("select").first().selectOption("COMMANDEE"); await d.getByRole("button", { name: "Enregistrer" }).click(); await expect(d).toHaveCount(0); await c.c.close();
  await page.goto("/equipe/notifications"); await expect(page.getByRole("link", { name: `${nom} : commandé` })).toBeVisible();
});
test("compte sans e-mail : mot de passe temporaire à changer avant d'entrer", async ({ page, browser }) => {
  await connecter(page, "admin", "/admin/comptes"); await page.getByRole("button", { name: "Créer un compte sans e-mail" }).click(); const d = page.getByRole("dialog"), nom = unique("Sossa").replace(" ", "");
  await d.getByLabel("Prénom").fill("Ama"); await d.getByLabel("Nom", { exact: true }).fill(nom); await d.locator("select").first().selectOption("EMPLOYE"); await d.getByRole("button", { name: "Créer l'accès" }).click();
  const identifiant = (await d.locator("[data-identifiant]").textContent())!, temporaire = (await d.locator("[data-temporaire]").textContent())!; expect(identifiant).toMatch(/^ama\.sossa/);
  const c = await browser.newContext(), p = await c.newPage(), entrer = async (mdp: string) => { await p.goto("/connexion?profil=employe"); await p.getByLabel("E-mail ou identifiant").fill(identifiant); await p.getByLabel("Mot de passe", { exact: true }).fill(mdp); await p.getByRole("button", { name: "Se connecter" }).click(); };
  await entrer(temporaire); await p.waitForURL(/nouveau-mot-de-passe/); await p.goto("/equipe/taches"); await expect(p).toHaveURL(/nouveau-mot-de-passe/);
  for (const x of await p.locator("input[type=password]").all()) await x.fill("Mon-choix-2026"); await p.getByRole("button", { name: /Enregistrer|Changer/ }).click(); await p.waitForURL(/\/equipe/); await p.goto("/equipe/profil"); await expect(p.getByText(identifiant)).toBeVisible(); expect(await p.locator("body").innerText()).not.toContain("compte.invalid");
  await d.getByRole("button", { name: "Fermer" }).first().click(); await page.goto(`/admin/comptes?q=${nom}`); await page.getByRole("button", { name: /Nouveau mot de passe/ }).first().click(); await page.getByRole("dialog").getByRole("button", { name: "Créer un mot de passe temporaire" }).click(); await expect(page.locator("[data-temporaire]")).toBeVisible();
  await p.goto("/equipe"); await expect(p).toHaveURL(/connexion/); await entrer("Mon-choix-2026"); await expect(p.getByText("Identifiant ou mot de passe incorrect.")).toBeVisible(); await c.close();
});
