import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { connecter, donnees, unique } from "./outils";

const boite = (page: Page) => page.getByRole("dialog");
const valider = async (page: Page, bouton = "Enregistrer") => { await boite(page).getByRole("button", { name: bouton, exact: true }).click(); await expect(boite(page)).toHaveCount(0); };
const ligne = (page: Page, texte: string | RegExp) => page.getByRole("row").filter({ hasText: texte }).first();
const autre = async (browser: Browser, qui: string, suite?: string) => { const c = await browser.newContext(), p = await c.newPage(); await connecter(p, qui, suite); return { c, p }; };
const PDF = (t = "essai") => Buffer.from(`%PDF-1.4\n%${t}\n%%EOF`);

test("transfert : l'ouvrier reçoit un message privé et l'itinéraire, le personnel une annonce, l'autre client rien", async ({ page, browser }) => {
  test.setTimeout(120000);
  const nom = unique("Essai"), fonction = unique("Plomberie");
  await connecter(page, "btp", "/espace/equipes");
  await page.getByRole("button", { name: "Ajouter une personne" }).click();
  await boite(page).getByLabel("Prénom").fill("Kossi"); await boite(page).getByLabel("Nom", { exact: true }).fill(nom); await boite(page).getByLabel(/Métier|Spécialité/).fill("Plombier"); await valider(page);
  await page.goto(`/espace/equipes?q=${encodeURIComponent(nom)}`); await expect(ligne(page, nom)).toBeVisible();
  await page.getByRole("button", { name: "Affecter", exact: true }).click();
  await boite(page).getByLabel("Personne").selectOption({ label: `Kossi ${nom}, Plombier` }); await boite(page).getByLabel("Chantier", { exact: true }).selectOption(donnees().chantier); await boite(page).getByLabel("Fonction sur le chantier").fill(fonction); await valider(page, "Affecter et annoncer");
  await ligne(page, nom).getByRole("button", { name: /Transférer/ }).click();
  await boite(page).getByLabel("Nouveau chantier").selectOption(donnees().chantier2); await valider(page, "Transférer et prévenir");
  await page.goto("/espace/annonces"); await expect(page.getByText(new RegExp(`Kossi ${nom} \\(Plombier\\) quitte le chantier « Villa d'essai » et rejoint`))).toBeVisible();
  const { c, p } = await autre(browser, "client", "/espace/annonces"); await expect(p.getByText(nom)).toHaveCount(0); await c.close();
  const o = await autre(browser, "ouvrier", "/espace/mon-travail");
  await expect(o.p.getByRole("link", { name: /Itinéraire/ }).first()).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=6\.23%2C1\.2$/);
  await expect(o.p.getByText(nom)).toHaveCount(0);
  await o.p.goto("/espace/messages"); await expect(o.p.getByText(/affecté au chantier/).first()).toBeVisible(); await o.c.close();
});
test("messagerie : pièces jointes et groupe de chantier, invisibles des autres", async ({ page, browser }) => {
  test.setTimeout(120000);
  const texte = unique("Voici l'état des lieux"), photo = await sharp({ create: { width: 40, height: 40, channels: 3, background: "#536574" } }).png().toBuffer();
  await connecter(page, "locataire", "/espace/messages");
  await page.getByLabel("Écrire à une personne").selectOption(donnees().secretaireId); await page.getByRole("button", { name: "Ouvrir la conversation" }).click();
  await expect(page.getByRole("log")).toBeVisible();
  await page.getByLabel("Fichiers à joindre").setInputFiles({ name: "piege.pdf", mimeType: "application/pdf", buffer: Buffer.from("MZ faux") }); await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.getByText(/Il a été refusé/)).toBeVisible(); await page.getByRole("button", { name: "Retirer piege.pdf" }).click();
  await page.getByLabel("Fichiers à joindre").setInputFiles([{ name: "etat.pdf", mimeType: "application/pdf", buffer: PDF() }, { name: "salon.png", mimeType: "image/png", buffer: photo }]);
  await page.getByLabel("Votre message").fill(texte); await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.getByRole("log").getByText(texte)).toBeVisible(); await expect(page.getByRole("log").getByAltText("salon.png").last()).toBeVisible();
  const fil = page.url().replace(/\/(admin|equipe|client)\//, "/espace/"), piece = (await page.getByRole("log").getByRole("link", { name: "etat.pdf" }).last().getAttribute("href"))!;
  expect((await page.request.get(piece)).status()).toBe(200);
  const s = await autre(browser, "secretaire", "/espace/messages"); await s.p.locator("details").filter({ hasText: "Locataires" }).getByRole("link", { name: /Luc Test/ }).click(); await expect(s.p.getByRole("log").getByText(texte)).toBeVisible(); expect((await s.p.request.get(piece)).status()).toBe(200); await s.c.close();
  for (const qui of ["admin", "ouvrier", "client"]) { const x = await autre(browser, qui); await x.p.goto(fil); await expect(x.p.getByRole("heading", { level: 1 })).toBeVisible(); await expect(x.p.getByText(texte)).toHaveCount(0); expect((await x.p.request.get(piece)).status()).toBe(404); await x.c.close(); }
  await page.getByRole("log").getByRole("article").filter({ hasText: texte }).getByRole("button", { name: "Supprimer" }).click(); await expect(page.getByRole("log").getByText(texte)).toHaveCount(0);
  const equipe = unique("Livraison de sable à 9 h"), o = await autre(browser, "ouvrier", "/espace/mon-travail");
  await o.p.getByRole("link", { name: "Groupe du chantier" }).first().click(); await o.p.getByLabel("Votre message").fill(equipe); await o.p.getByRole("button", { name: "Envoyer", exact: true }).click(); await expect(o.p.getByRole("log").getByText(equipe)).toBeVisible(); const groupe = new URL(o.p.url()).searchParams.get("fil"); expect(groupe).toBeTruthy(); await o.c.close();
  const a = await autre(browser, "admin", "/espace/messages"); await a.p.locator("details").filter({ hasText: "Équipes de chantier" }).locator(`a[href*="${groupe}"]`).click(); await expect(a.p.getByRole("log").getByText(equipe)).toBeVisible(); await a.c.close();
  const c = await autre(browser, "client", "/espace/messages"); await expect(c.p.getByText(equipe)).toHaveCount(0); await c.c.close();
});
test("annonce de la secrétaire : pour tout le monde par défaut, avec accusés de lecture", async ({ page, browser }) => {
  const titre = unique("Bureau fermé");
  await connecter(page, "secretaire", "/espace/annonces");
  await page.getByRole("button", { name: /annonce/i }).first().click(); await expect(boite(page).getByLabel("Visible par")).toHaveValue("TOUS");
  await boite(page).getByLabel("Titre").fill(titre); await boite(page).getByLabel("Message").fill("Reprise lundi."); await valider(page, "Publier");
  const c = await autre(browser, "locataire", "/espace/annonces"); await expect(c.p.getByText(titre)).toBeVisible(); await expect(c.p.getByRole("button", { name: /Lu par/ })).toHaveCount(0); await c.p.waitForTimeout(1500); await c.c.close();
  await page.reload(); await page.getByRole("button", { name: new RegExp(`Lu par .*${titre}`) }).click();
  await expect(boite(page).getByRole("heading", { name: /^Lu \(\d+\)/ })).toBeVisible(); await expect(boite(page).locator("section").filter({ has: page.getByRole("heading", { name: /^Lu \(/ }) }).getByText("Luc Test")).toBeVisible();
});
test("documents : dossier d'un bien, personnes autorisées, nouvelle version", async ({ page, browser }) => {
  test.setTimeout(90000);
  const nom = unique("Plan de l'appartement");
  await connecter(page, "secretaire", "/espace/documents");
  await page.getByRole("button", { name: "Déposer un document" }).click(); await boite(page).getByLabel("Dossier").selectOption(`bien:${donnees().appartement}`);
  await boite(page).getByLabel("Fichier").setInputFiles({ name: "plan.pdf", mimeType: "application/pdf", buffer: PDF() }); await boite(page).getByLabel(/Nom/).fill(nom); await boite(page).getByLabel("Type").selectOption("ARCHITECTURE"); await boite(page).getByLabel("Locataire ou acheteur").check(); await valider(page, "Déposer");
  await expect(ligne(page, nom).getByText(/Ouvert à : locataire/)).toBeVisible(); await expect(ligne(page, nom).getByRole("button", { name: /Supprimer/ })).toBeVisible();
  await ligne(page, nom).getByRole("button", { name: "Nouvelle version" }).click(); await boite(page).getByLabel("Fichier").setInputFiles({ name: "plan2.pdf", mimeType: "application/pdf", buffer: PDF("v2") }); await valider(page, "Déposer");
  await ligne(page, nom).getByRole("link", { name: /Version 2/ }).click(); await expect(page.getByRole("heading", { level: 1, name: "Versions du document" })).toBeVisible(); await expect(page.getByRole("row").filter({ hasText: nom })).toHaveCount(2);
  for (const [qui, n] of [["locataire", 1], ["proprio", 0], ["acheteur", 0], ["ouvrier", 0]] as const) { const x = await autre(browser, qui, "/espace/documents"); await expect(x.p.getByRole("heading", { level: 1 })).toBeVisible(); await expect(x.p.getByRole("row").filter({ hasText: nom })).toHaveCount(n); await x.c.close(); }
});
test("stock et machines : entrée, sortie, comptage, panne puis réparation", async ({ page }) => {
  test.setTimeout(90000);
  const nom = unique("Carreaux"), machine = unique("Pelle");
  await connecter(page, "btp", "/espace/moyens");
  await page.getByRole("button", { name: "Ajouter un matériau" }).click(); await boite(page).getByLabel("Matériau").fill(nom); await boite(page).getByLabel("Quantité en stock").fill("10"); await boite(page).getByLabel("Alerte en dessous de").fill("5"); await valider(page);
  const bouger = async (sens: string, q: string, bouton: string, erreur?: RegExp) => { await ligne(page, nom).getByRole("button", { name: sens, exact: true }).click(); await boite(page).getByLabel(/Quantité/).fill(q); await boite(page).getByRole("button", { name: bouton }).click(); if (erreur) { await expect(boite(page).getByText(erreur)).toBeVisible(); await boite(page).getByRole("button", { name: "Fermer" }).click(); } await expect(boite(page)).toHaveCount(0); };
  await bouger("Entrée", "20", "Enregistrer l'entrée"); await expect(ligne(page, nom).getByText(/^30 sacs/)).toBeVisible();
  await bouger("Sortie", "26", "Enregistrer la sortie"); await expect(ligne(page, nom).getByText("Stock bas")).toBeVisible();
  await bouger("Sortie", "9", "Enregistrer la sortie", /Il ne reste que 4 sacs/); await bouger("Inventaire", "12", "Enregistrer le comptage"); await expect(ligne(page, nom).getByText("Suffisant")).toBeVisible();
  await page.goto("/espace/moyens?onglet=mouvements"); await expect(page.getByRole("row").filter({ hasText: nom })).toHaveCount(4);
  await page.goto("/espace/moyens?onglet=machines"); await page.getByRole("button", { name: "Ajouter une machine" }).click(); await boite(page).getByLabel("Machine", { exact: true }).or(boite(page).getByLabel(/^Type/)).first().fill(machine); await valider(page);
  await ligne(page, machine).getByRole("button", { name: "Signaler une panne" }).click(); await boite(page).getByLabel("Que se passe-t-il ?").fill("Fuite d'huile"); await valider(page, "Signaler la panne"); await expect(ligne(page, machine).getByText("En panne")).toBeVisible();
  await page.goto("/espace/moyens?onglet=pannes"); await ligne(page, machine).getByRole("button", { name: "Réparée" }).click(); await boite(page).getByLabel("Coût (FCFA)").fill("15000"); await valider(page); await expect(ligne(page, machine).getByText("15 000 FCFA")).toBeVisible();
  await page.goto("/espace/moyens?onglet=machines"); await expect(ligne(page, machine).getByText("Fonctionnel")).toBeVisible();
});
test("secrétaire : saisie d'un loyer, export, sans correction ni annulation", async ({ page }) => {
  await connecter(page, "secretaire", "/espace/finances?onglet=impayes");
  await ligne(page, "Luc Test").getByRole("link", { name: "Ouvrir le mois" }).click(); await ligne(page, "Luc Test").getByRole("button", { name: "Encaisser" }).click();
  await boite(page).getByLabel("Montant (FCFA)").fill("1000"); await boite(page).getByLabel("Moyen de paiement").selectOption("ESPECES"); await valider(page, "Enregistrer le loyer");
  await page.goto("/espace/finances"); const l = ligne(page, "Luc Test"); await expect(l).toBeVisible(); await expect(l.getByRole("button")).toHaveCount(0);
  const url = (await page.getByRole("link", { name: "Exporter pour Excel" }).getAttribute("href"))!, r = await page.request.get(url); expect(r.headers()["content-type"]).toContain("text/csv"); expect(await r.text()).toContain("Luc Test");
  for (const x of ["paies", "depenses", "factures"]) expect((await page.request.get(url.replace("paiements", x))).status()).toBe(403);
});
test("administrateur : exports, reçu de paie, calendrier et tableau de bord", async ({ page }) => {
  await connecter(page, "admin"); for (const t of ["Retards", "Ouvriers disponibles", "Derniers paiements reçus", "Loyers impayés", "Stocks bas et pannes", "Activité récente", "Messagerie"]) await expect(page.getByRole("heading", { level: 2, name: t })).toBeVisible();
  await expect(page.getByText("Courroie cassée").first()).toBeVisible();
  await page.goto("/espace/finances?onglet=paies"); const pdf = await page.request.get((await page.getByRole("link", { name: "Reçu PDF" }).first().getAttribute("href"))!); expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const mois = new Date().toISOString().slice(0, 7); for (const x of ["paiements", "paies", "depenses", "factures"]) expect((await page.request.get(`/api/export/${x}?mois=${mois}`)).status(), x).toBe(200);
  await page.goto("/espace/calendrier"); const titre = await page.getByRole("heading", { level: 2 }).first().textContent(); await page.getByRole("link", { name: "Mois suivant" }).click(); await expect(page.getByRole("heading", { level: 2 }).first()).not.toHaveText(titre!);
  await page.goto("/espace/carte"); await expect(page.getByRole("link", { name: /Itinéraire vers Villa d'essai/ }).first()).toBeVisible();
});
