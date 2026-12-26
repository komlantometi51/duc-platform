import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { connecter, donnees, sansDebordement, surveiller } from "./outils";

const TOUTES = ["", "/messages", "/annonces", "/notifications", "/profil"];
const ROLES: Record<string, { oui: string[]; non: string[] }> = {
  admin: { oui: [...TOUTES, "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=budget", "/chantiers/ID?onglet=materiaux", "/chantiers/ID?onglet=rapports", "/chantiers/ID?onglet=photos", "/chantiers/ID?onglet=documents", "/chantiers/ID?onglet=equipe", "/taches", "/calendrier", "/equipes", "/equipes?onglet=affectations", "/moyens", "/moyens?onglet=mouvements", "/moyens?onglet=machines", "/moyens?onglet=pannes", "/carte", "/biens", "/contrats", "/contrats?onglet=gestion", "/contrats?onglet=ventes", "/contrats?onglet=echeances", "/demandes", "/demandes?onglet=contact", "/clients", "/finances", "/finances?onglet=loyers", "/finances?onglet=impayes", "/finances?onglet=commissions", "/finances?onglet=paies", "/finances?onglet=depenses", "/finances?onglet=factures", "/finances?onglet=historique", "/factures", "/factures?onglet=FACTURE", "/documents", "/realisations", "/comptes", "/journal", "/parametres"], non: ["/mon-travail", "/paiements"] },
  btp: { oui: [...TOUTES, "/chantiers", "/chantiers/ID?onglet=equipe", "/taches", "/equipes", "/moyens", "/carte", "/clients", "/factures", "/documents"], non: ["/biens", "/contrats", "/finances", "/comptes", "/journal", "/parametres"] },
  immo: { oui: [...TOUTES, "/taches", "/biens", "/contrats", "/demandes", "/clients", "/finances", "/finances?onglet=loyers", "/documents"], non: ["/chantiers", "/equipes", "/moyens", "/comptes", "/parametres"] },
  chef: { oui: [...TOUTES, "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=equipe", "/taches", "/equipes", "/moyens", "/factures", "/documents"], non: ["/biens", "/finances", "/clients", "/comptes"] },
  secretaire: { oui: [...TOUTES, "/documents", "/finances", "/finances?onglet=loyers", "/finances?onglet=impayes", "/calendrier"], non: ["/chantiers", "/equipes", "/moyens", "/biens", "/contrats", "/clients", "/factures", "/comptes", "/journal", "/parametres", "/realisations"] },
  ouvrier: { oui: [...TOUTES, "/mon-travail", "/taches", "/documents", "/calendrier"], non: ["/chantiers", "/chantiers/ID", "/equipes", "/moyens", "/carte", "/finances", "/clients", "/biens", "/comptes", "/journal"] },
  locataire: { oui: [...TOUTES, "/mon-immobilier", "/paiements", "/documents"], non: ["/finances", "/contrats", "/biens", "/clients", "/calendrier", "/taches", "/comptes"] },
  client: { oui: [...TOUTES, "/chantiers", "/chantiers/ID", "/chantiers/ID?onglet=rapports", "/factures", "/documents", "/paiements"], non: ["/taches", "/equipes", "/moyens", "/finances", "/biens", "/clients", "/comptes", "/journal"] },
  proprio: { oui: [...TOUTES, "/mon-immobilier", "/paiements"], non: ["/finances", "/contrats"] },
};
// Douze pages par test : ils tournent en parallèle et une panne se repère plus vite.
test.describe.configure({ mode: "parallel" });
const LOTS = Object.entries(ROLES).flatMap(([role, { oui, non }]) => Array.from({ length: Math.ceil(oui.length / 12) }, (_, i) => ({ role, partie: i + 1, oui: oui.slice(i * 12, i * 12 + 12), non: i ? [] : non })));
for (const { role, partie, oui, non } of LOTS) test(`${role} (${partie}) : pages autorisées accessibles, pages interdites fermées`, async ({ page }) => {
  test.setTimeout(100000);
  const erreurs = surveiller(page), problemes: string[] = [];
  await connecter(page, role);
  for (const p of oui) {
    const url = `/espace${p.replace("ID", donnees().chantier)}`;
    expect.soft((await page.goto(url))?.status(), url).toBe(200);
    expect.soft(new URL(page.url()).pathname, url).toBe(url.split("?")[0]);
    await expect.soft(page.getByRole("heading", { level: 1 }), url).toHaveCount(1);
    await expect.soft(page, url).toHaveTitle(/DUC/);
    await sansDebordement(page);
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    problemes.push(...r.violations.map((v) => `${url} ${v.id} : ${v.nodes.slice(0, 2).map((n) => n.target).join(" | ")}`));
  }
  for (const p of non) { await page.goto(`/espace${p.replace("ID", donnees().chantier)}`); await expect.soft(page, p).toHaveURL(/\/espace$/); }
  expect(problemes).toEqual([]);
  expect(erreurs).toEqual([]);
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
  for (const u of [`/api/chantiers/${donnees().chantier}/zip`, `/api/factures/${donnees().chantier}/pdf`, `/api/documents/${donnees().chantier}`, `/api/pieces/${donnees().chantier}`, `/api/paies/${donnees().chantier}/pdf`, "/api/export/paiements?mois=2026-01"]) expect((await request.get(u)).status()).toBe(401);
});
