// Moteur du chantier de démonstration. Une seule horloge (`t`, de 0 à 5) ; une image n'est calculée que si quelque chose a changé.
import * as THREE from "three";
import { COTE_PLAN, PALMIERS, ecritures, grue, palmier, traits, volume } from "./decor";
import { H, facades, structure } from "./immeuble";
import { HORLOGE, animer, assembler, claustra, cube, type Piece } from "./lots";

export type Moteur = { aller: (t: number) => void; arreter: () => void };
type Options = { sobre: boolean; force: boolean; pret: () => void; panne: () => void };

/** Moments clés : caméra (tour et hauteur en degrés, largeur et hauteur à cadrer en mètres, point visé) et lumière. */
type Cle = { t: number; az: number; el: number; l: number; h: number; y: number; haut: string; bas: string; sol: string; soleil: number; ambiance: number; soir: number };
const jour = { haut: "#33424f", bas: "#687a87", sol: "#5b6b77", soleil: 4, ambiance: 1.9, soir: 0 };
const CLES: Cle[] = [
  { t: 0, az: -24, el: 58, l: 30, h: 27, y: 0, haut: "#0f172a", bas: "#16213a", sol: "#1b2943", soleil: 1.4, ambiance: 0.8, soir: 0 },
  { t: 1, az: 26, el: 27, l: 32, h: 27, y: 7, haut: "#131d31", bas: "#2a3a50", sol: "#24344c", soleil: 1.8, ambiance: 0.9, soir: 0 },
  { ...jour, t: 1.7, az: 38, el: 17, l: 38, h: 32, y: 10 },
  { ...jour, t: 2.5, az: 44, el: 13, l: 40, h: 36, y: 13 },
  { ...jour, t: 3.2, az: 28, el: 9, l: 32, h: 27, y: 9.6 },
  { ...jour, t: 4.15, az: 17, el: 5, l: 27, h: 24, y: 9.4 },
  { t: 4.55, az: -8, el: 5, l: 30, h: 25, y: 9.4, haut: "#2b3448", bas: "#a8845c", sol: "#4a4a50", soleil: 1.5, ambiance: 0.85, soir: 0.2 },
  { t: 5, az: -29, el: 4.5, l: 32, h: 26, y: 9.2, haut: "#0d1526", bas: "#5e4a37", sol: "#1d2433", soleil: 0.22, ambiance: 0.42, soir: 1 },
];
const doux = (k: number) => k * k * (3 - 2 * k), entre = (a: number, b: number, k: number) => a + (b - a) * k;

const LUEUR = /* glsl */ `
  uniform float uT, uSoir;
  float allume(float g) { return g > .84 ? 0. : smoothstep(g * .9, g * .9 + .07, uSoir); }
  // Lumière qui sort d'un logement et touche son balcon : même tirage que la fenêtre (voir graine()).
  vec3 lueur(vec3 p, vec3 n) {
    if (p.z < 5.95 || p.z > 9.5 || abs(p.x) > 9.7 || uSoir < .01) return vec3(0.);
    float t = clamp(floor((p.x + 9.) / 4.5), 0., 3.), e = p.y < 3.8 ? 0. : floor((p.y - 3.8) / 3.2) + 1.;
    float g = t == 2. ? .03 : fract(t * .37 + e * .61 + .13), cx = -9. + (t + .5) * 4.5;
    float bord = 1. - smoothstep(1.7, 3., abs(p.x - cx)), face = clamp(.55 - n.z * .75 + abs(n.y) * .1, 0., 1.);
    return vec3(1., .56, .24) * allume(g) * exp(-(p.z - 6.) * .55) * bord * face * 1.5;
  }`;
const PIERRE = { tete: LUEUR, couleur: /* glsl */ `
  if (vBrut > .5) {
    // Béton brut, puis l'enduit monte de bas en haut.
    float peint = smoothstep(0., 1.6, (uT - ${(H.murs + 0.12).toFixed(2)}) * 27. - vM.y), banche = .96 + .04 * step(.06, fract(vM.y * .8 + .1));
    diffuseColor.rgb = mix(vec3(.40, .385, .36) * banche, diffuseColor.rgb, peint);
  }`, fin: "outgoingLight += diffuseColor.rgb * lueur(vM, normalize(cross(dFdx(vM), dFdy(vM))));" };

const VERRE_V = /* glsl */ `${HORLOGE}
  attribute vec3 aVitre; varying vec2 vP; varying vec3 vD; flat varying vec3 vV;
  void main() {
    vec3 q = arriver(position); vec4 w = modelMatrix * instanceMatrix * vec4(q, 1.); vec3 d = w.xyz - cameraPosition; vM = w.xyz; vBrut = 0.;
    vP = vec2(q.x * aVitre.x, q.y * aVitre.y); vV = aVitre;
    vD = vec3(dot(d, normalize(instanceMatrix[0].xyz)), d.y, -dot(d, normalize(instanceMatrix[2].xyz)));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
// Derrière chaque vitre, une fausse pièce est calculée par rayon : murs, plafond, rideaux et un meuble en ombre.
const VERRE_F = /* glsl */ `
  varying vec2 vP; varying vec3 vD; flat varying vec3 vV; varying vec3 vM; varying float vBrut; uniform vec3 uHaut, uBas; uniform float uJour; ${LUEUR}
  void main() {
    float h = fract(vV.z * 100.), genre = step(99.5, vV.z), g = genre > .5 ? .02 : floor(vV.z * 1000.) / 1000.; vec2 s = vV.xy; vec3 d = normalize(vD); d.z = max(d.z, .02);
    float prof = genre > .5 ? 1.6 : 4.2, tz = prof / d.z, tx = d.x > 0. ? (s.x * .5 - vP.x) / d.x : (-s.x * .5 - vP.x) / min(d.x, -1e-4), ty = d.y > 0. ? (s.y - vP.y) / max(d.y, 1e-4) : -vP.y / min(d.y, -1e-4);
    float k = min(tz, min(tx, ty)); vec3 p = vec3(vP, 0.) + d * k; vec3 mur = vec3(.86, .78, .66); float ombre = 1.;
    if (k == ty) { mur = d.y > 0. ? vec3(1., .94, .82) : vec3(.42, .29, .19); ombre = d.y > 0. ? 1.15 : .7; }
    else if (k == tx) ombre = .72;
    else if (genre < .5) {
      float x = p.x / s.x + h * .3 - .15;
      if (p.y < .78 && abs(x) < .3) mur = vec3(.20, .24, .29); else if (p.y > 1.3 && p.y < 2.1 && abs(x + .12) < .11) mur = vec3(.33, .40, .46);
    }
    float loin = length(vec3(p.x, p.y - s.y + .3, p.z - 2.)); vec3 piece = mur * ombre * vec3(1., .66, .34) * (1.5 / (1. + loin * loin * .28));
    float rideau = smoothstep(s.x * (.5 - .10 - h * .12), s.x * (.5 - .09 - h * .12), abs(vP.x)) * step(genre, .5);
    float pli = .8 + .2 * sin(vP.x * 26.); piece = mix(piece, vec3(1., .70, .40) * .62 * pli, rideau);
    vec3 eteint = mix(mur * ombre * .10, vec3(.42, .40, .36) * pli * .5, rideau) * (uJour * .75 + .12);
    float a = genre > .5 ? smoothstep(.02, .3, uSoir) : allume(g); vec3 c = mix(eteint, piece * 1.35, a);
    float f = pow(1. - clamp(d.z, 0., 1.), 3.), haut = clamp(.35 + d.y * -1.2 + .3, 0., 1.);
    c = mix(c, mix(uBas, uHaut, haut) * 1.15, (.16 + .7 * f) * (1. - a * .75));
    // Menuiseries sombres.
    float pas = s.x > 3. ? s.x / 4. : s.x / 2., bx = abs(fract((vP.x + s.x * .5) / pas + .5) - .5) * pas; bx = min(bx, s.x * .5 - abs(vP.x)); float by = min(vP.y, s.y - vP.y);
    c = mix(c, vec3(.035, .04, .05) * (.4 + uJour), 1. - smoothstep(.028, .045, min(bx, by)));
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const SOL_F = /* glsl */ `
  varying vec2 vS; uniform vec3 uSol; uniform float uPlan, uSoir;
  void main() {
    float r = length(vS * vec2(.86, 1.)), a = 1. - smoothstep(9., 30., r); vec2 q = abs(fract(vS / 1.5 + .5) - .5) * 1.5, w = fwidth(vS);
    float grille = max(1. - smoothstep(0., 1., q.x / max(w.x, .001) - .2), 1. - smoothstep(0., 1., q.y / max(w.y, .001) - .2));
    vec3 c = uSol + vec3(.55, .66, .8) * grille * .10 * uPlan;
    float devant = max(0., vS.y - 7.), large = 1. - smoothstep(7., 13., abs(vS.x));
    c += vec3(1., .52, .2) * uSoir * large * smoothstep(5.2, 8.5, vS.y) * exp(-devant * .42) * .42;
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;
const CIEL_F = /* glsl */ `varying vec2 vU; uniform vec3 uHaut, uBas; uniform float uHorizon;
  float bruit(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() { float k = clamp((vU.y - uHorizon) / (1.05 - uHorizon), 0., 1.); gl_FragColor = vec4(mix(uBas, uHaut, pow(k, .55)), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (bruit(gl_FragCoord.xy) - .5) / 200.; }`;

export function demarrer(boite: HTMLElement, o: Options): Moteur {
  const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !o.force });
  const tactile = matchMedia("(pointer: coarse)").matches, toile = rendu.domElement; toile.setAttribute("aria-hidden", "true"); toile.className = "absolute inset-0 size-full"; boite.append(toile);
  rendu.toneMapping = THREE.NeutralToneMapping; rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap; rendu.shadowMap.autoUpdate = false;
  let finesse = Math.min(devicePixelRatio, tactile ? 1.5 : 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 4, 220);

  const c = { uT: { value: 0 }, uSoir: { value: 0 }, uJour: { value: 1 }, uPlan: { value: 1 }, uHaut: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uSol: { value: new THREE.Color() }, uHorizon: { value: 0.5 } }, dessin = { uT: { value: o.sobre ? 1 : 0 } };
  const pierre = animer(new THREE.MeshLambertMaterial(), c, "pierre", PIERRE), feuille = animer(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), c, "feuille"), ombre = animer(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), c, "ombre");
  const trait = animer(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), dessin, "trait"), arete = animer(new THREE.MeshBasicMaterial({ toneMapped: false }), c, "arete");
  const ajouter = (g: THREE.BufferGeometry, l: Piece[], m: THREE.Material, om?: THREE.Material, dans: THREE.Object3D = scene) => { const x = assembler(g, l, m, om); dans.add(x); return x; };

  const f = facades(), un = cube(), g = grue(), fleche = new THREE.Group(), socle = new THREE.Group(); socle.position.set(-13.2, 0, -4.5); fleche.position.y = g.haut; socle.add(fleche); scene.add(socle);
  ajouter(un, [...structure(), ...f.cubes], pierre, ombre); ajouter(claustra(), f.blocs, pierre, ombre); ajouter(palmier(), PALMIERS, feuille, ombre);
  ajouter(un, g.mat, pierre, ombre, socle); ajouter(un, g.fleche, pierre, ombre, fleche); const aretes = ajouter(un, volume(), arete), lignes = ajouter(un, traits(), trait); lignes.renderOrder = 2;

  const vitres = assembler(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), f.vitres.map((v) => ({ p: v.p, d: [v.l, v.h, 1], tour: v.tour, couleur: "#fff", arrivee: [v.debut, 0.25] })), new THREE.ShaderMaterial({ uniforms: c, vertexShader: VERRE_V, fragmentShader: VERRE_F }));
  vitres.geometry.setAttribute("aVitre", new THREE.InstancedBufferAttribute(new Float32Array(f.vitres.flatMap((v) => [v.l, v.h, v.genre ? 100 : v.graine])), 3)); scene.add(vitres);

  const ciel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: c, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: CIEL_F })); ciel.frustumCulled = false; ciel.renderOrder = -10;
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: c, transparent: true, depthWrite: false, vertexShader: "varying vec2 vS; void main() { vS = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: SOL_F })); terrain.renderOrder = -9; terrain.position.y = -0.03;
  const portee = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.4, depthWrite: false })); portee.receiveShadow = true; portee.renderOrder = -8;
  const mots = new THREE.Mesh(new THREE.PlaneGeometry(COTE_PLAN, COTE_PLAN).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ecritures(tactile ? 1024 : 2048, getComputedStyle(document.body).fontFamily), transparent: true, depthWrite: false, toneMapped: false })); mots.position.y = 0.01; mots.renderOrder = 1;
  scene.add(ciel, terrain, portee, mots);

  const soleil = new THREE.DirectionalLight("#fff1d8", 1), ambiance = new THREE.HemisphereLight("#dfe8f2", "#7c6a55", 1); soleil.position.set(24, 27, 31); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(tactile ? 1024 : 2048); soleil.shadow.radius = 2; soleil.shadow.normalBias = 0.06; soleil.shadow.bias = -0.0006;
  Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 27, bottom: -20, near: 5, far: 90 }); soleil.target.position.set(0, 7, 0); scene.add(soleil, soleil.target, ambiance);

  let t = 0, cible = 0, image = 0, avant = 0, largeur = 1, hauteur = 1, fini = false, premiere = true, lentes = 0, comptees = 0;
  const a = new THREE.Color(), b = new THREE.Color(), teinte = (u: { value: THREE.Color }, x: string, y: string, k: number) => u.value.copy(a.set(x)).lerp(b.set(y), k), vise = new THREE.Vector3();
  const poser = () => {
    const i = Math.max(1, CLES.findIndex((x) => x.t >= t)), x = CLES[i - 1], y = CLES[i], k = (t - x.t) / (y.t - x.t), d = doux(k), v = (n: "az" | "el" | "l" | "h" | "y" | "soleil" | "ambiance" | "soir") => entre(x[n], y[n], d);
    c.uT.value = t; c.uSoir.value = v("soir"); soleil.intensity = v("soleil"); ambiance.intensity = v("ambiance"); c.uJour.value = Math.min(1, v("ambiance") * 0.7);
    teinte(c.uHaut, x.haut, y.haut, d); teinte(c.uBas, x.bas, y.bas, d); teinte(c.uSol, x.sol, y.sol, d); portee.material.opacity = Math.min(0.42, 0.12 + soleil.intensity * 0.12); soleil.color.set("#fff1d8").lerp(b.set("#ff9d55"), Math.min(1, c.uSoir.value * 4));
    const p = 1 - THREE.MathUtils.smoothstep(t, 1.5, 2.4); c.uPlan.value = p; trait.opacity = p; mots.material.opacity = p * THREE.MathUtils.smoothstep(dessin.uT.value, 0.65, 1); lignes.visible = mots.visible = p > 0; aretes.visible = t > 0.2 && t < 3.2; socle.visible = t > 0.9 && t < H.murs + 0.3;
    fleche.rotation.y = -0.2 - (t - 1) * 0.75;
    // Le texte occupe la gauche d'un écran large, ou le bas d'un téléphone : on cadre l'immeuble dans la place qui reste.
    const large = largeur > hauteur * 1.05, l = large ? largeur * 0.6 : largeur, h = large ? hauteur * 0.94 : hauteur * 0.56, champ = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(v("l") * hauteur / (l * champ), v("h") * hauteur / (h * champ)) * (large ? 1 : 0.94), az = THREE.MathUtils.degToRad(v("az")), el = THREE.MathUtils.degToRad(v("el"));
    vise.set(0, v("y"), 0.6); camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(vise); camera.near = Math.max(1, dist - 45); camera.far = dist + 70; camera.lookAt(vise);
    camera.setViewOffset(largeur, hauteur, large ? -largeur * 0.19 : 0, large ? 0 : hauteur * 0.2, largeur, hauteur);
    const loin = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az)).multiplyScalar(60); loin.project(camera); c.uHorizon.value = THREE.MathUtils.clamp(loin.y * 0.5 + 0.5, -0.2, 0.9);
  };
  const mesurer = (ms: number) => {
    // Trop lent : d'abord moins de points à l'écran, puis les images.
    if (o.force || document.hidden) return; comptees++; if (ms > 45) lentes++;
    if (comptees < 24) return; const mauvais = lentes > 12; comptees = lentes = 0;
    if (mauvais) { if (finesse > 1) { finesse = 1; tailler(); } else o.panne(); }
  };
  const dessiner = (maintenant: number) => {
    image = 0; if (fini) return; const ms = maintenant - avant, suite = avant > 0 && ms < 400; avant = maintenant; const pas = suite ? Math.min(ms, 60) / 1000 : 1 / 60;
    if (dessin.uT.value < 1) dessin.uT.value = Math.min(1, dessin.uT.value + pas / 1.9);
    const ecart = cible - t, bouge = Math.abs(ecart) > 0.0008; if (bouge) t += o.sobre ? ecart : ecart * (1 - Math.exp(-pas * 7)); else t = cible;
    poser(); if (bouge || premiere) rendu.shadowMap.needsUpdate = true; rendu.render(scene, camera);
    if (premiere) { premiere = false; o.pret(); } else if (suite) mesurer(ms);
    if (fini) return; if (bouge || dessin.uT.value < 1) demander(); else avant = 0;
  };
  const demander = () => { image ||= requestAnimationFrame(dessiner); };
  const tailler = () => { largeur = boite.clientWidth || 1; hauteur = boite.clientHeight || 1; rendu.setPixelRatio(finesse); rendu.setSize(largeur, hauteur, false); camera.aspect = largeur / hauteur; demander(); };
  const taille = new ResizeObserver(tailler); taille.observe(boite);
  const perdu = (e: Event) => { e.preventDefault(); if (!fini) o.panne(); }; toile.addEventListener("webglcontextlost", perdu);
  return {
    aller: (v) => { const n = Math.max(0, Math.min(5, v)); if (n !== cible) { cible = n; demander(); } },
    arreter: () => {
      if (fini) return; fini = true; cancelAnimationFrame(image); taille.disconnect(); toile.removeEventListener("webglcontextlost", perdu);
      scene.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); const m = x.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.dispose(); if (x instanceof THREE.InstancedMesh) x.dispose(); } });
      ombre.dispose(); soleil.shadow.dispose(); rendu.dispose(); rendu.forceContextLoss(); toile.remove();
    },
  };
}
