// Définition des champs de chaque formulaire de l'espace. Les règles de validation sont dans lib/ressources.ts.
import type { Champ, Option } from "@/components/ui/types";
import { aujourdhui } from "@/lib/format";
import * as L from "@/lib/libelles";

const o = L.options;
const position: Champ = { nom: "position", label: "Emplacement (facultatif)", type: "position" };
const date = (nom: string, label: string, requis = false): Champ => ({ nom, label, type: "date", requis, defaut: requis ? aujourdhui() : undefined });
const coordonnees: Champ[] = [{ nom: "telephone", label: "Téléphone", type: "tel" }, { nom: "email", label: "E-mail", type: "email", aide: "Si la personne crée un compte avec cette adresse, sa fiche s'y rattache." }];

export const champsProfil: Champ[] = [{ nom: "prenom", label: "Prénom", type: "texte", requis: true, max: 80, auto: "given-name" }, { nom: "nom", label: "Nom", type: "texte", requis: true, max: 80, auto: "family-name" }, { nom: "telephone", label: "Téléphone", type: "tel", auto: "tel" }];
const role: Champ[] = [
  { nom: "role", label: "Rôle", type: "liste", requis: true, options: o(L.ROLES_ATTRIBUABLES), defaut: "CLIENT" },
  { nom: "departement", label: "Département", type: "liste", requis: true, options: o(L.DEPARTEMENTS), si: { champ: "role", valeurs: ["CHEF_DEPARTEMENT"] } },
];
export const champsCompte: Champ[] = [...role,
  { nom: "espace_client", label: "Espace client (chantiers, achats, biens possédés)", type: "oui", si: { champ: "role", valeurs: ["CLIENT"] } },
  { nom: "espace_location", label: "Espace location (logements, bail, loyers)", type: "oui", si: { champ: "role", valeurs: ["CLIENT"] }, aide: "À cocher quand le dossier est validé. Un bail enregistré l'ouvre tout seul." },
  { nom: "actif", label: "Compte actif", type: "oui" }];
export const champsInvitation: Champ[] = [{ nom: "email", label: "E-mail de la personne", type: "email", requis: true, large: true }, ...champsProfil.map((c) => ({ ...c, auto: undefined })), ...role];

export const champsEquipe: Champ[] = [...champsProfil.map((c) => ({ ...c, auto: undefined })), { ...role[0], options: o(L.ROLES_EQUIPE), defaut: "EMPLOYE" }, role[1]];
export const champsClient: Champ[] = [
  { nom: "types", label: "Cette personne est", type: "cases", options: o(L.TYPES_CLIENT) },
  { nom: "prenom", label: "Prénom", type: "texte", max: 80 }, { nom: "nom", label: "Nom ou société", type: "texte", requis: true, max: 120 }, ...coordonnees,
  { nom: "adresse", label: "Adresse", type: "texte", max: 300, large: true },
];
export const champsSolvabilite: Champ[] = [
  { nom: "niveau", label: "Solvabilité", type: "liste", requis: true, options: o(L.SOLVABILITES), defaut: "NON_EVALUEE" }, { nom: "revenu_mensuel", label: "Revenu mensuel (FCFA)", type: "montant" },
  { nom: "profession", label: "Profession", type: "texte", max: 120 }, { nom: "garant", label: "Garant", type: "texte", max: 200 }, { nom: "commentaire", label: "Commentaire interne", type: "zone", max: 2000 },
];
export const champsProjet = (clients: Option[], chefs: Option[], responsables: Option[]): Champ[] => [
  { nom: "nom", label: "Nom du chantier", type: "texte", requis: true, max: 150 }, { nom: "type_projet", label: "Type d'ouvrage", type: "texte", max: 80 },
  { nom: "client_id", label: "Maître d'ouvrage", type: "liste", options: clients, vide: "Sans client" }, { nom: "conducteur_id", label: "Chef de chantier", type: "liste", options: chefs, vide: "À désigner" },
  { nom: "responsable_rapport_id", label: "Responsable du rapport du soir", type: "liste", options: responsables, vide: "Le chef de chantier", aide: "La personne qui envoie le rapport chaque soir." },
  { nom: "statut", label: "Statut", type: "liste", requis: true, options: o(L.STATUTS_PROJET), defaut: "EN_ETUDE" }, { nom: "budget_total", label: "Budget (FCFA)", type: "montant", requis: true, defaut: "0" },
  date("date_debut", "Début"), date("date_livraison", "Livraison prévue"), { nom: "localisation", label: "Lieu", type: "texte", max: 200, large: true }, { nom: "description", label: "Description", type: "zone", max: 5000 }, position,
];
export const champsSuivi: Champ[] = [
  { nom: "statut", label: "Statut", type: "liste", requis: true, options: o(L.STATUTS_PROJET) }, { nom: "avancement", label: "Avancement (%)", type: "nombre", requis: true },
  { nom: "avancement_auto", label: "Calculer l'avancement à partir des étapes", type: "oui", aide: "Si la case est cochée, le pourcentage saisi est remplacé par le calcul." },
];
export const champsDemandeProjet: Champ[] = [
  { nom: "nom", label: "Nom de votre projet", type: "texte", requis: true, max: 150 }, { nom: "type_projet", label: "Type d'ouvrage", type: "texte", requis: true, max: 80, aide: "Par exemple : villa, immeuble, rénovation." },
  { nom: "localisation", label: "Lieu", type: "texte", requis: true, max: 200 }, { nom: "budget_total", label: "Budget prévu (FCFA)", type: "montant", requis: true }, { nom: "description", label: "Vos besoins", type: "zone", requis: true, max: 5000 },
];
export const champsJalon: Champ[] = [
  { nom: "nom", label: "Nom de l'étape", type: "texte", requis: true, max: 150 }, { nom: "statut", label: "État", type: "liste", requis: true, options: o(L.STATUTS_JALON), defaut: "A_VENIR" },
  date("date_prevue", "Date prévue"), { nom: "ordre", label: "Position dans la liste", type: "nombre", requis: true, defaut: "0" },
];
export const champsDepense: Champ[] = [
  { nom: "libelle", label: "Achat ou prestation", type: "texte", requis: true, max: 200 }, { nom: "categorie", label: "Catégorie", type: "texte", requis: true, max: 60, defaut: "Matériaux" },
  { nom: "montant", label: "Montant (FCFA)", type: "montant", requis: true }, date("date_depense", "Date", true), { nom: "fournisseur", label: "Fournisseur", type: "texte", max: 150 }, { nom: "reference_facture", label: "Numéro de la facture", type: "texte", max: 60 },
];
const motif: Champ = { nom: "motif", label: "Motif de la correction", type: "zone", requis: true, max: 500, lignes: 2, aide: "L'ancienne version reste dans l'historique." };
export const champsCorrectionDepense: Champ[] = [...champsDepense, motif];
export const champsMateriau: Champ[] = [
  { nom: "nom", label: "Matériau", type: "texte", requis: true, max: 150 }, { nom: "quantite", label: "Quantité", type: "nombre", requis: true }, { nom: "unite", label: "Unité", type: "texte", requis: true, max: 30, defaut: "sacs" },
  { nom: "statut", label: "État", type: "liste", requis: true, options: o(L.STATUTS_MATERIAU), defaut: "COMMANDE" }, { nom: "reference_recu", label: "Référence du reçu", type: "texte", max: 60 },
];
export const champsStockChantier: Champ[] = [{ nom: "nom", label: "Matériau", type: "texte", requis: true, max: 100, suggestions: L.MATERIAUX_COURANTS }, { nom: "unite", label: "Unité", type: "texte", requis: true, max: 30, defaut: "sacs", suggestions: ["sacs", "m³", "barres", "tonnes", "pièces", "litres", "voyages"] }, { nom: "seuil_alerte", label: "Alerte en dessous de", type: "nombre", requis: true, defaut: "0" }];
export const champsLivraison: Champ[] = [{ nom: "recu", label: "Quantité reçue", type: "nombre", requis: true }, date("jour", "Reçu le", true), { nom: "note", label: "Fournisseur ou note", type: "texte", max: 300, large: true }];
export const champsComptage: Champ[] = [{ nom: "compte", label: "Quantité réellement comptée", type: "nombre", requis: true, aide: "L'écart avec la quantité calculée sera signalé." }, date("jour", "Compté le", true), { nom: "note", label: "Note", type: "texte", max: 300, large: true }];
export const champsDemandeMateriaux: Champ[] = [{ nom: "nom", label: "Matériau", type: "texte", requis: true, max: 100, suggestions: L.MATERIAUX_COURANTS }, { nom: "quantite", label: "Quantité", type: "nombre" }, { nom: "unite", label: "Unité", type: "texte", max: 30, suggestions: ["sacs", "m³", "barres", "pièces"] }, { nom: "urgent", label: "C'est urgent", type: "oui" }, { nom: "note", label: "Précision", type: "texte", max: 500, large: true }];
export const champsReponseMateriel: Champ[] = [{ nom: "statut", label: "Réponse", type: "liste", requis: true, options: o(L.STATUTS_MATERIEL) }, { nom: "reponse", label: "Message pour la personne", type: "texte", max: 500, large: true }];
export const champsStock: Champ[] = [
  { nom: "nom", label: "Matériau", type: "texte", requis: true, max: 150 }, { nom: "unite", label: "Unité", type: "texte", requis: true, max: 30, defaut: "sacs" }, { nom: "quantite", label: "Quantité en stock", type: "nombre", requis: true, defaut: "0" },
  { nom: "seuil_alerte", label: "Alerte en dessous de", type: "nombre", requis: true, defaut: "0" }, { nom: "prix_unitaire", label: "Prix unitaire (FCFA)", type: "montant", requis: true, defaut: "0" }, { nom: "fournisseur", label: "Fournisseur", type: "texte", max: 200 }, date("date_appro", "Dernier approvisionnement"),
];
export const champsFicheStock = champsStock.filter((c) => !["quantite", "date_appro"].includes(c.nom));
export const champsMouvement = (sens: keyof typeof L.SENS_MOUVEMENT, projets: Option[], obligatoire = false): Champ[] => [
  { nom: "quantite", label: sens === "INVENTAIRE" ? "Quantité réellement comptée" : "Quantité", type: "nombre", requis: true }, date("date_mouvement", "Date", true),
  ...(sens === "SORTIE" ? [{ nom: "projet_id", label: "Pour le chantier", type: "liste", options: projets, requis: obligatoire, vide: "Sans chantier" } as Champ] : []),
  { nom: "note", label: sens === "ENTREE" ? "Fournisseur ou note" : "Note", type: "texte", max: 300, large: true },
];
export const champsIntervention = (genre: keyof typeof L.GENRES_INTERVENTION): Champ[] => [
  { nom: "description", label: genre === "PANNE" ? "Que se passe-t-il ?" : "Entretien à faire", type: "zone", requis: true, max: 1000, lignes: 3 }, date("date_debut", "Depuis le", true),
  ...(genre === "ENTRETIEN" ? [{ ...date("date_fin", "Terminé le"), aide: "Laissez vide si l'entretien est encore en cours." }] : []), { nom: "cout", label: "Coût (FCFA)", type: "montant" },
];
export const champsFinIntervention: Champ[] = [date("date_fin", "Terminé le", true), { nom: "cout", label: "Coût (FCFA)", type: "montant" }];
export const champsMachine = (projets: Option[]): Champ[] => [
  { nom: "type", label: "Machine", type: "texte", requis: true, max: 100 }, { nom: "immatriculation", label: "Immatriculation", type: "texte", max: 60 }, 
  { nom: "projet_id", label: "Chantier", type: "liste", options: projets, vide: "Au dépôt" }, { nom: "cout_journalier", label: "Coût par jour (FCFA)", type: "montant" }, date("derniere_maintenance", "Dernier entretien"), date("prochaine_maintenance", "Prochain entretien"),
];
export const champsRapport = (projet: string): Champ[] => [date("date_visite", "Date de la visite", true), { nom: "contenu", label: "Compte-rendu", type: "zone", requis: true, max: 10000, lignes: 8 }, { nom: "photos", label: "Photos", type: "photos", espace: "photos-chantier", dossier: projet }];
export const champsEmploye: Champ[] = [
  { nom: "prenom", label: "Prénom", type: "texte", requis: true, max: 80 }, { nom: "nom", label: "Nom", type: "texte", requis: true, max: 80 }, { nom: "specialite", label: "Métier", type: "texte", requis: true, max: 100, suggestions: L.METIERS, aide: "Choisissez dans la liste ou écrivez un autre métier." },
  { nom: "disponibilite", label: "Disponibilité", type: "liste", requis: true, options: o(L.DISPONIBILITES), defaut: "DISPONIBLE" }, ...coordonnees, { nom: "competences", label: "Compétences", type: "zone", max: 1000, lignes: 3 },
];
export const champsAffectation = (employes: Option[] | null, projets: Option[] | null): Champ[] => [
  ...(employes ? [{ nom: "employe_id", label: "Personne", type: "liste", requis: true, options: employes } as Champ] : []), ...(projets ? [{ nom: "projet_id", label: "Chantier", type: "liste", requis: true, options: projets } as Champ] : []),
  { nom: "fonction", label: "Fonction sur le chantier", type: "texte", requis: true, max: 100 }, date("date_debut", "Début", true), date("date_fin", "Fin"),
  { nom: "conflit_accepte", label: "Affecter malgré le conflit", type: "oui", aide: "À cocher seulement si un conflit de dates vous est signalé et que vous l'acceptez." },
];
export const champsTransfert = (projets: Option[]): Champ[] => [
  { nom: "projet_id", label: "Nouveau chantier", type: "liste", requis: true, options: projets }, { nom: "fonction", label: "Fonction sur le chantier", type: "texte", requis: true, max: 100 }, date("date_debut", "Date du transfert", true), date("date_fin", "Fin de la nouvelle mission"),
];
export const champsTache = (projets: Option[], employes: Option[], departements: Option[]): Champ[] => [
  { nom: "titre", label: "Tâche", type: "texte", requis: true, max: 200, large: true }, { nom: "departement", label: "Département", type: "liste", requis: true, options: departements, defaut: departements[0]?.valeur },
  { nom: "projet_id", label: "Chantier", type: "liste", options: projets, vide: "Hors chantier", si: { champ: "departement", valeurs: ["BTP"] } }, { nom: "employe_id", label: "Confiée à", type: "liste", options: employes, vide: "Personne pour l'instant" }, date("echeance", "À finir avant le"),
  { nom: "priorite", label: "Priorité", type: "liste", requis: true, options: o(L.PRIORITES), defaut: "NORMALE" }, { nom: "statut", label: "État", type: "liste", requis: true, options: o(L.STATUTS_TACHE), defaut: "A_FAIRE" }, { nom: "description", label: "Détails", type: "zone", max: 3000 },
];
export const champsBien = (proprietaires: Option[]): Champ[] => [
  { nom: "titre", label: "Titre de l'annonce", type: "texte", requis: true, max: 150, large: true }, { nom: "type", label: "Type de bien", type: "liste", requis: true, options: o(L.TYPES_BIEN) }, { nom: "mode", label: "Vente ou location", type: "liste", requis: true, options: o(L.MODES), defaut: "LOCATION" },
  { nom: "loyer_mensuel", label: "Loyer mensuel (FCFA)", type: "montant", requis: true, si: { champ: "mode", valeurs: ["LOCATION"] } }, { nom: "prix_vente", label: "Prix de vente (FCFA)", type: "montant", requis: true, si: { champ: "mode", valeurs: ["VENTE"] } },
  { nom: "proprietaire_id", label: "Propriétaire", type: "liste", options: proprietaires, vide: "Bien de l'agence", aide: "Jamais affiché sur le site public." }, { nom: "ville", label: "Ville", type: "texte", requis: true, max: 80, defaut: "Lomé" }, { nom: "zone", label: "Quartier ou zone", type: "texte", max: 80 },
  { nom: "adresse", label: "Adresse", type: "texte", max: 200 }, { nom: "superficie", label: "Superficie (m²)", type: "nombre" }, { nom: "chambres", label: "Chambres", type: "nombre" }, { nom: "description", label: "Description", type: "zone", max: 5000 },
  { nom: "photos", label: "Photos", type: "photos", espace: "vitrine", dossier: "biens" }, position, { nom: "publie", label: "Afficher sur le site public", type: "oui" },
];
const statutContrat: Champ = { nom: "statut", label: "Statut", type: "liste", requis: true, options: o(L.STATUTS_CONTRAT), defaut: "ACTIF" };
export const champsContrat = (biens: Option[]): Champ[] => [{ nom: "bien_id", label: "Bien géré", type: "liste", requis: true, options: biens }, { nom: "pourcentage", label: "Commission de l'agence (%)", type: "nombre", requis: true }, date("date_debut", "Début", true), date("date_fin", "Expiration"), statutContrat];
export const champsBail = (biens: Option[], clients: Option[]): Champ[] => [{ nom: "bien_id", label: "Bien loué", type: "liste", requis: true, options: biens }, { nom: "locataire_id", label: "Locataire", type: "liste", requis: true, options: clients }, { nom: "loyer_mensuel", label: "Loyer mensuel (FCFA)", type: "montant", requis: true }, { nom: "caution", label: "Caution (FCFA)", type: "montant" }, date("date_debut", "Début", true), date("date_fin", "Fin"), statutContrat];
export const champsVente = (biens: Option[], clients: Option[]): Champ[] => [{ nom: "bien_id", label: "Bien vendu", type: "liste", requis: true, options: biens }, { nom: "acheteur_id", label: "Acheteur", type: "liste", requis: true, options: clients }, { nom: "prix", label: "Prix convenu (FCFA)", type: "montant", requis: true }, { nom: "statut", label: "Statut", type: "liste", requis: true, options: o(L.STATUTS_VENTE), defaut: "EN_COURS" }, date("date_compromis", "Compromis", true), date("date_vente", "Vente définitive")];
const reglement: Champ[] = [{ nom: "montant", label: "Montant (FCFA)", type: "montant", requis: true }, date("date_paiement", "Date du paiement", true), { nom: "mode", label: "Moyen de paiement", type: "liste", requis: true, options: o(L.MODES_PAIEMENT) }, { nom: "reference", label: "Référence", type: "texte", max: 100 }];
export const champsPaiement = (l: { natures: Option[]; baux: Option[]; ventes: Option[]; projets: Option[]; factures: Option[]; clients: Option[] }): Champ[] => [
  { nom: "nature", label: "Type d'encaissement", type: "liste", requis: true, options: l.natures, defaut: l.natures[0].valeur },
  { nom: "bail_id", label: "Bail", type: "liste", requis: true, options: l.baux, si: { champ: "nature", valeurs: ["LOYER"] } }, { nom: "periode", label: "Mois payé", type: "mois", requis: true, defaut: aujourdhui(), si: { champ: "nature", valeurs: ["LOYER"] } },
  { nom: "vente_id", label: "Vente", type: "liste", requis: true, options: l.ventes, si: { champ: "nature", valeurs: ["ACHAT"] } }, { nom: "projet_id", label: "Chantier", type: "liste", requis: true, options: l.projets, si: { champ: "nature", valeurs: ["ACOMPTE_CHANTIER"] } },
  { nom: "facture_id", label: "Facture", type: "liste", requis: true, options: l.factures, si: { champ: "nature", valeurs: ["FACTURE"] } }, { nom: "client_id", label: "Client", type: "liste", options: l.clients, si: { champ: "nature", valeurs: ["COMMISSION", "AUTRE"] } },
  ...reglement, { nom: "libelle", label: "Note", type: "texte", max: 200 },
];
export const champsCorrectionPaiement: Champ[] = [...reglement, { nom: "libelle", label: "Note", type: "texte", max: 200 }, motif];
export const champsPaie = (employes: Option[], projets: Option[]): Champ[] => [{ nom: "employe_id", label: "Personne", type: "liste", requis: true, options: employes }, { nom: "projet_id", label: "Chantier", type: "liste", options: projets, vide: "Hors chantier", aide: "Le montant s'ajoute aux dépenses du chantier." }, { nom: "periode", label: "Mois travaillé", type: "mois", requis: true, defaut: aujourdhui() }, ...reglement];
export const champsCorrectionPaie: Champ[] = [...reglement, motif];
export const champsFacture = (projets: Option[], tva: number | null | undefined): Champ[] => [
  { nom: "type", label: "Devis ou facture", type: "liste", requis: true, options: o(L.TYPES_FACTURE), defaut: "DEVIS" }, { nom: "projet_id", label: "Chantier", type: "liste", requis: true, options: projets }, { nom: "objet", label: "Objet", type: "texte", requis: true, max: 200, large: true },
  date("date_emission", "Date", true), date("date_echeance", "Échéance"), { nom: "tva_taux", label: "TVA (%)", type: "nombre", defaut: tva ?? "" , aide: "Taux habituel réglable dans Paramètres." }, { nom: "notes", label: "Conditions et notes", type: "zone", max: 2000 },
];
export const champsLigne: Champ[] = [{ nom: "designation", label: "Désignation", type: "texte", requis: true, max: 300, large: true }, { nom: "quantite", label: "Quantité", type: "nombre", requis: true, defaut: "1" }, { nom: "prix_unitaire", label: "Prix unitaire HT (FCFA)", type: "montant", requis: true }, { nom: "ordre", label: "Position", type: "nombre", requis: true, defaut: "0" }];
export const champsAnnonce = (audiences: Option[], projets: Option[]): Champ[] => [{ nom: "titre", label: "Titre", type: "texte", requis: true, max: 150, large: true }, { nom: "audience", label: "Visible par", type: "liste", requis: true, options: audiences, defaut: audiences[0]?.valeur }, { nom: "projet_id", label: "Chantier concerné", type: "liste", options: projets, vide: "Tous" }, { nom: "contenu", label: "Message", type: "zone", requis: true, max: 5000 }];
export const champsRealisation: Champ[] = [{ nom: "titre", label: "Titre", type: "texte", requis: true, max: 150 }, { nom: "categorie", label: "Catégorie", type: "texte", requis: true, max: 80 }, { nom: "lieu", label: "Lieu", type: "texte", max: 200 }, { nom: "annee", label: "Année", type: "nombre" }, { nom: "description", label: "Description", type: "zone", max: 5000 }, { nom: "photos", label: "Photos", type: "photos", espace: "vitrine", dossier: "realisations" }, { nom: "publie", label: "Afficher sur le site public", type: "oui" }];
/** Personnes à qui un document peut être ouvert, selon le dossier où il est rangé. */
export const lecteursPossibles = (genre: string): Option[] => o(L.LECTEURS).filter((x) => (genre === "projet" ? ["CLIENT", "EQUIPE"] : genre === "client" ? ["CLIENT"] : ["PROPRIETAIRE", "LOCATAIRE"]).includes(x.valeur));
export const champsDocument = (genre: string): Champ[] => [{ nom: "nom", label: "Nom", type: "texte", requis: true, max: 200 }, { nom: "type", label: "Type", type: "liste", requis: true, options: o(L.TYPES_DOCUMENT) }, { nom: "statut", label: "Validation", type: "liste", requis: true, options: o(L.STATUTS_DOCUMENT) }, { nom: "motif_rejet", label: "Motif du rejet", type: "zone", max: 500, si: { champ: "statut", valeurs: ["REJETE"] } }, { nom: "lecteurs", label: "Qui peut voir ce document, en plus des responsables", type: "cases", options: lecteursPossibles(genre) }];
export const champsTour: Champ[] = [
  { nom: "tour_visible", label: "Montrer la tour sur le site public", type: "oui" },
  { nom: "tour_reelle", label: "La tour est construite (retire la mention « Projet conceptuel »)", type: "oui" },
  { nom: "tour_etages", label: "Nombre d'étages", type: "nombre", requis: true, aide: "La page s'y adapte : le sélecteur et les hauteurs suivent." },
  { nom: "tour_hauteur_etage", label: "Hauteur d'un étage (mètres)", type: "nombre", requis: true, aide: "Celle de la maquette. Elle sert à calculer l'altitude affichée." },
  { nom: "tour_nom", label: "Nom du projet", type: "texte", max: 120 },
  { nom: "tour_intro", label: "Texte d'accueil", type: "zone", max: 2000, large: true },
];
export const champsTranche: Champ[] = [
  { nom: "du_etage", label: "Du premier étage", type: "nombre", requis: true }, { nom: "au_etage", label: "Jusqu'à l'étage", type: "nombre", requis: true },
  { nom: "titre", label: "Titre de la tranche", type: "texte", requis: true, max: 120, large: true },
  { nom: "texte", label: "Description", type: "zone", max: 2000, large: true },
];
export const champsParametres: Champ[] = [
  { nom: "raison_sociale", label: "Raison sociale", type: "texte" }, { nom: "forme_juridique", label: "Forme juridique", type: "texte" }, { nom: "capital", label: "Capital", type: "texte" }, { nom: "rccm", label: "RCCM", type: "texte" }, { nom: "nif", label: "NIF", type: "texte" }, { nom: "adresse", label: "Adresse", type: "texte", max: 300 },
  { nom: "telephone", label: "Téléphone", type: "tel" }, { nom: "whatsapp", label: "WhatsApp", type: "tel" }, { nom: "email", label: "E-mail", type: "email" }, { nom: "horaires", label: "Horaires", type: "texte" }, { nom: "directeur_publication", label: "Directeur de la publication", type: "texte" }, { nom: "delegue_donnees", label: "Contact pour les données personnelles", type: "texte" },
  { nom: "tva_taux", label: "TVA habituelle (%)", type: "nombre" }, { nom: "coordonnees_bancaires", label: "Coordonnées de paiement (imprimées sur les factures)", type: "zone", max: 500 }, position,
];
