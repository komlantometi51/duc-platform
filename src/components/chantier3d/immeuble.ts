// Immeuble de démonstration : 4 travées de 4,50 m, 2 de 6 m, un rez-de-chaussée et 4 étages. Mesures en mètres.
import type { Piece } from "./lots";

export const TRAVEES = [-9, -4.5, 0, 4.5, 9], FILES = [-6, 0, 6], ETAGES = 5, BALCON = 1.6, DALLE = 0.28;
export const sol = (n: number) => (n === 0 ? 0 : 3.8 + (n - 1) * 3.2);
export const TOIT = sol(ETAGES);
/** Heures du chantier, en « écrans » de défilement. */
export const H = { volume: 0.25, structure: 1.3, niveau: 0.33, murs: 3.0, claustras: 3.2, fin: 4.75 };
const C = { beton: "#b4afa5", ivoire: "#f4ead4", blanc: "#f8f5ee", bois: "#6b4a30", brun: "#3d3024", ardoise: "#536574", or: "#d6b36a", acier: "#8e4f33", metal: "#8d979f", terre: "#b98a63" };
const debutNiveau = (n: number) => H.structure + n * H.niveau;
/** Le même tirage sert au calque des fenêtres et aux reflets sur les balcons : une fenêtre allumée éclaire son balcon. */
export const graine = (t: number, n: number) => (t * 0.37 + n * 0.61 + 0.13) % 1;
let g = 11; const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

// Façade principale, étage par étage. La travée 2 est la cage d'escalier.
type Baie = "ouvert" | "claustra" | "volets";
const FACADE: Baie[][] = [[], ["ouvert", "volets", "ouvert", "claustra"], ["claustra", "ouvert", "ouvert", "ouvert"], ["volets", "ouvert", "ouvert", "claustra"], ["ouvert", "claustra", "ouvert", "volets"]];

/** Vitrage : place, taille, orientation, tirage. */
export type Vitre = { p: [number, number, number]; l: number; h: number; tour: number; graine: number; debut: number; genre: 0 | 1 };

export function structure() {
  const cubes: Piece[] = [];
  const ajouter = (x: Piece) => cubes.push(x);
  // Fouille et semelles.
  for (const x of TRAVEES) for (const z of FILES) ajouter({ p: [x, 0, z], d: [1.3, 0.14, 1.3], couleur: C.beton, arrivee: [H.structure - 0.2 + hasard() * 0.12, 0.12] });
  for (let n = 0; n < ETAGES; n++) {
    const y = sol(n), h = sol(n + 1) - y, t = debutNiveau(n);
    for (const x of TRAVEES) for (const z of FILES) {
      const retard = (x + 9) / 18 * 0.08 + hasard() * 0.03;
      ajouter({ p: [x, y, z], d: [0.34, h - DALLE, 0.34], couleur: C.ivoire, arrivee: [t + retard, 0.14] });
      // Aciers en attente au-dessus de chaque poteau, jusqu'au niveau suivant.
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ajouter({ p: [x + a * 0.11, y + h, z + b * 0.11], d: [0.035, 0.95, 0.035], couleur: C.acier, brut: false, arrivee: [t + 0.15 + retard, 0.08, n === ETAGES - 1 ? H.murs - 0.1 : t + H.niveau + 0.08] });
    }
    // La dalle est coulée d'un bout à l'autre, sur ses étais.
    ajouter({ p: [0, y + h - DALLE, BALCON / 2], d: [19, DALLE, 12.6 + BALCON], couleur: C.blanc, arrivee: [t + 0.13, 0.2], mode: "coule" });
    for (let x = -8; x <= 8; x += 2) for (const z of [-4, -2, 2, 4, 6.8]) if (Math.abs(x) % 4.5 > 0.3) ajouter({ p: [x, y, z], d: [0.07, h - DALLE, 0.07], couleur: C.or, brut: false, arrivee: [t + 0.08, 0.06, t + H.niveau * 2.1] });
    for (const x of TRAVEES) ajouter({ p: [x, y + h - DALLE - 0.3, 0], d: [0.3, 0.3, 12], couleur: C.ivoire, arrivee: [t + 0.13, 0.1] });
  }
  return cubes;
}

export function facades() {
  const cubes: Piece[] = [], blocs: Piece[] = [], vitres: Vitre[] = [];
  const quand = (n: number, k = 0) => H.murs + n * 0.1 + k * 0.05 + hasard() * 0.05;
  const boite = (p: Piece["p"], d: Piece["d"], couleur: string, debut: number, plus: Partial<Piece> = {}) => cubes.push({ p, d, couleur, arrivee: [debut, 0.22], ...plus });
  /** Un pan de claustras posé bloc par bloc, de bas en haut. */
  const pan = (x0: number, y0: number, z: number, cols: number, rangs: number, l: number, h: number, debut: number, duree: number) => {
    for (let r = 0; r < rangs; r++) for (let c = 0; c < cols; c++) blocs.push({ p: [x0 + (c + 0.5) * l, y0 + r * h, z], d: [l, h, 0.16], couleur: C.blanc, brut: false, mode: "tombe", chute: 5 + hasard() * 3, arrivee: [debut + (r / rangs) * duree + (c / cols) * 0.05 + hasard() * 0.02, 0.2] });
  };
  const mur = (cote: "x+" | "x-" | "z-", a: number, b: number, n: number, trou?: { c: number; l: number; bas: number; h: number }) => {
    const y = sol(n), h = sol(n + 1) - y - DALLE, t = quand(n, cote === "x+" ? 1 : 2), e = 0.22;
    const poser = (u0: number, u1: number, y0: number, y1: number) => {
      if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return; const m = (u0 + u1) / 2, l = u1 - u0;
      if (cote === "z-") boite([m, y + y0, -6.1], [l, y1 - y0, e], C.ivoire, t); else boite([cote === "x+" ? 9.1 : -9.1, y + y0, m], [e, y1 - y0, l], C.ivoire, t);
    };
    if (!trou) { poser(a, b, 0, h); return; }
    const g0 = trou.c - trou.l / 2, d0 = trou.c + trou.l / 2, haut = trou.bas + trou.h;
    poser(a, g0, 0, h); poser(d0, b, 0, h); poser(g0, d0, 0, trou.bas); poser(g0, d0, haut, h);
    // Encadrement saillant : il fait de l'ombre à la fenêtre.
    const s = cote === "x-" ? -1 : 1, f = 0.5, tt = t + 0.25;
    if (cote !== "z-") {
      const x = s * 9.32; for (const u of [g0 - 0.05, d0 + 0.05]) boite([x, y + trou.bas - 0.1, u], [f, trou.h + 0.2, 0.1], C.blanc, tt); for (const v of [trou.bas - 0.1, haut]) boite([x, y + v, trou.c], [f, 0.1, trou.l + 0.2], C.blanc, tt);
      vitres.push({ p: [s * 9.06, y + trou.bas, trou.c], l: trou.l, h: trou.h, tour: s * Math.PI / 2, graine: graine(cote === "x+" ? 3 : 0, n) * 0.6 + 0.4 * hasard(), debut: tt, genre: 0 });
    } else vitres.push({ p: [trou.c, y + trou.bas, -6.06], l: trou.l, h: trou.h, tour: Math.PI, graine: hasard(), debut: tt, genre: 0 });
  };

  for (let n = 0; n < ETAGES; n++) {
    const y = sol(n), h = sol(n + 1) - y - DALLE;
    for (const c of ["x+", "x-"] as const) {
      if (n === 0) { mur(c, -6, 0, n, { c: -3, l: 1.4, bas: 1.4, h: 1.2 }); mur(c, 0, 6, n, { c: 3.4, l: 3.4, bas: 0.5, h: 2.6 }); }
      else { const d = n % 2 ? 0.5 : -0.5; mur(c, -6, 0, n, { c: -3 + d, l: 1.5, bas: 0.9, h: 1.6 }); mur(c, 0, 6, n, { c: 3 - d * 1.4, l: 2.3, bas: 0.35, h: 2.25 }); }
    }
    for (let t = 0; t < 4; t++) mur("z-", TRAVEES[t], TRAVEES[t + 1], n, { c: TRAVEES[t] + 2.25, l: n ? 1.4 : 1, bas: 1, h: 1.4 });
    for (let t = 0; t < 4; t++) {
      if (t === 2) continue; const x0 = TRAVEES[t] + 0.17, l = 4.16, cx = x0 + l / 2, d = quand(n) + 0.2;
      vitres.push({ p: [cx, y + 0.04, 6], l, h: h - 0.04, tour: 0, graine: graine(t, n), debut: d, genre: 0 });
      if (!n) continue;
      // Séparations entre balcons, puis garde-corps, claustras ou volets.
      if (t !== 1) boite([t === 0 ? -4.5 : 9.35, y, 6.85], [0.16, h, 1.5], C.ivoire, d); if (t === 0) boite([-9.35, y, 6.85], [0.16, h, 1.5], C.ivoire, d);
      const genre = FACADE[n][t], z = 7.48;
      if (genre === "claustra") { pan(x0 + 0.06, y, z, 8, 6, 0.51, h / 6, H.claustras + n * 0.1, 0.5); continue; }
      for (const v of [0.3, 0.55, 0.8, 1.05]) boite([cx, y + v, z], [4.3, v > 1 ? 0.07 : 0.03, v > 1 ? 0.09 : 0.03], v > 1 ? C.or : C.metal, d + 0.35, { mode: "coule", brut: false });
      for (let k = 0; k <= 4; k++) boite([x0 + k * l / 4, y, z], [0.04, 1.05, 0.04], C.metal, d + 0.3, { brut: false });
      if (genre === "volets") for (const [dep, larg] of [[0, 1.25], [2.5, 1.25]]) {
        for (let k = 0; k < 9; k++) boite([x0 + dep + 0.1 + k * (larg - 0.1) / 8, y + 0.05, z - 0.2], [0.05, h - 0.1, 0.13], C.bois, d + 0.45 + k * 0.012, { brut: false });
        for (const v of [0.05, h - 0.13]) boite([x0 + dep + 0.1 + (larg - 0.1) / 2, y + v, z - 0.2], [larg, 0.08, 0.15], C.brun, d + 0.45, { brut: false });
      }
    }
  }
  // Cage d'escalier : une lanterne de claustras sur toute la hauteur, plus haute que le toit.
  const haut = TOIT + 2.7, rangs = 30, y0 = 3.0;
  pan(0.21, y0, 7.72, 8, rangs, 0.51, (haut - y0) / rangs, H.claustras + 0.1, 0.65);
  for (const x of [0.06, 4.44]) boite([x, 0, 7.0], [0.3, haut + 0.12, 2.0], C.ivoire, H.murs + 0.1, { arrivee: [H.murs + 0.1, 0.5] });
  boite([2.25, haut, 5.2], [4.7, 0.2, 5.7], C.blanc, H.murs + 0.7); boite([2.25, TOIT, 2.4], [4.6, 2.7, 0.22], C.ivoire, H.murs + 0.55);
  for (const x of [0.06, 4.44]) boite([x, TOIT, 4.2], [0.22, 2.7, 3.7], C.ivoire, H.murs + 0.55);
  boite([2.25, 2.84, 7.7], [4.7, 0.2, 1.8], C.brun, H.murs + 0.5, { brut: false });
  vitres.push({ p: [2.25, 0.05, 6.4], l: 4.1, h: 2.75, tour: 0, graine: 0.05, debut: H.murs + 0.5, genre: 0 }, { p: [2.25, 3.04, 6.1], l: 4.1, h: haut - 3.1, tour: 0, graine: 0.02, debut: H.murs + 0.4, genre: 1 });
  // Volées d'escalier, visibles en ombre derrière les claustras.
  for (let n = 1; n < ETAGES; n++) for (const [k, s] of [[0, 1], [1, -1]] as const) boite([2.25, sol(n) + k * 1.6 + 0.75, 6.7 - k * 0.3], [3.9, 0.16, 0.5], C.ivoire, H.murs + 0.45, { pente: s * 0.38, brut: false });
  // Toit-terrasse : garde-corps, pergola, panneaux solaires.
  const r = quand(3) + 0.1;
  boite([0, TOIT, 7.55], [19, 0.95, 0.16], C.ivoire, r); boite([0, TOIT, -6.2], [19, 0.95, 0.16], C.ivoire, r); for (const x of [-9.42, 9.42]) boite([x, TOIT, 0.68], [0.16, 0.95, 13.9], C.ivoire, r);
  for (const x of [-8.6, -4.7, -0.8]) for (const z of [1.2, 6.6]) boite([x, TOIT, z], [0.16, 2.5, 0.16], C.brun, r + 0.2, { brut: false });
  for (const z of [1.2, 6.6]) boite([-4.7, TOIT + 2.5, z], [8.6, 0.2, 0.14], C.brun, r + 0.32, { mode: "coule", brut: false });
  for (let k = 0; k < 17; k++) boite([-8.7 + k * 0.5, TOIT + 2.7, 3.9], [0.08, 0.16, 6.3], C.bois, r + 0.36 + k * 0.012, { mode: "tombe", chute: 4, brut: false });
  for (let k = 0; k < 6; k++) boite([5.3 + (k % 3) * 1.25, TOIT + 0.55, k < 3 ? -1 : -4], [1.15, 0.06, 2.1], "#1d2b45", r + 0.4 + k * 0.03, { mode: "tombe", chute: 5, brut: false });
  return { cubes, blocs, vitres };
}

/** Traits du plan, au sol : [x1, z1, x2, z2, épaisseur]. */
type Trait = [number, number, number, number, number];
export function plan() {
  const t: Trait[] = [], fin = 0.05, gros = 0.13;
  const rect = (x0: number, z0: number, x1: number, z1: number, e: number) => t.push([x0, z0, x1, z0, e], [x1, z0, x1, z1, e], [x1, z1, x0, z1, e], [x0, z1, x0, z0, e]);
  rect(-9.2, -6.2, 9.2, 6.2, gros); rect(-8.95, -5.95, 8.95, 5.95, fin); rect(-9.5, 6.2, 9.5, 7.6, fin);
  for (const x of TRAVEES) for (const z of FILES) for (const k of [-0.12, 0, 0.12]) t.push([x - 0.2, z + k, x + 0.2, z + k, 0.13]);
  // Cloisons et escalier.
  for (const c of [[0, -6, 0, 6], [4.5, -6, 4.5, 6], [-4.5, -6, -4.5, -0.9], [-9, 0, -5.6, 0], [-3.4, 0, 0, 0], [6, 0, 9, 0], [0, -1.6, 1.4, -1.6], [2.6, -1.6, 4.5, -1.6], [-2.2, -6, -2.2, -2.8], [6.7, -6, 6.7, -2.4], [-4.5, -2.8, -1.2, -2.8], [4.5, -2.4, 5.6, -2.4]] as const) t.push([c[0], c[1], c[2], c[3], 0.09]);
  for (let k = 0; k < 9; k++) t.push([0.5 + k * 0.42, 2.2, 0.5 + k * 0.42, 5.6, fin]); t.push([0.5, 3.9, 3.86, 3.9, fin]);
  // Débattement des portes : quart de cercle.
  for (const [x, z, r, a] of [[-5.6, 0, 1.1, 0], [-3.4, 0, 1.1, 1], [1.4, -1.6, 1.2, 0], [6, 0, 1.1, 1], [-4.5, -0.9, 0.9, 0], [-1.2, -2.8, 1, 0]]) {
    const q = Array.from({ length: 9 }, (_, i) => { const b = (i / 8) * Math.PI / 2 + a * Math.PI / 2; return [x + Math.cos(b) * r, z + Math.sin(b) * r]; });
    for (let i = 0; i < 8; i++) t.push([q[i][0], q[i][1], q[i + 1][0], q[i + 1][1], 0.04]); t.push([x, z, q[a ? 0 : 8][0], q[a ? 0 : 8][1], 0.06]);
  }
  // Axes et cotes.
  for (const x of TRAVEES) { for (let z = -9.6; z < 8.4; z += 1.2) t.push([x, z, x, z + 0.8, 0.03]); t.push([x - 0.16, 9.44, x + 0.16, 9.76, 0.06]); }
  for (const z of FILES) { for (let x = -12.6; x < 10.8; x += 1.2) t.push([x, z, x + 0.8, z, 0.03]); t.push([11.64, z + 0.16, 11.96, z - 0.16, 0.06]); }
  t.push([-9.3, 9.6, 9.3, 9.6, 0.035], [11.8, -6.3, 11.8, 6.3, 0.035]);
  const mots: { m: string; x: number; z: number; t: number; tour?: number; rond?: boolean }[] = [];
  TRAVEES.forEach((x, i) => { mots.push({ m: String(i + 1), x, z: -10.5, t: 1.5, rond: true }); if (i) mots.push({ m: "4,50", x: x - 2.25, z: 10.25, t: 1.5 }); });
  FILES.forEach((z, i) => { mots.push({ m: "CBA"[i], x: -13.6, z, t: 1.5, rond: true }); if (i) mots.push({ m: "6,00", x: 12.5, z: z - 3, t: 1.5, tour: 1 }); });
  return { traits: t, mots };
}
