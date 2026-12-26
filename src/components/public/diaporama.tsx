"use client";
import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

export type Vue = { src: string; alt: string; legende: string };
const DUREE = 6000;
const mouvementReduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fond animé de l'accueil. Une image n'est téléchargée que juste avant son tour, pour économiser les données. */
export function Diaporama({ vues, children }: { vues: Vue[]; children: React.ReactNode }) {
  const [actif, setActif] = useState(0), [chargees, setChargees] = useState(1), [lecture, setLecture] = useState<boolean | null>(null);
  const enPause = lecture === false;
  useEffect(() => {
    // Sans choix de la personne, on respecte son réglage « réduire les animations ».
    if (vues.length < 2 || !(lecture ?? !mouvementReduit())) return;
    // Laisse la première image s'afficher avant de préparer la suivante.
    const preparer = setTimeout(() => { setChargees((n) => Math.max(n, Math.min(vues.length, actif + 2))); }, 1500);
    const avancer = setTimeout(() => { setActif((actif + 1) % vues.length); }, DUREE);
    return () => { clearTimeout(preparer); clearTimeout(avancer); };
  }, [actif, lecture, vues.length]);
  const choisir = (n: number) => { setChargees((c) => Math.max(c, n + 1)); setActif(n); setLecture(false); };
  return (
    <section data-halo className="relative isolate overflow-hidden bg-nuit text-white" aria-label="Présentation">
      <div className="absolute inset-0 -z-10">
        {vues.slice(0, chargees).map((v, n) => (
          <div key={v.src} aria-hidden={n !== actif} className={`absolute inset-0 transition-opacity duration-1000 ${n === actif ? "opacity-100" : "opacity-0"}`}>
            <Image src={v.src} alt={v.alt} fill preload={n === 0} sizes="100vw" className={`object-cover ${n === actif ? "avancer" : ""} ${enPause ? "[animation-play-state:paused]" : ""}`} />
          </div>
        ))}
        <div className="absolute inset-0 bg-nuit/65 lg:bg-transparent lg:bg-linear-to-r lg:from-nuit/92 lg:via-nuit/72 lg:to-nuit/5" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-nuit/85 to-transparent" />
      </div>
      <div className="cadre flex min-h-[min(46rem,calc(100dvh-4.5rem))] flex-col justify-between pt-14 lg:pt-24">
        {children}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pb-[calc(6vw+1.5rem)]">
          <p className="text-[#e6ebf0]">{vues[actif].legende}</p>
          {vues.length > 1 && (
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setLecture(enPause)} className="grid size-11 place-items-center hover:bg-white/15" aria-label={enPause ? "Reprendre le défilement" : "Arrêter le défilement"}>{enPause ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}</button>
              {vues.map((v, n) => <button key={v.src} type="button" onClick={() => choisir(n)} aria-label={`Image ${n + 1} sur ${vues.length}`} aria-current={n === actif ? "true" : undefined} className="group grid h-11 w-7 place-items-center"><span className={`block h-1 w-full ${n === actif ? "bg-or" : "bg-white/50 group-hover:bg-white"}`} /></button>)}
            </div>
          )}
        </div>
      </div>
      {/* La page monte sous l'image comme un toit à double pente. */}
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-[6vw] w-full" aria-hidden="true"><path d="M0 6V5L50 0 100 5V6Z" fill="#D6B36A" /><path d="M0 6V5.6L50 .7 100 5.6V6Z" fill="#F4F6F7" /></svg>
    </section>
  );
}
