export const ROLES = { ADMIN: "Administrateur", CHEF_DEPARTEMENT: "Chef de département", CHEF_CHANTIER: "Chef de chantier", SECRETAIRE: "Secrétaire", EMPLOYE: "Employé", CLIENT: "Client" } as const;
/** L'administrateur est unique : ce rôle se transmet, il ne s'attribue pas. */
export const ROLES_EQUIPE = { EMPLOYE: ROLES.EMPLOYE, CHEF_CHANTIER: ROLES.CHEF_CHANTIER, CHEF_DEPARTEMENT: ROLES.CHEF_DEPARTEMENT, SECRETAIRE: ROLES.SECRETAIRE } as const;
export const ROLES_ATTRIBUABLES = { ...ROLES_EQUIPE, CLIENT: ROLES.CLIENT } as const;
export const STATUTS_RAPPORT = { A_RELIRE: "À relire", A_CORRIGER: "À corriger", VALIDE: "Validé", ENVOYE: "Envoyé au client" } as const;
export const GENRES_DEMANDE = { MANQUE: "Il manque", DEMANDE: "Demande de matériaux" } as const;
export const STATUTS_MATERIEL = { NOUVELLE: "À traiter", COMMANDEE: "Commandé", LIVREE: "Livré", REFUSEE: "Refusé" } as const;
export const MATERIAUX_COURANTS = ["Ciment", "Sable", "Gravier", "Fer 6", "Fer 8", "Fer 10", "Fer 12", "Parpaings", "Bois de coffrage", "Eau", "Clous", "Tuiles", "Peinture"];
export const DEPARTEMENTS = { BTP: "BTP", IMMOBILIER: "Immobilier" } as const;
export const TYPES_CLIENT = { MAITRE_OUVRAGE: "Maître d'ouvrage", PROPRIETAIRE: "Propriétaire", LOCATAIRE: "Locataire", ACHETEUR: "Acheteur" } as const;
export const SOLVABILITES = { NON_EVALUEE: "Non évaluée", BONNE: "Bonne", MOYENNE: "Moyenne", FAIBLE: "Faible" } as const;
export const STATUTS_VENTE = { EN_COURS: "En cours", CONCLUE: "Conclue", ANNULEE: "Annulée" } as const;
export const NATURES_PAIEMENT = { LOYER: "Loyer", ACHAT: "Achat d'un bien", ACOMPTE_CHANTIER: "Acompte de chantier", FACTURE: "Paiement de facture", COMMISSION: "Commission", AUTRE: "Autre encaissement" } as const;
export const STATUTS_TRANSACTION = { VALIDE: "Validé", ANNULE: "Annulé" } as const;
export const STATUTS_TACHE = { A_FAIRE: "À faire", EN_COURS: "En cours", TERMINEE: "Terminée", ANNULEE: "Annulée" } as const;
export const PRIORITES = { BASSE: "Basse", NORMALE: "Normale", HAUTE: "Haute" } as const;
export const TYPES_BIEN = { MAISON: "Maison", APPARTEMENT: "Appartement", TERRAIN: "Terrain", LOCAL_COMMERCIAL: "Local commercial" } as const;
export const MODES = { VENTE: "À vendre", LOCATION: "À louer" } as const;
export const STATUTS_BIEN = { DISPONIBLE: "Disponible", RESERVE: "Réservé", LOUE: "Loué", VENDU: "Vendu" } as const;
export const STATUTS_PROJET = { NOUVELLE_DEMANDE: "Nouvelle demande", EN_ETUDE: "En étude", EN_COURS: "En cours", EN_PAUSE: "En pause", TERMINE: "Terminé", ANNULE: "Annulé" } as const;
export const STATUTS_JALON = { A_VENIR: "À venir", EN_COURS: "En cours", TERMINE: "Terminé" } as const;
export const STATUTS_MATERIAU = { COMMANDE: "Commandé", RECU: "Reçu", MANQUANT: "Manquant" } as const;
export const STATUTS_DOCUMENT = { EN_ATTENTE: "À valider", APPROUVE: "Approuvé", REJETE: "Rejeté" } as const;
export const TYPES_DOCUMENT = { PLAN: "Plan", ARCHITECTURE: "Architecture", CONTRAT: "Contrat", BAIL: "Bail", DEVIS: "Devis", FACTURE: "Facture", COMPTE_RENDU: "Rapport", RECU: "Reçu", PIECE_IDENTITE: "Pièce d'identité", PHOTO: "Photo", AUTRE: "Autre" } as const;
export const TYPES_FACTURE = { DEVIS: "Devis", FACTURE: "Facture" } as const;
export const STATUTS_FACTURE = { BROUILLON: "Brouillon", EN_ATTENTE: "En attente", ACCEPTE: "Accepté", REFUSE: "Refusé", PAYE: "Payée", ANNULE: "Annulé" } as const;
export const MODES_PAIEMENT = { VIREMENT: "Virement", ESPECES: "Espèces", MOBILE_MONEY: "Mobile money", CHEQUE: "Chèque" } as const;
export const ETATS_MACHINE = { FONCTIONNEL: "Fonctionnel", EN_PANNE: "En panne", MAINTENANCE: "En maintenance" } as const;
export const DISPONIBILITES = { DISPONIBLE: "Disponible", EN_MISSION: "En mission", CONGE: "En congé" } as const;
export const STATUTS_DEMANDE = { NOUVELLE: "Nouvelle", TRAITEE: "Traitée" } as const;
export const AUDIENCES = { TOUS: "Tout le monde", PERSONNEL: "Personnel", CLIENTS: "Clients" } as const;
export const STATUTS_CONTRAT = { ACTIF: "Actif", RESILIE: "Résilié" } as const;

export const LECTEURS = { CLIENT: "Client", EQUIPE: "Équipe du chantier", PROPRIETAIRE: "Propriétaire", LOCATAIRE: "Locataire ou acheteur" } as const;
export const SENS_MOUVEMENT = { ENTREE: "Entrée", SORTIE: "Sortie", INVENTAIRE: "Inventaire" } as const;
export const GENRES_INTERVENTION = { PANNE: "Panne", ENTRETIEN: "Entretien" } as const;
export const METIERS = ["Maçon", "Menuisier", "Électricien", "Plombier", "Manœuvre", "Ferrailleur", "Coffreur", "Carreleur", "Peintre", "Soudeur", "Étanchéiste", "Conducteur d'engins", "Topographe", "Gardien"];
/** Rubriques de la messagerie, dans l'ordre d'affichage. */
export const RUBRIQUES = { EQUIPES: "Équipes de chantier", OUVRIERS: "Ouvriers", CLIENTS: "Propriétaires et clients", LOCATAIRES: "Locataires", RESPONSABLES: "Secrétariat et responsables" } as const;

export type Ton = "neutre" | "or" | "succes" | "danger" | "info";
export const TONS: Record<string, Ton> = {
  NOUVELLE_DEMANDE: "or", EN_ETUDE: "info", EN_COURS: "info", EN_PAUSE: "or", TERMINE: "succes", ANNULE: "neutre", A_VENIR: "neutre",
  COMMANDE: "or", RECU: "succes", MANQUANT: "danger", EN_ATTENTE: "or", APPROUVE: "succes", REJETE: "danger",
  BROUILLON: "neutre", ACCEPTE: "succes", REFUSE: "danger", PAYE: "succes", FONCTIONNEL: "succes", EN_PANNE: "danger", MAINTENANCE: "or",
  DISPONIBLE: "succes", RESERVE: "or", LOUE: "info", VENDU: "neutre", EN_MISSION: "info", CONGE: "neutre", NOUVELLE: "or", TRAITEE: "succes", ACTIF: "succes",
  RESILIE: "neutre", BONNE: "succes", MOYENNE: "or", FAIBLE: "danger", NON_EVALUEE: "neutre", CONCLUE: "succes", ANNULEE: "neutre", VALIDE: "succes",
  ENTREE: "succes", SORTIE: "info", INVENTAIRE: "neutre", PANNE: "danger", ENTRETIEN: "or",
  A_RELIRE: "or", A_CORRIGER: "danger", ENVOYE: "info", COMMANDEE: "info", LIVREE: "succes", REFUSEE: "danger",
  A_FAIRE: "or", TERMINEE: "succes", BASSE: "neutre", NORMALE: "info", HAUTE: "danger",
};
export const options = (o: Record<string, string>) => Object.entries(o).map(([valeur, libelle]) => ({ valeur, libelle }));
/** Libellé d'un code, quel que soit son domaine. */
export const libelle = (o: Record<string, string>, code: string | null | undefined) => (code ? (o[code] ?? code) : "");
