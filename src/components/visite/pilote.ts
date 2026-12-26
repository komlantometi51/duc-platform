import type * as THREE from "three";
import { DEPART, type CodePiece, type Rect, type Regard } from "@/lib/visite/plan";

export type Mode = "maquette" | "marche" | "plan";
/** État de la visite modifié à chaque image, hors de React pour rester fluide. L'interface y dépose ses ordres. */
export type Pilote = {
  regard: Required<Regard>; orbite: { angle: number; hauteur: number; zoom: number }; planZoom: number;
  manette: { x: number; y: number }; touches: Set<string>;
  trajet: { x: number; z: number }[]; arrivee: Regard | null;
  vol: { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number; t: number; duree: number } | null;
  /** Position de départ du prochain vol : au-dehors (« entrer ») ou dans une pièce. */
  obstacles: Rect[]; glisse: boolean; coupe: number;
  etiquettes: Map<CodePiece, HTMLElement>; curseur: SVGGElement | null;
  reveiller: () => void; decoller: (duree: number) => void;
};
export const nouveauPilote = (): Pilote => ({
  regard: { tangage: 0, ...DEPART } as Required<Regard>, orbite: { angle: -0.5, hauteur: 0.98, zoom: 1 }, planZoom: 1, manette: { x: 0, y: 0 }, touches: new Set(), trajet: [], arrivee: null, vol: null,
  obstacles: [], glisse: false, coupe: 0.5, etiquettes: new Map(), curseur: null, reveiller: () => {}, decoller: () => {},
});
