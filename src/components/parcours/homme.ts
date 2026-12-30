// Le personnage : squelette simple et marche calculée (hanches, genoux, chevilles, bras opposés aux jambes).
import * as THREE from "three";
import type { Os } from "./fichiers";

const RAD = Math.PI / 180, cloche = (x: number, l: number) => { const d = x - Math.round(x); return Math.exp(-((d / l) ** 2)); };
const FOULEE = 1.42;

export class Homme {
  readonly groupe = new THREE.Group(); private corps = new THREE.Group(); private os = new Map<string, THREE.Bone>(); private rep = new Map<string, THREE.Quaternion>();
  private phase = 0; private temps = 0; private allure = 0; private cuisse: number; private jambe: number; private cheville: number; readonly peau: THREE.MeshStandardMaterial; private ombre: THREE.Mesh; private q = new THREE.Quaternion(); private e = new THREE.Euler();
  cap = 0; vise = 0; regard = 0;

  constructor(geo: THREE.BufferGeometry, liste: Os[]) {
    const bones = liste.map((o) => { const b = new THREE.Bone(); b.name = o.nom; const p = o.parent < 0 ? [0, 0, 0] : liste[o.parent].p; b.position.set(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]); this.os.set(o.nom, b); return b; });
    liste.forEach((o, i) => { if (o.parent >= 0) bones[o.parent].add(bones[i]); });
    this.peau = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, transparent: true });
    const m = new THREE.SkinnedMesh(geo, this.peau); m.frustumCulled = false; m.renderOrder = 2; m.add(bones[0]); bones[0].updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones)); this.corps.add(m); this.groupe.add(this.corps);
    // Au repos, les bras du modèle sont écartés : on les ramène le long du corps.
    const p = (n: string) => new THREE.Vector3(...(liste.find((o) => o.nom === n)!.p as [number, number, number]));
    for (const c of ["G", "D"]) {
      const s = c === "G" ? 1 : -1, bras = p("avant" + c).sub(p("bras" + c)).normalize(), but = new THREE.Vector3(s * 0.17, -1, 0.02).normalize(), r = new THREE.Quaternion().setFromUnitVectors(bras, but);
      this.rep.set("bras" + c, r); const av = p("main" + c).sub(p("avant" + c)).normalize().applyQuaternion(r); this.rep.set("avant" + c, r.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(av, new THREE.Vector3(s * 0.03, -1, 0.10).normalize())).multiply(r));
    }
    this.cuisse = p("cuisseG").distanceTo(p("jambeG")); this.jambe = p("jambeG").distanceTo(p("piedG")); this.cheville = p("piedG").y;
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, "rgba(10,12,18,.62)"); g.addColorStop(0.45, "rgba(10,12,18,.30)"); g.addColorStop(1, "rgba(10,12,18,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.ombre = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.ombre.position.y = 0.012; this.ombre.renderOrder = 1; this.groupe.add(this.ombre);
  }

  private tourner(nom: string, x: number, y = 0, z = 0) { const b = this.os.get(nom)!, r = this.rep.get(nom); this.q.setFromEuler(this.e.set(x * RAD, y * RAD, z * RAD, "YXZ")); if (r) b.quaternion.copy(this.q).multiply(r); else b.quaternion.copy(this.q); }

  /** Avance l'animation. `vitesse` en m/s, `opacite` pour l'effacer quand la caméra est contre lui. */
  animer(dt: number, vitesse: number, opacite = 1) {
    this.temps += dt; this.allure += (Math.min(1, vitesse / 1.1) - this.allure) * Math.min(1, dt * 7); this.phase = (this.phase + (vitesse * dt) / FOULEE) % 1;
    let d = this.vise - this.cap; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); this.cap += d * Math.min(1, dt * 7); this.groupe.rotation.y = this.cap;
    const a = this.allure, t = this.temps, souffle = Math.sin(t * 1.7), bas: number[] = [];
    for (const [c, p] of [["G", this.phase], ["D", (this.phase + 0.5) % 1]] as const) {
      const hanche = a * (7 + 23 * Math.cos(2 * Math.PI * p)), genou = 3 + a * (3 + 13 * cloche(p - 0.13, 0.09) + 56 * cloche(p - 0.73, 0.13)), appui = cloche(p - 0.24, 0.24), pied = a * (hanche - genou) * -appui - a * 16 * cloche(p - 0.6, 0.09) + a * 6 * cloche(p - 0.95, 0.08) - (1 - a) * -3;
      this.tourner("cuisse" + c, -hanche, 0, (c === "G" ? 1 : -1) * -2.5 * (1 - a * 0.3)); this.tourner("jambe" + c, genou); this.tourner("pied" + c, -pied); this.tourner("orteil" + c, -a * 22 * cloche(p - 0.57, 0.08));
      bas.push(this.cuisse * Math.cos(hanche * RAD) + this.jambe * Math.cos((hanche - genou) * RAD) + a * 0.035 * cloche(p - 0.58, 0.1));
      const o = Math.cos(2 * Math.PI * (p + 0.5)); this.tourner("bras" + c, -a * (2 + 21 * o) - (1 - a) * (1 + souffle * 0.6), 0, 0); this.tourner("avant" + c, -(6 + a * (12 + 13 * Math.max(0, o))));
    }
    const s = Math.sin(2 * Math.PI * this.phase), k = Math.cos(2 * Math.PI * this.phase), bassin = this.os.get("bassin")!;
    bassin.position.y = Math.max(...bas) + this.cheville + (this.haut0 - this.cuisse - this.jambe - this.cheville); bassin.position.x = a * 0.018 * s + (1 - a) * 0.008 * Math.sin(t * 0.6);
    this.tourner("bassin", a * 2.5, a * -5 * k, a * 2.5 * s); this.tourner("ventre", 0, a * 3 * k, a * -1.5 * s); this.tourner("dos", -a * 0.5 + souffle * 0.5, a * 4 * k); this.tourner("torse", 0.5, a * 3 * k + this.regard * 12); this.tourner("cou", 0, -a * 2 * k + this.regard * 18); this.tourner("tete", -a * 1.5 + (1 - a) * Math.sin(t * 0.5) * 1.2, -a * 2 * k + this.regard * 22 + (1 - a) * Math.sin(t * 0.37) * 5);
    this.peau.opacity = opacite; this.peau.depthWrite = opacite > 0.6; this.corps.visible = opacite > 0.03; (this.ombre.material as THREE.MeshBasicMaterial).opacity = Math.max(0.25, opacite);
  }
  private get haut0() { return this._h ??= this.os.get("bassin")!.position.y - 0.0 + 0; }
  private _h?: number;
}
