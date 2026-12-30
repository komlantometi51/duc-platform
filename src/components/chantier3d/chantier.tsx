"use client";
import { useEffect, useRef, useState } from "react";
import type { Moteur } from "./moteur";

type Vue = "attente" | "3d" | "images";
/** Moment du chantier montré au milieu de chaque étape. */
const MOMENTS = [0, 1, 2.4, 4.15, 5];
const ETAPES = ["plan", "volume", "structure", "facade", "soir"];
type Navigateur = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
/** Petit appareil, connexion très lente, économie de données ou animations réduites : des images à la place de la 3D. */
function images() {
  const n = navigator as Navigateur;
  return matchMedia("(prefers-reduced-motion: reduce)").matches || n.connection?.saveData === true || /2g/.test(n.connection?.effectiveType ?? "") || (n.deviceMemory ?? 8) <= 2 || (n.hardwareConcurrency || 8) <= 2;
}

/** Un immeuble se construit pendant le défilement. Le texte vit dans la page : il se lit sans 3D et sans JavaScript. */
export function Chantier({ children }: { children: React.ReactNode }) {
  const racine = useRef<HTMLElement>(null), boite = useRef<HTMLDivElement>(null), moteur = useRef<Moteur | null>(null), [vue, setVue] = useState<Vue>("attente"), [force, setForce] = useState(false), [pret, setPret] = useState(false), [etape, setEtape] = useState(0), [vues, setVues] = useState(1);

  useEffect(() => { const n = requestAnimationFrame(() => setVue(images() ? "images" : "3d")); return () => cancelAnimationFrame(n); }, []);
  useEffect(() => {
    if (vue !== "3d") return; let quitte = false; const abandon = () => { if (!quitte) { setPret(false); setVue("images"); } };
    void import("./moteur").then((m) => {
      if (quitte || !boite.current) return;
      moteur.current = m.demarrer(boite.current, { sobre: matchMedia("(prefers-reduced-motion: reduce)").matches, force, pret: () => setPret(true), panne: () => queueMicrotask(abandon) });
      dispatchEvent(new Event("scroll"));
    }).catch(abandon);
    return () => { quitte = true; moteur.current?.arreter(); moteur.current = null; };
  }, [vue, force]);

  // Le défilement donne l'heure du chantier ; chaque texte s'efface en quittant sa place.
  useEffect(() => {
    const panneaux = [...racine.current!.querySelectorAll<HTMLElement>("[data-etape]")], textes = panneaux.map((p) => p.querySelector<HTMLElement>("[data-texte]")!); let image = 0;
    const lire = () => {
      // Hauteur de page où chaque étape est à sa place ; entre deux étapes, le chantier avance régulièrement.
      image = 0; const h = innerHeight, y = scrollY, reperes = panneaux.map((p, i) => { const r = p.getBoundingClientRect(); return i ? y + r.top + Math.max(0, r.height - h) * (i === panneaux.length - 1 ? 0.3 : 0.5) : 0; });
      let i = 0; while (i < reperes.length - 2 && reperes[i + 1] <= y) i++;
      const k = Math.max(0, Math.min(1, (y - reperes[i]) / Math.max(1, reperes[i + 1] - reperes[i]))), t = MOMENTS[i] + (MOMENTS[i + 1] - MOMENTS[i]) * k;
      moteur.current?.aller(t); const n = i + (k > 0.5 ? 1 : 0); setEtape(n); setVues((v) => Math.max(v, n + 1));
      textes.forEach((x, j) => { const r = x.parentElement!.getBoundingClientRect(), e = Math.abs(j === 0 ? Math.min(0, r.top) : r.top - 52) / h, o = x.contains(document.activeElement) ? 1 : Math.max(0, Math.min(1, 1 - (e - 0.04) / 0.2)); x.style.opacity = o.toFixed(2); x.toggleAttribute("data-loin", o < 0.4); });
    };
    const demander = () => { image ||= requestAnimationFrame(lire); }; lire(); addEventListener("scroll", demander, { passive: true }); addEventListener("resize", demander); addEventListener("focusin", demander);
    return () => { cancelAnimationFrame(image); removeEventListener("scroll", demander); removeEventListener("resize", demander); removeEventListener("focusin", demander); };
  }, []);

  return (
    <section ref={racine} aria-label="Présentation" className="chantier relative bg-nuit text-white">
      <div className="chantier-scene sticky overflow-hidden" data-vue={vue} data-pret={pret}>
        <div aria-hidden className="absolute inset-0">
          {ETAPES.slice(0, vue === "images" ? Math.min(ETAPES.length, vues + 1) : 1).map((e, i) => (
            // Dessins de la même scène : largeur et hauteur suivent l'écran, d'où l'image choisie par le navigateur.
            <picture key={e}>
              <source media="(max-aspect-ratio: 21/20)" srcSet={`/images/chantier/${e}-haut.webp`} />
              <img src={`/images/chantier/${e}-large.webp`} alt="" fetchPriority={i ? "low" : "high"} className={`absolute inset-0 size-full object-cover transition-opacity duration-500 ${i === 0 || i <= etape ? "opacity-100" : "opacity-0"}`} />
            </picture>
          ))}
        </div>
        <div ref={boite} className={`absolute inset-0 transition-opacity duration-700 ${pret ? "opacity-100" : "opacity-0"}`} />
        <div aria-hidden className="chantier-voile absolute inset-0" />
      </div>
      <div className="chantier-textes">{children}</div>
      <div className="pointer-events-none absolute inset-0"><div className="chantier-scene sticky"><div className="cadre absolute inset-x-0 chantier-mention flex flex-wrap items-center justify-end gap-x-3">
        <p className="rounded-champ bg-or px-2.5 py-1 text-sm font-semibold text-nuit">Modèle de démonstration</p>
        {vue !== "attente" && <button type="button" onClick={() => { setPret(false); setForce(true); setVues(etape + 1); setVue(vue === "3d" ? "images" : "3d"); }} className="bouton pointer-events-auto min-h-11 rounded-champ bg-nuit/75 px-3 text-sm font-semibold underline underline-offset-4 hover:bg-ardoise-fonce">{vue === "3d" ? "Arrêter la 3D" : "Voir en 3D"}</button>}
      </div></div></div>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-[6vw] w-full" aria-hidden="true"><path d="M0 6V5L50 0 100 5V6Z" fill="#D6B36A" /><path d="M0 6V5.6L50 .7 100 5.6V6Z" fill="#0F172A" /></svg>
    </section>
  );
}

/** Une étape : son texte reste en place un moment, pendant que l'immeuble avance. */
export function Etape({ children }: { children: React.ReactNode }) {
  return <div data-etape><div className="chantier-place cadre sticky flex"><div data-texte className="max-w-xl">{children}</div></div></div>;
}
