"use client";
import { ArrowUp } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const REDUIT = "(prefers-reduced-motion: reduce)", SOURIS = "(hover: hover) and (pointer: fine)";
type Reseau = { saveData?: boolean; effectiveType?: string };
const reseauLent = () => { const r = (navigator as Navigator & { connection?: Reseau }).connection; return !!r && (r.saveData === true || /2g/.test(r.effectiveType ?? "")); };

/** Animations des pages publiques. Rien ne dépend d'elles : sans JavaScript, tout reste visible et utilisable. */
export function Effets() {
  const chemin = usePathname();

  // Bouton magnétique, halo, cartes inclinées et curseur : chargés à part, seulement avec une vraie souris.
  useEffect(() => {
    const reduit = matchMedia(REDUIT), souris = matchMedia(SOURIS);
    let arreter: (() => void) | undefined, tour = 0;
    const regler = () => {
      arreter?.(); arreter = undefined; const n = ++tour;
      if (reduit.matches || !souris.matches || reseauLent()) return;
      void import("./souris").then((m) => { if (n === tour) arreter = m.suivreSouris(); }).catch(() => { /* Connexion coupée : la page marche sans ces effets. */ });
    };
    regler(); reduit.addEventListener("change", regler); souris.addEventListener("change", regler);
    return () => { tour++; arreter?.(); reduit.removeEventListener("change", regler); souris.removeEventListener("change", regler); };
  }, []);

  // Apparition : seuls les éléments encore sous l'écran sont mis en attente, donc rien ne clignote au chargement.
  useEffect(() => {
    if (matchMedia(REDUIT).matches) return;
    const elements = [...document.querySelectorAll<HTMLElement>(".reveler")], montrer = (e: HTMLElement) => { delete e.dataset.attente; veille.unobserve(e); };
    const veille = new IntersectionObserver((vus) => {
      let rang = 0;
      for (const v of vus) if (v.isIntersecting || v.boundingClientRect.top < 0) { const e = v.target as HTMLElement; e.style.setProperty("--rang", String(Math.min(rang++, 4))); montrer(e); }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const e of elements) if (e.getBoundingClientRect().top > innerHeight) { e.dataset.attente = ""; veille.observe(e); }
    // Au clavier ou à l'impression, on n'attend pas.
    const auClavier = (ev: FocusEvent) => { const e = (ev.target as HTMLElement).closest<HTMLElement>("[data-attente]"); if (e) montrer(e); }, tout = () => elements.forEach(montrer);
    addEventListener("focusin", auClavier); addEventListener("beforeprint", tout);
    return () => { veille.disconnect(); tout(); removeEventListener("focusin", auClavier); removeEventListener("beforeprint", tout); };
  }, [chemin]);
  return null;
}

/** Remonte en haut de la page ; n'apparaît qu'après un bon écran de défilement. */
export function RetourHaut() {
  const repere = useRef<HTMLSpanElement>(null), [visible, setVisible] = useState(false);
  useEffect(() => {
    const v = new IntersectionObserver(([e]) => setVisible(!e.isIntersecting && e.boundingClientRect.bottom <= 0));
    v.observe(repere.current!); return () => v.disconnect();
  }, []);
  return (
    <>
      <span ref={repere} aria-hidden className="pointer-events-none absolute top-0 left-0 h-[120vh] w-px" />
      <button type="button" data-visible={visible} className="retour-haut bouton fixed right-4 bottom-4 z-[800] grid size-12 place-items-center rounded-champ border border-or bg-nuit text-white hover:bg-ardoise-fonce sm:right-6 sm:bottom-6"
        onClick={() => { scrollTo({ top: 0 }); document.getElementById("contenu")?.focus({ preventScroll: true }); }}>
        <ArrowUp aria-hidden /><span className="sr-only">Retour en haut</span>
      </button>
    </>
  );
}
