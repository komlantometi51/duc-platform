"use client";
import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { LienBouton } from "@/components/ui/base";
import { Logo } from "@/components/ui/logo";

type Entree = { href: string; label: string; sous?: [string, string][] };
const ENTREES: Entree[] = [
  { href: "/services", label: "Services", sous: [["/services#genie-civil", "Génie civil"], ["/services#bureau-etudes", "Bureau d'études"], ["/services#immobilier", "Gestion immobilière"]] },
  { href: "/realisations", label: "Réalisations", sous: [["/realisations#chantier", "Chantiers"], ["/realisations#ouvrage", "Ouvrages"], ["/realisations#maquette", "Maquettes"]] },
  { href: "/immobilier", label: "Immobilier", sous: [["/immobilier?mode=LOCATION", "À louer"], ["/immobilier?mode=VENTE", "À vendre"], ["/immobilier?vue=carte", "Sur la carte"]] },
  { href: "/visite-virtuelle", label: "Visite 3D" }, { href: "/tour", label: "La tour" }, { href: "/contact", label: "Contact" },
];
const souligne = (actif: boolean) => `border-b-4 py-2 font-medium transition-colors ${actif ? "border-or" : "border-transparent hover:border-trait"}`;

/** Entrée du menu avec ses sous-pages. Le nom reste un lien ; le chevron ouvre la liste au clic, au survol ou au clavier. */
function Deroulant({ e, actif, mobile, choisi }: { e: Entree; actif: boolean; mobile?: boolean; choisi: () => void }) {
  const [ouvert, setOuvert] = useState(false), boite = useRef<HTMLDivElement>(null), bouton = useRef<HTMLButtonElement>(null), attente = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = `sous-menu-${mobile ? "mobile-" : ""}${e.href.slice(1)}`;
  useEffect(() => () => clearTimeout(attente.current), []);
  useEffect(() => {
    if (!ouvert || mobile) return;
    const dehors = (ev: globalThis.PointerEvent) => { if (!boite.current?.contains(ev.target as Node)) setOuvert(false); };
    addEventListener("pointerdown", dehors); return () => removeEventListener("pointerdown", dehors);
  }, [ouvert, mobile]);
  // Un court délai évite d'ouvrir ou de fermer la liste quand la souris ne fait que passer.
  const survol = (v: boolean) => (ev: PointerEvent) => { if (mobile || ev.pointerType !== "mouse") return; clearTimeout(attente.current); attente.current = setTimeout(() => setOuvert(v), v ? 90 : 220); };
  const clavier = (ev: KeyboardEvent) => {
    const liens = [...boite.current!.querySelectorAll<HTMLElement>("ul a")], i = liens.indexOf(document.activeElement as HTMLElement);
    if (ev.key === "Escape" && ouvert) { ev.stopPropagation(); setOuvert(false); bouton.current?.focus(); return; }
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp" || (i < 0 && document.activeElement !== bouton.current)) return;
    ev.preventDefault(); const bas = ev.key === "ArrowDown", n = i < 0 ? (bas ? 0 : liens.length - 1) : (i + (bas ? 1 : -1) + liens.length) % liens.length;
    // La liste doit être affichée avant de recevoir le clavier.
    if (ouvert) liens[n].focus(); else { setOuvert(true); requestAnimationFrame(() => requestAnimationFrame(() => liens[n].focus())); }
  };
  return (
    <div ref={boite} className={mobile ? "" : "relative"} onPointerEnter={survol(true)} onPointerLeave={survol(false)} onKeyDown={clavier} onBlur={(ev) => { if (!mobile && !ev.currentTarget.contains(ev.relatedTarget)) setOuvert(false); }}>
      <div className={`flex items-center ${mobile ? "justify-between" : ""}`}>
        <Link href={e.href} aria-current={actif ? "page" : undefined} onClick={() => { setOuvert(false); choisi(); }} className={souligne(actif)}>{e.label}</Link>
        <button ref={bouton} type="button" aria-expanded={ouvert} aria-controls={id} aria-label={`Sous-menu ${e.label}`} onClick={() => { clearTimeout(attente.current); setOuvert(!ouvert); }} className={`grid place-items-center ${mobile ? "size-11" : "h-11 w-7"}`}><ChevronDown aria-hidden className={`size-4 transition-transform duration-200 ${ouvert ? "rotate-180" : ""}`} /></button>
      </div>
      <div id={id} data-ouvert={ouvert} className={mobile ? "deroulant-mobile" : "deroulant absolute top-full -left-4 pt-2"}>
        <ul className={mobile ? "min-h-0 overflow-hidden border-l-4 border-ivoire pl-4" : "min-w-52 border border-trait border-t-4 border-t-or bg-white py-2 shadow-lg"}>
          {e.sous!.map(([h, l]) => <li key={h}><Link href={h} onClick={() => { setOuvert(false); choisi(); }} className={`flex min-h-11 items-center transition-colors ${mobile ? "" : "px-4 whitespace-nowrap hover:bg-ivoire/50 focus-visible:-outline-offset-3"}`}>{l}</Link></li>)}
        </ul>
      </div>
    </div>
  );
}

export function EnTete({ visite, tour }: { visite: boolean; tour: boolean }) {
  const chemin = usePathname();
  // Le menu se referme de lui-même quand on change de page.
  const [ouvertSur, setOuvertSur] = useState<string | null>(null), [compact, setCompact] = useState(false), repere = useRef<HTMLSpanElement>(null);
  const ouvert = ouvertSur === chemin, fermer = () => setOuvertSur(null);
  useEffect(() => { const v = new IntersectionObserver(([e]) => setCompact(!e.isIntersecting)); v.observe(repere.current!); return () => v.disconnect(); }, []);
  const liens = (mobile: boolean) => ENTREES.filter((e) => (visite || e.href !== "/visite-virtuelle") && (tour || e.href !== "/tour")).map((e) => {
    const actif = chemin.startsWith(e.href);
    return e.sous ? <Deroulant key={`${e.href}${chemin}`} e={e} actif={actif} mobile={mobile} choisi={fermer} /> : <Link key={e.href} href={e.href} aria-current={actif ? "page" : undefined} onClick={fermer} className={souligne(actif)}>{e.label}</Link>;
  });
  return (
    <>
      <span ref={repere} aria-hidden className="pointer-events-none absolute top-0 left-0 h-16 w-px" />
      {/* La hauteur réservée ne change jamais : le menu se resserre sans faire bouger la page. */}
      <header data-compact={compact} className="en-tete pointer-events-none sticky top-0 z-[1000] h-18">
        <div className="en-tete-fond pointer-events-auto border-b border-trait bg-white">
          <div className="en-tete-barre cadre flex items-center justify-between gap-6">
            <Link href="/" aria-label="DUC Ingénierie, accueil"><Logo className="en-tete-logo h-13 w-auto" /></Link>
            <nav aria-label="Navigation principale" className="hidden items-center gap-4 md:flex lg:gap-6">{liens(false)}<LienBouton href="/espace">Mon espace</LienBouton></nav>
            <button type="button" className="grid size-11 place-items-center md:hidden" aria-expanded={ouvert} aria-controls="menu-mobile" aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"} onClick={() => setOuvertSur(ouvert ? null : chemin)}>
              {ouvert ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          </div>
          {ouvert && <nav id="menu-mobile" aria-label="Navigation principale" onKeyDown={(e) => { if (e.key === "Escape") fermer(); }} className="menu-mobile cadre flex max-h-[calc(100dvh-4.5rem)] flex-col gap-1 overflow-y-auto border-t border-trait bg-white pt-3 pb-5 text-lg md:hidden">{liens(true)}<LienBouton href="/espace" className="mt-3 shrink-0">Mon espace</LienBouton></nav>}
        </div>
      </header>
    </>
  );
}
