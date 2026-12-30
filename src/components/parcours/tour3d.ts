// La tour, en vraie géométrie : 40 dalles qui ondulent, vitrages, montants, garde-corps et filets de laiton (mêmes mesures que rendus/tour.py).
// Repère : x à droite, y en haut, z vers le parvis (z = -y de Blender).
import * as THREE from "three";
import { COMMUN } from "./matieres";

export const SOCLE = 10, HAUT = 3.6, NB = 76;
export const altitude = (etage: number) => SOCLE + (etage - 1) * HAUT;
/** Gaine de l'ascenseur panoramique : une fente sur le côté droit. */
export const GAINE = { x: 18.15, z: 1.75 };

type P2 = [number, number];
function plan(a: number, b: number, n = 2.7, pas = NB): P2[] {
  const m = 2000, P: P2[] = [], L = [0], s = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / n);
  for (let i = 0; i < m; i++) { const t = (2 * Math.PI * i) / m; P.push([a * s(Math.cos(t)), b * s(Math.sin(t))]); }
  for (let i = 0; i < m; i++) { const p = P[i], q = P[(i + 1) % m]; L.push(L[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const r: P2[] = []; let k = 0;
  for (let i = 0; i < pas; i++) { const c = (L[m] * i) / pas; while (L[k + 1] < c) k++; const f = (c - L[k]) / Math.max(1e-9, L[k + 1] - L[k]), p = P[k], q = P[(k + 1) % m]; r.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
  return r;
}

class Tas {
  p: number[] = []; n: number[] = []; g: number[] = []; i: number[] = []; e: number[] = [];
  /** Quadrilatère ; `g` : genre et réglages lus par le programme graphique, `e` : position dans la travée. */
  quad(a: number[], b: number[], c: number[], d: number[], g: [number, number], e: number[] = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const k = this.p.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { this.n.push(n[0] / l, n[1] / l, n[2] / l); this.g.push(...g); } this.e.push(...e); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  geo() { const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); o.setAttribute("aG", new THREE.Float32BufferAttribute(this.g, 2)); o.setAttribute("aE", new THREE.Float32BufferAttribute(this.e, 2)); o.setIndex(this.i); return o; }
}

const LUMIERE = /* glsl */ `
  uniform float uNuit; uniform vec3 uSoleil; uniform sampler2D uCielJ, uCielN; uniform float uDecal;
  vec3 cielVu(vec3 d, float f) { vec2 q = vec2(fract(uDecal + atan(-d.x, d.z) / 6.2831853), .5 + asin(clamp(d.y, -1., 1.)) / 3.14159265); vec3 j = textureLod(uCielJ, q, f).rgb; return uNuit < .001 ? j : mix(j, textureLod(uCielN, q, f).rgb, uNuit); }`;
const SOMMET = /* glsl */ `attribute vec2 aG, aE; varying vec2 vG, vE; varying vec3 vP, vN; void main() { vG = aG; vE = aE; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
// Genres : 0 dalle claire, 1 laiton, 2 bronze, 3 trait lumineux, 4 intérieur sombre
const PLEIN = /* glsl */ `${LUMIERE}
  varying vec2 vG, vE; varying vec3 vP, vN;
  void main() {
    vec3 n = normalize(vN), v = normalize(vP - cameraPosition); if (dot(n, v) > 0.) n = -n; float s = max(0., dot(n, uSoleil)), g = vG.x, ombre = vG.y;
    vec3 base = g < .5 ? vec3(.80, .77, .71) : g < 1.5 ? vec3(.62, .43, .19) : g < 2.5 ? vec3(.075, .058, .045) : vec3(.2);
    vec3 amb = mix(mix(vec3(.30, .32, .34), vec3(.50, .60, .74), n.y * .5 + .5), mix(vec3(.030, .028, .034), vec3(.026, .034, .062), n.y * .5 + .5), uNuit);
    vec3 c = base * (amb * ombre + s * ombre * mix(vec3(1.25, 1.12, .92), vec3(0.), uNuit));
    if (g > .5 && g < 2.5) { vec3 r = cielVu(reflect(v, n), 5.); float f = pow(1. - abs(dot(n, v)), 5.); c += r * mix(g < 1.5 ? vec3(.85, .62, .30) : vec3(.20, .17, .14), vec3(1.), f) * .75; }
    // la nuit, la lumière des logements glisse sous les balcons
    if (g < .5) c += base * vec3(1., .60, .28) * uNuit * (n.y < -.5 ? .62 * vE.y : n.y > .5 ? .30 * vE.y : .10);
    if (g > 2.5 && g < 3.5) c = mix(vec3(.62, .52, .40), vec3(1.6, .95, .46), uNuit);
    gl_FragColor = vec4(min(c, vec3(1.)), 1.);
    #include <colorspace_fragment>
  }`;
// Derrière chaque vitre, une pièce est calculée par rayon : murs, plafond, sol, rideaux, lampe.
const VITRE = /* glsl */ `${LUMIERE}
  varying vec2 vG, vE; varying vec3 vP, vN;
  float al(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    vec3 n = normalize(vN), v = normalize(vP - cameraPosition), t = normalize(vec3(n.z, 0., -n.x)); float g = floor(vG.x + .5), l = vG.y, h = 3.3; vec3 d = vec3(dot(v, t), v.y, max(.03, -dot(v, n)));
    float piece = floor((g + .5) * .2), larg = l * 5., px = (mod(g, 5.) + vE.x) * l, py = vE.y * h, prof = 4.6 + 2. * al(piece * 1.7);
    float tz = prof / d.z, tx = d.x > 0. ? (larg - px) / max(d.x, 1e-4) : px / max(-d.x, 1e-4), ty = d.y > 0. ? (h - py) / max(d.y, 1e-4) : py / max(-d.y, 1e-4), k = min(tz, min(tx, ty)); vec3 p = vec3(px, py, 0.) + vec3(d.x, d.y, d.z) * k;
    float a = al(piece), b = al(piece + 7.3), allume = step(.30, al(piece + 3.1)); vec3 mur = mix(vec3(.80, .74, .64), vec3(.46, .36, .26), step(.72, a)); float o = 1.;
    if (k == ty) { mur = d.y > 0. ? vec3(.92, .88, .80) : mix(vec3(.55, .47, .37), vec3(.34, .24, .16), step(.5, b)); o = d.y > 0. ? 1.05 : .8; }
    else if (k == tx) o = .78;
    else { float q = abs(p.x - larg * (.3 + .4 * b)); if (q < .9 && p.y > 1.1 && p.y < 2.1) mur = mix(vec3(.20, .28, .34), vec3(.70, .48, .24), al(piece + 9.)); if (q < 1.3 && p.y < .85) mur = vec3(.62, .57, .49); }
    float coin = smoothstep(0., .8, min(min(p.x, larg - p.x), min(p.y, h - p.y))) * .35 + .65, fond = exp(-p.z * .20); vec3 jour = mur * o * coin * (vec3(.50, .54, .58) * fond + .06);
    vec3 teinte = mix(vec3(1., .66, .34), vec3(1., .80, .56), a); float lampe = 1.5 / (.55 + .16 * dot(p - vec3(larg * .5, h - .4, 2.2), p - vec3(larg * .5, h - .4, 2.2))); vec3 nuit = mur * o * coin * teinte * lampe * (.45 + .75 * b) * allume + vec3(.010, .013, .022);
    vec3 c = mix(jour, nuit, uNuit);
    float rid = al(g + 31.); if (rid < .24) { float pl = .82 + .18 * sin(vE.x * l * 26.); c = mix(vec3(.60, .60, .58) * pl, vec3(.80, .56, .32) * pl * allume * (.55 + .5 * b) + .012, uNuit); }
    float f = .10 + .90 * pow(1. - abs(dot(n, v)), 5.); vec3 nn = normalize(n + vec3(al(g) - .5, (al(g + 2.) - .5) * .6, al(g + 5.) - .5) * .012), r = cielVu(reflect(v, nn), 0.); c = c * (1. - f) * vec3(.86, .93, .95) + r * f * mix(1.05, .9, uNuit);
    gl_FragColor = vec4(min(c, vec3(1.)), 1.);
    #include <colorspace_fragment>
  }`;
const GARDE = /* glsl */ `${LUMIERE}
  varying vec2 vG, vE; varying vec3 vP, vN;
  void main() { vec3 n = normalize(vN), v = normalize(vP - cameraPosition); float f = pow(1. - abs(dot(n, v)), 4.); vec3 r = cielVu(reflect(v, n), 1.); gl_FragColor = vec4(r, .10 + .55 * f);
    #include <colorspace_fragment>
  }`;

// Le parc : pelouses, allées et promenade au bord de l'eau, dessinés par le programme graphique.
const PARC = /* glsl */ `
  uniform float uNuit; varying vec2 vS;
  float al(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float br(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(al(i), al(i + vec2(1., 0.)), f.x), mix(al(i + vec2(0., 1.)), al(i + vec2(1.)), f.x), f.y); }
  float trait(float d, float l) { float e = fwidth(d) + .02; return 1. - smoothstep(l - e, l + e, abs(d)); }
  void main() {
    vec2 p = vS; float r = length(p), a = atan(p.y, p.x), n = br(p * .09) * .55 + br(p * .35) * .3 + br(p * 3.) * .15, fin = br(p * 9.);
    vec3 c = mix(vec3(.066, .105, .030), vec3(.165, .205, .062), n) * (.80 + .4 * fin);
    float ond = 7. * sin(a * 3. + .6), allee = max(trait(p.x - 8.9 - 0., 4.2) * step(0., p.y), max(trait(r - 98. - ond, 3.2), max(trait(r - 205., 11.), max(trait(p.y - .35 * p.x - 6. * sin(p.x * .03), 2.4), trait(p.y + .9 * p.x - 9. * sin(p.x * .025), 2.4)))));
    float bord = max(0., allee - max(trait(p.x - 8.9, 3.9) * step(0., p.y), max(trait(r - 98. - ond, 2.9), max(trait(r - 205., 10.6), max(trait(p.y - .35 * p.x - 6. * sin(p.x * .03), 2.1), trait(p.y + .9 * p.x - 9. * sin(p.x * .025), 2.1))))));
    vec2 q = floor(p / 1.2); vec3 pave = vec3(.60, .545, .46) * (.86 + .16 * al(q) + .10 * n); c = mix(c, pave, allee); c = mix(c, vec3(.36, .32, .27), bord);
    // ombre portée de la tour
    vec2 d = normalize(vec2(-.52, -.69)); float t = clamp(dot(p, d), 0., 190.), o = 1. - smoothstep(17., 21., length(p - d * t)); float jour = 1. - .55 * o * smoothstep(0., 20., dot(p, d));
    vec3 lumj = c * vec3(1.42, 1.32, 1.14) * jour;
    // la nuit : bornes lumineuses le long des allées
    float pas = 6.2831853 / 44.; vec2 l1 = vec2(cos((floor(a / pas) + .5) * pas), sin((floor(a / pas) + .5) * pas)); float la = (floor(a / pas) + .5) * pas; vec2 b1 = l1 * (102.5 + 7. * sin(la * 3. + .6)), b2 = l1 * 193.; vec2 b3 = vec2(8.9 + sign(p.x - 8.9) * 5.4, (floor(p.y / 13.) + .5) * 13.);
    float g = 1. / (1. + dot(p - b1, p - b1) * .10) + 1.2 / (1. + dot(p - b2, p - b2) * .05) + step(0., p.y) / (1. + dot(p - b3, p - b3) * .10); vec3 lumn = c * (vec3(.035, .045, .075) + vec3(1., .62, .30) * g * .75);
    gl_FragColor = vec4(min(mix(lumj, lumn, uNuit), vec3(1.)), 1.);
    #include <colorspace_fragment>
  }`;
const ARBRE_S = /* glsl */ `attribute vec4 aP; varying vec2 vT; varying float vV; uniform float uNuit; void main() { vec3 o = (modelMatrix * vec4(aP.x, 0., aP.y, 1.)).xyz; vec2 d = normalize(cameraPosition.xz - o.xz); vec2 t = vec2(d.y, -d.x); float s = fract(aP.w) > .5 ? -1. : 1.; vec3 w = o + vec3(t.x * position.x * s, position.y, t.y * position.x * s) * aP.z; vT = vec2((floor(aP.w) + uv.x) / 3., (uv.y + 1.) * .5); vV = .8 + .4 * fract(aP.w * 7.3); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const ARBRE_F = /* glsl */ `uniform sampler2D uT; uniform float uNuit; varying vec2 vT; varying float vV; void main() { vec4 j = texture2D(uT, vT), n = texture2D(uT, vT - vec2(0., .5)); if (j.a < .42) discard; vec3 c = mix(min(j.rgb * vV * 1.3, vec3(1.)), n.rgb * 1.5 + vec3(.05, .028, .010) * (1. - fract(vT.y * 2.)), uNuit); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
  }`;
/** Parc autour du parvis (qui occupe x de -40 à 40, z de -26 à 46) et ses arbres, toujours tournés vers la caméra. */
export function construireParc() {
  const u = { uNuit: COMMUN.uNuit, uT: { value: null as THREE.Texture | null } }, g = new THREE.Group(), sol = new THREE.Mesh(new THREE.CircleGeometry(218, 128).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, fragmentShader: PARC, vertexShader: "varying vec2 vS; void main() { vec4 w = modelMatrix * vec4(position, 1.); vS = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }" })); sol.position.y = -0.12;
  const quai = new THREE.Mesh(new THREE.CylinderGeometry(218, 218, 3.4, 128, 1, true), new THREE.MeshBasicMaterial({ color: "#6f675a" })); quai.position.y = -1.82; g.add(sol, quai);
  let k = 7; const al = () => { k = (k * 16807) % 2147483647; return k / 2147483647; }, P: number[] = [], dans = (x: number, z: number) => Math.abs(x) < 47 && z > -33 && z < 53, allee = (x: number, z: number) => { const r = Math.hypot(x, z), a = Math.atan2(z, x); return (z > 0 && Math.abs(x - 8.9) < 7.5) || Math.abs(r - 98 - 7 * Math.sin(a * 3 + 0.6)) < 6 || r > 191 || Math.abs(z - 0.35 * x - 6 * Math.sin(x * 0.03)) < 5 || Math.abs(z + 0.9 * x - 9 * Math.sin(x * 0.025)) < 6; };
  const poser = (x: number, z: number, h: number) => { if (!dans(x, z) && !allee(x, z)) P.push(x, z, h, Math.floor(al() * 2) + al() * 0.98); };
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) poser(8.9 + s * 9.5, 58 + i * 14, 10.5 + al() * 2); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; poser(Math.cos(a) * 186, Math.sin(a) * 186, 10 + al() * 3); }
  for (let i = 0; i < 46; i++) { const a = al() * Math.PI * 2, r = 62 + al() * 118, x = Math.cos(a) * r, z = Math.sin(a) * r; for (let j = 0; j < 5; j++) poser(x + (al() - 0.5) * 22, z + (al() - 0.5) * 22, 8.5 + al() * 5); }
  const geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); geo.index = q.index; geo.setAttribute("position", q.getAttribute("position")); geo.setAttribute("uv", q.getAttribute("uv")); geo.setAttribute("aP", new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); geo.instanceCount = P.length / 4;
  const arbres = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: ARBRE_S, fragmentShader: ARBRE_F, side: THREE.DoubleSide })); arbres.frustumCulled = false; arbres.visible = false; g.add(arbres);
  return { groupe: g, montrer: (t: THREE.Texture) => { u.uT.value = t; arbres.visible = true; } };
}

export function construireTour(etages: number) {
  const c0 = plan(18.6, 13.6), N = c0.map((_, i) => { const p = c0[(i + NB - 1) % NB], q = c0[(i + 1) % NB], d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / d, -(q[0] - p[0]) / d] as P2; });
  const ang = c0.map(([x, y]) => Math.atan2(y / 13.6, x / 18.6)), debord = (i: number, j: number) => 1.1 + 1.45 * (0.5 + 0.5 * Math.sin(2 * ang[i] + 3.3 * (j / etages) * Math.PI * 0.62 + 0.6)) ** 1.6;
  const fente = (i: number) => c0[i][0] > 0 && Math.abs(c0[i][1] + GAINE.z) < 1.9, q3 = (p: P2, y: number) => [p[0], y, -p[1]], plein = new Tas(), vitre = new Tas(), garde = new Tas();
  const boite = (p: P2, u: P2, w: P2, y: number, h: number, g: [number, number]) => { const s: P2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]], k = s.map(([a, b]) => [p[0] + a * u[0] + b * w[0], p[1] + a * u[1] + b * w[1]] as P2); for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; plein.quad(q3(a, y), q3(b, y), q3(b, y + h), q3(a, y + h), g); } };
  const l0 = Math.hypot(c0[1][0] - c0[0][0], c0[1][1] - c0[0][1]);
  for (let j = 0; j <= etages; j++) {
    const z = SOCLE + j * HAUT, ext = c0.map(([x, y], i) => { const d = fente(i) || fente((i + 1) % NB) || fente((i + NB - 1) % NB) ? 0.12 : debord(i, j); return [x + N[i][0] * d, y + N[i][1] * d] as P2; }), dans = c0.map(([x, y], i) => [x - N[i][0] * 0.5, y - N[i][1] * 0.5] as P2), rec = (k: number, d: number) => [ext[k][0] - N[k][0] * d, ext[k][1] - N[k][1] * d] as P2;
    for (let i = 0; i < NB; i++) {
      const q = (i + 1) % NB; if (fente(i) && fente(q)) continue;
      plein.quad(q3(ext[i], z - 0.3), q3(ext[q], z - 0.3), q3(ext[q], z - 0.05), q3(ext[i], z - 0.05), [0, 1]); plein.quad(q3(ext[i], z - 0.05), q3(ext[q], z - 0.05), q3(ext[q], z), q3(ext[i], z), [1, 1]);
      plein.quad(q3(dans[i], z), q3(ext[i], z), q3(ext[q], z), q3(dans[q], z), [0, 0.62], [0, 1, 0, 0, 1, 0, 1, 1]); if (j) plein.quad(q3(ext[i], z - 0.3), q3(dans[i], z - 0.3), q3(dans[q], z - 0.3), q3(ext[q], z - 0.3), [0, 0.5], [0, 0.25, 0, 1, 1, 1, 1, 0.25]);
      if (j) plein.quad(q3(rec(i, 0.3), z - 0.304), q3(rec(i, 0.36), z - 0.304), q3(rec(q, 0.36), z - 0.304), q3(rec(q, 0.3), z - 0.304), [3, 1]);
      if (j < etages) { const a = rec(i, 0.16), b = rec(q, 0.16); garde.quad(q3(a, z + 0.02), q3(b, z + 0.02), q3(b, z + 1.08), q3(a, z + 1.08), [0, 0]); plein.quad(q3(a, z + 1.08), q3(b, z + 1.08), q3(b, z + 1.14), q3(a, z + 1.14), [2, 1]); }
      if (j < etages) { const g = i + j * 1000 + (j % 3); vitre.quad(q3(c0[i], z), q3(c0[q], z), q3(c0[q], z + HAUT - 0.3), q3(c0[i], z + HAUT - 0.3), [g, l0]); boite(c0[i], [N[i][0] * 0.07, N[i][1] * 0.07], [-N[i][1] * 0.03, N[i][0] * 0.03], z, HAUT - 0.3, [2, 0.8]); }
    }
  }
  // Nervures dorées sur toute la hauteur, gaine vitrée de l'ascenseur et couronnement.
  const sommet = SOCLE + etages * HAUT;
  for (const i of [50, 64, 26]) for (const d of [-0.55, 0, 0.55]) { const [x, y] = c0[i], [a, b] = N[i]; boite([x + a * 2.72 - b * d, y + b * 2.72 + a * d], [a * 0.28, b * 0.28], [-b * 0.06, a * 0.06], SOCLE, etages * HAUT + 5.2, [1, 1]); }
  for (const s of [-1, 1]) { boite([19.55, -GAINE.z + s * 1.42], [0.06, 0], [0, 0.06], 0, sommet + 4, [1, 1]); boite([16.8, -GAINE.z + s * 1.75], [1.9, 0], [0, 0.03], SOCLE, sommet - SOCLE, [2, 0.7]); }
  for (let y = 3.4; y < sommet; y += HAUT) boite([19.55, -GAINE.z], [0.03, 0], [0, 1.42], y, 0.08, [1, 1]);
  const c1 = plan(12.5, 8.6), c2 = plan(17.6, 12.6);
  for (let i = 0; i < NB; i++) {
    const q = (i + 1) % NB; vitre.quad(q3(c1[i], sommet), q3(c1[q], sommet), q3(c1[q], sommet + 4.4), q3(c1[i], sommet + 4.4), [i + 90000, 0.7]);
    plein.quad(q3(c2[i], sommet + 4.45), q3(c2[q], sommet + 4.45), q3(c2[q], sommet + 4.62), q3(c2[i], sommet + 4.62), [1, 1]); plein.quad(q3(c2[i], sommet + 4.62), q3(c2[q], sommet + 4.62), q3(c2[q], sommet + 4.9), q3(c2[i], sommet + 4.9), [0, 1]);
    plein.quad(q3([0, 0], sommet + 4.9), q3(c2[i], sommet + 4.9), q3(c2[q], sommet + 4.9), q3([0, 0], sommet + 4.9), [0, 1]); plein.quad(q3(c2[i], sommet + 4.45), q3([0, 0], sommet + 4.45), q3([0, 0], sommet + 4.45), q3(c2[q], sommet + 4.45), [0, 0.6], [0, 0.6, 0, 1, 1, 1, 1, 0.6]);
    if (i % 4 === 0) boite([c2[i][0] * 0.96, c2[i][1] * 0.96], [0.09, 0], [0, 0.09], sommet, 4.5, [1, 1]);
  }
  const u = { ...COMMUN, uSoleil: { value: new THREE.Vector3(0.52, 0.5, 0.69).normalize() }, uCielJ: { value: null as THREE.Texture | null }, uCielN: { value: null as THREE.Texture | null }, uDecal: { value: 0 } };
  const m = (f: string, plus: Partial<THREE.ShaderMaterialParameters> = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: SOMMET, fragmentShader: f, side: THREE.DoubleSide, ...plus }), g = new THREE.Group();
  g.add(new THREE.Mesh(plein.geo(), m(PLEIN)), new THREE.Mesh(vitre.geo(), m(VITRE))); const ga = new THREE.Mesh(garde.geo(), m(GARDE, { transparent: true, depthWrite: false })); ga.renderOrder = 3; g.add(ga);
  const parc = construireParc(); g.add(parc.groupe); return { groupe: g, u, sommet, parc };
}
