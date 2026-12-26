import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { connecter, donnees, ESPACES, sansDebordement, surveiller } from "./outils";
import { MOT_DE_PASSE } from "../aide";

const TOUTES = ["", "/messages", "/annonces", "/notifications", "/profil"];
const ROLES: Record<string, { oui: string[]; non: string[] }> = {
  admin: { oui: [...TOUTES, "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=budget", "/chantiers/ID?onglet=materiaux", "/chantiers/ID?onglet=rapports", "/chantiers/ID?onglet=photos", "/chantiers/ID?onglet=documents", "/chantiers/ID?onglet=equipe", "/chantiers/ID?onglet=stock", "/chantiers/ID?onglet=soir", "/rapports", "/rapports?onglet=envoyer", "/rapports?onglet=envoyes", "/rapports?onglet=manquants", "/rapports?onglet=visites", "/rapports/SOIR", "/visites", "/remise", "/moyens?onglet=chantiers", "/taches", "/calendrier", "/equipes", "/equipes?onglet=affectations", "/moyens", "/moyens?onglet=mouvements", "/moyens?onglet=machines", "/moyens?onglet=pannes", "/carte", "/biens", "/contrats", "/contrats?onglet=gestion", "/contrats?onglet=ventes", "/contrats?onglet=echeances", "/demandes", "/demandes?onglet=contact", "/clients", "/finances", "/finances?onglet=loyers", "/finances?onglet=impayes", "/finances?onglet=commissions", "/finances?onglet=paies", "/finances?onglet=depenses", "/finances?onglet=factures", "/finances?onglet=historique", "/factures", "/factures?onglet=FACTURE", "/documents", "/realisations", "/comptes", "/journal", "/parametres"], non: ["/mon-chantier", "/rapport-du-soir", "/paiements", "/mon-immobilier"] },
  btp: { oui: [...TOUTES, "/chantiers", "/chantiers/ID?onglet=equipe", "/chantiers/ID?onglet=soir", "/taches", "/equipes", "/moyens", "/moyens?onglet=chantiers", "/carte", "/clients", "/factures", "/documents"], non: ["/rapports", "/mon-chantier", "/remise", "/biens", "/contrats", "/finances", "/comptes", "/journal", "/parametres"] },
  immo: { oui: [...TOUTES, "/taches", "/biens", "/contrats", "/demandes", "/clients", "/finances", "/finances?onglet=loyers", "/documents"], non: ["/chantiers", "/equipes", "/moyens", "/comptes", "/parametres"] },
  chef: { oui: [...TOUTES, "/mon-chantier", "/rapport-du-soir", "/rapport-du-soir/ID", "/chantiers/ID?onglet=stock", "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=equipe", "/taches", "/equipes", "/moyens", "/factures", "/documents"], non: ["/biens", "/finances", "/clients", "/rapports", "/comptes"] },
  secretaire: { oui: [...TOUTES, "/documents", "/finances", "/finances?onglet=loyers", "/finances?onglet=impayes", "/calendrier"], non: ["/chantiers", "/equipes", "/moyens", "/biens", "/contrats", "/clients", "/factures", "/comptes", "/journal", "/parametres", "/realisations"] },
  ouvrier: { oui: [...TOUTES, "/mon-chantier", "/rapport-du-soir", "/taches", "/documents", "/calendrier"], non: ["/chantiers", "/chantiers/ID", "/rapport-du-soir/ID", "/rapports", "/equipes", "/moyens", "/carte", "/finances", "/clients", "/biens", "/comptes", "/journal"] },
  locataire: { oui: [...TOUTES, "/mon-immobilier", "/paiements", "/documents"], non: ["/finances", "/contrats", "/biens", "/clients", "/calendrier", "/taches", "/comptes"] },
  client: { oui: [...TOUTES, "/rapports", "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=rapports", "/factures", "/documents", "/paiements"], non: ["/taches", "/mon-chantier", "/rapport-du-soir", "/equipes", "/moyens", "/finances", "/biens", "/clients", "/comptes", "/journal"] },
  proprio: { oui: [...TOUTES, "/mon-immobilier", "/paiements"], non: ["/finances", "/contrats"] },
  candidat: { oui: [...TOUTES, "/logements", "/visites", "/mon-bail", "/loyers", "/documents"], non: ["/chantiers", "/rapports", "/factures", "/paiements", "/mon-immobilier", "/taches", "/calendrier", "/mon-chantier", "/finances", "/biens", "/contrats", "/clients", "/comptes", "/journal"] },
};
// Douze pages par test : ils tournent en parallèle et une panne se repère plus vite.
/** Tout le code HTML reçu : une donnée cachée à l'écran compte aussi. */
function surveillerTextes(page: import("@playwright/test").Page) { const t: string[] = []; page.on("response", async (r) => { if (/html|x-component/.test(r.headers()["content-type"] ?? "")) t.push(await r.text().catch(() => "")); }); return () => t; }
test.describe.configure({ mode: "parallel" });
const LOTS = Object.entries(ROLES).flatMap(([role, { oui, non }]) => Array.from({ length: Math.ceil(oui.length / 12) }, (_, i) => ({ role, partie: i + 1, oui: oui.slice(i * 12, i * 12 + 12), non: i ? [] : non })));
/** Une page interdite redirige aussitôt : cette redirection peut couper la visite suivante, qu'on refait alors une fois. */
const aller = (page: Page, url: string) => page.goto(url).catch(async (e: Error) => { if (!/ERR_ABORTED|interrupted/.test(e.message)) throw e; await page.waitForLoadState(); return page.goto(url); });
for (const { role, partie, oui, non } of LOTS) test(`${role} (${partie}) : pages autorisées accessibles, pages interdites fermées`, async ({ page }) => {
  test.setTimeout(100000);
  const erreurs = surveiller(page), problemes: string[] = [];
  const chez = ESPACES[role] ?? "/client", adresse = (p: string) => p.replace("ID", donnees().chantier).replace("SOIR", donnees().soir);
  await connecter(page, role);
  for (const p of oui) {
    const url = `${chez}${adresse(p)}`;
    expect.soft((await page.goto(url))?.status(), url).toBe(200);
    expect.soft(new URL(page.url()).pathname, url).toBe(url.split("?")[0]);
    await expect.soft(page.getByRole("heading", { level: 1 }), url).toHaveCount(1);
    await expect.soft(page, url).toHaveTitle(/DUC/);
    await sansDebordement(page);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    problemes.push(...r.violations.map((v) => `${url} ${v.id} : ${v.nodes.slice(0, 2).map((n) => n.target).join(" | ")}`));
  }
  // Relevé avant les pages interdites : leur réponse « 404 » est normale.
  expect.soft(erreurs).toEqual([]);
  // Une page interdite n'existe pas dans l'espace de la personne, ou la renvoie à son accueil. Les liens « /espace » sont aiguillés de la même façon.
  for (const p of non) {
    const r = await aller(page, `${chez}${adresse(p)}`); if (r?.status() !== 404) await expect.soft(page, p).toHaveURL(new RegExp(`${chez}(/mon-chantier)?$`));
    await aller(page, `/espace${adresse(p)}`); await expect.soft(page, p).toHaveURL(new RegExp(`${chez}(/mon-chantier)?$`));
  }
  expect(problemes).toEqual([]);
});
for (const qui of ["admin", "btp", "immo", "chef", "secretaire", "ouvrier", "client", "proprio", "candidat"]) test(`${qui} n'ouvre aucune page des autres espaces`, async ({ page }) => {
  const chez = ESPACES[qui] ?? "/client", id = donnees().chantier, textes = surveillerTextes(page);
  await connecter(page, qui);
  const PAGES: Record<string, string[]> = { "/admin": ["", "/finances", "/comptes", "/journal", "/remise", "/parametres", `/rapports/${donnees().soir}`, `/chantiers/${id}`, "/messages"], "/equipe": ["", "/mon-chantier", "/taches", `/chantiers/${id}`, "/rapport-du-soir", "/finances"], "/client": ["", "/paiements", "/rapports", `/chantiers/${id}`, "/mon-immobilier"], "/location": ["", "/logements", "/visites", "/mon-bail", "/loyers"] };
  for (const [espace, pages] of Object.entries(PAGES)) if (espace !== chez) for (const p of pages) { await page.goto(espace + p); await expect.soft(page, espace + p).toHaveURL(new RegExp(`^http://[^/]+${chez}(/|$|\\?)`)); }
  if (!["admin", "btp", "chef"].includes(qui)) { expect((await page.request.get(`/api/rapports-soir/${donnees().soir}/pdf`)).status()).toBe(404); expect(textes().join()).not.toContain("Prévoir une prime"); }
});
test("un client ne voit jamais le dossier d'un autre, même avec l'adresse exacte", async ({ page }) => {
  await connecter(page, "autre");
  const id = donnees().chantier;
  await page.goto(`/espace/chantiers/${id}`);
  await expect(page.getByRole("heading", { name: "Cette page n'existe pas" })).toBeVisible();
  expect(await page.content()).not.toContain("Villa d'essai");
  expect((await page.request.get(`/api/chantiers/${id}/zip`)).status()).toBe(404);
  await page.goto(`/espace/messages?chantier=${id}`);
  await expect(page.getByText("Les fondations sont terminées.")).toHaveCount(0);
});
test("sans connexion, l'espace et les fichiers sont fermés", async ({ page, request }) => {
  await page.goto("/espace/finances"); await expect(page).toHaveURL(/connexion\?suite=%2Fespace%2Ffinances/);
  for (const e of ["/admin", "/equipe", "/client", "/location", "/transfert"]) { await page.goto(e); await expect(page).toHaveURL(new RegExp(`connexion\\?suite=%2F${e.slice(1)}`)); }
  for (const u of [`/api/rapports-soir/${donnees().soir}/pdf`, `/api/rapports-client/${donnees().soir}/pdf`, `/api/chantiers/${donnees().chantier}/zip`, `/api/factures/${donnees().chantier}/pdf`, `/api/documents/${donnees().chantier}`, `/api/pieces/${donnees().chantier}`, `/api/paies/${donnees().chantier}/pdf`, "/api/export/paiements?mois=2026-01"]) expect((await request.get(u)).status()).toBe(401);
});
test("administrateur : une connexion restée sans code est fermée dès qu'un autre appareil valide le sien", async ({ page, browser }) => {
  const d = donnees();
  await page.goto("/connexion?profil=employe&suite=/admin/journal"); await page.getByLabel("E-mail ou identifiant").fill(d.admin); await page.getByLabel("Mot de passe", { exact: true }).fill(MOT_DE_PASSE); await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByLabel("Code à 6 chiffres").waitFor();
  const c = await browser.newContext(); await connecter(await c.newPage(), "admin"); await c.close();
  await page.getByLabel("Code à 6 chiffres").fill("123456"); await page.getByRole("button", { name: "Vérifier le code" }).click();
  await expect(page.getByText("Par sécurité, reconnectez-vous ici.")).toBeVisible(); expect(new URL(page.url()).searchParams.get("suite")).toBe("/admin/journal");
});
