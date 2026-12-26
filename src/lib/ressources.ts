// Règles de validation de chaque formulaire. La base applique en plus ses propres contrôles et droits.
import { z } from "zod";
import * as L from "@/lib/libelles";

const cles = <T extends Record<string, string>>(o: T) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]], "Choisissez une valeur dans la liste.");
const texte = (min: number, max: number) => z.string().trim().min(min, min <= 1 ? "Ce champ est obligatoire." : `Au moins ${min} caractères.`).max(max, `${max} caractères au maximum.`);
const vide = (v: unknown) => (v === "" || v === undefined ? null : v);
const facultatif = (max = 200) => z.preprocess(vide, z.string().trim().max(max, `${max} caractères au maximum.`).nullable());
const nombre = (v: unknown) => (typeof v === "string" ? v.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".") : v);
const montant = z.preprocess(nombre, z.coerce.number("Saisissez un nombre.").min(0, "Le montant ne peut pas être négatif.").max(1e13, "Montant trop élevé."));
const montantPositif = z.preprocess(nombre, z.coerce.number("Saisissez un nombre.").positive("Le montant doit dépasser 0.").max(1e13, "Montant trop élevé."));
const quantite = z.preprocess(nombre, z.coerce.number("Saisissez un nombre.").positive("La quantité doit dépasser 0.").max(1e9));
/** Nombre obligatoire, par exemple le nombre d'étages de la tour. */
const entreRequis = (min: number, max: number) => z.preprocess((v) => vide(nombre(v)), z.coerce.number("Saisissez un nombre.").min(min, `Entre ${min} et ${max}.`).max(max, `Entre ${min} et ${max}.`));
const entre = (min: number, max: number) => z.preprocess((v) => vide(nombre(v)), z.coerce.number("Saisissez un nombre.").min(min, `Entre ${min} et ${max}.`).max(max, `Entre ${min} et ${max}.`).nullable());
const nullable = (s: z.ZodType) => z.preprocess(vide, s.nullable());
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date.");
const dateFacultative = nullable(date);
const id = z.uuid("Choisissez une valeur dans la liste.");
const idFacultatif = nullable(id);
const oui = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const email = z.string().trim().toLowerCase().pipe(z.email("Adresse e-mail invalide.")).pipe(z.string().max(200));
const emailFacultatif = nullable(email);
const telephone = z.preprocess(vide, z.string().trim().regex(/^[+\d][\d\s().-]{5,29}$/, "Numéro de téléphone invalide.").nullable());
export const cheminPhoto = z.string().regex(/^[\w-]+\/[\w.-]+\.(webp|jpg|jpeg|png)$/i);
const lireListe = (v: string): unknown => { try { return JSON.parse(v || "[]"); } catch { return null; } };
const photos = z.preprocess((v) => (typeof v === "string" ? lireListe(v) : (v ?? [])), z.array(cheminPhoto).max(12, "12 photos au maximum."));
const latitude = entre(-90, 90), longitude = entre(-180, 180);
const ordreDates = <T extends z.ZodObject>(s: T, debut: string, fin: string) =>
  s.refine((v) => { const x = v as Record<string, unknown>; return !x[debut] || !x[fin] || String(x[fin]) >= String(x[debut]); }, { path: [fin], message: "La date de fin précède la date de début." });

const texteVide = (max: number) => z.preprocess((v) => v ?? "", z.string().trim().max(max, `${max} caractères au maximum.`));
const liste = <T extends Record<string, string>>(o: T) => z.preprocess((v) => (Array.isArray(v) ? v : v ? String(v).split(",") : []), z.array(cles(o)));
const avecDepartement = <T extends z.ZodObject>(s: T) => s.refine((v) => {
  const x = v as { role?: string; departement?: string | null }; return x.role !== "CHEF_DEPARTEMENT" || !!x.departement;
}, { path: ["departement"], message: "Choisissez le département." }).transform((v) => {
  const x = v as { role?: string; departement?: string | null }; return x.role === "CHEF_DEPARTEMENT" ? v : { ...v, departement: null };
});
const motif = z.string("Indiquez le motif.").trim().min(5, "Expliquez le motif en quelques mots.").max(500);
const mois = z.preprocess((v) => (typeof v === "string" && /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : v), z.string("Choisissez un mois.").regex(/^\d{4}-\d{2}-01$/, "Choisissez un mois."));
type Regle = [(v: Record<string, unknown>) => boolean, { path: string[]; message: string }];
const requisSi = (nature: string, champ: string): Regle => [(v: Record<string, unknown>) => v.nature !== nature || !!v[champ], { path: [champ], message: "Ce champ est obligatoire." }];
const reference = facultatif(100);

export const RESSOURCES = {
  profils: z.object({ prenom: texte(1, 80), nom: texte(1, 80), telephone }),
  comptes: avecDepartement(z.object({ role: cles(L.ROLES_ATTRIBUABLES), departement: nullable(cles(L.DEPARTEMENTS)), espace_client: oui, espace_location: oui, actif: oui })),
  invitations: avecDepartement(z.object({ email, role: cles(L.ROLES_ATTRIBUABLES), departement: nullable(cles(L.DEPARTEMENTS)), prenom: texte(1, 80), nom: texte(1, 80), telephone })),
  compte_equipe: avecDepartement(z.object({ role: cles(L.ROLES_EQUIPE), departement: nullable(cles(L.DEPARTEMENTS)), prenom: texte(1, 80), nom: texte(1, 80), telephone })),
  transfert_admin: z.object({ email, prenom: texteVide(80), nom: texteVide(80) }),
  clients: z.object({ types: liste(L.TYPES_CLIENT), prenom: texteVide(80), nom: texte(1, 120), telephone, email: emailFacultatif, adresse: facultatif(300) }),
  tour: z.object({ tour_visible: oui, tour_reelle: oui, tour_etages: entreRequis(1, 150), tour_hauteur_etage: entreRequis(2, 10), tour_nom: facultatif(120), tour_intro: facultatif(2000) }),
  tour_tranches: z.object({ du_etage: entreRequis(1, 150), au_etage: entreRequis(1, 150), titre: texte(2, 120), texte: facultatif(2000) })
    .refine((v) => v.au_etage >= v.du_etage, { path: ["au_etage"], message: "Le dernier étage ne peut pas être avant le premier." }),
  solvabilites: z.object({ client_id: id, niveau: cles(L.SOLVABILITES), profession: facultatif(120), revenu_mensuel: nullable(montant), garant: facultatif(200), commentaire: facultatif(2000) }),
  parametres: z.object({
    raison_sociale: facultatif(), forme_juridique: facultatif(), capital: facultatif(), rccm: facultatif(), nif: facultatif(), adresse: facultatif(300),
    telephone, whatsapp: telephone, email: emailFacultatif, horaires: facultatif(), directeur_publication: facultatif(), delegue_donnees: facultatif(),
    coordonnees_bancaires: facultatif(500), tva_taux: entre(0, 100), latitude, longitude,
  }),
  realisations: z.object({ titre: texte(2, 150), categorie: texte(2, 80), lieu: facultatif(), annee: entre(1950, 2100), description: facultatif(5000), photos, publie: oui }),
  biens: z.object({
    titre: texte(2, 150), type: cles(L.TYPES_BIEN), mode: cles(L.MODES), adresse: texteVide(200), ville: texte(2, 80), zone: facultatif(80), proprietaire_id: idFacultatif,
    latitude, longitude, loyer_mensuel: nullable(montant), prix_vente: nullable(montant), superficie: nullable(quantite), chambres: entre(0, 200), description: facultatif(5000), photos, publie: oui,
  }).refine((v) => v.mode !== "LOCATION" || v.loyer_mensuel !== null, { path: ["loyer_mensuel"], message: "Indiquez le loyer mensuel." })
    .refine((v) => v.mode !== "VENTE" || v.prix_vente !== null, { path: ["prix_vente"], message: "Indiquez le prix de vente." }),
  contrats_gestion: ordreDates(z.object({ bien_id: id, pourcentage: z.preprocess(nombre, z.coerce.number("Saisissez un nombre.").min(0, "Entre 0 et 100.").max(100, "Entre 0 et 100.")), date_debut: date, date_fin: dateFacultative, statut: cles(L.STATUTS_CONTRAT) }), "date_debut", "date_fin"),
  baux: ordreDates(z.object({ bien_id: id, locataire_id: id, loyer_mensuel: montant, caution: nullable(montant), date_debut: date, date_fin: dateFacultative, statut: cles(L.STATUTS_CONTRAT) }), "date_debut", "date_fin"),
  ventes: z.object({ bien_id: id, acheteur_id: id, prix: montantPositif, date_compromis: date, date_vente: dateFacultative, statut: cles(L.STATUTS_VENTE) }),
  projets: ordreDates(z.object({
    nom: texte(2, 150), type_projet: facultatif(80), description: facultatif(5000), localisation: texteVide(200), latitude, longitude,
    client_id: idFacultatif, conducteur_id: idFacultatif, responsable_rapport_id: idFacultatif, statut: cles(L.STATUTS_PROJET),
    date_debut: dateFacultative, date_livraison: dateFacultative, budget_total: montant,
  }), "date_debut", "date_livraison"),
  suivi: z.object({ statut: cles(L.STATUTS_PROJET), avancement: z.coerce.number().int().min(0).max(100), avancement_auto: oui }),
  demande_projet: z.object({ nom: texte(2, 150), type_projet: texte(2, 80), localisation: texte(2, 200), budget_total: montant, description: texte(10, 5000) }),
  jalons: z.object({ projet_id: id, nom: texte(2, 150), statut: cles(L.STATUTS_JALON), ordre: z.coerce.number().int().min(0).max(1000), date_prevue: dateFacultative }),
  depenses: z.object({ projet_id: id, libelle: texte(2, 200), categorie: texte(2, 60), montant: montantPositif, date_depense: date, fournisseur: facultatif(150), reference_facture: facultatif(60) }),
  correction_depense: z.object({ libelle: texte(2, 200), categorie: texte(2, 60), montant: montantPositif, date_depense: date, fournisseur: facultatif(150), reference_facture: facultatif(60), motif }),
  materiaux: z.object({ projet_id: id, nom: texte(2, 150), quantite, unite: texte(1, 30), statut: cles(L.STATUTS_MATERIAU), reference_recu: facultatif(60) }),
  stock_chantier: z.object({ projet_id: id, nom: texte(2, 100), unite: texte(1, 30), seuil_alerte: montant }),
  livraison: z.object({ stock_id: id, projet_id: id, jour: date, recu: quantite, note: facultatif(300) }),
  comptage: z.object({ stock_id: id, projet_id: id, jour: date, compte: montant, note: facultatif(300) }),
  demandes_materiaux: z.object({ projet_id: id, genre: cles(L.GENRES_DEMANDE), nom: texte(2, 100), quantite: nullable(quantite), unite: facultatif(30), urgent: oui, note: facultatif(500) }),
  reponse_materiel: z.object({ statut: cles(L.STATUTS_MATERIEL), reponse: facultatif(500) }),
  stock: z.object({ nom: texte(2, 150), unite: texte(1, 30), prix_unitaire: montant, quantite: montant, seuil_alerte: montant, fournisseur: facultatif(), date_appro: dateFacultative }),
  fiche_stock: z.object({ nom: texte(2, 150), unite: texte(1, 30), prix_unitaire: montant, seuil_alerte: montant, fournisseur: facultatif() }),
  mouvements_stock: z.object({ stock_id: id, sens: cles(L.SENS_MOUVEMENT), quantite: montant, projet_id: idFacultatif, date_mouvement: date, note: facultatif(300) })
    .refine((v) => v.sens === "INVENTAIRE" || v.quantite > 0, { path: ["quantite"], message: "La quantité doit dépasser 0." }),
  interventions_machine: ordreDates(z.object({ machine_id: id, genre: cles(L.GENRES_INTERVENTION), description: texte(3, 1000), date_debut: date, date_fin: dateFacultative, cout: nullable(montant) }), "date_debut", "date_fin"),
  fin_intervention: z.object({ date_fin: date, cout: nullable(montant) }),
  rapports: z.object({ projet_id: id, date_visite: date, contenu: texte(10, 10000), photos }),
  machines: z.object({ type: texte(2, 100), immatriculation: facultatif(60), projet_id: idFacultatif, cout_journalier: nullable(montant), derniere_maintenance: dateFacultative, prochaine_maintenance: dateFacultative }),
  employes: z.object({ prenom: texte(1, 80), nom: texte(1, 80), specialite: texte(2, 100), competences: facultatif(1000), telephone, email: emailFacultatif, disponibilite: cles(L.DISPONIBILITES) }),
  compte_employe: z.object({ profil_id: idFacultatif }),
  affectations: ordreDates(z.object({ employe_id: id, projet_id: id, fonction: texte(2, 100), date_debut: date, date_fin: dateFacultative, conflit_accepte: oui }), "date_debut", "date_fin"),
  transfert: ordreDates(z.object({ projet_id: id, fonction: texte(2, 100), date_debut: date, date_fin: dateFacultative }), "date_debut", "date_fin"),
  taches: z.object({ titre: texte(2, 200), description: facultatif(3000), departement: cles(L.DEPARTEMENTS), projet_id: idFacultatif, employe_id: idFacultatif, priorite: cles(L.PRIORITES), statut: cles(L.STATUTS_TACHE), echeance: dateFacultative }),
  paiements: z.object({
    nature: cles(L.NATURES_PAIEMENT), bail_id: idFacultatif, vente_id: idFacultatif, projet_id: idFacultatif, facture_id: idFacultatif, client_id: idFacultatif,
    periode: nullable(mois), montant: montantPositif, date_paiement: date, mode: cles(L.MODES_PAIEMENT), reference, libelle: texteVide(200),
  }).refine(...requisSi("LOYER", "bail_id")).refine(...requisSi("LOYER", "periode")).refine(...requisSi("ACHAT", "vente_id")).refine(...requisSi("ACOMPTE_CHANTIER", "projet_id")).refine(...requisSi("FACTURE", "facture_id")),
  correction_paiement: z.object({ montant: montantPositif, date_paiement: date, mode: cles(L.MODES_PAIEMENT), reference, libelle: texteVide(200), motif }),
  paies: z.object({ employe_id: id, projet_id: idFacultatif, periode: mois, montant: montantPositif, date_paiement: date, mode: cles(L.MODES_PAIEMENT), reference }),
  correction_paie: z.object({ montant: montantPositif, date_paiement: date, mode: cles(L.MODES_PAIEMENT), reference, motif }),
  annulation: z.object({ motif }),
  annonces: z.object({ titre: texte(2, 150), contenu: texte(2, 5000), audience: cles(L.AUDIENCES), projet_id: idFacultatif }),
  factures: z.object({ type: cles(L.TYPES_FACTURE), projet_id: id, objet: texte(2, 200), date_emission: date, date_echeance: dateFacultative, tva_taux: z.preprocess((v) => nombre(v) || 0, z.coerce.number().min(0).max(100)), notes: facultatif(2000) }),
  lignes_facture: z.object({ facture_id: id, designation: texte(1, 300), quantite, prix_unitaire: montant, ordre: z.coerce.number().int().min(0).max(1000) }),
  documents: z.object({ nom: texte(1, 200), type: cles(L.TYPES_DOCUMENT), statut: cles(L.STATUTS_DOCUMENT), motif_rejet: facultatif(500), lecteurs: liste(L.LECTEURS) }),
  demandes_immo: z.object({ bien_id: id, message: texte(5, 2000) }),
  contact: z.object({ nom: texte(2, 120), email, telephone, sujet: texte(2, 150), message: texte(10, 4000) }),
} as const;
export type NomRessource = keyof typeof RESSOURCES;

export const motDePasse = z.string().min(10, "Au moins 10 caractères.").max(72, "72 caractères au maximum.")
  .regex(/[A-Za-zÀ-ÿ]/, "Ajoutez au moins une lettre.").regex(/\d/, "Ajoutez au moins un chiffre.");
export const inscription = z.object({ prenom: texte(1, 80), nom: texte(1, 80), telephone, email, mot_de_passe: motDePasse });

/** Transforme les erreurs de validation en messages par champ. */
export function erreursParChamp(e: z.ZodError): Record<string, string> {
  const r: Record<string, string> = {};
  for (const i of e.issues) { const c = String(i.path[0] ?? "_"); r[c] ??= i.message; }
  return r;
}
