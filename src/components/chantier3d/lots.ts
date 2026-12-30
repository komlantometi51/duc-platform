// Pièces de l'immeuble de démonstration. Chaque pièce porte son heure d'arrivée : la carte graphique fait seule toute l'animation.
import * as THREE from "three";

/** `arrivee` : debut, durée et départ, en « écrans » de défilement. */
export type Piece = { p: [number, number, number]; d: [number, number, number]; tour?: number; pente?: number; couleur: string; arrivee: [number, number, number?]; mode?: "monte" | "tombe" | "coule"; chute?: number; brut?: boolean };
export type Temps = { value: number };
const MODES = { monte: 0, tombe: 1, coule: 2 };

/** Cube d'un mètre posé sur sa base. */
export const cube = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

/** Claustra : un carré dont les pleins dessinent un losange. */
export function claustra() {
  const s = new THREE.Shape([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const trou = (...pts: [number, number][]) => s.holes.push(new THREE.Path(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  const b = 0.07, e = 0.17;
  trou([0, 0.5 - 0.27], [-0.27, 0.5], [0, 0.5 + 0.27], [0.27, 0.5]);
  for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]] as const) {
    const cx = x * (0.5 - b), cy = y ? 1 - b : b, px = x * (0.5 - b - (0.5 - e)), py = y ? 1 - b - (0.5 - e) : b + (0.5 - e);
    trou([cx, cy], [px, cy], [cx, py]);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
}

export const HORLOGE = /* glsl */ `
  attribute vec3 aArrivee; attribute vec2 aMode; attribute float aBrut; uniform float uT; varying vec3 vM; varying float vBrut;
  vec3 arriver(vec3 q) {
    float k = clamp((uT - aArrivee.x) / aArrivee.y, 0., 1.); k = 1. - pow(1. - k, 3.);
    k *= 1. - smoothstep(aArrivee.z, aArrivee.z + .1, uT);
    if (k < .001) return vec3(0.);
    if (aMode.x < .5) q.y *= k;
    else if (aMode.x < 1.5) { q *= min(1., k * 1.6); q.y += (1. - k) * aMode.y; }
    else q.x = -.5 + (q.x + .5) * k;
    return q;
  }`;
/** Ajoute l'horloge à une matière de three.js. `suite` complète le calcul de la couleur. */
export function animer<M extends THREE.Material>(m: M, communs: Record<string, { value: unknown }>, cle: string, fragment?: { tete: string; couleur?: string; fin?: string }) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, communs);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${HORLOGE}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\ntransformed = arriver(transformed); vBrut = aBrut; vM = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
    if (fragment) s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vM; varying float vBrut;\n${fragment.tete}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${fragment.couleur ?? ""}`).replace("#include <opaque_fragment>", `${fragment.fin ?? ""}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => cle;
  return m;
}
const bas = new THREE.Object3D();
/** Un seul envoi à la carte graphique pour toutes les pièces d'une même forme. */
export function assembler(forme: THREE.BufferGeometry, pieces: Piece[], matiere: THREE.Material, ombre?: THREE.Material) {
  const g = forme.clone(), n = pieces.length, m = new THREE.InstancedMesh(g, matiere, n), c = new THREE.Color();
  const a = new Float32Array(n * 3), md = new Float32Array(n * 2), br = new Float32Array(n);
  pieces.forEach((x, i) => {
    bas.position.set(...x.p); bas.rotation.set(0, x.tour ?? 0, x.pente ?? 0, "YXZ"); bas.scale.set(...x.d); bas.updateMatrix(); m.setMatrixAt(i, bas.matrix); m.setColorAt(i, c.set(x.couleur));
    a.set([x.arrivee[0], x.arrivee[1], x.arrivee[2] ?? 99], i * 3); md.set([MODES[x.mode ?? "monte"], (x.chute ?? 4) / x.d[1]], i * 2); br[i] = x.brut === false ? 0 : 1;
  });
  g.setAttribute("aArrivee", new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute("aMode", new THREE.InstancedBufferAttribute(md, 2)); g.setAttribute("aBrut", new THREE.InstancedBufferAttribute(br, 1));
  m.frustumCulled = false; if (ombre) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = ombre; }
  return m;
}
