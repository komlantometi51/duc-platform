import * as THREE from "three";
import { HAUTEUR, interieur, piece, type CodePiece, type CodeSol } from "@/lib/visite/plan";

type U<T> = { value: T };
/** Réglages partagés par toutes les matières d'une pièce : sa lampe et ses murs. Un seul point lumineux par pixel, sans fuite d'une pièce à l'autre. */
export type LumierePiece = { uLampe: U<THREE.Vector3>; uForce: U<number>; uMin: U<THREE.Vector3>; uMax: U<THREE.Vector3>; uCouleurLampe: U<THREE.Color> };
export const COMMUN = { uCoupe: { value: 1e9 }, uToit: { value: 0 } };

export function creerLumieres(): Record<CodePiece, LumierePiece> {
  const l = (c: CodePiece): LumierePiece => {
    const p = piece(c), r = interieur(p);
    return { uLampe: { value: new THREE.Vector3(...p.lampe) }, uForce: { value: 0 }, uMin: { value: new THREE.Vector3(r.x0, 0, r.z0) }, uMax: { value: new THREE.Vector3(r.x1, HAUTEUR, r.z1) }, uCouleurLampe: { value: new THREE.Color("#ffdcae") } };
  };
  return { salon: l("salon"), cuisine: l("cuisine"), chambre: l("chambre"), douche: l("douche"), degagement: l("degagement"), terrasse: l("terrasse") };
}

type Options = { couleur?: string; transparent?: boolean; opacite?: number; /** Carte du sol, et carte comparée à droite du curseur. */ carte?: U<THREE.Texture | null>; carteB?: U<THREE.Texture | null>; couleurB?: U<THREE.Color>; decalage?: number };
/** Matière simple et rapide, éclairée par la lampe de sa pièce et assombrie dans les angles. */
export function matierePiece(l: LumierePiece, o: Options = {}) {
  const m = new THREE.MeshLambertMaterial({ color: o.couleur ?? "#ffffff", transparent: o.transparent ?? false, opacity: o.opacite ?? 1, depthWrite: !o.transparent });
  if (o.decalage) { m.polygonOffset = true; m.polygonOffsetFactor = -o.decalage; m.polygonOffsetUnits = -o.decalage; }
  const carte = !!o.carte, compare = !!(o.couleurB ?? o.carteB);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, l, COMMUN, carte && { uCarteA: o.carte, uCarteB: o.carteB ?? o.carte }, o.couleurB && { uCouleurB: o.couleurB });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vMonde; varying vec3 vNormMonde;`)
      .replace("#include <project_vertex>", `#include <project_vertex>\nvMonde = (modelMatrix * vec4(transformed, 1.)).xyz; vNormMonde = normalize(mat3(modelMatrix) * objectNormal);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vMonde; varying vec3 vNormMonde; uniform vec3 uLampe, uMin, uMax, uCouleurLampe; uniform float uForce, uCoupe, uToit;
      ${carte ? "uniform sampler2D uCarteA, uCarteB;" : ""} ${o.couleurB ? "uniform vec3 uCouleurB;" : ""}
      float ombreAngle(float d, float n) { return d < -.05 ? 1. : 1. - .42 * exp(-max(d, 0.) * 4.2) * (1. - n); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      ${carte ? `vec2 uvSol = vMonde.xz / 2.4; diffuseColor.rgb *= ${compare ? "gl_FragCoord.x > uCoupe ? texture2D(uCarteB, uvSol).rgb : texture2D(uCarteA, uvSol).rgb" : "texture2D(uCarteA, uvSol).rgb"};` : ""}
      ${o.couleurB ? "if (gl_FragCoord.x > uCoupe) diffuseColor.rgb = uCouleurB;" : ""}`)
      .replace("#include <aomap_fragment>", `
      vec3 nA = abs(vNormMonde); vec3 bas = vMonde - uMin, haut = uMax - vMonde;
      float ao = ombreAngle(bas.x, nA.x) * ombreAngle(haut.x, nA.x) * ombreAngle(bas.z, nA.z) * ombreAngle(haut.z, nA.z) * ombreAngle(bas.y, nA.y) * mix(1., ombreAngle(haut.y, nA.y), uToit);
      reflectedLight.indirectDiffuse *= ao;
      vec3 versLampe = uLampe - vMonde; float dL = length(versLampe);
      float face = dot(vNormMonde, versLampe / dL) * .55 + .45;
      reflectedLight.directDiffuse += diffuseColor.rgb * uCouleurLampe * (uForce * max(face, 0.) * ao / (1. + dL * dL * .16));`);
  };
  m.customProgramCacheKey = () => `piece${carte ? 1 : 0}${compare ? 1 : 0}${o.couleurB ? 1 : 0}`;
  return m;
}

// Sols dessinés par le site : aucune image à télécharger, aucune licence à suivre -----------------------------
const hasard = (g: number) => () => { g |= 0; g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const DESSINS: Record<CodeSol, (c: CanvasRenderingContext2D, t: number, h: () => number) => void> = {
  c: (c, t, h) => { const n = 4, p = t / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 224 + h() * 9; c.fillStyle = `rgb(${v},${v - 5},${v - 16})`; c.fillRect(i * p, j * p, p, p); } c.fillStyle = "#b7b0a2"; for (let i = 0; i < n; i++) { c.fillRect(i * p, 0, t / 340, t); c.fillRect(0, i * p, t, t / 340); } },
  g: (c, t, h) => {
    c.fillStyle = "#cfc9bd"; c.fillRect(0, 0, t, t);
    for (let i = 0; i < 2600; i++) { const x = h() * t, y = h() * t, r = t * (0.0012 + h() * 0.0042), a = h() * 6.3; c.fillStyle = ["#8d8a83", "#efeadf", "#b08a5c", "#5f6a72", "#a9a296", "#f7f3ea"][Math.floor(h() * 6)];
      for (const [ox, oy] of [[0, 0], [t, 0], [0, t], [-t, 0], [0, -t]]) { c.beginPath(); for (let k = 0; k < 5; k++) { const b = a + k * 1.256, q = r * (0.7 + ((i * 7 + k * 13) % 10) / 16); c.lineTo(x + ox + Math.cos(b) * q, y + oy + Math.sin(b) * q); } c.fill(); } }
  },
  p: (c, t, h) => { const n = 12, p = t / n; for (let i = 0; i < n; i++) { const d = (i % 3) * t / 3 + h() * t * 0.08; for (let k = 0; k < 2; k++) { const v = h() * 0.24 - 0.12, y = d + k * t / 2; for (const o of [0, -t]) { c.fillStyle = `rgb(${165 * (1 + v)},${113 * (1 + v)},${72 * (1 + v)})`; c.fillRect(i * p, y + o, p, t / 2); c.fillStyle = "rgba(60,35,18,.10)"; for (let s = 0; s < 5; s++) c.fillRect(i * p + p * (0.12 + s * 0.18), y + o, t / 700, t / 2); c.fillStyle = "rgba(45,26,14,.55)"; c.fillRect(i * p, y + o, p, t / 450); } } c.fillStyle = "rgba(45,26,14,.55)"; c.fillRect(i * p, 0, t / 450, t); } },
  m: (c, t) => { const n = 12, p = t / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.save(); c.translate(i * p, j * p); if ((i + j) % 2) { c.translate(p, 0); c.scale(-1, 1); } c.fillStyle = "#eee7d6"; c.fillRect(0, 0, p, p); c.fillStyle = "#5e7583"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p * 0.62, 0, Math.PI / 2); c.fill(); c.fillStyle = "#eee7d6"; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, p * 0.4, 0, Math.PI / 2); c.fill(); c.fillStyle = "#c9a25a"; c.beginPath(); c.moveTo(p, p); c.arc(p, p, p * 0.3, Math.PI, Math.PI * 1.5); c.fill(); c.strokeStyle = "rgba(60,60,60,.28)"; c.lineWidth = t / 700; c.strokeRect(0, 0, p, p); c.restore(); } },
  b: (c, t, h) => { c.fillStyle = "#a6a7a4"; c.fillRect(0, 0, t, t); for (let i = 0; i < 260; i++) { const x = h() * t, y = h() * t, r = t * (0.05 + h() * 0.13), v = h() > 0.5 ? 255 : 70; for (const ox of [0, t, -t]) for (const oy of [0, t, -t]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, `rgba(${v},${v},${v},.05)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } },
};
/** Carré de 2,40 m de côté, répété. */
export function carteSol(code: CodeSol, taille: number, anisotropie: number) {
  const toile = document.createElement("canvas"); toile.width = toile.height = taille;
  DESSINS[code](toile.getContext("2d")!, taille, hasard(7));
  const t = new THREE.CanvasTexture(toile); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropie;
  return t;
}
/** Tache d'ombre douce posée sous les meubles. */
export function carteOmbre() {
  const n = 64, toile = document.createElement("canvas"); toile.width = toile.height = n; const c = toile.getContext("2d")!, d = c.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = Math.max(0, Math.abs(x / (n - 1) * 2 - 1) - 0.55) / 0.45, b = Math.max(0, Math.abs(y / (n - 1) * 2 - 1) - 0.55) / 0.45, v = Math.max(0, 1 - Math.hypot(a, b)); d.data[(y * n + x) * 4 + 3] = 150 * v * v * (3 - 2 * v); }
  c.putImageData(d, 0, 0); return new THREE.CanvasTexture(toile);
}
