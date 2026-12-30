"use client";
import { Images, Minus, Moon, Pause, Play, Plus, Sun } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Etat, Options } from "./noyau";

/** Ce que l'écran demande à une visite, quelle que soit la scène. */
export type Scene = { ouvrir(nuit: boolean): Promise<void>; aller(c: string): Promise<void>; visiter(depuis?: string): Promise<void>; arreterVisite(): void; choisirEtage?(e: number): Promise<void>; moment(nuit: boolean): Promise<void>; detruire(): void };
export type Lieu = { cle: string; nom: string; texte: string };
type Props = {
  nom: string; charger: () => Promise<(b: HTMLElement, o: Options) => Scene>; lieux: Lieu[]; passages: Record<string, string>; affiche: { large: string; haut: string }; entrer: string; mention: string; children: ReactNode;
  etages?: { total: number; hauteur: number; choisi: number; choisir: (e: number) => void }; surImages: () => void;
};
type Navigateur = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
/** Petit appareil, connexion très lente, économie de données ou animations réduites : des images à la place de la 3D. */
export function prefereImages() {
  const n = navigator as Navigateur;
  return matchMedia("(prefers-reduced-motion: reduce)").matches || n.connection?.saveData === true || /2g/.test(n.connection?.effectiveType ?? "") || (n.deviceMemory ?? 8) <= 2 || (n.hardwareConcurrency || 8) <= 2 || typeof DecompressionStream === "undefined";
}
const bouton = "bouton flex min-h-11 items-center gap-2 rounded-champ px-3 font-semibold whitespace-nowrap";

export function Parcours({ nom, charger, lieux, passages, affiche, entrer, mention, children, etages, surImages, force }: Props & { force: boolean }) {
  const boite = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null), quitter = useRef(surImages), [e, setE] = useState<Etat>({ lieu: "", action: "attente", etage: 0, guidee: false, charge: false }), [entre, setEntre] = useState(false), [nuit, setNuit] = useState(false), [occupe, setOccupe] = useState(false);
  useEffect(() => { quitter.current = surImages; }, [surImages]);
  useEffect(() => {
    let fini = false; const b = boite.current!, panne = () => queueMicrotask(() => { if (!fini) quitter.current(); });
    void charger().then(async (faire) => { if (fini) return; const s = faire(b, { base: "/3d/v1", force, petit: matchMedia("(pointer: coarse)").matches || innerWidth < 800, dire: (x) => { if (!fini) setE((a) => ({ ...a, ...x })); }, panne }); scene.current = s; if ("__essai" in window) Object.assign(window, { __visite: s }); await s.ouvrir(false); }).catch((x: Error) => { if (!fini && x.name !== "AbortError") { console.warn(x); panne(); } });
    return () => { fini = true; scene.current?.detruire(); scene.current = null; };
  }, [charger, force]);

  const ici = lieux.find((l) => l.cle === e.lieu), partir = () => { setEntre(true); void scene.current?.visiter(); setTimeout(() => boite.current?.focus({ preventScroll: true }), 60); };
  const montee = e.action === "montee", y = etages && e.etage > 0 ? e.etage : 0;
  const changer = async () => { setOccupe(true); setNuit(!nuit); try { await scene.current?.moment(!nuit); } catch { setNuit(nuit); } finally { setOccupe(false); } };
  const etage = (d: number) => { if (!etages) return; const n = Math.min(etages.total, Math.max(1, etages.choisi + d)); etages.choisir(n); void scene.current?.choisirEtage?.(n); };
  return (
    <section aria-label={nom} data-scene data-parcours data-pret={e.charge} data-lieu={e.lieu} data-action={e.action} data-guidee={e.guidee} className="parcours relative overflow-hidden bg-nuit text-white">
      <picture><source media="(max-aspect-ratio: 21/20)" srcSet={affiche.haut} /><img src={affiche.large} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" /></picture>
      <div ref={boite} tabIndex={entre ? 0 : -1} role="application" aria-roledescription="visite en 3D" aria-label={`${nom}. Touchez le sol pour y aller, faites glisser pour regarder autour, ou utilisez les flèches du clavier.`}
        className={`absolute inset-0 transition-opacity duration-1000 focus-visible:outline-offset-[-6px] ${e.charge ? "opacity-100" : "opacity-0"} ${entre ? "cursor-grab active:cursor-grabbing" : ""}`} />

      {!entre && (
        <div className="parcours-ouverture absolute inset-0">
          <div className="cadre flex h-full flex-col justify-end gap-5 pb-10 lg:justify-center lg:pb-0">
            <div className="max-w-xl space-y-5">{children}
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={partir} disabled={!e.charge} className="bouton bouton-principal inline-flex min-h-12 items-center gap-2 rounded-champ bg-or px-6 text-lg font-semibold text-nuit hover:bg-ivoire disabled:opacity-70"><Play aria-hidden className="size-5" />{e.charge ? entrer : "Préparation de la visite…"}</button>
                <button type="button" onClick={surImages} className="bouton inline-flex min-h-12 items-center gap-2 rounded-champ border border-white/60 bg-nuit/40 px-5 font-semibold hover:bg-nuit/70"><Images aria-hidden className="size-5" />Voir en images</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="pointer-events-none absolute right-3 top-3 rounded-champ bg-or px-2.5 py-1 text-sm font-semibold text-nuit">{mention}</p>
      {entre && <>
        <div className="pointer-events-none absolute left-3 top-13 max-w-[min(22rem,82vw)] sm:top-3 sm:max-w-88 rounded-champ bg-nuit/80 px-4 py-3" role="status">
          <p className="text-xl font-semibold leading-tight">{montee ? (etages ? "L'ascenseur" : "L'escalier") : ici?.nom ?? passages[e.lieu] ?? ""}</p>
          <p className="mt-0.5 text-white/85">{montee ? (!etages ? "Entre le hall et le premier étage" : y ? `Étage ${y}` : "Rez-de-chaussée") : ici?.texte ?? ""}</p>
        </div>
        {etages && y > 0 && (
          <div aria-hidden className="parcours-altimetre pointer-events-none absolute right-5 hidden sm:block">
            {[0, 1, 2, 3, 4].map((k) => <span key={k} className="absolute right-0 h-px w-3 bg-white/60" style={{ bottom: `${k * 25}%` }} />)}
            <span className="absolute right-0 flex translate-y-1/2 items-center gap-2 transition-[bottom] duration-300" style={{ bottom: `${(y / etages.total) * 100}%` }}><b className="rounded-champ bg-nuit/80 px-2 py-1 text-lg whitespace-nowrap tabular-nums">{Math.round(y * etages.hauteur)} m</b><i className="h-0.5 w-7 bg-or" /></span>
          </div>
        )}
        <div data-hud className="absolute inset-x-0 bottom-0 bg-nuit/85 px-3 pb-3 pt-2">
          <div className="mx-auto flex max-w-[80rem] flex-col gap-2 lg:flex-row lg:items-center">
            <nav aria-label="Lieux de la visite" className="parcours-lieux -mx-3 flex gap-1 overflow-x-auto px-3 lg:mx-0 lg:flex-1 lg:px-0">
              {lieux.map((l) => <button key={l.cle} type="button" aria-current={e.lieu === l.cle ? "location" : undefined} disabled={montee} onClick={() => void scene.current?.aller(l.cle)} className={`${bouton} ${e.lieu === l.cle ? "bg-ivoire text-nuit" : "hover:bg-white/15"} disabled:opacity-60`}>{l.nom}</button>)}
            </nav>
            <div className="flex items-center gap-1 lg:gap-2">
              <button type="button" onClick={() => (e.guidee ? scene.current?.arreterVisite() : void scene.current?.visiter(lieux.some((l) => l.cle === e.lieu) ? e.lieu : undefined))} className={`${bouton} bg-or text-nuit hover:bg-ivoire`}>{e.guidee ? <Pause aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}{e.guidee ? "Pause" : "Visite guidée"}</button>
              {etages && <div role="group" aria-label="Étage de l'appartement" className="flex items-center rounded-champ border border-white/40">
                <button type="button" aria-label="Étage du dessous" disabled={montee || etages.choisi <= 1} onClick={() => etage(-1)} className="grid size-11 place-items-center hover:bg-white/15 disabled:opacity-40"><Minus aria-hidden className="size-5" /></button>
                <output className="min-w-[5.2rem] text-center font-semibold tabular-nums">Étage {etages.choisi}</output>
                <button type="button" aria-label="Étage du dessus" disabled={montee || etages.choisi >= etages.total} onClick={() => etage(1)} className="grid size-11 place-items-center hover:bg-white/15 disabled:opacity-40"><Plus aria-hidden className="size-5" /></button>
              </div>}
              <button type="button" aria-pressed={nuit} aria-label="Nuit" disabled={occupe || !e.charge} onClick={() => void changer()} className={`${bouton} ml-auto border border-white/40 hover:bg-white/15 disabled:opacity-60 lg:ml-0`}>{nuit ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}<span className="hidden sm:inline">{nuit ? "Jour" : "Nuit"}</span></button>
            </div>
          </div>
        </div>
      </>}
    </section>
  );
}
