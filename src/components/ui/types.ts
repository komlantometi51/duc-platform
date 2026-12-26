export type Option = { valeur: string; libelle: string };
export type Valeurs = Record<string, unknown>;
export type Champ = {
  nom: string; label: string;
  type: "texte" | "zone" | "nombre" | "montant" | "date" | "mois" | "liste" | "cases" | "oui" | "email" | "tel" | "photos" | "position";
  requis?: boolean; aide?: string; options?: Option[]; vide?: string; defaut?: unknown; max?: number; lignes?: number; large?: boolean; auto?: string; suggestions?: readonly string[];
  /** Le champ n'apparaît que si la liste `champ` a l'une de ces valeurs. */
  si?: { champ: string; valeurs: string[] };
  /** Photos : espace de stockage et dossier d'arrivée. */
  espace?: "vitrine" | "photos-chantier"; dossier?: string;
};
