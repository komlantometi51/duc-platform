// Affiche un modèle GLB ou une photo à 360°. Chargé seulement quand le visiteur ouvre la visite.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type Vue = "ensemble" | "dedans";
export type Moteur = { changer: (v: Vue) => void; ouvrir: (url: string) => Promise<void>; tenir: (t: string, oui: boolean) => void; zoomer: (f: number) => void; depart: () => void; arreter: () => void };
const borner = THREE.MathUtils.clamp;

export async function demarrer(boite: HTMLElement, genre: "MODELE_3D" | "PHOTOS_360", url: string, avance: (p: number) => void): Promise<Moteur> {
  const rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.05, 500), el = rendu.domElement;
  const modele = genre === "MODELE_3D"; let vue: Vue = modele ? "ensemble" : "dedans", image = 0, fin = false, avant = 0;
  rendu.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.5 : 2)); rendu.toneMapping = modele ? THREE.NeutralToneMapping : THREE.NoToneMapping;
  Object.assign(el.style, { display: "block", width: "100%", height: "100%", touchAction: "none" }); el.setAttribute("aria-hidden", "true"); boite.prepend(el);
  const orbite = { angle: 0.6, hauteur: 0.7, zoom: 1 }, regard = { x: 0, z: 0, cap: 0, tangage: 0, fov: 70 }, touches = new Set<string>();
  const boiteM = new THREE.Box3(), centre = new THREE.Vector3(), taille = new THREE.Vector3(); let sphere: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null = null;

  const dessiner = (t: number) => {
    image = 0; if (fin) return; const dt = Math.min(0.05, (t - avant) / 1000 || 0.016); avant = t;
    const l = (k: string) => (touches.has(k) ? 1 : 0), av = l("avant") - l("arriere"), co = l("droite") - l("gauche"), to = l("tourne-g") - l("tourne-d"); let actif = false;
    if (vue === "dedans") {
      if (to) { regard.cap += to * dt * 1.6; actif = true; }
      if (modele && (av || co)) { const v = 1.8 * dt, r = regard; r.x = borner(r.x + (-Math.sin(r.cap) * av + Math.cos(r.cap) * co) * v, boiteM.min.x - 3, boiteM.max.x + 3); r.z = borner(r.z + (-Math.cos(r.cap) * av - Math.sin(r.cap) * co) * v, boiteM.min.z - 3, boiteM.max.z + 3); actif = true; }
      cam.fov = modele ? 65 : regard.fov; cam.position.set(modele ? regard.x : 0, modele ? boiteM.min.y + 1.6 : 0, modele ? regard.z : 0); cam.rotation.set(regard.tangage, regard.cap, 0, "YXZ"); cam.near = 0.05;
    } else {
      if (co || to) { orbite.angle += (to - co) * dt * 1.6; actif = true; } if (av) { orbite.hauteur = borner(orbite.hauteur + av * dt, 0.02, 1.5); actif = true; }
      const r = taille.length() / 2 || 1, d = r / Math.sin(0.39 * Math.min(1, cam.aspect)) * orbite.zoom; cam.fov = 45; cam.near = Math.max(0.01, d / 200); cam.position.setFromSphericalCoords(d, Math.PI / 2 - orbite.hauteur, orbite.angle).add(centre); cam.lookAt(centre);
    }
    cam.updateProjectionMatrix(); rendu.render(scene, cam); if (actif) demander();
  };
  const demander = () => { if (!image && !fin) { image = requestAnimationFrame(dessiner); } };
  const mesurer = new ResizeObserver(() => { const w = boite.clientWidth, h = boite.clientHeight; if (w && h) { rendu.setSize(w, h, false); cam.aspect = w / h; demander(); } }); mesurer.observe(boite);

  const doigts = new Map<number, { x: number; y: number }>(); let ecart = 0;
  const zoomer = (f: number) => { if (vue === "ensemble") orbite.zoom = borner(orbite.zoom * f, 0.2, 2.5); else if (!modele) regard.fov = borner(regard.fov * f, 35, 90); demander(); };
  const bas = (e: PointerEvent) => { doigts.set(e.pointerId, { x: e.clientX, y: e.clientY }); ecart = 0; };
  const bouger = (e: PointerEvent) => {
    const d = doigts.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (doigts.size === 2) { const [a, b] = [...doigts.values()], n = Math.hypot(a.x - b.x, a.y - b.y); if (ecart) zoomer(ecart / n); ecart = n; return; }
    if (vue === "ensemble") { orbite.angle -= dx * 0.006; orbite.hauteur = borner(orbite.hauteur + dy * 0.005, 0.02, 1.5); } else { const k = cam.fov / Math.max(200, boite.clientHeight) * 0.0175; regard.cap += dx * k; regard.tangage = borner(regard.tangage + dy * k, -1.4, 1.4); }
    demander();
  };
  const leve = (e: PointerEvent) => { doigts.delete(e.pointerId); ecart = 0; }, molette = (e: WheelEvent) => { if (!boite.contains(document.activeElement)) return; e.preventDefault(); zoomer(e.deltaY > 0 ? 1.1 : 0.9); };
  el.addEventListener("pointerdown", bas); addEventListener("pointermove", bouger); addEventListener("pointerup", leve); addEventListener("pointercancel", leve); el.addEventListener("wheel", molette, { passive: false });

  const vider = (o: THREE.Object3D) => o.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); for (const m of [x.material].flat() as THREE.Material[]) { for (const t of Object.values(m)) if (t instanceof THREE.Texture) t.dispose(); m.dispose(); } } });
  const arreter = () => { fin = true; cancelAnimationFrame(image); mesurer.disconnect(); el.removeEventListener("pointerdown", bas); removeEventListener("pointermove", bouger); removeEventListener("pointerup", leve); removeEventListener("pointercancel", leve); vider(scene); rendu.dispose(); el.remove(); };
  const ouvrir = async (u: string) => {
    if (modele) {
      const g = await new GLTFLoader().loadAsync(u, (e) => { if (e.total) avance(e.loaded / e.total); }); if (fin) return; g.scene.updateMatrixWorld(true); boiteM.setFromObject(g.scene); boiteM.getCenter(centre); boiteM.getSize(taille);
      scene.background = new THREE.Color("#e6ebee"); scene.add(new THREE.HemisphereLight("#ffffff", "#d9cfc0", 2.6)); const s = new THREE.DirectionalLight("#fff3df", 1.8); s.position.set(-0.6, 1.4, 1).multiplyScalar(10); scene.add(s, g.scene); regard.x = centre.x; regard.z = centre.z;
    } else {
      const t = await new THREE.TextureLoader().loadAsync(u); if (fin) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace;
      if (sphere) { sphere.material.map?.dispose(); sphere.material.map = t; } else { const g = new THREE.SphereGeometry(50, 64, 40); g.scale(-1, 1, 1); sphere = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t })); scene.add(sphere); }
      Object.assign(regard, { cap: 0, tangage: 0, fov: 70 });
    }
    boite.dataset.pret = "true"; demander();
  };
  const moteur: Moteur = {
    changer: (v) => { vue = v; demander(); }, ouvrir, zoomer, arreter, tenir: (t, oui) => { if (oui) { touches.add(t); avant = performance.now(); } else touches.delete(t); demander(); },
    depart: () => { Object.assign(orbite, { angle: 0.6, hauteur: 0.7, zoom: 1 }); Object.assign(regard, { x: centre.x, z: centre.z, cap: 0, tangage: 0, fov: 70 }); demander(); },
  };
  try { await ouvrir(url); } catch (e) { arreter(); throw e; }
  return moteur;
}
