/** Images d'illustration. Photos : Unsplash (licence libre, usage commercial permis). Maquettes : créées en 3D pour le site. */
export type Illustration = { src: string; alt: string; genre: "chantier" | "ouvrage" | "maquette" };
const i = (genre: Illustration["genre"], nom: string, alt: string): Illustration => ({ genre, src: `/images/illustrations/${nom}.webp`, alt });
export const GENRES = {
  chantier: { titre: "Chantiers en cours", texte: "Fondations, ferraillage, coulage, élévation." },
  ouvrage: { titre: "Ouvrages terminés", texte: "Villas et maisons prêtes à habiter." },
  maquette: { titre: "Maquettes et chantiers virtuels", texte: "Le projet vu en volume, avant les travaux." },
} as const;
export const ILLUSTRATIONS: Illustration[] = [
  i("chantier", "ferraillage", "Ouvriers casqués montant le ferraillage de poteaux"),
  i("ouvrage", "villa-terrasse", "Villa contemporaine à deux niveaux avec piscine"),
  i("maquette", "maquette-villa", "Maquette 3D d'une villa à toit double pente, avec bassin et jardin"),
  i("chantier", "coulage", "Équipe de chantier devant une grande dalle en préparation"),
  i("ouvrage", "villa-piscine", "Villa blanche terminée, vue depuis la piscine"),
  i("maquette", "maquette-chantier", "Chantier virtuel en 3D : structure en béton, échafaudage et grue"),
  i("chantier", "grues", "Grues au sommet d'un immeuble en construction"),
  i("ouvrage", "villa-soir", "Maison contemporaine éclairée à la tombée du jour"),
  i("maquette", "maquette-immeuble", "Maquette 3D d'un immeuble de quatre étages"),
  i("chantier", "dalle", "Deux ouvriers préparant une dalle, vus d'en haut"),
  i("ouvrage", "villa-blanche", "Maison blanche aux volumes simples"),
];
