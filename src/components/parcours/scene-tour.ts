// La visite de la tour : parvis, hall, ascenseur panoramique, appartement à l'étage choisi, toit.
import * as THREE from "three";
import { lireImage } from "./fichiers";
import type { Point } from "./grille";
import { Annule, Noyau, doux, type DefLieu, type Eclairage, type Lieu, type Options } from "./noyau";
import { GAINE, altitude, construireTour } from "./tour3d";

const dehors: Eclairage = { jour: ["#cfdff2", "#a59a88", 1.5, "#ffe9c8", 2.6], nuit: ["#27304a", "#5a4326", 1.1, "#ffb870", 0.7], vers: [0.55, 0.6, 0.7] }, dedans: Eclairage = { jour: ["#f3ece0", "#b7a58c", 1.7, "#fff0d8", 1.5], nuit: ["#c89d6c", "#6e5036", 1.15, "#ffcf98", 0.9], vers: [0.2, 0.7, 0.8] };
const LIEUX: Record<string, DefLieu> = {
  // un centimètre plus bas que le hall : deux sols à la même hauteur se mélangeraient à l'écran
  parvis: { cle: "parvis", atlas: ["A", "B"], origine: [0, -0.012, 0], lumiere: dehors, sondes: [{ centre: [8.9, 2.2, 26], min: [-400, 0, -400], max: [400, 300, 400] }] },
  hall: { cle: "hall", lampes: 2.6, atlas: ["A", "B"], origine: [7.5, 0, 9.5], lumiere: dedans, sondes: [{ centre: [1.4, 1.7, -7], min: [-6.4, 0, -14], max: [9.2, 7, 0] }] },
  cabine: { cle: "cabine", atlas: ["A"], origine: [GAINE.x, 0, GAINE.z], tourne: Math.PI / 2, sol: false, lumiere: dedans, sondes: [{ centre: [0, 1.4, 0], min: [-1.05, 0, -1.15], max: [1.05, 2.55, 1.15] }] },
  penthouse: { cle: "penthouse", atlas: ["A", "B", "C"], origine: [-1.6, 0, 12.2], lumiere: dedans, sondes: [{ centre: [5.6, 1.5, -3.6], min: [0, 0, -7.4], max: [12.4, 3.2, 0] }, { centre: [-2.9, 1.5, -3], min: [-5.4, 0, -7.4], max: [-0.2, 3.2, 0] }, { centre: [-7.4, 1.5, -3.4], min: [-9.2, 0, -7.4], max: [-5.6, 3.2, 0] }] },
  toit: { cle: "toit", lampes: 2.2, atlas: ["A", "B"], origine: [5, 0, 12], lumiere: dehors, sondes: [{ centre: [1.7, 1.6, -7], min: [-400, -0.1, -400], max: [400, 300, 400] }] },
};
export type CleEtape = "parvis" | "hall" | "salon" | "cuisine" | "chambre" | "bain" | "balcon" | "piscine" | "bord";
/** Où aller, et vers où regarder en arrivant (degrés : 0 = vers la façade, 90 = vers la droite du plan). */
const ETAPES: Record<CleEtape, { lieu: string; p: Point; vers: number; recul?: number }> = {
  parvis: { lieu: "parvis", p: { x: 8.9, y: -30 }, vers: 180 }, hall: { lieu: "hall", p: { x: 0.9, y: 6.9 }, vers: 176, recul: 3.6 },
  salon: { lieu: "penthouse", p: { x: 5.7, y: 5.2 }, vers: -38 }, cuisine: { lieu: "penthouse", p: { x: 8.7, y: 5.0 }, vers: 58 }, chambre: { lieu: "penthouse", p: { x: -3.6, y: 3.8 }, vers: 60 }, bain: { lieu: "penthouse", p: { x: -6.7, y: 5.4 }, vers: -14 }, balcon: { lieu: "penthouse", p: { x: 3.7, y: -1.5 }, vers: 8 },
  piscine: { lieu: "toit", p: { x: 6.6, y: 10.3 }, vers: -32, recul: 4.2 }, bord: { lieu: "toit", p: { x: 7.4, y: -0.4 }, vers: 6, recul: 3.4 },
};
const VISITE: CleEtape[] = ["hall", "salon", "balcon", "chambre", "bain", "cuisine", "piscine", "bord"];
const cap = (deg: number) => { const a = (deg * Math.PI) / 180; return Math.atan2(Math.sin(a), Math.cos(a)); };

export class VisiteTour {
  readonly n: Noyau; private tour: ReturnType<typeof construireTour>; private portes: THREE.Group[] = []; private niveau: "sol" | "appart" | "toit" = "sol"; etage: number; private enMontee = false; private entree = false; private feuilles: THREE.Mesh[] = [];
  private paliers = new Map<string, { g: THREE.Group; ouvert: number }>(); private cabine!: Lieu; private porteCabine!: { g: THREE.Group; ouvert: number }; private metal = new THREE.MeshStandardMaterial({ color: "#8d7048", metalness: 0.35, roughness: 0.42 });

  constructor(boite: HTMLElement, private o: Options, private etages: number) {
    this.n = new Noyau(boite, o); this.etage = etages; this.tour = construireTour(etages); this.n.scene.add(this.tour.groupe); this.n.toucher = (p) => void this.pas(p); this.n.chaque = () => this.chaque();
    this.n.fond.u.uDecalB.value = 0.10; this.n.fond.u.uDecalH.value = 0.7; this.tour.u.uDecal.value = 0.10;
  }
  private async fonds() {
    const s = this.n.fin.signal, m = this.n.nuit ? "nuit" : "jour", r = { generateMipmaps: true, wrapS: THREE.RepeatWrapping } as const, u = this.n.fond.u, k = this.n.nuit ? "N" : "J";
    const poser = (c: string, t: THREE.Texture) => { u[c + k].value = t; const a = c + (k === "N" ? "J" : "N"); if (!u[a].value) u[a].value = t; };
    const bas = lireImage(`${this.o.base}/sol-${m}.webp`, s, r).then((t) => { poser("uBas", t); this.tour.u[this.n.nuit ? "uCielN" : "uCielJ"].value = t; const v = this.tour.u; v.uCielN.value ??= t; v.uCielJ.value ??= t; });
    const haut = lireImage(`${this.o.base}/haut-${m}.webp`, s, r).then((t) => poser("uHaut", t)); if (this.niveau === "sol" && !u["uHaut" + k].value) { await bas; haut.catch(() => undefined); this.hautPret = haut; } else await Promise.all([bas, haut]);
  }
  private hautPret: Promise<void> = Promise.resolve();

  /** Tour et parvis visibles ; le reste se charge pendant que l'on regarde. */
  async ouvrir(nuit: boolean) {
    this.n.nuit = nuit; if (nuit) await this.n.changerMoment(false, async () => undefined).then(() => { this.n.nuit = true; });
    await Promise.all([this.n.preparer(), this.fonds(), lireImage(`${this.o.base}/arbres.webp`, this.n.fin.signal, { generateMipmaps: true }).then((t) => this.tour.parc.montrer(t))]); const parvis = await this.n.charger(LIEUX.parvis); parvis.groupe.visible = true; this.n.lieu = "parvis";
    this.n.poser(this.n.monde(parvis, ETAPES.parvis.p), cap(180)); this.n.tangage = 0.1; this.n.recul = 4.4; this.regarderTour(); this.n.demarrer(); this.o.dire({ charge: true, lieu: "parvis", action: "attente", etage: 0 });
    void this.preparerDedans().catch((e) => { if ((e as Error).name !== "AbortError") console.warn(e); });
  }
  private async preparerDedans() { const [h] = await Promise.all([this.n.charger(LIEUX.hall), this.chargerCabine()]); h.groupe.visible = this.niveau === "sol"; if (!this.paliers.has("hall")) this.paliers.set("hall", this.porte(h.groupe, new THREE.Vector3(9.3, 0, -7.75), Math.PI / 2)); await this.n.charger(LIEUX.penthouse); await this.hautPret; await this.n.charger(LIEUX.toit); }
  private async chargerCabine() { this.cabine = await this.n.charger(LIEUX.cabine); this.cabine.groupe.visible = true; if (!this.porteCabine) this.porteCabine = this.porte(this.cabine.groupe, new THREE.Vector3(0, 0, -1.07), 0); }
  /** Porte d'ascenseur à deux battants, en laiton brossé. */
  private porte(g: THREE.Group, p: THREE.Vector3, tourne: number) { const o = new THREE.Group(); o.position.copy(p); o.rotation.y = tourne; for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.555, 2.22, 0.03), this.metal); f.position.set(s * 0.278, 1.11, 0); f.userData.s = s; o.add(f); } g.add(o); return { g: o, ouvert: 0 }; }
  private async battants(p: { g: THREE.Group; ouvert: number } | undefined, ouvrir: boolean) { if (!p) return; const a = p.ouvert, b = ouvrir ? 1 : 0; if (a === b) return; await this.n.animer(0.9, (k) => { p.ouvert = a + (b - a) * doux(k); for (const f of p.g.children) { const s = f.userData.s as number; f.position.x = s * (0.278 + 0.53 * p.ouvert); } }); }

  /** Plan d'ouverture : la tour entière, vue depuis la mer, qui tourne doucement. */
  private regarderTour() {
    let t0 = -1; this.n.decalage = this.n.boite.clientWidth > this.n.boite.clientHeight ? 0.17 : 0.12; const h = this.tour.sommet;
    this.n.cinema = (t, _dt, p, v) => { if (t0 < 0) t0 = t; const a = 0.42 + Math.sin((t - t0) * 0.055) * 0.20, d = h * (this.n.camera.aspect < 0.8 ? 1.75 : 1.42) * (1 - 0.06 * (1 - Math.exp(-(t - t0) * 0.2))); p.set(Math.sin(a) * d, 15 + h * 0.05, Math.cos(a) * d); v.set(0, h * 0.45, 0); return 1; };
  }
  /** Descend jusqu'au personnage, puis le suit. */
  private async descendre() {
    if (this.entree) return; this.entree = true; const d0 = this.n.camera.position.clone(), dec = this.n.decalage; let k = 0; const v0 = new THREE.Vector3(0, this.tour.sommet * 0.45, 0);
    this.n.cinema = (_t, _dt, p, v) => { const q = doux(k), fin = p.clone(), vf = v.clone(), a0 = Math.atan2(d0.x, d0.z), rf = Math.hypot(fin.x, fin.z), a1 = Math.atan2(fin.x, fin.z), r0 = Math.hypot(d0.x, d0.z), r = r0 + (rf - r0) * q, a = a0 + (a1 - a0) * q; p.set(Math.sin(a) * r, d0.y + (fin.y - d0.y) * q ** 1.3 + Math.sin(q * Math.PI) * 5, Math.cos(a) * r); v.copy(v0).lerp(vf, doux(Math.min(1, k * 1.15))); return k >= 1 ? 0 : 1; };
    await this.n.animer(4.6, (x) => { k = x; this.n.decalage = dec * (1 - doux(x)); }); this.n.decalage = 0;
  }

  private chaque() {
    const y = this.n.camera.position.y, s = this.tour.sommet; const h = THREE.MathUtils.smoothstep(y, 6, 40); this.n.fond.u.uHaut.value = this.n.cinema && !this.enMontee ? 0 : h; void s;
  }
  private async montrer(niveau: "sol" | "appart" | "toit") { const v = (c: string, b: boolean) => { const l = this.n.lieux.get(c); if (l) l.groupe.visible = b; }; v("parvis", niveau === "sol"); v("hall", niveau === "sol"); v("penthouse", niveau === "appart"); v("toit", niveau === "toit"); this.tour.groupe.visible = niveau === "sol"; }

  // --- trajets ---------------------------------------------------------------------------------------------------
  private async traverser(vers: string, n: number) {
    const v = () => { if (n !== this.n.ordre) throw new Annule(); }, ici = this.n.lieu, but = vers === "toit" ? "toit" : vers === "penthouse" ? "appart" : "sol"; if (ici === vers && this.niveau === but) return;
    if (ici === "parvis") { await this.descendre(); v(); const h = await this.n.charger(LIEUX.hall); h.groupe.visible = true; await this.n.marcher(this.n.lieux.get("parvis")!, { x: 8.9, y: -10.2 }); v(); this.n.recul = 3.2; await this.n.suivre([this.n.monde(h, { x: 1.4, y: 0.9 })]); this.n.lieu = "hall"; this.o.dire({ lieu: "hall" }); if (vers === "hall") return; }
    if (vers === "parvis" && this.niveau === "sol") { const h = this.n.lieux.get("hall")!; await this.n.marcher(h, { x: 1.4, y: 0.9 }); v(); this.n.recul = 4.4; await this.n.suivre([new THREE.Vector3(8.9, 0, 11.6)]); this.n.lieu = "parvis"; this.o.dire({ lieu: "parvis" }); return; }
    if (this.niveau !== but) { await this.prendreAscenseur(but, v); if (vers === "parvis") { v(); await this.traverser(vers, n); } }
  }
  private async prendreAscenseur(but: "sol" | "appart" | "toit", v: () => void) {
    await this.chargerCabine(); const l = this.n.lieux.get(this.n.lieu)!, seuil = { hall: { x: 8.3, y: 7.75 }, penthouse: { x: 17.4, y: 10.45 }, toit: { x: 11.3, y: 10.25 } } as Record<string, Point>, y0 = l.groupe.position.y; await this.n.marcher(l, seuil[this.n.lieu]); v();
    // À partir d'ici, on ne s'arrête plus : on ne laisse personne entre deux étages.
    this.enMontee = true; this.n.libre = false; this.o.dire({ action: "montee" }); const dep = this.paliers.get(this.n.lieu); this.cabine.groupe.position.y = y0; this.cabine.groupe.updateMatrixWorld(true);
    try {
      const c = this.cabine, w = (x: number, z: number, y = c.groupe.position.y) => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).add(new THREE.Vector3(c.groupe.position.x, y, c.groupe.position.z));
      await Promise.all([this.battants(dep, true), this.battants(this.porteCabine, true)]); let k = 0; const oeil = () => w(-0.82, -0.80).add(new THREE.Vector3(0, 1.78, 0)), cible = () => w(0.30, 1.25).add(new THREE.Vector3(0, 1.28, 0)); this.n.champ = 68;
      this.n.cinema = (_t, _d, p, q) => { p.copy(oeil()); q.copy(cible()); return doux(k); }; const entrer = this.n.suivre([w(0, -0.7), w(0.36, 0.42)]); void this.n.animer(2.6, (x) => { k = x; }); await entrer; this.n.tournerVers(Math.PI / 2);
      await Promise.all([this.battants(dep, false), this.battants(this.porteCabine, false)]);
      const suite = but === "toit" ? LIEUX.toit : but === "appart" ? LIEUX.penthouse : LIEUX.hall, haut = but === "toit" ? this.tour.sommet + 0.35 : but === "appart" ? altitude(this.etage) : 0; if (this.niveau !== "sol") { await this.montrer("sol"); } const h = this.n.lieux.get("hall"); if (h && but !== "sol") h.groupe.visible = false;
      await this.hautPret; const pret = this.n.charger(suite); const d = Math.abs(haut - y0), dur = Math.min(15, 5 + d / 11); let dernier = -1;
      await this.n.animer(dur, (x) => { const y = y0 + (haut - y0) * doux(x); c.groupe.position.y = y; c.groupe.updateMatrixWorld(true); this.n.pos.y = y; const e = Math.max(0, Math.min(this.etages, Math.floor((y - 10) / 3.6) + 1)); if (e !== dernier) { dernier = e; this.o.dire({ etage: e }); } }); const l2 = await pret;
      this.n.placer(l2, haut); this.niveau = but; await this.montrer(but); if (but === "sol" && h) h.groupe.visible = true; if (but === "appart" && !this.paliers.has("penthouse")) this.paliers.set("penthouse", this.porte(l2.groupe, new THREE.Vector3(18.7, 0, -10.45), Math.PI / 2)); this.n.sonder(c);
      const arr = this.paliers.get(l2.cle); await Promise.all([this.battants(arr, true), this.battants(this.porteCabine, true)]); this.n.lieu = l2.cle; this.n.recul = l2.cle === "toit" ? 4 : l2.cle === "hall" ? 3.2 : 2.7; this.n.champ = l2.cle === "penthouse" ? 60 : 56;
      const s = seuil[l2.cle], q0 = 1; let q = q0; this.n.lacet = -Math.PI / 2; const dehors2 = this.n.suivre([w(0, -0.6), this.n.monde(l2, { x: s.x - (l2.cle === "toit" ? 2.6 : 1.6), y: s.y })]); this.n.recaler(); this.n.cinema = (_t, _d, p, r) => { p.copy(oeil()); r.copy(cible().lerp(this.n.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 1 - q)); return q <= 0 ? 0 : 1; }; // on le regarde sortir, puis la vue passe derrière lui d'un coup : un fondu traverserait le mur
      await Promise.all([dehors2, this.n.animer(3.4, (x) => { q = 1 - x; })]); this.n.cinema = null;
      void Promise.all([this.battants(arr, false), this.battants(this.porteCabine, false)]); this.o.dire({ lieu: l2.cle, action: "arret", etage: but === "toit" ? this.etages : but === "appart" ? this.etage : 0 });
    } finally { this.enMontee = false; this.n.libre = true; }
    v();
  }
  private async faire(f: (n: number) => Promise<void>) { if (this.enMontee) return; const n = ++this.n.ordre; this.n.arreter1(); try { this.o.dire({ action: "marche" }); await f(n); if (n === this.n.ordre) this.o.dire({ action: "arret" }); } catch (e) { if (!(e instanceof Annule) && (e as Error).name !== "AbortError") { console.error(e); this.o.panne(); } } }
  private async jusqua(c: CleEtape, n: number) { const e = ETAPES[c]; await this.traverser(e.lieu, n); if (n !== this.n.ordre) throw new Annule(); this.o.dire({ lieu: c, action: "marche" }); if (e.lieu !== "parvis") this.n.recul = e.recul ?? 2.7; await this.n.marcher(this.n.lieux.get(e.lieu)!, e.p); if (n !== this.n.ordre) throw new Annule(); this.n.tournerVers(cap(e.vers)); this.o.dire({ lieu: c, action: "arret" }); }
  aller(c: CleEtape) { this.o.dire({ guidee: false }); return this.faire((n) => this.jusqua(c, n)); }
  /** Le personnage fait toute la visite ; un clic l'interrompt. */
  visiter(depuis?: CleEtape) { this.o.dire({ guidee: true }); return this.faire(async (n) => { let i = depuis ? VISITE.indexOf(depuis) : 0; if (i < 0) i = 0; for (; i < VISITE.length; i++) { await this.jusqua(VISITE[i], n); await this.n.attendre(VISITE[i] === "hall" ? 3.2 : 4.4, n); } this.o.dire({ guidee: false }); }); }
  arreterVisite() { if (this.enMontee) { this.n.ordre++; this.o.dire({ guidee: false }); return; } this.n.ordre++; this.n.arreter1(); this.o.dire({ guidee: false, action: "arret" }); }
  private pas(p: Point) { this.o.dire({ guidee: false }); void this.faire((n) => { const l = this.n.lieux.get(this.n.lieu)!; return this.n.marcher(l, p).then(() => { if (n !== this.n.ordre) throw new Annule(); }); }); }
  /** Change d'étage : si l'on est dans l'appartement, l'ascenseur nous y emmène. */
  async choisirEtage(e: number) { this.etage = e; if (this.enMontee) return; if (this.niveau === "appart") { const l = this.n.lieux.get("penthouse")!, d = altitude(e) - l.groupe.position.y; this.n.placer(l, altitude(e)); this.n.pos.y += d; if (this.cabine) this.cabine.groupe.position.y = altitude(e); this.o.dire({ etage: e }); } }
  async moment(nuit: boolean) { await this.n.changerMoment(nuit, () => this.fonds()); }
  detruire() { this.n.detruire(); }
}
