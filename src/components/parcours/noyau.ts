// Moteur commun des visites 3D : lieux chargés au fur et à mesure, personnage que l'on suit, caméra qui ne traverse pas les murs.
import * as THREE from "three";
import { lireFormes, lireHomme, lireImage } from "./fichiers";
import { Sol, type Point, type SolBrut } from "./grille";
import { Homme } from "./homme";
import { COMMUN, ciel, matiere, type Sonde } from "./matieres";

export type Eclairage = { jour: [string, string, number, string, number]; nuit: [string, string, number, string, number]; vers: [number, number, number] }; // ciel, sol, force, soleil, force
export type DefLieu = { lampes?: number; cle: string; atlas: string[]; origine: [number, number, number]; tourne?: number; sol?: boolean; sondes: { centre: [number, number, number]; min: [number, number, number]; max: [number, number, number] }[]; lumiere: Eclairage };
export type Lieu = DefLieu & { groupe: THREE.Group; grille: Sol | null; sondes3: Sonde[]; murs: THREE.ShaderMaterial[][]; nuitPrete: boolean };
export type Etat = { lieu: string; action: "attente" | "marche" | "montee" | "arret"; etage: number; guidee: boolean; charge: boolean };
export type Options = { base: string; force: boolean; petit: boolean; dire: (e: Partial<Etat>) => void; panne: () => void };
export class Annule extends Error {}

const V = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
export const doux = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (k * 6 - 15) + 10));
const tour2 = (d: number) => d - Math.PI * 2 * Math.round(d / (Math.PI * 2));

export class Noyau {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(56, 1, 0.06, 4000); readonly rendu: THREE.WebGLRenderer; readonly fond = ciel(); homme!: Homme;
  readonly lieux = new Map<string, Lieu>(); private attentes = new Map<string, Promise<Lieu>>(); readonly fin = new AbortController(); readonly pos = new THREE.Vector3(); lieu = ""; nuit = false; private nuitVoulue = 0;
  private hemi = new THREE.HemisphereLight("#fff", "#888", 1); private soleil = new THREE.DirectionalLight("#fff", 1);
  // Caméra : angle et hauteur autour du personnage, avec ce que le visiteur ajoute à la main.
  lacet = 0; private lacetVu = 0; tangage = 0.12; private main = { x: 0, y: 0, t: 0 }; recul = 3; private reculVu = 3; epaule = 0.72; private epauleVue = 0.72; champ = 56;
  /** Caméra de cinéma : si elle existe, elle remplace la caméra qui suit. Renvoie sa part (1 = entière, 0 = finie). */
  cinema: ((t: number, dt: number, p: THREE.Vector3, v: THREE.Vector3) => number) | null = null; decalage = 0;
  private image = 0; private avant = 0; temps = 0; private suite: { points: THREE.Vector3[]; ok: () => void; non: (e: Error) => void } | null = null; private vitesse = 0; vitesseMax = 1.65; ordre = 0; visible = true; /** Faux pendant une montée : les flèches du clavier attendent. */ libre = true;
  private lents = 0; private mesures = 0; private ratio: number; private obs: ResizeObserver; private vue: IntersectionObserver; private clavier = new Set<string>(); private tmp = new THREE.Vector3(); private p2 = new THREE.Vector3(); private v2 = new THREE.Vector3(); private repere: THREE.Mesh; toucher: ((p: Point) => void) | null = null; chaque: ((dt: number) => void) | null = null;

  constructor(readonly boite: HTMLElement, readonly o: Options) {
    this.rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: !o.force }); this.ratio = Math.min(devicePixelRatio, o.petit ? 1.6 : 1.75);
    this.rendu.setPixelRatio(this.ratio); this.rendu.domElement.className = "block size-full touch-none"; this.rendu.domElement.setAttribute("aria-hidden", "true"); boite.appendChild(this.rendu.domElement);
    this.scene.add(this.fond.objet, this.hemi, this.soleil, this.soleil.target);
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; x.strokeStyle = "#D6B36A"; x.lineWidth = 9; x.beginPath(); x.arc(64, 64, 46, 0, 7); x.stroke(); x.fillStyle = "#F2E5C2"; x.beginPath(); x.arc(64, 64, 12, 0, 7); x.fill();
    this.repere = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0 })); this.repere.renderOrder = 1; this.scene.add(this.repere);
    this.obs = new ResizeObserver(() => this.cadrer()); this.obs.observe(boite); this.vue = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }); this.vue.observe(boite); this.cadrer(); this.souris();
    this.rendu.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); o.panne(); }, { signal: this.fin.signal });
  }
  private cadrer() { const l = this.boite.clientWidth || 1, h = this.boite.clientHeight || 1; this.rendu.setSize(l, h, false); this.camera.aspect = l / h; this.camera.updateProjectionMatrix(); }

  async preparer() { const { geo, os } = await lireHomme(`${this.o.base}/bonhomme.bin`, this.fin.signal); this.homme = new Homme(geo, os); this.scene.add(this.homme.groupe); }

  // --- lieux -----------------------------------------------------------------------------------------------------
  charger(d: DefLieu): Promise<Lieu> {
    let a = this.attentes.get(d.cle); if (!a) { a = this.lire(d); this.attentes.set(d.cle, a); a.catch(() => this.attentes.delete(d.cle)); } return a;
  }
  private url(l: { cle: string }, atlas: string, nuit: boolean) { return `${this.o.base}/${l.cle}-${atlas}-${nuit ? "nuit" : "jour"}.webp`; }
  private async lire(d: DefLieu): Promise<Lieu> {
    const s = this.fin.signal, nuit = this.nuit, an = { anisotropy: Math.min(8, this.rendu.capabilities.getMaxAnisotropy()), generateMipmaps: true };
    const [formes, brut, ...im] = await Promise.all([lireFormes(`${this.o.base}/${d.cle}.bin`, s), d.sol === false ? null : fetch(`${this.o.base}/${d.cle}.json`, { signal: s }).then((r) => { if (!r.ok) throw new Error(d.cle); return r.json() as Promise<SolBrut>; }), ...d.atlas.map((x) => lireImage(this.url(d, x, nuit), s, an))]);
    const g = new THREE.Group(); g.position.set(...d.origine); g.rotation.y = d.tourne ?? 0; g.visible = false; g.updateMatrixWorld(true); this.scene.add(g);
    const sondes3 = d.sondes.map((q) => ({ centre: V(q.centre), min: V(q.min), max: V(q.max), cible: new THREE.WebGLCubeRenderTarget(this.o.petit ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) })), murs: THREE.ShaderMaterial[][] = d.atlas.map(() => []);
    for (const f of formes) {
      const genre = f.nom === "verre" ? "verre" : f.nom === "feuille" ? "feuille" : f.nom.startsWith("voile") ? "voile" : "mur", k = d.atlas.indexOf(f.nom.slice(-1)), t = genre === "verre" || genre === "feuille" ? undefined : im[k], m = matiere(genre, { min: f.min, ech: f.ech, jour: t, nuit: t, sondes: sondes3, lampes: d.lampes }), o = new THREE.Mesh(f.geo, m);
      o.frustumCulled = false; o.renderOrder = genre === "mur" || genre === "feuille" ? 0 : genre === "voile" ? 3 : 4; g.add(o); if (t) murs[k].push(m);
    }
    const l: Lieu = { ...d, groupe: g, grille: brut ? new Sol(brut) : null, sondes3, murs, nuitPrete: false }; this.lieux.set(d.cle, l); await this.rendu.compileAsync(g, this.camera, this.scene).catch(() => undefined); this.sonder(l); if (this.nuit !== nuit) await this.eclairer(l); return l;
  }
  /** Photographie le lieu depuis son centre : c'est ce que montrent les reflets. */
  sonder(l: Lieu) {
    const vus = this.scene.children.filter((o) => o !== l.groupe && o !== this.fond.objet && o.visible); vus.forEach((o) => { o.visible = false; }); const v = l.groupe.visible; l.groupe.visible = true; COMMUN.uReflets.value = 0; const cubes = (b: boolean) => l.groupe.traverse((o) => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms; if (u?.uSonde0) [u.uSonde0, u.uSonde1, u.uSonde2].forEach((x, i) => { x.value = b ? l.sondes3[Math.min(i, l.sondes3.length - 1)].cible!.texture : null; }); }); cubes(false);
    for (const s of l.sondes3) { const c = new THREE.CubeCamera(0.05, 3000, s.cible!); s.centre = V(l.sondes[l.sondes3.indexOf(s)].centre).add(l.groupe.position); const d = l.sondes[l.sondes3.indexOf(s)]; s.min.copy(V(d.min)).add(l.groupe.position); s.max.copy(V(d.max)).add(l.groupe.position); c.position.copy(s.centre); this.scene.add(c); c.update(this.rendu, this.scene); this.scene.remove(c); }
    l.groupe.traverse((o) => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms; if (u?.uMin3) { u.uMin3.value = [0, 1, 2].map((i) => l.sondes3[i]?.min ?? new THREE.Vector3(1e6, 1e6, 1e6)); u.uMax3.value = [0, 1, 2].map((i) => l.sondes3[i]?.max ?? new THREE.Vector3(1e6, 1e6, 1e6)); u.uCentre3.value = [0, 1, 2].map((i) => l.sondes3[Math.min(i, l.sondes3.length - 1)].centre); } });
    cubes(true); COMMUN.uReflets.value = 1; l.groupe.visible = v; vus.forEach((o) => { o.visible = true; });
  }
  placer(l: Lieu, y: number) { if (Math.abs(l.groupe.position.y - y) < 1e-3) return; l.groupe.position.y = y; l.groupe.updateMatrixWorld(true); this.sonder(l); }
  private async eclairer(l: Lieu) {
    const c = this.nuit ? "uNuitT" : "uJourT", autre = this.nuit ? "uJourT" : "uNuitT"; if (l.nuitPrete || l.murs.every((m) => m.length === 0)) return;
    const im = await Promise.all(l.atlas.map((a) => lireImage(this.url(l, a, this.nuit), this.fin.signal, { anisotropy: Math.min(8, this.rendu.capabilities.getMaxAnisotropy()), generateMipmaps: true })));
    l.murs.forEach((ms, i) => ms.forEach((m) => { m.uniforms[c].value = im[i]; if (!m.uniforms[autre].value) m.uniforms[autre].value = im[i]; })); im.forEach((t) => this.rendu.initTexture(t)); l.nuitPrete = true;
  }
  /** Passe du jour à la nuit, en fondu. */
  async changerMoment(nuit: boolean, avant: () => Promise<void>) { if (nuit === this.nuit) return; this.nuit = nuit; await Promise.all([avant(), ...[...this.lieux.values()].map((l) => this.eclairer(l))]); this.nuitVoulue = this.nuit ? 1 : 0; this.aSonder = true; }
  private aSonder = false;

  // --- personnage ------------------------------------------------------------------------------------------------
  monde(l: Lieu, p: Point, y = l.groupe.position.y) { const v = new THREE.Vector3(p.x, 0, -p.y); if (l.tourne) v.applyAxisAngle(new THREE.Vector3(0, 1, 0), l.tourne); return v.add(new THREE.Vector3(l.groupe.position.x, y, l.groupe.position.z)); }
  local(l: Lieu, v: THREE.Vector3): Point { const w = this.tmp.set(v.x - l.groupe.position.x, 0, v.z - l.groupe.position.z); if (l.tourne) w.applyAxisAngle(new THREE.Vector3(0, 1, 0), -l.tourne); return { x: w.x, y: -w.z }; }
  poser(p: THREE.Vector3, cap: number) { this.pos.copy(p); this.homme.cap = this.homme.vise = cap; this.lacet = this.lacetVu = cap; this.suite = null; }
  suivre(points: THREE.Vector3[]) { this.suite?.non(new Annule()); return new Promise<void>((ok, non) => { this.suite = { points: [...points], ok, non }; }); }
  arreter1() { this.suite?.non(new Annule()); this.suite = null; }
  async marcher(l: Lieu, but: Point) { const c = l.grille!.chemin(this.local(l, this.pos), but); if (!c) return; const f = this.monde(l, c[c.length - 1]); this.repere.position.set(f.x, l.groupe.position.y + 0.02, f.z); (this.repere.material as THREE.MeshBasicMaterial).opacity = 1; await this.suivre(c.map((p) => this.monde(l, p))); }
  tournerVers(cap: number) { this.homme.vise = cap; this.lacet = cap; }
  attendre(s: number, n = this.ordre) { return new Promise<void>((ok, non) => { const f = this.temps + s; this.minuteurs.push(() => { if (n !== this.ordre) { non(new Annule()); return true; } if (this.temps >= f) { ok(); return true; } return false; }); }); }
  /** Anime une valeur de 0 à 1 pendant `s` secondes, sans pouvoir être interrompue. */
  animer(s: number, f: (k: number) => void) { const d = this.temps; return new Promise<void>((ok) => { this.minuteurs.push(() => { const k = Math.min(1, (this.temps - d) / s); f(k); if (k >= 1) { ok(); return true; } return false; }); }); }
  private minuteurs: (() => boolean)[] = [];

  private avancer(dt: number) {
    const s = this.suite; let v = 0;
    if (s) {
      const b = s.points[0], dx = b.x - this.pos.x, dz = b.z - this.pos.z, d = Math.hypot(dx, dz); let reste = d; for (let i = 1; i < s.points.length; i++) reste += s.points[i].distanceTo(s.points[i - 1]);
      this.vitesse += (Math.min(this.vitesseMax, 0.35 + reste * 1.6) - this.vitesse) * Math.min(1, dt * 5); v = this.vitesse; const pas = Math.min(d, v * dt); if (d > 0.02) { this.homme.vise = Math.atan2(dx, dz); this.lacet = this.homme.vise; this.pos.x += (dx / d) * pas; this.pos.z += (dz / d) * pas; this.pos.y += (b.y - this.pos.y) * (pas / Math.max(d, 1e-3)); }
      if (d - pas < 0.03) { s.points.shift(); if (!s.points.length) { this.suite = null; this.vitesse = 0; s.ok(); } }
    } else if (this.clavier.size && this.cinema === null) v = this.auClavier(dt);
    else this.vitesse = 0;
    return v;
  }
  private auClavier(dt: number) {
    const t = (n: string) => (this.clavier.has(n) ? 1 : 0), av = t("ArrowUp") - t("ArrowDown"), co = t("ArrowRight") - t("ArrowLeft"); this.lacet -= co * dt * 1.7; this.lacetVu -= co * dt * 1.7; if (!av) { this.homme.vise = this.lacet; return 0; }
    const l = this.lieux.get(this.lieu); if (!l?.grille) return 0; this.homme.vise = this.lacet + (av < 0 ? Math.PI : 0); const p = this.tmp.set(Math.sin(this.homme.vise), 0, Math.cos(this.homme.vise)).multiplyScalar(1.5 * dt).add(this.pos).clone(); if (!l.grille.libre(this.local(l, p))) return 0; this.pos.copy(p); return 1.5;
  }

  // --- caméra ----------------------------------------------------------------------------------------------------
  /** Dans un escalier, la caméra reste dans ce volume au lieu de buter sur les marches. */
  private compte = 0; private bas = 0; private bandeau = 0; // la barre du bas ne doit pas cacher les pieds du visiteur
  cage: THREE.Box3 | null = null;
  private filmer(dt: number, marche: boolean) {
    if (marche) { this.main.t -= dt; if (this.main.t < 0) { this.main.x *= Math.exp(-dt * 1.4); this.main.y *= Math.exp(-dt * 1.4); } }
    this.lacetVu += tour2(this.lacet - this.lacetVu) * (1 - Math.exp(-dt * (marche ? 1.9 : 1.5))); const a = this.lacetVu + this.main.x + (marche ? 0 : Math.sin(this.temps * 0.22) * 0.10), b = Math.min(1.05, Math.max(-0.32, this.tangage + this.main.y));
    const tete = this.v2.copy(this.pos); tete.y += 1.52; const cx = Math.cos(a), sx = Math.sin(a), l = this.lieux.get(this.lieu), cote = this.epauleVue += (this.epaule * (this.camera.aspect < 0.8 ? 0.45 : 1) - this.epauleVue) * (1 - Math.exp(-dt * 1.8)); let k = 1; const vx = -sx * Math.cos(b), vz = -cx * Math.cos(b);
    // la caméra recule jusqu'au premier mur
    if (this.cage) k = 1; else if (l?.grille) { const n = 26; for (let i = 1; i <= n; i++) { const r = i / n, q = this.tmp.set(tete.x + (vx * this.recul - cx * cote) * r, 0, tete.z + (vz * this.recul + sx * cote) * r).clone(); if (l.grille.opaque(this.local(l, q))) { k = Math.max(0.02, (i - 1.6) / n); break; } } }
    const vise = this.recul * k; this.reculVu += (vise - this.reculVu) * (vise < this.reculVu ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 2.2)); const r = this.reculVu, f = r / this.recul;
    const p = this.p2.set(tete.x + vx * r - cx * cote * f, tete.y + Math.sin(b) * r + 0.12, tete.z + vz * r + sx * cote * f), w = tete.clone().add(this.tmp.set(sx * 3 - cx * cote * f, -Math.sin(b) * 3 - 0.08, cx * 3 + sx * cote * f));
    if (this.cage) this.cage.clampPoint(p, p);
    let part = 0; if (this.cinema) { const cp = p.clone(), cv = w.clone(); part = this.cinema(this.temps, dt, cp, cv); p.lerp(cp, part); w.lerp(cv, part); if (part <= 0) this.cinema = null; }
    this.camera.position.copy(p); this.camera.lookAt(w); const large = this.camera.aspect, fov = this.champ + (large < 0.8 ? 12 : 0) + (1 - f) * 12 - part * 6 * (this.decalage ? 1 : 0); if (Math.abs(this.camera.fov - fov) > 0.05) this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
    if (this.compte++ % 20 === 0) this.bas = (this.boite.parentElement?.querySelector<HTMLElement>("[data-hud]")?.offsetHeight ?? 0) * 0.45; this.bandeau += (this.bas - this.bandeau) * Math.min(1, dt * 3); const w2 = this.boite.clientWidth, h2 = this.boite.clientHeight; this.camera.setViewOffset(w2, h2, -this.decalage * w2, (large < 1 ? this.decalage * h2 * 0.6 : 0) + this.bandeau, w2, h2);
    return Math.min(1, Math.max(0, (p.distanceTo(tete) - 0.45) / 0.5));
  }
  recaler() { this.lacetVu = this.lacet; this.main.x = this.main.y = 0; }
  private souris() {
    const c = this.boite, s = { signal: this.fin.signal }; let d: { x: number; y: number; l: number; id: number } | null = null;
    c.addEventListener("pointerdown", (e) => { if ((e.target as HTMLElement).closest("button,a,input,label,[data-hud]")) return; d = { x: e.clientX, y: e.clientY, l: 0, id: e.pointerId }; }, s);
    addEventListener("pointermove", (e) => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.l += Math.abs(dx) + Math.abs(dy); if (d.l > 6 && !this.decalage) { this.main.x -= dx * 0.0052; this.main.y = Math.min(0.9, Math.max(-0.45, this.main.y + dy * 0.0036)); this.main.t = 3; } }, s);
    addEventListener("pointerup", (e) => { if (!d || e.pointerId !== d.id) return; if (d.l <= 6) this.clic(e.clientX, e.clientY); d = null; }, s); addEventListener("pointercancel", () => { d = null; }, s);
    c.addEventListener("keydown", (e) => { if (e.key.startsWith("Arrow") && (e.target as HTMLElement) === c && !this.decalage && this.libre) { e.preventDefault(); if (this.suite) { this.ordre++; this.arreter1(); this.o.dire({ guidee: false }); } this.clavier.add(e.key); } }, s); c.addEventListener("keyup", (e) => this.clavier.delete(e.key), s); c.addEventListener("blur", () => this.clavier.clear(), s);
  }
  private clic(cx: number, cy: number) {
    const l = this.lieux.get(this.lieu); if (!l?.grille || !this.toucher || this.decalage) return; const b = this.boite.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2), this.camera);
    const o = r.ray.origin, d = r.ray.direction, y0 = l.groupe.position.y; let bon: Point | null = null; for (let t = 0.3; t < 60; t += 0.06) { const q = new THREE.Vector3().copy(d).multiplyScalar(t).add(o), p = this.local(l, q), h = q.y - y0; if (h < 0) { bon = p; break; } if (t > 0.8 && h < 2 && l.grille.opaque(p)) break; if (h < 2.2) bon = p; }
    const f = bon && l.grille.proche(bon, 2.2); if (f) this.toucher(f);
  }

  // --- boucle ----------------------------------------------------------------------------------------------------
  demarrer() { this.avant = performance.now(); const pas = (n: number) => { this.image = requestAnimationFrame(pas); const brut = (n - this.avant) / 1000; this.avant = n; if (!this.visible || document.hidden) return; this.tourner(Math.min(0.05, Math.max(0, brut)), brut); }; this.image = requestAnimationFrame(pas); }
  /** Avance de `s` secondes sans dessiner : utilisé par les essais automatiques. */
  async passer(s: number) { for (let t = 0; t < s; t += 0.05) { this.calculer(0.05); await Promise.resolve(); await Promise.resolve(); if (Math.round(t * 20) % 10 === 0) await new Promise((r) => setTimeout(r)); } }
  tourner(dt: number, brut = dt) { this.calculer(dt); this.rendu.render(this.scene, this.camera); this.surveiller(brut); }
  private calculer(dt: number) {
    this.temps += dt; COMMUN.uTemps.value = this.temps; this.minuteurs = this.minuteurs.filter((m) => !m()); this.chaque?.(dt); const n = COMMUN.uNuit; if (n.value !== this.nuitVoulue) { n.value = Math.abs(this.nuitVoulue - n.value) < 0.01 ? this.nuitVoulue : n.value + (this.nuitVoulue - n.value) * Math.min(1, dt * 3.2); } else if (this.aSonder) { this.aSonder = false; for (const l of this.lieux.values()) this.sonder(l); }
    const v = this.avancer(dt), op = this.filmer(dt, v > 0.05); this.homme.groupe.position.copy(this.pos); this.homme.animer(dt, v, op); const r = this.repere.material as THREE.MeshBasicMaterial; r.opacity = Math.max(0, r.opacity - dt * 0.7); this.repere.scale.setScalar(1 + (1 - r.opacity) * 0.5);
    const e = this.lieux.get(this.lieu)?.lumiere; if (e) { const q = n.value, m = (i: 0 | 1 | 3) => new THREE.Color(e.jour[i]).lerp(new THREE.Color(e.nuit[i]), q); this.hemi.color.copy(m(0)); this.hemi.groundColor.copy(m(1)); this.hemi.intensity = THREE.MathUtils.lerp(e.jour[2], e.nuit[2], q); this.soleil.color.copy(m(3)); this.soleil.intensity = THREE.MathUtils.lerp(e.jour[4], e.nuit[4], q); this.soleil.target.position.copy(this.pos); this.soleil.position.copy(this.pos).add(V(e.vers).multiplyScalar(10)); }
  }
  /** Appareil lent : moins de points d'abord, puis la version légère. */
  private surveiller(dt: number) { if (this.o.force) return; if (dt > 0.4) return; this.mesures++; this.lents += dt; if (this.mesures < 40) return; const m = this.lents / this.mesures; this.mesures = this.lents = 0; if (m > 0.028 && this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.8); this.rendu.setPixelRatio(this.ratio); this.cadrer(); } else if (m > 0.085) this.o.panne(); }
  detruire() { cancelAnimationFrame(this.image); this.fin.abort(); this.obs.disconnect(); this.vue.disconnect(); this.suite?.non(new Annule()); this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { for (const u of Object.values((x as THREE.ShaderMaterial).uniforms ?? {})) (u.value as THREE.Texture | null)?.dispose?.(); x.dispose(); } }); for (const l of this.lieux.values()) for (const s of l.sondes3) s.cible?.dispose(); this.rendu.dispose(); this.rendu.forceContextLoss(); this.rendu.domElement.remove(); COMMUN.uNuit.value = 0; }
}
