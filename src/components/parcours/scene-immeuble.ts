// La visite de l'immeuble : jardin, hall, escalier que le visiteur monte, appartement du premier étage et balcon.
import * as THREE from "three";
import { lireImage } from "./fichiers";
import type { Point } from "./grille";
import { Annule, Noyau, doux, type DefLieu, type Eclairage, type Options } from "./noyau";

const Y1 = 3.6; // sol du premier étage
const dehors: Eclairage = { jour: ["#cfe2f7", "#8fa06a", 1.6, "#fff0d6", 2.6], nuit: ["#27304a", "#5a4326", 1.1, "#ffb870", 0.7], vers: [-0.5, 0.75, 0.55] }, dedans: Eclairage = { jour: ["#f6efe4", "#b9a78e", 1.75, "#fff2dc", 1.4], nuit: ["#c89d6c", "#6e5036", 1.15, "#ffcf98", 0.9], vers: [-0.3, 0.7, 0.8] };
const LIEUX: Record<string, DefLieu> = {
  facade: { cle: "facade", atlas: ["A", "B", "C"], origine: [0, 0, 0], lumiere: dehors, sondes: [{ centre: [13.4, 1.9, 9], min: [-300, 0, -300], max: [300, 300, 300] }] },
  entree: { cle: "entree", atlas: ["A", "B"], origine: [0, 0, 0], lumiere: dedans, sondes: [{ centre: [12.7, 1.6, -4.5], min: [11.3, 0, -10.4], max: [15.9, 3.34, 0] }, { centre: [13.0, 5.2, -5], min: [11.3, 3.35, -10.4], max: [15.9, 6.55, 0] }] },
  logement: { cle: "logement", lampes: 2, atlas: ["A", "B", "C"], origine: [0, Y1, 0], lumiere: dedans, sondes: [{ centre: [3.4, 1.5, -2.7], min: [0.2, 0, -5.45], max: [7.05, 2.72, -0.2] }, { centre: [9, 1.5, -2.6], min: [7.15, 0, -5.45], max: [11.2, 2.72, -0.2] }, { centre: [7, 1.5, -7], min: [0.2, 0, -10.25], max: [11.2, 2.72, -5.55] }] },
};
export type CleEtape = "jardin" | "hall" | "salon" | "balcon" | "cuisine" | "chambre" | "chambre2";
type Partie = "dehors" | "hall" | "haut";
const ETAPES: Record<CleEtape, { lieu: string; partie: Partie; p: Point; vers: number; recul: number; cote?: number }> = {
  jardin: { lieu: "facade", partie: "dehors", p: { x: 13.5, y: -15.6 }, vers: 180, recul: 4.2 }, hall: { lieu: "entree", partie: "hall", p: { x: 12.7, y: 3.2 }, vers: 178, recul: 2.7 },
  salon: { lieu: "logement", partie: "haut", p: { x: 5.0, y: 3.2 }, vers: -34, recul: 2.4, cote: -0.6 }, balcon: { lieu: "logement", partie: "haut", p: { x: 3.4, y: -1.1 }, vers: 8, recul: 1.9 }, cuisine: { lieu: "logement", partie: "haut", p: { x: 2.8, y: 5.9 }, vers: 198, recul: 2.6 },
  chambre: { lieu: "logement", partie: "haut", p: { x: 8.0, y: 3.0 }, vers: 30, recul: 2.6, cote: -0.6 }, chambre2: { lieu: "logement", partie: "haut", p: { x: 9.9, y: 7.35 }, vers: 100, recul: 2.2, cote: -0.6 },
};
const VISITE: CleEtape[] = ["hall", "salon", "balcon", "cuisine", "chambre", "chambre2"];
const cap = (d: number) => { const a = (d * Math.PI) / 180; return Math.atan2(Math.sin(a), Math.cos(a)); }, V = (x: number, h: number, y: number) => new THREE.Vector3(x, h, -y);
/** De l'entrée au premier étage : pied de l'escalier, marches, palier, porte du logement. */
const MONTEE = [V(13.0, 0, 1.75), V(14.3, 0, 1.65), V(14.8, 0, 2.45), V(14.8, Y1, 8.52), V(14.5, Y1, 9.25), V(13.0, Y1, 9.2), V(12.55, Y1, 7.6), V(12.3, Y1, 6.35), V(10.6, Y1, 6.32)];
const CAGE = new THREE.Box3(new THREE.Vector3(11.7, 0.5, -10.0), new THREE.Vector3(15.45, 6.3, -0.45));

export class VisiteImmeuble {
  readonly n: Noyau; private partie: Partie = "dehors"; private entree = false; private engage = false;
  constructor(boite: HTMLElement, private o: Options) { this.n = new Noyau(boite, o); this.n.toucher = (p) => { this.o.dire({ guidee: false }); void this.faire(async (n) => { await this.n.marcher(this.n.lieux.get(this.n.lieu)!, p); if (n !== this.n.ordre) throw new Annule(); }); }; this.n.fond.u.uDecalB.value = 0.49; }
  private async fonds() { const k = this.n.nuit ? "N" : "J", u = this.n.fond.u, t = await lireImage(`${this.o.base}/quartier-${this.n.nuit ? "nuit" : "jour"}.webp`, this.n.fin.signal, { generateMipmaps: true, wrapS: THREE.RepeatWrapping }); u["uBas" + k].value = t; u.uBasN.value ??= t; u.uBasJ.value ??= t; }

  async ouvrir() {
    await Promise.all([this.n.preparer(), this.fonds()]); const f = await this.n.charger(LIEUX.facade); f.groupe.visible = true; this.n.lieu = "facade"; this.n.poser(this.n.monde(f, ETAPES.jardin.p), cap(180)); this.n.recul = 4.2; this.n.tangage = 0.05; this.regarder(); this.n.demarrer(); this.o.dire({ charge: true, lieu: "jardin", action: "attente" });
    void this.suite().catch((e) => { if ((e as Error).name !== "AbortError") console.warn(e); });
  }
  private async suite() { const e = await this.n.charger(LIEUX.entree); e.groupe.visible = true; const l = await this.n.charger(LIEUX.logement); l.groupe.visible = true; }
  /** Plan d'ouverture : l'immeuble entier, vu de la rue, qui tourne doucement. */
  private regarder() {
    let t0 = -1; const large = this.n.boite.clientWidth > this.n.boite.clientHeight; this.n.decalage = large ? 0.15 : 0.1; this.n.fond.u.uHaut.value = 0;
    this.n.cinema = (t, _d, p, v) => { if (t0 < 0) t0 = t; const a = -0.34 + Math.sin((t - t0) * 0.06) * 0.24, d = large ? 31 : 43; p.set(13.6 + Math.sin(a) * d, 4.6, Math.cos(a) * d - 3); v.set(13.6, 6.6, -3); return 1; };
  }
  private async descendre() {
    if (this.entree) return; this.entree = true; const d0 = this.n.camera.position.clone(), dec = this.n.decalage, v0 = new THREE.Vector3(13.6, 6.6, -3); let k = 0;
    this.n.cinema = (_t, _d, p, v) => { const q = doux(k), f = p.clone(), w = v.clone(); p.copy(d0).lerp(f, q); v.copy(v0).lerp(w, q); return k >= 1 ? 0 : 1; }; await this.n.animer(3.6, (x) => { k = x; this.n.decalage = dec * (1 - doux(x)); }); this.n.decalage = 0;
  }
  private vue(p: Partie) { this.n.recul = p === "dehors" ? 4 : 2.5; this.n.champ = p === "haut" ? 62 : 58; this.n.tangage = p === "dehors" ? 0.05 : 0.12; }
  private async traverser(vers: Partie, n: number) {
    const ordre = () => { if (n !== this.n.ordre) throw new Annule(); }, l = (c: string) => this.n.lieux.get(c)!;
    if (this.partie === "dehors") {
      await this.descendre(); ordre(); if (vers === "dehors") return; await this.n.charger(LIEUX.entree).then((e) => { e.groupe.visible = true; }); await this.n.marcher(l("facade"), { x: 13.45, y: -1.0 }); ordre(); this.vue("hall"); await this.n.suivre([V(13.45, 0, 0.9)]); this.n.lieu = "entree"; this.partie = "hall"; this.o.dire({ lieu: "entree" }); ordre();
    }
    if (this.partie === "hall" && vers === "haut") {
      const h = await this.n.charger(LIEUX.logement); h.groupe.visible = true; ordre(); await this.n.marcher(l("entree"), { x: 13.0, y: 1.75 }); ordre();
      await this.engager(async () => { this.o.dire({ lieu: "escalier", action: "montee" }); this.n.recul = 3.0; this.n.tangage = 0.1; this.n.vitesseMax = 1.35; await this.n.suivre(MONTEE); this.n.lieu = "logement"; this.partie = "haut"; this.vue("haut"); this.o.dire({ lieu: "logement", action: "marche" }); });
    } else if (this.partie === "haut" && vers !== "haut") {
      await this.n.marcher(l("logement"), { x: 10.6, y: 6.32 }); ordre(); await this.engager(async () => { this.o.dire({ lieu: "escalier", action: "montee" }); this.n.recul = 2.6; this.n.tangage = 0.3; this.n.vitesseMax = 1.35; await this.n.suivre([...MONTEE].reverse()); this.n.lieu = "entree"; this.partie = "hall"; this.vue("hall"); this.o.dire({ lieu: "entree", action: "marche" }); });
    }
    ordre(); if (this.partie === "hall" && vers === "dehors") { await this.n.marcher(l("entree"), { x: 13.45, y: 0.6 }); ordre(); this.vue("dehors"); await this.n.suivre([V(13.45, 0, -1.4)]); this.n.lieu = "facade"; this.partie = "dehors"; ordre(); }
  }
  /** Dans l'escalier, on ne s'arrête pas en route. */
  private async engager(f: () => Promise<void>) { this.engage = true; this.n.libre = false; this.n.cage = CAGE; try { await f(); } finally { this.engage = false; this.n.cage = null; this.n.libre = true; this.n.vitesseMax = 1.65; } }
  private async faire(f: (n: number) => Promise<void>) { if (this.engage) return; const n = ++this.n.ordre; this.n.arreter1(); try { this.o.dire({ action: "marche" }); await f(n); if (n === this.n.ordre) this.o.dire({ action: "arret" }); } catch (e) { if (!(e instanceof Annule) && (e as Error).name !== "AbortError") { console.error(e); this.o.panne(); } } }
  private async jusqua(c: CleEtape, n: number) { const e = ETAPES[c]; await this.traverser(e.partie, n); if (n !== this.n.ordre) throw new Annule(); this.o.dire({ lieu: c, action: "marche" }); this.vue(e.partie); this.n.recul = e.recul; this.n.epaule = e.cote ?? 0.72; await this.n.marcher(this.n.lieux.get(e.lieu)!, e.p); if (n !== this.n.ordre) throw new Annule(); this.n.tournerVers(cap(e.vers)); this.o.dire({ lieu: c, action: "arret" }); }
  aller(c: CleEtape) { this.o.dire({ guidee: false }); return this.faire((n) => this.jusqua(c, n)); }
  visiter(depuis?: CleEtape) { this.o.dire({ guidee: true }); return this.faire(async (n) => { let i = depuis ? VISITE.indexOf(depuis) : 0; if (i < 0) i = 0; for (; i < VISITE.length; i++) { await this.jusqua(VISITE[i], n); await this.n.attendre(VISITE[i] === "hall" ? 2.6 : 4.4, n); } this.o.dire({ guidee: false }); }); }
  arreterVisite() { this.n.ordre++; if (!this.engage) this.n.arreter1(); this.o.dire({ guidee: false, ...(this.engage ? {} : { action: "arret" as const }) }); }
  async moment(nuit: boolean) { await this.n.changerMoment(nuit, () => this.fonds()); }
  detruire() { this.n.detruire(); }
}
