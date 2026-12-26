/** Les trois portes de la connexion. Le bouton choisi ne décide de rien : le rôle vient du serveur et des règles de la base. */
export const PROFILS = {
  client: {
    titre: "Client",
    resume: "Construction, achat d'un bien, suivi de vos chantiers, devis et paiements.",
    inscription: true,
  },
  location: {
    titre: "Location",
    resume: "Logements à louer, demandes de visite, bail et loyers.",
    inscription: true,
  },
  employe: {
    titre: "Employé / Ouvrier",
    resume: "Personnel de DUC Ingénierie. Le compte est créé par l'administrateur : il n'y a pas d'inscription ici.",
    inscription: false,
  },
} as const;
export type NomProfil = keyof typeof PROFILS;
export const estProfil = (v: unknown): v is NomProfil => typeof v === "string" && v in PROFILS;
/** Profil lu dans l'adresse. Une valeur inconnue revient au choix, pas à un accès. */
export const profilDemande = (v: unknown): NomProfil | null => (estProfil(v) ? v : null);
