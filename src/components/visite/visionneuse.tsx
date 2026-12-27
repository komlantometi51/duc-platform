"use client";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Box, Footprints, House, Minus, Plus, Rotate3d } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import type { Moteur, Vue } from "@/components/visite/moteur";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

export type VisitePrete = { id: string; titre: string; genre: "MODELE_3D" | "PHOTOS_360"; reel: boolean; scenes: { chemin: string; titre: string }[] };
/** Lien du fichier, valable une heure, avec les droits de la personne qui regarde. */
async function lien(chemin: string) {
  const { data, error } = await supabaseNavigateur().storage.from("visites").createSignedUrl(chemin, 3600);
  if (error) throw error;
  return data.signedUrl;
}
const TOUCHES: Record<string, string> = { ArrowUp: "avant", KeyW: "avant", ArrowDown: "arriere", KeyS: "arriere", KeyA: "gauche", KeyD: "droite", ArrowLeft: "tourne-g", KeyQ: "tourne-g", ArrowRight: "tourne-d", KeyE: "tourne-d" };
const BOUTON = "grid size-11 place-items-center rounded-champ bg-white shadow-md hover:bg-ivoire";
/** Bouton qui agit tant qu'il est tenu, au doigt comme au clavier. */
function Tenir({ moteurRef, geste, nom, children }: { moteurRef: RefObject<Moteur | null>; geste: string; nom: string; children: ReactNode }) {
  const oui = () => moteurRef.current?.tenir(geste, true), non = () => moteurRef.current?.tenir(geste, false);
  return <button type="button" aria-label={nom} className={BOUTON} onPointerDown={oui} onPointerUp={non} onPointerLeave={non} onPointerCancel={non} onBlur={non} onKeyUp={non} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") oui(); }}>{children}</button>;
}
/** Visite d'un vrai bien ou chantier : modèle 3D ou photos à 360°. Rien ne se charge avant le clic. */
export function Visionneuse({ visite: v, photo }: { visite: VisitePrete; photo?: string }) {
  const boite = useRef<HTMLDivElement>(null), moteur = useRef<Moteur | null>(null);
  const [etat, setEtat] = useState<"attente" | "charge" | "pret" | "panne">("attente"), [part, setPart] = useState(0), [vue, setVue] = useState<Vue>("ensemble"), [scene, setScene] = useState(0);
  useEffect(() => () => moteur.current?.arreter(), []);
  const ouvrir = async () => {
    setEtat("charge"); setPart(0);
    try { const [{ demarrer }, url] = await Promise.all([import("@/components/visite/moteur"), lien(v.scenes[0].chemin)]); moteur.current = await demarrer(boite.current!, v.genre, url, setPart); setEtat("pret"); boite.current?.focus({ preventScroll: true }); } catch { setEtat("panne"); }
  };
  const aller = async (i: number) => { setEtat("charge"); try { await moteur.current!.ouvrir(await lien(v.scenes[i].chemin)); setScene(i); setEtat("pret"); } catch { setEtat("panne"); } };
  const touche = (e: KeyboardEvent, oui: boolean) => { const t = TOUCHES[e.code]; if (!t || e.target !== boite.current || e.ctrlKey || e.metaKey) return; e.preventDefault(); moteur.current?.tenir(t, oui); };
  const modele = v.genre === "MODELE_3D", pret = etat === "pret";
  return (
    <figure>
      <div ref={boite} data-visionneuse tabIndex={pret ? 0 : -1} role={pret ? "application" : undefined} aria-label={pret ? `${v.titre}. Glissez pour regarder, flèches pour ${modele && vue === "dedans" ? "marcher" : "tourner"}.` : undefined} onKeyDown={(e) => touche(e, true)} onKeyUp={(e) => touche(e, false)}
        className="relative aspect-[4/5] w-full overflow-hidden bg-nuit text-nuit select-none sm:aspect-[16/10]">
        {etat !== "pret" && photo && (
          // eslint-disable-next-line @next/next/no-img-element -- photo déjà réduite, lien public ou signé
          <img src={photo} alt="" className="absolute inset-0 size-full object-cover opacity-55" />)}
        <p className={`absolute top-3 left-3 rounded-champ px-3 py-1.5 text-sm font-semibold ${v.reel ? "bg-white" : "bg-or"}`}>{v.reel ? "Visite de ce bien" : "Modèle de démonstration"}</p>
        {etat === "attente" && <button type="button" onClick={() => void ouvrir()} className="absolute top-1/2 left-1/2 inline-flex min-h-13 -translate-1/2 items-center gap-2 rounded-champ bg-or px-6 text-lg font-semibold whitespace-nowrap hover:bg-ivoire"><Rotate3d aria-hidden />{modele ? "Ouvrir la visite 3D" : "Ouvrir la visite à 360°"}</button>}
        {etat === "charge" && <p role="status" className="absolute top-1/2 left-1/2 -translate-1/2 rounded-champ bg-nuit px-4 py-2 font-medium whitespace-nowrap text-white">Chargement{part ? ` ${Math.round(part * 100)} %` : ""}…</p>}
        {etat === "panne" && <div role="alert" className="absolute inset-x-4 top-1/2 mx-auto max-w-md -translate-y-1/2 rounded-champ bg-white p-5 text-center"><p>La visite ne s&apos;affiche pas sur cet appareil ou la connexion a été coupée. Les photos restent visibles sur cette page.</p><button type="button" className="mt-3 min-h-11 font-semibold underline underline-offset-4" onClick={() => { moteur.current?.arreter(); moteur.current = null; void ouvrir(); }}>Réessayer</button></div>}
        {pret && <>
          {modele && <div role="group" aria-label="Façon de visiter" className="absolute top-14 left-3 flex rounded-champ bg-white p-1 shadow-md sm:top-3 sm:right-3 sm:left-auto">{([["ensemble", "Vue d'ensemble", Box], ["dedans", "Se promener", Footprints]] as const).map(([c, l, I]) => <button key={c} type="button" aria-pressed={vue === c} onClick={() => { setVue(c); moteur.current!.changer(c); }} className={`inline-flex min-h-10 items-center gap-1.5 rounded-[2px] px-3 text-sm font-semibold ${vue === c ? "bg-nuit text-white" : "hover:bg-fond"}`}><I aria-hidden className="size-4" />{l}</button>)}</div>}
          <div className="absolute right-3 bottom-3 flex flex-col gap-1.5"><button type="button" aria-label="Revenir au départ" className={BOUTON} onClick={() => moteur.current!.depart()}><House aria-hidden className="size-5" /></button>{!(modele && vue === "dedans") && <><button type="button" aria-label="Se rapprocher" className={BOUTON} onClick={() => moteur.current!.zoomer(0.85)}><Plus aria-hidden className="size-5" /></button><button type="button" aria-label="S'éloigner" className={BOUTON} onClick={() => moteur.current!.zoomer(1.18)}><Minus aria-hidden className="size-5" /></button></>}</div>
          {modele && vue === "dedans" && <div className="absolute bottom-3 left-3 grid grid-cols-3 gap-1" style={{ touchAction: "none" }}><span /><Tenir moteurRef={moteur} geste="avant" nom="Avancer"><ArrowUp aria-hidden /></Tenir><span /><Tenir moteurRef={moteur} geste="tourne-g" nom="Tourner à gauche"><ArrowLeft aria-hidden /></Tenir><Tenir moteurRef={moteur} geste="arriere" nom="Reculer"><ArrowDown aria-hidden /></Tenir><Tenir moteurRef={moteur} geste="tourne-d" nom="Tourner à droite"><ArrowRight aria-hidden /></Tenir></div>}
        </>}
      </div>
      <figcaption className="mt-2 text-ardoise-fonce">{v.titre}{v.scenes.length > 1 && pret ? `, ${v.scenes[scene].titre}` : ""}</figcaption>
      {v.scenes.length > 1 && (etat === "pret" || etat === "charge") && <ul className="mt-2 flex flex-wrap gap-2">{v.scenes.map((s, i) => <li key={s.chemin}><button type="button" aria-pressed={i === scene} disabled={etat === "charge"} onClick={() => void aller(i)} className={`min-h-11 rounded-champ border px-4 font-medium ${i === scene ? "border-nuit bg-nuit text-white" : "border-ardoise bg-white hover:bg-ivoire/50"}`}>{s.titre}</button></li>)}</ul>}
    </figure>
  );
}
