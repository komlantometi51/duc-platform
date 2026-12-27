import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { MOT_DE_PASSE } from "../aide";
import { connecter, donnees, unique } from "./outils";

const boite = (page: Page) => page.getByRole("dialog");
const enregistre = async (page: Page, bouton: string | RegExp = "Enregistrer") => { await boite(page).getByRole("button", { name: bouton, exact: typeof bouton === "string" }).click(); await expect(boite(page)).toHaveCount(0); };
const fiche = (page: Page, texte: string | RegExp) => page.getByRole("row").filter({ hasText: texte }).first();

test("chantier : création, étape, dépense corrigée puis annulée, rapport avec photo et PDF, ZIP", async ({ page }) => {
  test.setTimeout(90000);
  const nom = unique("Immeuble");
  await connecter(page, "btp", "/espace/chantiers");
  await page.getByRole("button", { name: "Nouveau chantier" }).click();
  await boite(page).getByLabel("Nom du chantier").fill(nom); await boite(page).getByLabel("Budget (FCFA)").fill("9 000 000");
  await boite(page).getByLabel("Chef de chantier").selectOption({ index: 1 }); await boite(page).getByLabel("Statut").selectOption("EN_COURS");
  await enregistre(page);
  await expect(page.getByRole("heading", { level: 1, name: nom })).toBeVisible();
  await page.getByRole("button", { name: "Ajouter une étape" }).click();
  await boite(page).getByLabel("Nom de l'étape").fill("Fondations"); await enregistre(page);
  await page.getByLabel("État de Fondations").selectOption("TERMINE");
  await expect(page.getByText("100 %").first()).toBeVisible();
  await page.getByRole("link", { name: "Dépenses", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter une dépense" }).click();
  await boite(page).getByLabel("Achat ou prestation").fill("Gravier"); await boite(page).getByLabel("Montant (FCFA)").fill("500000"); await enregistre(page);
  await expect(page.getByText("Reste 8 500 000 FCFA")).toBeVisible();
  await page.getByRole("button", { name: "Corriger" }).click();
  await boite(page).getByLabel("Montant (FCFA)").fill("400000"); await boite(page).getByRole("button", { name: "Enregistrer" }).click();
  await expect(boite(page).getByText("Expliquez le motif en quelques mots.")).toBeVisible();
  await boite(page).getByLabel("Motif de la correction").fill("Erreur de saisie"); await enregistre(page);
  await expect(page.getByText("Reste 8 600 000 FCFA")).toBeVisible();
  await page.getByRole("button", { name: /^Annuler/ }).click();
  await boite(page).getByLabel("Motif de l'annulation").fill("Livraison refusée"); await enregistre(page, "Annuler la transaction");
  await expect(page.getByText("Reste 9 000 000 FCFA")).toBeVisible(); await expect(page.getByText("Livraison refusée")).toBeVisible();
  await page.getByRole("link", { name: "Rapports de visite", exact: true }).click();
  await page.getByRole("button", { name: "Écrire un rapport" }).click();
  await boite(page).getByLabel("Compte-rendu").fill("Visite de contrôle : tout est conforme.");
  await boite(page).locator("input[type=file]").setInputFiles({ name: "chantier.png", mimeType: "image/png", buffer: await sharp({ create: { width: 2400, height: 1600, channels: 3, background: "#536574" } }).png().toBuffer() });
  await expect(boite(page).getByAltText("Photo 1")).toBeVisible(); await enregistre(page);
  await expect(page.getByAltText(/photo 1$/)).toBeVisible();
  const pdf = await page.request.get((await page.getByRole("link", { name: "PDF" }).getAttribute("href"))!);
  expect(pdf.status()).toBe(200); expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  const zip = await page.request.get((await page.getByRole("link", { name: /ZIP/ }).getAttribute("href"))!);
  expect(zip.status()).toBe(200); expect((await zip.body()).subarray(0, 2).toString()).toBe("PK");
});
test("affectation : annonce visible par l'ouvrier, jamais par un client", async ({ page, browser }) => {
  const fonction = unique("Coffrage");
  await connecter(page, "btp", "/espace/equipes");
  await page.getByRole("button", { name: "Affecter", exact: true }).click();
  await boite(page).getByLabel("Personne").selectOption({ label: "Yao Test, Maçon" }).catch(async () => { await boite(page).getByLabel("Personne").selectOption({ index: 1 }); });
  await boite(page).getByLabel("Chantier", { exact: true }).selectOption(donnees().chantier); await boite(page).getByLabel("Fonction sur le chantier").fill(fonction);
  await boite(page).getByRole("button", { name: "Affecter et annoncer" }).click(); await expect(boite(page).getByText(/Conflit : Yao Test est déjà sur le chantier/)).toBeVisible();
  await boite(page).getByLabel("Affecter malgré le conflit").check(); await enregistre(page, "Affecter et annoncer");
  for (const [qui, n] of [["ouvrier", 1], ["client", 0]] as const) {
    const c = await browser.newContext(), p = await c.newPage();
    await connecter(p, qui, "/espace/annonces"); await expect(p.getByRole("heading", { level: 1 })).toBeVisible(); await expect(p.getByText(fonction)).toHaveCount(n); await c.close();
  }
});
test("agence : bien, client, contrat, bail, loyer encaissé, reçu, annulation dans l'historique", async ({ page }) => {
  test.setTimeout(120000);
  const titre = unique("Studio"), nom = unique("Locataire");
  await connecter(page, "immo", "/espace/clients");
  await page.getByRole("button", { name: "Ajouter un client" }).click();
  await boite(page).getByLabel("Locataire").check(); await boite(page).getByLabel("Nom ou société").fill(nom); await enregistre(page);
  await expect(page.getByRole("heading", { level: 1, name: nom })).toBeVisible();
  await page.getByRole("button", { name: "Mettre à jour" }).click();
  await boite(page).getByRole("combobox", { name: "Solvabilité" }).selectOption("BONNE"); await boite(page).getByLabel("Profession").fill("Enseignante"); await enregistre(page);
  await expect(page.getByText("Enseignante")).toBeVisible();
  await page.goto("/espace/biens"); await page.getByRole("button", { name: "Ajouter un bien" }).click();
  await boite(page).getByLabel("Titre de l'annonce").fill(titre); await boite(page).getByLabel("Type de bien").selectOption("APPARTEMENT"); await boite(page).getByLabel("Loyer mensuel").fill("80000"); await enregistre(page);
  await expect(fiche(page, titre).getByText("Disponible")).toBeVisible();
  await page.goto("/espace/contrats?onglet=gestion"); await page.getByRole("button", { name: "Nouveau contrat" }).click();
  await boite(page).getByLabel("Bien géré").selectOption({ label: `${titre}, Lomé` }); await boite(page).getByLabel("Commission de l'agence").fill("12,5"); await enregistre(page);
  await page.goto("/espace/contrats"); await page.getByRole("button", { name: "Nouveau bail" }).click();
  await boite(page).getByLabel("Bien loué").selectOption({ label: `${titre}, Lomé` }); await boite(page).getByRole("combobox", { name: "Locataire" }).selectOption({ label: nom }); await boite(page).getByLabel("Loyer mensuel").fill("80000"); await enregistre(page);
  await page.goto("/espace/biens"); await expect(fiche(page, titre).getByText("Loué")).toBeVisible();
  await page.goto("/espace/finances?onglet=loyers"); await fiche(page, nom).getByRole("button", { name: "Encaisser" }).click();
  await boite(page).getByLabel("Moyen de paiement").selectOption("MOBILE_MONEY"); await enregistre(page, "Enregistrer le loyer");
  await expect(fiche(page, nom).getByText("Payé", { exact: true }).last()).toBeVisible();
  await page.goto("/espace/finances"); const ligne = fiche(page, nom); await expect(ligne.getByText("commission 10 000 FCFA")).toBeVisible();
  const recu = await page.request.get((await ligne.getByRole("link", { name: "Reçu PDF" }).getAttribute("href"))!); expect((await recu.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await ligne.getByRole("button", { name: /^Annuler/ }).click(); await boite(page).getByLabel("Motif de l'annulation").fill(`Annulé pour ${nom}`); await enregistre(page, "Annuler la transaction");
  await page.goto("/espace/finances?onglet=historique"); await expect(page.getByText(`Annulé pour ${nom}`)).toBeVisible();
});
test("devis : brouillon, envoi, acceptation par le client, facture payée", async ({ page, browser }) => {
  test.setTimeout(120000);
  const objet = unique("Peinture");
  await connecter(page, "admin", "/espace/factures");
  const creer = async (type: string) => {
    await page.goto("/espace/factures"); await page.getByRole("button", { name: "Nouveau devis ou facture" }).click();
    await boite(page).getByLabel("Devis ou facture").selectOption(type); await boite(page).getByLabel("Chantier").selectOption(donnees().chantier); await boite(page).getByLabel("Objet").fill(objet); await enregistre(page, "Créer le brouillon");
    await page.waitForURL(/factures\/[0-9a-f-]{36}/);
    await page.getByRole("button", { name: "Ajouter une ligne" }).click(); await boite(page).getByLabel("Désignation").fill("Peinture intérieure"); await boite(page).getByLabel("Prix unitaire").fill("100000"); await enregistre(page);
    await page.getByRole("button", { name: type === "DEVIS" ? "Envoyer le devis" : "Émettre la facture" }).click();
    await expect(page.getByRole("heading", { level: 1, name: type === "DEVIS" ? /^DEV-/ : /^FAC-/ })).toBeVisible();
    // Même dossier pour chacun : l'adresse commune mène à l'espace de la personne.
    return page.url().replace("/admin/", "/espace/");
  };
  const devis = await creer("DEVIS");
  const c = await browser.newContext(), client = await c.newPage();
  await connecter(client, "client"); await client.goto(devis);
  await client.getByRole("button", { name: "Accepter le devis" }).click(); await enregistre(client, "Accepter le devis");
  await expect(client.getByText("Accepté").first()).toBeVisible(); await c.close();
  await page.goto(devis); await expect(page.getByText("Accepté").first()).toBeVisible();
  await creer("FACTURE");
  await page.getByRole("button", { name: "Enregistrer un paiement" }).click(); await boite(page).getByLabel("Moyen de paiement").selectOption("VIREMENT"); await enregistre(page, "Enregistrer le paiement");
  await expect(page.getByText("Payée").first()).toBeVisible();
  const pdf = await page.request.get((await page.getByRole("link", { name: "Télécharger le PDF" }).getAttribute("href"))!); expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
test("messagerie : message privé reçu en direct par le client", async ({ page, browser }) => {
  const texte = unique("Votre acompte est bien reçu");
  await connecter(page, "admin", "/espace/messages");
  const c = await browser.newContext(), client = await c.newPage();
  await connecter(client, "client", "/espace/messages"); await client.getByRole("link", { name: /Afi Test/ }).click();
  await expect(client.getByRole("log")).toContainText("votre devis est disponible"); await client.waitForTimeout(1500);
  await page.getByRole("link", { name: /Claire Test/ }).first().click();
  await page.getByLabel("Votre message").fill(texte); await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(client.getByRole("log").getByText(texte)).toBeVisible(); await c.close();
});
test("temps réel : ouvert seulement dans une conversation, repris après une coupure", async ({ page, browser, context }) => {
  const ouvertes = new Set<unknown>(); page.on("websocket", (w) => { if (w.url().includes("/realtime/")) { ouvertes.add(w); w.on("close", () => ouvertes.delete(w)); } });
  await connecter(page, "client"); await page.waitForTimeout(1500); expect(ouvertes.size).toBe(0);
  await page.goto("/espace/messages"); await page.getByRole("link", { name: /Afi Test/ }).click();
  await expect.poll(() => ouvertes.size, { timeout: 15000 }).toBe(1); await page.waitForTimeout(1500);
  await context.setOffline(true); await expect(page.getByText(/hors connexion/).first()).toBeVisible();
  const c = await browser.newContext(), a = await c.newPage(), texte = unique("Pendant la coupure");
  await connecter(a, "admin", "/espace/messages"); await a.getByRole("link", { name: /Claire Test/ }).first().click();
  await a.getByLabel("Votre message").fill(texte); await a.getByRole("button", { name: "Envoyer" }).click(); await expect(a.getByRole("log").getByText(texte)).toBeVisible(); await c.close();
  await expect(page.getByRole("log").getByText(texte)).toHaveCount(0);
  await context.setOffline(false); await expect(page.getByRole("log").getByText(texte)).toBeVisible({ timeout: 20000 });
  const menu = page.getByRole("button", { name: "Ouvrir le menu" }); if (await menu.isVisible()) await menu.click();
  await page.getByRole("navigation").getByRole("link", { name: /Documents/ }).first().click(); await expect(page).toHaveURL(/documents/);
  await expect.poll(() => ouvertes.size, { timeout: 15000 }).toBe(0);
});
test("connexion : une saturation passagère est réessayée toute seule", async ({ page }) => {
  let n = 0;
  await page.route("**/auth/v1/token?grant_type=password", (r) => n++ ? r.continue() : r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ code: "over_request_rate_limit", message: "x" }) }));
  await page.goto("/connexion?profil=client");
  await page.getByLabel("E-mail", { exact: true }).fill(donnees().client); await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE); await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText(/Nouvel essai dans/)).toBeVisible(); await expect(page).toHaveURL(/\/client/, { timeout: 25000 }); expect(n).toBe(2);
});
test("documents : dépôt, faux PDF refusé, téléchargement", async ({ page }) => {
  await connecter(page, "client", "/espace/documents");
  const deposer = async (nom: string, contenu: string) => { await page.getByRole("button", { name: "Déposer un document" }).click(); await boite(page).getByLabel("Dossier").selectOption({ label: "Mon dossier personnel" }); await boite(page).getByLabel("Fichier").setInputFiles({ name: nom, mimeType: "application/pdf", buffer: Buffer.from(contenu) }); await boite(page).getByRole("button", { name: "Déposer" }).click(); };
  await deposer("programme.pdf", "MZ faux fichier"); await expect(boite(page).getByText(/Il a été refusé/)).toBeVisible(); await boite(page).getByRole("button", { name: "Fermer" }).click();
  const nom = `${unique("identite").replace(" ", "-")}.pdf`; await deposer(nom, "%PDF-1.4\n%essai\n%%EOF"); await expect(boite(page)).toHaveCount(0);
  const l = fiche(page, nom); await expect(l.getByText("À valider")).toBeVisible();
  const r = await page.request.get((await l.getByRole("link", { name: /Télécharger/ }).getAttribute("href"))!); expect(r.status()).toBe(200); expect((await r.body()).toString()).toContain("%PDF-1.4");
});
test("demande de projet et demande de visite arrivent à l'équipe", async ({ page, browser }) => {
  const nom = unique("Ma villa");
  await connecter(page, "acheteur");
  await page.getByRole("button", { name: "Nouveau projet" }).click(); await boite(page).getByLabel("Nom de votre projet").fill(nom); await boite(page).getByLabel("Type d'ouvrage").fill("Villa"); await boite(page).getByLabel("Lieu").fill("Lomé"); await boite(page).getByLabel("Budget prévu").fill("20000000"); await boite(page).getByLabel("Vos besoins").fill("Une villa de quatre chambres."); await enregistre(page, "Envoyer ma demande");
  await expect(page.getByRole("heading", { level: 1, name: nom })).toBeVisible();
  await page.goto(`/immobilier/${donnees().maison}`); await page.getByRole("button", { name: "Demander la visite" }).click(); await expect(page.getByText("Votre demande est envoyée.")).toBeVisible();
  const c = await browser.newContext(), a = await c.newPage(); await connecter(a, "admin", "/espace/chantiers?onglet=demandes"); await expect(a.getByRole("link", { name: nom })).toBeVisible();
  await a.goto("/espace/demandes"); await expect(a.getByRole("heading", { name: "Maison familiale à Adidogomé" }).first()).toBeVisible(); await c.close();
});
test("l'administrateur crée un compte, le désactive, et ne peut pas changer son propre rôle", async ({ page, browser }) => {
  test.setTimeout(90000);
  await connecter(page, "admin", "/espace/comptes");
  // La liste est affichée page par page : on cherche le compte par son adresse.
  await page.goto(`/espace/comptes?q=${encodeURIComponent(donnees().admin)}`);
  await expect(fiche(page, donnees().admin).getByText("Votre compte")).toBeVisible(); await expect(fiche(page, donnees().admin).getByRole("button")).toHaveCount(0);
  const email = `${unique("chef").replace(" ", "-")}@test.local`;
  await page.getByRole("button", { name: "Créer un compte avec e-mail" }).click(); await boite(page).getByLabel("E-mail de la personne").fill(email); await boite(page).getByLabel("Prénom").fill("Mawuli"); await boite(page).getByLabel("Nom", { exact: true }).fill("Essai"); await boite(page).getByLabel("Rôle").selectOption("CHEF_DEPARTEMENT"); await boite(page).getByLabel("Département").selectOption("IMMOBILIER");
  await boite(page).getByRole("button", { name: "Créer le compte" }).click();
  const lien = await boite(page).getByLabel("Lien d'activation").inputValue(); expect(lien).toContain("/activer#"); await boite(page).getByRole("button", { name: "Fermer" }).click();
  await expect(fiche(page, email).getByText("Chef de département, Immobilier")).toBeVisible();
  // La personne ouvre le lien reçu et choisit elle-même son mot de passe.
  const c = await browser.newContext(), p = await c.newPage(); await p.goto(lien); await p.getByRole("link", { name: "Choisir mon mot de passe" }).click(); await p.waitForURL(/nouveau-mot-de-passe/);
  for (const x of await p.locator("input[type=password]").all()) await x.fill("Mon-choix-2026"); await p.getByRole("button", { name: /Enregistrer|Changer/ }).click(); await p.waitForURL(/\/equipe/);
  await p.goto("/espace/biens"); await expect(p.getByRole("heading", { level: 1, name: "Parc immobilier" })).toBeVisible();
  await page.goto(`/espace/comptes?q=${email}`); await fiche(page, email).getByRole("button", { name: /Désactiver/ }).click(); await enregistre(page, "Désactiver le compte"); await expect(fiche(page, email).getByText("Désactivé")).toBeVisible();
  await p.goto("/espace/biens"); await expect(p).toHaveURL(/compte-desactive/); await c.close();
  await fiche(page, email).getByRole("button", { name: /Réactiver/ }).click(); await expect(fiche(page, email).getByText("Actif", { exact: true })).toBeVisible();
});
