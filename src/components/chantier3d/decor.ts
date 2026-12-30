// Autour de l'immeuble : grue de chantier, palmiers, plan au sol et volume en traits dorés.
import * as THREE from "three";
import { BALCON, ETAGES, H, TRAVEES, plan, sol } from "./immeuble";
import type { Piece } from "./lots";

const OR = "#d6b36a", MAT = 25;
/** Grue à tour en treillis : le mât est fixe, la flèche tourne avec le défilement. */
export function grue() {
  const mat: Piece[] = [], fleche: Piece[] = [], partir = H.murs + 0.02, b = (l: Piece[], p: Piece["p"], d: Piece["d"], debut: number, plus: Partial<Piece> = {}) => l.push({ p, d, couleur: OR, brut: false, arrivee: [debut, 0.12, partir - debut * 0.02], ...plus });
  const quand = (y: number) => H.structure - 0.2 + (y / MAT) * 0.2;
  b(mat, [0, 0, 0], [3, 0.4, 3], quand(0), { couleur: "#8f8b82" });
  for (let y = 0; y < MAT; y += 1.25) {
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b(mat, [x * 0.55, y, z * 0.55], [0.12, 1.25, 0.12], quand(y));
    const s = (y / 1.25) % 2 ? 1 : -1;
    for (const c of [-0.55, 0.55]) { b(mat, [0, y + 0.6, c], [1.65, 0.06, 0.06], quand(y), { pente: s * 0.85 }); b(mat, [c, y + 0.6, 0], [1.65, 0.06, 0.06], quand(y), { tour: Math.PI / 2, pente: s * 0.85 }); }
  }
  const t = H.structure + 0.02, long = 22;
  b(fleche, [0, 0, 0], [1.5, 0.5, 1.5], t); b(fleche, [0, 0.5, 0], [0.18, 3.4, 0.18], t); b(fleche, [0.9, -1.4, 0.9], [1.1, 1.5, 1.1], t, { couleur: "#eef0f1" });
  for (const z of [-0.45, 0.45]) b(fleche, [(long - 7) / 2, 0.4, z], [long + 7, 0.11, 0.11], t, { mode: "coule" });
  b(fleche, [long / 2, 1.25, 0], [long, 0.11, 0.11], t, { mode: "coule" });
  for (let x = 0.5; x < long; x += 1.2) for (const z of [-0.22, 0.22]) b(fleche, [x, 0.8, z], [1.4, 0.05, 0.05], t + 0.04, { pente: Math.round(x / 1.2) % 2 ? 0.65 : -0.65 });
  b(fleche, [-5.6, -0.9, 0], [2.2, 1.5, 1.2], t, { couleur: "#8f8b82" });
  b(fleche, [6, 2.5, 0], [12.4, 0.05, 0.05], t, { pente: -0.22 }); b(fleche, [-3.4, 2.4, 0], [7.2, 0.05, 0.05], t, { pente: 0.44 });
  b(fleche, [13, -3.6, 0], [0.04, 4, 0.04], t + 0.05); b(fleche, [13, -4.1, 0], [2.6, 0.5, 1], t + 0.05, { couleur: "#b4afa5" });
  return { mat, fleche, haut: MAT };
}

/** Palmier : un tronc courbe et des palmes pliées, en une seule forme colorée. */
export function palmier() {
  const p: number[] = [], c: number[] = [], brun = new THREE.Color("#6d5741"), vert = new THREE.Color("#4f7050"), clair = new THREE.Color("#86985f");
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, k: THREE.Color) => { for (const v of [a, b, d]) { p.push(v.x, v.y, v.z); c.push(k.r, k.g, k.b); } };
  const centre = (h: number) => new THREE.Vector3(Math.sin(h * 1.5) * 0.5, h * 6.2, 0), rond = (h: number, i: number) => centre(h).add(new THREE.Vector3(Math.cos(i * Math.PI / 3) * (0.24 - h * 0.1), 0, Math.sin(i * Math.PI / 3) * (0.24 - h * 0.1)));
  for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) { const a = rond(k / 6, i), b = rond(k / 6, i + 1), d = rond((k + 1) / 6, i), e = rond((k + 1) / 6, i + 1); tri(a, d, b, brun); tri(b, d, e, brun); }
  const tete = centre(1);
  for (let f = 0; f < 15; f++) {
    const a = f * 2.4, monte = 0.9 - (f / 15) * 1.1, l = 2.7 - (f % 3) * 0.25, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), cote = new THREE.Vector3(-dir.z, 0, dir.x);
    const axe = (u: number) => tete.clone().addScaledVector(dir, u * l).add(new THREE.Vector3(0, monte * u * 1.5 - u * u * 2, 0));
    // Chaque palme est découpée en folioles : on voit le ciel au travers.
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) { const u = 0.08 + k / 9.5, b = axe(u), d = axe(u + 0.075), bout = axe(u + 0.12).addScaledVector(cote, s * 0.62 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15))).add(new THREE.Vector3(0, -0.2, 0)); if (s > 0) tri(b, bout, d, k % 2 ? vert : clair); else tri(b, d, bout, k % 2 ? vert : clair); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  return g;
}
export const PALMIERS: Piece[] = ([[-14.5, 6.5, 1], [-17, 2, 0.8], [13.4, 8.2, 1.08], [15.8, 4.2, 0.85], [-14, -5, 0.95], [14.6, -5.5, 1]] as const).map(([x, z, s], i) => ({ p: [x, 0, z], d: [s, s, s], tour: i * 1.3, couleur: "#ffffff", brut: false, mode: "tombe", chute: 0, arrivee: [H.fin - 0.42 + i * 0.04, 0.4] }));

/** Volume du futur immeuble, en arêtes dorées ; chaque niveau s'efface quand le béton arrive. */
export function volume() {
  const l: Piece[] = [], e = 0.05, z1 = 6 + BALCON, z0 = -6.3, x = 9.5;
  for (let n = 0; n <= ETAGES; n++) {
    const y = sol(n), t = H.volume + n * 0.09, fin = H.structure + n * H.niveau + 0.1, p = (px: Piece["p"], d: Piece["d"], tour = 0) => l.push({ p: px, d, tour, couleur: OR, mode: "coule", arrivee: [t, 0.3, fin] });
    p([0, y, z1], [2 * x, e, e]); p([0, y, z0], [2 * x, e, e]); for (const s of [-x, x]) p([s, y, (z1 + z0) / 2], [z1 - z0, e, e], Math.PI / 2);
    if (n < ETAGES) for (const [i, cx] of [-x, ...TRAVEES.slice(1, 4), x].entries()) for (const cz of i % 4 ? [z1] : [z0, z1]) l.push({ p: [cx, y, cz], d: [e, sol(n + 1) - y, e], couleur: OR, arrivee: [t + 0.08, 0.2, fin] });
  }
  return l;
}

/** Traits du plan : ils se dessinent un à un pendant que `dessin` va de 0 à 1. */
export function traits(): Piece[] {
  const { traits: t } = plan(), n = t.length;
  return t.map(([x0, z0, x1, z1, e], i) => { const dx = x1 - x0, dz = z1 - z0, axe = e < 0.036; return { p: [(x0 + x1) / 2, 0.02, (z0 + z1) / 2], d: [Math.hypot(dx, dz), 0.02, e], tour: -Math.atan2(dz, dx), couleur: axe ? "#8ea0af" : "#f2e5c2", mode: "coule", arrivee: [(i / n) * 0.78, 0.2] }; });
}
export const COTE_PLAN = 34;
/** Cotes et repères des axes, écrits une fois sur une seule feuille. */
export function ecritures(taille: number, police: string) {
  const toile = document.createElement("canvas"); toile.width = toile.height = taille;
  const c = toile.getContext("2d")!, k = taille / COTE_PLAN; c.scale(k, k); c.translate(COTE_PLAN / 2, COTE_PLAN / 2); c.fillStyle = c.strokeStyle = OR; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 0.05;
  for (const m of plan().mots) { c.save(); c.translate(m.x, m.z); if (m.tour) c.rotate(-Math.PI / 2); c.font = `600 ${m.rond ? 0.95 : 0.8}px ${police}`; c.fillText(m.m, 0, 0.05); if (m.rond) { c.beginPath(); c.arc(0, 0, 0.85, 0, 7); c.stroke(); } c.restore(); }
  const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
