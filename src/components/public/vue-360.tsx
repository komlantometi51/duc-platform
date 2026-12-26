"use client";
import { ArrowLeft, ArrowRight, Minus, Plus, Rotate3d } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bouton } from "@/components/ui/base";
import type { Moteur } from "@/components/visite/moteur";

const BOUTON = "grid size-11 place-items-center rounded-champ bg-white shadow-md hover:bg-ivoire";
/** Bouton qui agit tant qu'il est tenu, au doigt comme au clavier. */
function Tenir({ moteur, geste, nom, children }: { moteur: React.RefObject<Moteur | null>; geste: string; nom: string; children: ReactNode }) {
  const oui = () => moteur.current?.tenir(geste, true), non = () => moteur.current?.tenir(geste, false);
  return <button type="button" aria-label={nom} className={BOUTON} onPointerDown={oui} onPointerUp={non} onPointerLeave={non} onPointerCancel={non} onBlur={non} onKeyUp={non} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") oui(); }}>{children}</button>;
}

/** Vue à 360° depuis la tour. Rien ne se charge avant le clic du visiteur. */
export function Vue360({ url, legende, affiche }: { url: string; legende: string; affiche: string }) {
  const boite = useRef<HTMLDivElement>(null), moteur = useRef<Moteur | null>(null);
  const [etat, setEtat] = useState<"attente" | "charge" | "pret" | "panne">("attente");
  useEffect(() => () => { moteur.current?.arreter(); moteur.current = null; }, []);
  // Le jour et la nuit changent sans tout recharger.
  useEffect(() => { if (moteur.current) void moteur.current.ouvrir(url).catch(() => setEtat("panne")); }, [url]);
  const ouvrir = async () => {
    setEtat("charge");
    try {
      const { demarrer } = await import("@/components/visite/moteur");
      if (!boite.current) return;
      moteur.current = await demarrer(boite.current, "PHOTOS_360", url, () => {});
      setEtat("pret");
    } catch { setEtat("panne"); }
  };
  return (
    <figure className="m-0">
      <div ref={boite} className="relative aspect-[16/10] w-full overflow-hidden bg-nuit sm:aspect-[2/1]">
        {etat !== "pret" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
            {etat === "attente" && <div><p className="mb-4 max-w-prose text-lg">{legende}</p><Bouton onClick={ouvrir}><Rotate3d aria-hidden className="mr-2 inline" />Ouvrir la vue à 360°</Bouton><p className="mt-3 text-sm text-[#b7c2cd]">Image de {affiche}, chargée seulement maintenant.</p></div>}
            {etat === "charge" && <p role="status">Chargement de la vue…</p>}
            {etat === "panne" && <div role="alert"><p className="mb-3">La vue à 360° n&apos;a pas pu s&apos;ouvrir sur cet appareil.</p><Bouton variante="secondaire" onClick={ouvrir}>Réessayer</Bouton></div>}
          </div>
        )}
        {etat === "pret" && (
          <div className="pointer-events-none absolute inset-0 flex items-end justify-between gap-3 p-3">
            <div className="pointer-events-auto flex gap-1" role="group" aria-label="Tourner la vue">
              <Tenir moteur={moteur} geste="tourne-g" nom="Tourner vers la gauche"><ArrowLeft aria-hidden /></Tenir>
              <Tenir moteur={moteur} geste="tourne-d" nom="Tourner vers la droite"><ArrowRight aria-hidden /></Tenir>
            </div>
            <div className="pointer-events-auto flex gap-1" role="group" aria-label="Zoom">
              <button type="button" aria-label="Voir de plus loin" className={BOUTON} onClick={() => moteur.current?.zoomer(1.15)}><Minus aria-hidden /></button>
              <button type="button" aria-label="Voir de plus près" className={BOUTON} onClick={() => moteur.current?.zoomer(0.85)}><Plus aria-hidden /></button>
            </div>
          </div>
        )}
      </div>
      <figcaption className="mt-3 text-ardoise-fonce">{legende} Faites glisser l&apos;image pour regarder autour de vous, en haut ou en bas ; les flèches tournent la vue.</figcaption>
    </figure>
  );
}
