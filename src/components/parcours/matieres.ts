// Matières des lieux : la lumière est déjà dans l'image ; le site ajoute les reflets, qui dépendent de l'endroit où l'on regarde.
import * as THREE from "three";

export type Sonde = { centre: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3; cible?: THREE.WebGLCubeRenderTarget };
export const COMMUN = { uNuit: { value: 0 }, uReflets: { value: 1 }, uTemps: { value: 0 } };

const TETE = /* glsl */ `
  uniform samplerCube uSonde0, uSonde1, uSonde2; uniform vec3 uMin3[3], uMax3[3], uCentre3[3]; uniform float uReflets;
  // Reflet corrigé selon la forme de la pièce : il glisse sur le sol comme un vrai reflet.
  vec3 reflet(vec3 p, vec3 r, float flou) {
    int k = 0; for (int i = 2; i > 0; i--) if (all(greaterThan(p, uMin3[i] - .3)) && all(lessThan(p, uMax3[i] + .3))) k = i;
    vec3 a = (uMax3[k] - p) / r, b = (uMin3[k] - p) / r, m = max(a, b); float d = max(.01, min(min(m.x, m.y), m.z)); vec3 v = p + r * d - uCentre3[k];
    return k == 0 ? textureLod(uSonde0, v, flou).rgb : k == 1 ? textureLod(uSonde1, v, flou).rgb : textureLod(uSonde2, v, flou).rgb;
  }`;
const SOMMET = /* glsl */ `
  attribute vec2 eclat; uniform vec3 uMin, uEch; varying vec2 vUv, vE; varying vec3 vP, vN;
  void main() { vec4 w = modelMatrix * vec4(uMin + position * uEch, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vE = eclat; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MUR = /* glsl */ `${TETE}
  uniform sampler2D uJourT, uNuitT; uniform float uNuit, uVoile, uLampes; varying vec2 vUv, vE; varying vec3 vP, vN;
  float hasard(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hasard(i), hasard(i + vec2(1., 0.)), f.x), mix(hasard(i + vec2(0., 1.)), hasard(i + vec2(1.)), f.x), f.y); }
  vec3 soir() { return 1. - pow(1. - texture2D(uNuitT, vUv).rgb, vec3(uLampes)); }
  void main() {
    vec3 c = uNuit < .001 ? texture2D(uJourT, vUv).rgb : uNuit > .999 ? soir() : mix(texture2D(uJourT, vUv).rgb, soir(), uNuit);
    // la pelouse : des brins que l'image cuite, trop large, ne peut pas montrer
    float vert = clamp((c.g - max(c.r, c.b)) * 14. / (c.g + .02) * .35, 0., 1.) * step(.9, abs(normalize(vN).y)); if (vert > .01) { float loin = 1. - smoothstep(5., 26., distance(vP, cameraPosition)); c *= 1. + vert * ((grain(vP.xz * vec2(46., 19.)) + grain(vP.zx * vec2(38., 23.)) - 1.) * .62 * loin + (grain(vP.xz * 1.7) - .5) * .30); }
    if (vE.x > .02 && uReflets > .5) {
      vec3 n = normalize(vN), v = normalize(vP - cameraPosition); float k = abs(dot(n, v)), f = pow(1. - k, 5.); vec3 r = reflect(v, n);
      if (vE.y > .5) { vec3 t = (c + vec3(.05, .042, .034)) / (max(c.r, max(c.g, c.b)) + .05); vec3 m = reflet(vP, r, vE.x > .9 ? 0. : 2.4); c = vE.x > .9 ? m * .94 : mix(c * .6, m * mix(t, vec3(1.), f), vE.x); }
      else c += reflet(vP, r, vE.x > .45 ? 1.2 : 2.6) * vE.x * (.09 + .85 * f);
    }
    gl_FragColor = vec4(c, uVoile);
    #include <colorspace_fragment>
  }`;
// Plantes : une couleur par point, de jour et de nuit, rangée à la place des repères d'image ; elles bougent à peine, comme sous une brise.
const SOMMET_F = /* glsl */ `
  uniform vec3 uMin, uEch; uniform float uNuit, uTemps, uLampes; varying vec3 vC;
  vec3 deplie(float v) { float k = floor(v * 65535. + .5); return vec3(floor(k / 2048.) / 31., mod(floor(k / 32.), 64.) / 63., mod(k, 32.) / 31.); }
  void main() { vec4 w = modelMatrix * vec4(uMin + position * uEch, 1.); float h = clamp((w.y - modelMatrix[3].y - .6) * .25, 0., 1.); w.xz += h * vec2(sin(uTemps * 1.1 + w.x * .7 + w.y), cos(uTemps * .9 + w.z * .8 + w.y * 1.3)) * .035; vec3 c = mix(deplie(uv.x), deplie(uv.y), uNuit); c = c * c * (c * .30 + .70); c = mix(c, 1. - pow(1. - c, vec3(uLampes)), uNuit); vC = max(c, mix(vec3(.021, .033, .009), vec3(.006, .009, .004), uNuit) * (.7 + .6 * fract(dot(floor(w.xyz * 9.), vec3(.37, .71, .53))))); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FEUILLE = /* glsl */ `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.);
    #include <colorspace_fragment>
  }`;
const VITRE = /* glsl */ `${TETE}
  varying vec2 vUv, vE; varying vec3 vP, vN;
  void main() {
    vec3 n = normalize(vN), v = normalize(vP - cameraPosition); float f = pow(1. - abs(dot(n, v)), 5.), k = uReflets * (.05 + .75 * f); vec3 r = reflect(v, n);
    gl_FragColor = vec4(uReflets > .5 ? reflet(vP, r, 1.) : vec3(.8), clamp(k, .015, .8));
    #include <colorspace_fragment>
  }`;

export type Reglages = { min: THREE.Vector3; ech: THREE.Vector3; jour?: THREE.Texture; nuit?: THREE.Texture; sondes: Sonde[]; /** force des lampes la nuit : 1 = comme calculé */ lampes?: number };
export function matiere(genre: "mur" | "voile" | "verre" | "feuille", r: Reglages) {
  if (genre === "feuille") return new THREE.ShaderMaterial({ vertexShader: SOMMET_F, fragmentShader: FEUILLE, side: THREE.DoubleSide, uniforms: { ...COMMUN, uMin: { value: r.min }, uEch: { value: r.ech }, uLampes: { value: r.lampes ?? 1 } } });
  const s = (i: number) => r.sondes[Math.min(i, r.sondes.length - 1)], loin = new THREE.Vector3(1e6, 1e6, 1e6);
  return new THREE.ShaderMaterial({
    vertexShader: SOMMET, fragmentShader: genre === "verre" ? VITRE : MUR, transparent: genre !== "mur", depthWrite: genre !== "verre", side: THREE.DoubleSide,
    uniforms: {
      ...COMMUN, uMin: { value: r.min }, uEch: { value: r.ech }, uJourT: { value: r.jour ?? null }, uNuitT: { value: r.nuit ?? r.jour ?? null }, uVoile: { value: genre === "voile" ? 0.86 : 1 }, uLampes: { value: r.lampes ?? 1 },
      uSonde0: { value: s(0)?.cible?.texture ?? null }, uSonde1: { value: s(1)?.cible?.texture ?? null }, uSonde2: { value: s(2)?.cible?.texture ?? null },
      uMin3: { value: [0, 1, 2].map((i) => (i < r.sondes.length ? r.sondes[i].min : loin)) }, uMax3: { value: [0, 1, 2].map((i) => (i < r.sondes.length ? r.sondes[i].max : loin)) }, uCentre3: { value: [0, 1, 2].map((i) => s(i)?.centre ?? new THREE.Vector3()) },
    },
  });
}

/** Le lointain : photos à 360° (sol, puis hauteur), de jour et de nuit. `uDecal` tourne la photo ; `uHaut` passe du sol à l'altitude. */
export function ciel() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uNuit: COMMUN.uNuit, uBasJ: { value: null }, uBasN: { value: null }, uHautJ: { value: null }, uHautN: { value: null }, uHaut: { value: 0 }, uDecalB: { value: 0 }, uDecalH: { value: 0 } },
    vertexShader: "varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }",
    fragmentShader: /* glsl */ `
      uniform sampler2D uBasJ, uBasN, uHautJ, uHautN; uniform float uNuit, uHaut, uDecalB, uDecalH; varying vec3 vD;
      vec3 lire(sampler2D t, vec3 d, float k) { float u = k + atan(-d.x, d.z) / 6.2831853; return textureLod(t, vec2(fract(u), .5 + asin(clamp(d.y, -1., 1.)) / 3.14159265), 0.).rgb; }
      vec3 moment(sampler2D j, sampler2D n, vec3 d, float k) { return uNuit < .001 ? lire(j, d, k) : uNuit > .999 ? lire(n, d, k) : mix(lire(j, d, k), lire(n, d, k), uNuit); }
      void main() { vec3 d = normalize(vD), c = uHaut < .001 ? moment(uBasJ, uBasN, d, uDecalB) : uHaut > .999 ? moment(uHautJ, uHautN, d, uDecalH) : mix(moment(uBasJ, uBasN, d, uDecalB), moment(uHautJ, uHautN, d, uDecalH), uHaut); gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m); o.frustumCulled = false; o.renderOrder = -10; return { objet: o, u: m.uniforms };
}
