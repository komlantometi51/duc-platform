// La maison témoin, décrite en mètres. x va vers la droite, z vers la rue, y vers le haut.
// Tout le reste (murs en 3D, mini-carte, dimensions, déplacements) est calculé à partir de ce fichier.

export const EPAISSEUR = 0.15, HAUTEUR = 2.8, COUPE = 1.25, YEUX = 1.6;
const E2 = EPAISSEUR / 2;
export type Rect = { x0: number; z0: number; x1: number; z1: number };
export type CodePiece = "salon" | "cuisine" | "chambre" | "douche" | "degagement" | "terrasse";
export type Regard = { x: number; z: number; cap: number; tangage?: number };
export type Piece = Rect & { code: CodePiece; nom: string; texte: string; lampe: [number, number, number]; vue: Regard; dehors?: boolean };

/** Le cap est l'angle du regard : 0 vers le fond de la maison, positif vers la gauche. */
export const PIECES: Piece[] = [
  { code: "salon", nom: "Salon", x0: 0, z0: 3.6, x1: 5.8, z1: 8, lampe: [2.3, 2.35, 5.9], vue: { x: 4.95, z: 7.25, cap: 1.02, tangage: -0.1 }, texte: "La pièce de vie, ouverte sur la cuisine et sur la terrasse par une baie coulissante." },
  { code: "cuisine", nom: "Cuisine", x0: 0, z0: 0, x1: 3.6, z1: 3.6, lampe: [1.9, 2.35, 1.9], vue: { x: 1.15, z: 3.3, cap: -0.4, tangage: -0.12 }, texte: "Plan de travail en ligne sous la fenêtre, coin repas pour deux." },
  { code: "chambre", nom: "Chambre", x0: 5.8, z0: 0, x1: 10, z1: 4.4, lampe: [7.9, 2.35, 2.3], vue: { x: 6.35, z: 3.75, cap: -0.75, tangage: -0.1 }, texte: "Lit double, bureau sous la fenêtre et rangement mural." },
  { code: "douche", nom: "Douche", x0: 3.6, z0: 0, x1: 5.8, z1: 2.2, lampe: [4.7, 2.35, 1.1], vue: { x: 3.95, z: 1.93, cap: -0.72, tangage: -0.24 }, texte: "Cabine de douche, toilettes et lavabo, avec une fenêtre haute pour aérer." },
  { code: "degagement", nom: "Dégagement", x0: 3.6, z0: 2.2, x1: 5.8, z1: 3.6, lampe: [4.7, 2.35, 2.9], vue: { x: 4.75, z: 3.4, cap: 0, tangage: -0.05 }, texte: "Il sépare la partie jour de la chambre et de la douche." },
  { code: "terrasse", nom: "Terrasse", x0: 5.8, z0: 4.4, x1: 10, z1: 8, dehors: true, lampe: [7.9, 2.35, 6.2], vue: { x: 9.3, z: 7.4, cap: 0.95, tangage: -0.08 }, texte: "Terrasse couverte, à l'abri du soleil et de la pluie." },
];
export const piece = (c: CodePiece) => PIECES.find((p) => p.code === c)!;
/** Rectangle libre entre les murs (la terrasse n'a de murs que de deux côtés). */
export function interieur(p: Piece): Rect {
  return p.dehors ? { x0: p.x0 + E2, z0: p.z0 + E2, x1: p.x1, z1: p.z1 } : { x0: p.x0 + E2, z0: p.z0 + E2, x1: p.x1 - E2, z1: p.z1 - E2 };
}
export function dimensions(p: Piece) {
  const r = interieur(p), largeur = r.x1 - r.x0, profondeur = r.z1 - r.z0;
  return { largeur, profondeur, surface: largeur * profondeur };
}
export const SURFACE_HABITABLE = PIECES.filter((p) => !p.dehors).reduce((s, p) => s + dimensions(p).surface, 0);
export const pieceA = (x: number, z: number) => PIECES.find((p) => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1);

// Murs et ouvertures -------------------------------------------------------------------------------------
export type Ouverture = { genre: "porte" | "baie" | "passage" | "fenetre"; de: number; a: number; bas: number; haut: number; porte?: CodePorte };
/** `axe` : direction du mur. Un mur d'axe x est à la profondeur `a` ; un mur d'axe z à l'abscisse `a`. */
export type Mur = { axe: "x" | "z"; a: number; de: number; vers: number; ouvertures: Ouverture[] };
export const CODES_PORTES = ["entree", "chambre", "douche", "baie"] as const;
export type CodePorte = (typeof CODES_PORTES)[number];
export const PORTES: Record<CodePorte, { nom: string }> = { entree: { nom: "Porte d'entrée" }, chambre: { nom: "Porte de la chambre" }, douche: { nom: "Porte de la douche" }, baie: { nom: "Baie de la terrasse" } };
const fenetre = (de: number, a: number, bas = 0.9, haut = 2.15): Ouverture => ({ genre: "fenetre", de, a, bas, haut });
const porte = (code: CodePorte, de: number, a: number, genre: "porte" | "baie" = "porte"): Ouverture => ({ genre, de, a, bas: 0, haut: 2.15, porte: code });
const passage = (de: number, a: number): Ouverture => ({ genre: "passage", de, a, bas: 0, haut: 2.35 });
export const MURS: Mur[] = [
  { axe: "x", a: 0, de: -E2, vers: 10 + E2, ouvertures: [fenetre(1.2, 2.5, 1.1), fenetre(4.45, 5.05, 1.6)] },
  { axe: "z", a: 0, de: -E2, vers: 8 + E2, ouvertures: [fenetre(1.6, 2.8)] },
  { axe: "x", a: 8, de: -E2, vers: 5.8 + E2, ouvertures: [fenetre(0.9, 2.9, 0.6), porte("entree", 4.3, 5.25)] },
  { axe: "z", a: 10, de: -E2, vers: 4.4 + E2, ouvertures: [fenetre(0.9, 2.3)] },
  { axe: "x", a: 4.4, de: 5.8, vers: 10 + E2, ouvertures: [fenetre(6.95, 8.45)] },
  { axe: "z", a: 5.8, de: 0, vers: 8 + E2, ouvertures: [porte("chambre", 2.45, 3.3), porte("baie", 5.2, 7.2, "baie")] },
  { axe: "x", a: 3.6, de: 0, vers: 5.8, ouvertures: [passage(1, 2.8), passage(4.2, 5.3)] },
  { axe: "z", a: 3.6, de: 0, vers: 3.6, ouvertures: [] },
  { axe: "x", a: 2.2, de: 3.6, vers: 5.8, ouvertures: [porte("douche", 4.3, 5.05)] },
];
export const POTEAUX: Rect[] = [{ x0: 9.85, z0: 7.85, x1: 10.1, z1: 8.1 }];
/** Parcelle autour de la maison, fermée par une clôture. */
export const PARCELLE: Rect = { x0: -3.5, z0: -3, x1: 13.5, z1: 13 };
export const DEPART: Regard = { x: 4.78, z: 12.1, cap: 0.12, tangage: 0.02 };

const enRect = (m: Mur, de: number, a: number): Rect => (m.axe === "x" ? { x0: de, x1: a, z0: m.a - E2, z1: m.a + E2 } : { z0: de, z1: a, x0: m.a - E2, x1: m.a + E2 });
/** Parties de mur qui arrêtent une personne : tout, sauf les portes et les passages. */
export const OBSTACLES: Rect[] = [...POTEAUX, ...MURS.flatMap((m) => {
  const libres = m.ouvertures.filter((o) => o.genre !== "fenetre").map((o): [number, number] => (o.genre === "baie" ? [(o.de + o.a) / 2, o.a] : [o.de, o.a])).sort((x, y) => x[0] - y[0]);
  const l: Rect[] = []; let d = m.de;
  for (const [x, y] of libres) { l.push(enRect(m, d, x)); d = y; }
  return [...l, enRect(m, d, m.vers)];
})];
export const RECT_PORTES = Object.fromEntries(MURS.flatMap((m) => m.ouvertures.filter((o) => o.porte).map((o) => [o.porte!, enRect(m, o.genre === "baie" ? (o.de + o.a) / 2 : o.de, o.a)]))) as Record<CodePorte, Rect>;

// Finitions ------------------------------------------------------------------------------------------------
export type Teinte = { code: string; nom: string; couleur: string };
export const TEINTES: Teinte[] = [
  { code: "b", nom: "Blanc cassé", couleur: "#f3efe6" }, { code: "i", nom: "Ivoire", couleur: "#f2e5c2" }, { code: "s", nom: "Sable", couleur: "#dcc7a1" }, { code: "l", nom: "Latérite", couleur: "#b9694a" },
  { code: "v", nom: "Vert palmier", couleur: "#7d9279" }, { code: "g", nom: "Lagune", couleur: "#7f9fae" }, { code: "a", nom: "Ardoise", couleur: "#536574" }, { code: "o", nom: "Or doux", couleur: "#d6b36a" },
];
export const SOLS = [
  { code: "c", nom: "Carrelage clair", couleur: "#e4dfd3" }, { code: "g", nom: "Granito", couleur: "#cfc9bd" }, { code: "p", nom: "Parquet bois", couleur: "#a5714a" },
  { code: "m", nom: "Carreaux de ciment", couleur: "#8fa0a8" }, { code: "b", nom: "Béton ciré", couleur: "#a3a5a3" },
] as const;
export type CodeSol = (typeof SOLS)[number]["code"];
export const teinte = (c: string) => TEINTES.find((t) => t.code === c) ?? TEINTES[0];
export const sol = (c: string) => SOLS.find((t) => t.code === c) ?? SOLS[0];

// Meubles --------------------------------------------------------------------------------------------------
/** Largeur, hauteur et profondeur des modèles du fichier meubles.glb, avant agrandissement. */
export const MODELES = {
  bathroomMirror: [0.3, 0.43, 0.14], bathroomSink: [0.34, 0.56, 0.29], bedDouble: [0.96, 0.38, 1.13], bookcaseClosedWide: [0.8, 0.79, 0.25], books: [0.15, 0.1, 0.09],
  cabinetBedDrawerTable: [0.27, 0.26, 0.22], cabinetTelevisionDoors: [0.8, 0.31, 0.26], chairModernCushion: [0.2, 0.46, 0.2], desk: [0.73, 0.38, 0.39], hoodModern: [0.43, 0.4, 0.28],
  kitchenCabinet: [0.43, 0.45, 0.45], kitchenCoffeeMachine: [0.19, 0.18, 0.24], kitchenFridgeBuiltIn: [0.43, 0.87, 0.45], kitchenSink: [0.43, 0.49, 0.45], kitchenStove: [0.43, 0.45, 0.45],
  lampRoundFloor: [0.15, 0.86, 0.18], lampSquareTable: [0.12, 0.29, 0.12], loungeChairRelax: [0.49, 0.63, 0.67], loungeSofa: [0.98, 0.46, 0.41], pottedPlant: [0.21, 0.65, 0.24],
  rugRectangle: [1.57, 0.01, 0.92], rugRound: [0.92, 0.01, 0.92], shower: [0.56, 1.09, 0.58], tableCoffee: [0.66, 0.23, 0.4], tableRound: [0.69, 0.37, 0.8], televisionModern: [0.68, 0.45, 0.13], toilet: [0.31, 0.45, 0.48],
} as const;
export type Modele = keyof typeof MODELES;
export type Meuble = {
  id: string; modele: Modele; piece: CodePiece; nom: string; texte: string; x: number; z: number; /** Quarts de tour ; 0 regarde la rue. */ tour: number; echelle: number;
  y?: number; /** Relié aux murs ou à l'eau : ne se déplace pas. */ fixe?: boolean; /** Tapis : on marche dessus. */ plat?: boolean; /** Posé sur un autre meuble et déplacé avec lui. */ sur?: string; tissu?: string;
};
const F = "Fixe : il dépend des arrivées d'eau, de gaz ou d'électricité.";
export const MEUBLES: Meuble[] = [
  { id: "canape", modele: "loungeSofa", piece: "salon", nom: "Canapé", texte: "Deux à trois places, face à la télévision.", x: 3.4, z: 5.9, tour: 3, echelle: 2.1, tissu: "#6f8290" },
  { id: "tapis", modele: "rugRectangle", piece: "salon", nom: "Tapis", texte: "Il délimite le coin salon.", x: 1.95, z: 5.9, tour: 1, echelle: 1.75, plat: true, tissu: "#d8c08a" },
  { id: "tablebasse", modele: "tableCoffee", piece: "salon", nom: "Table basse", texte: "Table basse en bois.", x: 1.95, z: 5.9, tour: 1, echelle: 1.75 },
  { id: "fauteuil", modele: "loungeChairRelax", piece: "salon", nom: "Fauteuil", texte: "Fauteuil inclinable, près de la fenêtre.", x: 1.95, z: 7.25, tour: 2, echelle: 1.65, tissu: "#c39a58" },
  { id: "meubletele", modele: "cabinetTelevisionDoors", piece: "salon", nom: "Meuble de télévision", texte: "Rangement bas à deux portes.", x: 0.36, z: 5.9, tour: 1, echelle: 2 },
  { id: "tele", modele: "televisionModern", piece: "salon", nom: "Télévision", texte: "Écran posé sur le meuble bas.", x: 0.36, z: 5.9, tour: 1, echelle: 1.7, y: 0.62, sur: "meubletele" },
  { id: "lampadaire", modele: "lampRoundFloor", piece: "salon", nom: "Lampadaire", texte: "Il s'allume avec la lumière du salon.", x: 0.4, z: 7.5, tour: 0, echelle: 1.9 },
  { id: "plante", modele: "pottedPlant", piece: "salon", nom: "Plante", texte: "Plante d'intérieur en pot.", x: 0.45, z: 4.15, tour: 0, echelle: 1.7 },
  { id: "refrigerateur", modele: "kitchenFridgeBuiltIn", piece: "cuisine", nom: "Réfrigérateur encastré", texte: `Colonne avec congélateur en haut. ${F}`, x: 0.51, z: 0.54, tour: 0, echelle: 2, fixe: true },
  { id: "meublebas", modele: "kitchenCabinet", piece: "cuisine", nom: "Meuble bas", texte: "Plan de travail et rangement. Fixe : il est scellé au plan de travail.", x: 1.37, z: 0.54, tour: 0, echelle: 2, fixe: true },
  { id: "evier", modele: "kitchenSink", piece: "cuisine", nom: "Évier", texte: `Évier en inox sous la fenêtre. ${F}`, x: 2.23, z: 0.54, tour: 0, echelle: 2, fixe: true },
  { id: "cuisiniere", modele: "kitchenStove", piece: "cuisine", nom: "Cuisinière", texte: `Quatre feux et un four. ${F}`, x: 3.09, z: 0.54, tour: 0, echelle: 2, fixe: true },
  { id: "hotte", modele: "hoodModern", piece: "cuisine", nom: "Hotte", texte: "Elle évacue la vapeur et les odeurs. Fixe : elle est reliée à une sortie d'air.", x: 3.09, z: 0.36, tour: 0, echelle: 2, y: 1.62, fixe: true },
  { id: "cafetiere", modele: "kitchenCoffeeMachine", piece: "cuisine", nom: "Cafetière", texte: "Posée sur le plan de travail.", x: 1.2, z: 0.5, tour: 0, echelle: 1.5, y: 0.88, fixe: true },
  { id: "tableronde", modele: "tableRound", piece: "cuisine", nom: "Table de repas", texte: "Table ronde pour deux personnes.", x: 2.42, z: 2.35, tour: 0, echelle: 1.35 },
  { id: "chaise1", modele: "chairModernCushion", piece: "cuisine", nom: "Chaise", texte: "Chaise avec coussin.", x: 1.68, z: 2.35, tour: 1, echelle: 1.95, tissu: "#d6b36a" },
  { id: "chaise2", modele: "chairModernCushion", piece: "cuisine", nom: "Chaise", texte: "Chaise avec coussin.", x: 3.16, z: 2.35, tour: 3, echelle: 1.95, tissu: "#d6b36a" },
  { id: "lit", modele: "bedDouble", piece: "chambre", nom: "Lit double", texte: "Lit pour deux personnes, tête contre le mur du fond.", x: 8.1, z: 1.25, tour: 0, echelle: 1.95, tissu: "#6f8290" },
  { id: "chevet1", modele: "cabinetBedDrawerTable", piece: "chambre", nom: "Table de chevet", texte: "Un tiroir et une lampe.", x: 6.85, z: 0.33, tour: 0, echelle: 1.9 },
  { id: "chevet2", modele: "cabinetBedDrawerTable", piece: "chambre", nom: "Table de chevet", texte: "Un tiroir et une lampe.", x: 9.35, z: 0.33, tour: 0, echelle: 1.9 },
  { id: "lampe1", modele: "lampSquareTable", piece: "chambre", nom: "Lampe de chevet", texte: "Elle s'allume avec la lumière de la chambre.", x: 6.85, z: 0.33, tour: 0, echelle: 1.5, y: 0.49, sur: "chevet1" },
  { id: "lampe2", modele: "lampSquareTable", piece: "chambre", nom: "Lampe de chevet", texte: "Elle s'allume avec la lumière de la chambre.", x: 9.35, z: 0.33, tour: 0, echelle: 1.5, y: 0.49, sur: "chevet2" },
  { id: "tapisrond", modele: "rugRound", piece: "chambre", nom: "Tapis rond", texte: "Au pied du lit.", x: 8.1, z: 2.85, tour: 0, echelle: 1.7, plat: true, tissu: "#d8c08a" },
  { id: "bureau", modele: "desk", piece: "chambre", nom: "Bureau", texte: "Sous la fenêtre qui donne sur la terrasse.", x: 7.7, z: 3.94, tour: 2, echelle: 1.8 },
  { id: "chaisebureau", modele: "chairModernCushion", piece: "chambre", nom: "Chaise de bureau", texte: "Chaise avec coussin.", x: 7.7, z: 3.3, tour: 0, echelle: 1.95, tissu: "#6f8290" },
  { id: "bibliotheque", modele: "bookcaseClosedWide", piece: "chambre", nom: "Étagère", texte: "Rangement ouvert à trois niveaux.", x: 9.67, z: 3.45, tour: 3, echelle: 1.95 },
  { id: "livres", modele: "books", piece: "chambre", nom: "Livres", texte: "Sur l'étagère.", x: 9.62, z: 3.2, tour: 3, echelle: 2, y: 1.54, sur: "bibliotheque" },
  { id: "cabine", modele: "shower", piece: "douche", nom: "Cabine de douche", texte: `Cabine vitrée d'environ 1,10 m de côté. ${F}`, x: 4.25, z: 0.67, tour: 0, echelle: 1.95, fixe: true },
  { id: "toilettes", modele: "toilet", piece: "douche", nom: "Toilettes", texte: `Cuvette avec réservoir. ${F}`, x: 5.37, z: 0.52, tour: 0, echelle: 1.75, fixe: true },
  { id: "lavabo", modele: "bathroomSink", piece: "douche", nom: "Lavabo", texte: `Lavabo sur colonne. ${F}`, x: 5.47, z: 1.6, tour: 3, echelle: 1.6, fixe: true },
  { id: "miroir", modele: "bathroomMirror", piece: "douche", nom: "Miroir", texte: "Au-dessus du lavabo, avec une tablette.", x: 5.62, z: 1.6, tour: 3, echelle: 1.6, y: 1.2, fixe: true },
  { id: "plantecouloir", modele: "pottedPlant", piece: "degagement", nom: "Plante", texte: "Plante d'intérieur en pot.", x: 3.95, z: 2.55, tour: 1, echelle: 1.4 },
  { id: "transat1", modele: "loungeChairRelax", piece: "terrasse", nom: "Fauteuil de terrasse", texte: "Pour profiter de l'ombre.", x: 8.9, z: 5.4, tour: 3, echelle: 1.65, tissu: "#e9dfc6" },
  { id: "tableterrasse", modele: "tableCoffee", piece: "terrasse", nom: "Table de terrasse", texte: "Petite table basse.", x: 7.7, z: 5.4, tour: 1, echelle: 1.4 },
  { id: "planteterrasse", modele: "pottedPlant", piece: "terrasse", nom: "Plante", texte: "Plante en pot.", x: 9.5, z: 7.3, tour: 2, echelle: 2.1 },
];
export const meuble = (id: string) => MEUBLES.find((m) => m.id === id)!;

// Choix du visiteur ------------------------------------------------------------------------------------------
export type Place = { x: number; z: number; tour: number };
export type Finitions = { murs: Record<string, string>; sols: Record<string, string>; facade: string };
export type Choix = Finitions & { /** Seulement les meubles déplacés. */ places: Record<string, Place> };
export const INTERIEURES = PIECES.filter((p) => !p.dehors).map((p) => p.code);
const partout = (v: string) => Object.fromEntries(PIECES.map((p) => [p.code, v]));
const fin = (facade: string, mur: string, murs: Record<string, string>, solTous: string, sols: Record<string, string>): Finitions => ({ facade, murs: { ...partout(mur), ...murs }, sols: { ...partout(solTous), ...sols } });
export const AMBIANCES: { code: string; nom: string; texte: string; fin: Finitions }[] = [
  { code: "claire", nom: "Claire", texte: "Murs blanc cassé, carrelage clair, chambre lagune.", fin: fin("i", "b", { chambre: "g", cuisine: "i" }, "c", { douche: "m", terrasse: "g" }) },
  { code: "terre", nom: "Terre", texte: "Sable et latérite, parquet dans les pièces de vie.", fin: fin("s", "s", { salon: "i", cuisine: "l", douche: "b" }, "p", { cuisine: "g", douche: "g", terrasse: "b" }) },
  { code: "jardin", nom: "Jardin", texte: "Vert palmier, granito et carreaux de ciment.", fin: fin("b", "b", { salon: "v", chambre: "v", cuisine: "b" }, "g", { cuisine: "m", douche: "m", terrasse: "c" }) },
];
export const CHOIX_DEPART: Choix = { ...AMBIANCES[0].fin, places: {} };
export const place = (m: Meuble, places: Choix["places"]): Place => {
  if (!m.sur) return places[m.id] ?? { x: m.x, z: m.z, tour: m.tour };
  // Un objet posé suit son support, rotation comprise.
  const s = meuble(m.sur), p = place(s, places), q = ((p.tour - s.tour) % 4 + 4) % 4; let dx = m.x - s.x, dz = m.z - s.z;
  for (let i = 0; i < q; i++) [dx, dz] = [dz, -dx];
  return { x: p.x + dx, z: p.z + dz, tour: (m.tour + q) % 4 };
};
export function emprise(m: Meuble, p: Place): Rect {
  const [l, , d] = MODELES[m.modele], [a, b] = p.tour % 2 ? [d, l] : [l, d], x = a * m.echelle / 2, z = b * m.echelle / 2;
  return { x0: p.x - x, x1: p.x + x, z0: p.z - z, z1: p.z + z };
}
const touche = (a: Rect, b: Rect, marge = 0) => a.x0 < b.x1 + marge && a.x1 > b.x0 - marge && a.z0 < b.z1 + marge && a.z1 > b.z0 - marge;
/** Place demandée, ramenée dans la pièce. `null` si un autre meuble l'occupe déjà. */
export function poser(m: Meuble, voulu: Place, places: Choix["places"]): Place | null {
  const r = interieur(piece(m.piece)), e = emprise(m, voulu), dx = Math.max(r.x0 - e.x0, 0) + Math.min(r.x1 - e.x1, 0), dz = Math.max(r.z0 - e.z0, 0) + Math.min(r.z1 - e.z1, 0);
  const p = { x: Math.round((voulu.x + dx) * 100) / 100, z: Math.round((voulu.z + dz) * 100) / 100, tour: ((voulu.tour % 4) + 4) % 4 };
  if (m.plat) return p;
  const f = emprise(m, p);
  return MEUBLES.some((o) => o.id !== m.id && !o.plat && !o.sur && o.piece === m.piece && !(o.y && o.y > 0.5) && touche(f, emprise(o, place(o, places)), -0.02)) ? null : p;
}
/** Code court des choix, pour l'enregistrer avec une demande ou le partager dans une adresse. */
export function coder(c: Choix): string {
  const l = Object.entries(c.places).filter(([id]) => MEUBLES.some((m) => m.id === id)).map(([id, p]) => `${id}_${Math.round(p.x * 100)}_${Math.round(p.z * 100)}_${p.tour}`);
  return ["1", PIECES.map((p) => c.murs[p.code]).join(""), PIECES.map((p) => c.sols[p.code]).join(""), c.facade, ...l].join("-");
}
/** Relit un code. Tout ce qui est inconnu est ignoré : l'adresse vient de l'extérieur. */
export function decoder(code: string | null | undefined): Choix | null {
  const [version, murs, sols, facade, ...l] = (code ?? "").slice(0, 1500).split("-");
  if (version !== "1" || murs?.length !== PIECES.length || sols?.length !== PIECES.length || !facade) return null;
  const c: Choix = { facade: teinte(facade).code, murs: Object.fromEntries(PIECES.map((p, i) => [p.code, teinte(murs[i]).code])), sols: Object.fromEntries(PIECES.map((p, i) => [p.code, sol(sols[i]).code])), places: {} };
  for (const t of l) {
    const m = t.match(/^([a-z0-9]+)_(\d{1,4})_(\d{1,4})_([0-3])$/), o = m && MEUBLES.find((x) => x.id === m[1] && !x.fixe && !x.sur);
    if (!m || !o) continue;
    const p = poser(o, { x: +m[2] / 100, z: +m[3] / 100, tour: +m[4] }, c.places);
    if (p) c.places[o.id] = p;
  }
  return c;
}
/** Choix en clair, pour le formulaire et pour l'équipe. */
export function resumer(c: Choix): { titre: string; valeur: string }[] {
  return [
    { titre: "Façade", valeur: teinte(c.facade).nom },
    ...INTERIEURES.map((k) => ({ titre: piece(k).nom, valeur: `murs ${teinte(c.murs[k]).nom.toLowerCase()}, sol ${sol(c.sols[k]).nom.toLowerCase()}` })),
    { titre: "Terrasse", valeur: `sol ${sol(c.sols.terrasse).nom.toLowerCase()}` },
    ...(Object.keys(c.places).length ? [{ titre: "Meubles déplacés", valeur: Object.keys(c.places).map((id) => meuble(id).nom.toLowerCase()).join(", ") }] : []),
  ];
}

// Déplacements -------------------------------------------------------------------------------------------------
export const RAYON = 0.2;
const libre = (x: number, z: number, l: Rect[], r = RAYON) => !l.some((o) => x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r);
export const obstaclesMeubles = (places: Choix["places"]): Rect[] => MEUBLES.filter((m) => !m.plat && !m.sur && !(m.y && m.y > 0.5)).map((m) => emprise(m, place(m, places)));
const dansParcelle = (x: number, z: number) => x > PARCELLE.x0 + 0.5 && x < PARCELLE.x1 - 0.5 && z > PARCELLE.z0 + 0.5 && z < PARCELLE.z1 - 0.5;
/** Avance en glissant le long des murs et des meubles. */
export function avancer(x: number, z: number, dx: number, dz: number, l: Rect[]): { x: number; z: number } {
  // Déjà dans un obstacle (meuble posé sur le visiteur) : on le laisse sortir.
  if (!libre(x, z, l)) return { x: x + dx, z: z + dz };
  const ok = (a: number, b: number) => dansParcelle(a, b) && libre(a, b, l);
  return ok(x + dx, z + dz) ? { x: x + dx, z: z + dz } : ok(x + dx, z) ? { x: x + dx, z } : ok(x, z + dz) ? { x, z: z + dz } : { x, z };
}
const PAS = 0.1, NX = Math.round((PARCELLE.x1 - PARCELLE.x0) / PAS), NZ = Math.round((PARCELLE.z1 - PARCELLE.z0) / PAS);
const droit = (a: { x: number; z: number }, b: { x: number; z: number }, l: Rect[]) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05); for (let i = 1; i < n; i++) if (!libre(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, l)) return false; return true; };
/** Chemin à pied d'un point à un autre, en passant par les portes. Liste vide si la zone est inaccessible. */
export function chemin(de: { x: number; z: number }, vers: { x: number; z: number }, l: Rect[]): { x: number; z: number }[] {
  const pos = (i: number) => ({ x: PARCELLE.x0 + (i % NX + 0.5) * PAS, z: PARCELLE.z0 + (Math.floor(i / NX) + 0.5) * PAS });
  const bloque = new Uint8Array(NX * NZ); for (let i = 0; i < bloque.length; i++) { const p = pos(i); if (!dansParcelle(p.x, p.z) || !libre(p.x, p.z, l)) bloque[i] = 1; }
  const proche = (p: { x: number; z: number }, max: number) => { let m = -1, d = max; for (let i = 0; i < bloque.length; i++) { if (bloque[i]) continue; const q = pos(i), e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; m = i; } } return m; };
  const a = proche(de, 2), b = proche(vers, 0.9); if (a < 0 || b < 0) return [];
  const cout = new Float32Array(bloque.length).fill(Infinity), avant = new Int32Array(bloque.length).fill(-1); cout[b] = 0;
  // Parcours par tranches de coût, depuis l'arrivée.
  const seaux: number[][] = [[b]];
  for (let k = 0; k < seaux.length && cout[a] === Infinity; k++) for (const i of seaux[k] ?? []) {
    if (Math.round(cout[i] * 2) < k) continue;
    const x = i % NX, z = Math.floor(i / NX);
    for (let ex = -1; ex <= 1; ex++) for (let ez = -1; ez <= 1; ez++) {
      const nx = x + ex, nz = z + ez, j = nz * NX + nx; if ((!ex && !ez) || nx < 0 || nz < 0 || nx >= NX || nz >= NZ || bloque[j]) continue;
      if (ex && ez && (bloque[z * NX + nx] || bloque[nz * NX + x])) continue;
      const c = cout[i] + (ex && ez ? 1.4 : 1); if (c < cout[j]) { cout[j] = c; avant[j] = i; (seaux[Math.round(c * 2)] ??= []).push(j); }
    }
  }
  if (cout[a] === Infinity) return [];
  const brut = [de]; for (let i = a; i !== -1; i = avant[i]) brut.push(pos(i));
  // On garde seulement les changements de direction.
  const r: { x: number; z: number }[] = []; let i = 0;
  while (i < brut.length - 1) { let j = brut.length - 1; while (j > i + 1 && !droit(brut[i], brut[j], l)) j--; r.push(brut[j]); i = j; }
  return r;
}
