import * as THREE from "three";
import { COUPE, EPAISSEUR, HAUTEUR, MURS, PIECES, POTEAUX, interieur, pieceA, type CodePiece } from "@/lib/visite/plan";

/** Assemble des faces rectangulaires : un seul objet à dessiner par matière. */
class Faces {
  p: number[] = []; n: number[] = []; i: number[] = [];
  face(a: number[], b: number[], c: number[], d: number[], n: number[]) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) this.n.push(...n); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  boite(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cotes = "xXyYzZ") {
    if (cotes.includes("X")) this.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    if (cotes.includes("x")) this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    if (cotes.includes("Y")) this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    if (cotes.includes("y")) this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    if (cotes.includes("Z")) this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    if (cotes.includes("z")) this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  }
  geometrie() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i); return g; }
}
export type CleMur = `mur:${CodePiece}` | "facade" | "tranche" | "coupe" | "cadre" | "verre" | `plinthe:${CodePiece}`;
export type Etage = Partial<Record<CleMur, THREE.BufferGeometry>>;
const E = EPAISSEUR / 2;

/** Les murs en deux étages : le bas toujours visible, le haut monté quand on entre dans la maison. */
export function construireMurs(): { bas: Etage; haut: Etage } {
  const etages: Record<"bas" | "haut", Partial<Record<CleMur, Faces>>> = { bas: {}, haut: {} };
  const dans = (e: "bas" | "haut", k: CleMur) => (etages[e][k] ??= new Faces());
  /** Découpe une boîte à la hauteur de coupe et range chaque partie dans son étage. */
  const couper = (y0: number, y1: number, f: (e: "bas" | "haut", a: number, b: number) => void) => { if (y0 < COUPE) f("bas", y0, Math.min(y1, COUPE)); if (y1 > COUPE) f("haut", Math.max(y0, COUPE - 0.003), y1); };
  for (const m of MURS) {
    const pt = (s: number, t: number): [number, number] => (m.axe === "x" ? [s, m.a + t] : [m.a + t, s]);
    const boite = (k: CleMur, e: "bas" | "haut", s0: number, s1: number, t0: number, t1: number, y0: number, y1: number, cotes: string) => {
      const [x0, z0] = pt(s0, t0), [x1, z1] = pt(s1, t1);
      // « s » : bouts du mur, « t » : faces. Traduits en x et z selon l'axe.
      const c = m.axe === "x" ? cotes.replace(/s/g, "x").replace(/S/g, "X").replace(/t/g, "z").replace(/T/g, "Z") : cotes.replace(/s/g, "z").replace(/S/g, "Z").replace(/t/g, "x").replace(/T/g, "X");
      dans(e, k).boite(x0, y0, z0, x1, y1, z1, c);
    };
    const cote = (s: number, signe: number) => { const [x, z] = pt(s, signe * 0.25), p = pieceA(x, z); return p && !p.dehors ? p.code : null; };
    const coupes = [...new Set([m.de, m.vers, ...m.ouvertures.flatMap((o) => [o.de, o.a]), ...PIECES.flatMap((p) => (m.axe === "x" ? [p.x0, p.x1] : [p.z0, p.z1])).filter((v) => v > m.de && v < m.vers)])].sort((a, b) => a - b);
    for (let i = 0; i < coupes.length - 1; i++) {
      const [s0, s1] = [coupes[i], coupes[i + 1]], mi = (s0 + s1) / 2, o = m.ouvertures.find((x) => mi > x.de && mi < x.a);
      for (const [y0, y1] of o ? [[0, o.bas], [o.haut, HAUTEUR]].filter(([a, b]) => b > a) : [[0, HAUTEUR]]) couper(y0, y1, (e, a, b) => {
        for (const [signe, c] of [[-1, "t"], [1, "T"]] as const) {
          const code = cote(mi, signe); boite(code ? `mur:${code}` : "facade", e, s0, s1, -E, E, a, b, c);
          if (code && a === 0) boite(`plinthe:${code}`, "bas", s0, s1, signe > 0 ? E : -E - 0.012, signe > 0 ? E + 0.012 : -E, 0, 0.09, `${c}Y`);
        }
        // Le dessus des murs coupés est foncé, comme sur un plan d'architecte.
        if (e === "bas" && b === COUPE) boite("coupe", e, s0, s1, -E, E, a, b, "Y"); else if (b === y1) boite("tranche", e, s0, s1, -E, E, a, b, "Y");
        if (a === y0 && y0 > 0) boite("tranche", e, s0, s1, -E, E, a, b, "y");
      });
      // Côtés des ouvertures et bouts des murs.
      const vide = (j: number) => { const q = coupes[j] !== undefined && coupes[j + 1] !== undefined ? (coupes[j] + coupes[j + 1]) / 2 : null; return q === null ? null : m.ouvertures.find((x) => q > x.de && q < x.a); };
      if (!o) for (const [j, c] of [[i - 1, "s"], [i + 1, "S"]] as const) {
        const v = vide(j);
        if (v) couper(v.bas, v.haut, (e, a, b) => boite("tranche", e, s0, s1, -E, E, a, b, c));
        else if (v === null) couper(0, HAUTEUR, (e, a, b) => boite("facade", e, s0, s1, -E, E, a, b, c));
      }
      if (o && o.genre !== "passage" && s0 === o.de) {
        const c = 0.05, p = 0.045, l = o.a - o.de;
        const montant = (a0: number, a1: number, y0: number, y1: number) => couper(y0, y1, (e, a, b) => boite("cadre", e, a0, a1, -p, p, a, b, "sStTyY"));
        montant(o.de, o.de + c, o.bas, o.haut); montant(o.a - c, o.a, o.bas, o.haut); montant(o.de, o.a, o.haut - c, o.haut);
        if (o.genre === "fenetre") {
          montant(o.de, o.a, o.bas, o.bas + c); if (l > 1) montant(o.de + l / 2 - 0.025, o.de + l / 2 + 0.025, o.bas, o.haut);
          couper(o.bas + c, o.haut - c, (e, a, b) => boite("verre", e, o.de + c, o.a - c, -0.004, 0.004, a, b, "tT"));
        }
      }
    }
  }
  for (const r of POTEAUX) couper(0, HAUTEUR, (e, a, b) => dans(e, "facade").boite(r.x0, a, r.z0, r.x1, b, r.z1, "xXzZY"));
  const finir = (e: Partial<Record<CleMur, Faces>>) => Object.fromEntries(Object.entries(e).map(([k, f]) => [k, f.geometrie()])) as Etage;
  return { bas: finir(etages.bas), haut: finir(etages.haut) };
}
/** Rectangle à plat : sol (`dessus`) ou plafond. */
export function plaque(p: (typeof PIECES)[number], y: number, dessus: boolean) {
  const f = new Faces(), r = dessus ? p : interieur(p); f.boite(r.x0, y, r.z0, r.x1, y, r.z1, dessus ? "Y" : "y"); return f.geometrie();
}
export const DEBORD = 0.45;
/** Toit-terrasse avec son acrotère (petit mur de bord). */
export function construireToit() {
  const f = new Faces(), x0 = -DEBORD, z0 = -DEBORD, x1 = 10 + DEBORD, z1 = 8 + DEBORD, y = HAUTEUR, h = y + 0.55, e = 0.14;
  f.boite(x0, y, z0, x1, y + 0.2, z1); f.boite(x0, y + 0.2, z0, x1, h, z0 + e); f.boite(x0, y + 0.2, z1 - e, x1, h, z1); f.boite(x0, y + 0.2, z0 + e, x0 + e, h, z1 - e); f.boite(x1 - e, y + 0.2, z0 + e, x1, h, z1 - e);
  return f.geometrie();
}
