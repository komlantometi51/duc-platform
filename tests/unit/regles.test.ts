import { describe, expect, it } from "vitest";
import { traduire, traduireAuth } from "@/lib/erreurs";
import { cheminInterne, fcfa, formaterDate, formaterTaille, nomFichier } from "@/lib/format";
import { TONS } from "@/lib/libelles";
import { erreursParChamp, motDePasse, RESSOURCES } from "@/lib/ressources";
import { droits } from "@/lib/session";

const id = "3f0e8a52-8a0c-4d51-9a55-1c2d3e4f5a6b";
describe("affichage", () => {
  it("écrit les prix en FCFA", () => { expect(fcfa(1250000)).toBe("1\u00a0250\u00a0000\u00a0FCFA"); expect(fcfa(null)).toBe("0\u00a0FCFA"); });
  it("ne décale jamais une date", () => { expect(formaterDate("2026-01-31")).toBe("31 janvier 2026"); expect(formaterDate(null)).toBe("Non définie"); });
  it("nettoie les noms de fichiers", () => { expect(nomFichier("../../Reçu n°1.pdf")).toBe("Recu-n-1.pdf"); expect(nomFichier("///")).toBe("fichier"); expect(formaterTaille(2097152)).toBe("2,0 Mo"); });
  it.each(["//pirate.example", "https://pirate.example", "/\\pirate", "javascript:alert(1)", "", null])("refuse la redirection %s", (x) => expect(cheminInterne(x)).toBe("/espace"));
  it("accepte une adresse interne", () => expect(cheminInterne("/immobilier/1?x=2")).toBe("/immobilier/1?x=2"));
});
describe("formulaires", () => {
  const paiement = { nature: "LOYER", bail_id: id, periode: "2026-03", montant: "150 000", date_paiement: "2026-03-05", mode: "ESPECES", reference: "" };
  it("lit un montant avec espaces et un mois", () => expect(RESSOURCES.paiements.parse(paiement)).toMatchObject({ montant: 150000, periode: "2026-03-01", reference: null }));
  it("exige le bail d'un loyer et un montant positif", () => {
    const r = RESSOURCES.paiements.safeParse({ ...paiement, bail_id: "" }); expect(r.success).toBe(false); expect(erreursParChamp(r.error!)).toHaveProperty("bail_id");
    expect(RESSOURCES.paiements.safeParse({ ...paiement, montant: "0" }).success).toBe(false); expect(RESSOURCES.paiements.safeParse({ ...paiement, montant: "-5" }).success).toBe(false);
  });
  it("exige un motif de correction", () => expect(RESSOURCES.annulation.safeParse({ motif: "  a " }).success).toBe(false));
  it("ignore les champs non prévus", () => expect(RESSOURCES.profils.parse({ prenom: "A", nom: "B", telephone: "", role: "ADMIN" })).toEqual({ prenom: "A", nom: "B", telephone: null }));
  it("demande le département d'un chef de département seulement", () => { expect(RESSOURCES.invitations.safeParse({ email: "a@b.tg", role: "CHEF_DEPARTEMENT", prenom: "A", nom: "B" }).success).toBe(false); expect(RESSOURCES.invitations.parse({ email: "A@b.tg", role: "CLIENT", departement: "BTP", prenom: "A", nom: "B" })).toMatchObject({ email: "a@b.tg", role: "CLIENT", departement: null }); });
  it("refuse une date de fin avant le début", () => expect(RESSOURCES.contrats_gestion.safeParse({ bien_id: id, pourcentage: "10", date_debut: "2026-02-01", date_fin: "2026-01-01", statut: "ACTIF" }).success).toBe(false));
  it("exige le loyer d'un bien à louer", () => expect(erreursParChamp(RESSOURCES.biens.safeParse({ titre: "Studio", type: "APPARTEMENT", mode: "LOCATION", ville: "Lomé" }).error!)).toHaveProperty("loyer_mensuel"));
  it("refuse un chemin de photo étranger", () => { expect(RESSOURCES.rapports.safeParse({ projet_id: id, date_visite: "2026-01-01", contenu: "Contenu suffisant", photos: '["../../secret.png"]' }).success).toBe(false); expect(RESSOURCES.rapports.safeParse({ projet_id: id, date_visite: "2026-01-01", contenu: "Contenu suffisant", photos: "{abc" }).success).toBe(false); });
  it.each([["court1", false], ["sanschiffre", false], ["1234567890", false], ["Assez-long-1", true]])("mot de passe %s : %s", (m, ok) => expect(motDePasse.safeParse(m).success).toBe(ok));
});
describe("droits affichés", () => {
  it("sépare les deux départements", () => { expect(droits({ role: "CHEF_DEPARTEMENT", departement: "BTP" })).toMatchObject({ btp: true, immo: false, admin: false }); expect(droits({ role: "CHEF_DEPARTEMENT", departement: "IMMOBILIER" })).toMatchObject({ btp: false, immo: true }); expect(droits({ role: "CLIENT", departement: null })).toMatchObject({ personnel: false, encadreBtp: false }); });
});
describe("messages d'erreur", () => {
  it("restent en français et sans détail technique", () => { expect(traduire({ code: "42501", message: "new row violates row-level security policy" })).toMatch(/pas le droit/); expect(traduire({ code: "23P01", message: "conflicting key" })).toMatch(/déjà un contrat/); expect(traduire({ code: "XX000", message: "secret interne" })).not.toContain("secret"); expect(traduireAuth({ code: "invalid_credentials", message: "" })).toBe("Identifiant ou mot de passe incorrect."); });
  it("connaît la couleur des statuts", () => { for (const c of ["DISPONIBLE", "RESERVE", "LOUE", "VENDU", "VALIDE", "ANNULE"]) expect(TONS[c]).toBeDefined(); });
});
