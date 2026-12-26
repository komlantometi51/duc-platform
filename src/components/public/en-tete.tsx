"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LienBouton } from "@/components/ui/base";
import { Logo } from "@/components/ui/logo";

const LIENS = [["/services", "Services"], ["/realisations", "Réalisations"], ["/immobilier", "Immobilier"], ["/visite-virtuelle", "Visite 3D"], ["/contact", "Contact"]];
export function EnTete({ visite }: { visite: boolean }) {
  const chemin = usePathname();
  // Le menu se referme de lui-même quand on change de page.
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  const ouvert = ouvertSur === chemin;
  const liens = LIENS.filter(([h]) => visite || h !== "/visite-virtuelle").map(([h, l]) => (
    <Link key={h} href={h} aria-current={chemin.startsWith(h) ? "page" : undefined}
      className={`border-b-4 py-2 font-medium ${chemin.startsWith(h) ? "border-or" : "border-transparent hover:border-trait"}`}>{l}</Link>
  ));
  return (
    <header className="sticky top-0 z-[1000] border-b border-trait bg-white">
      <div className="cadre flex h-18 items-center justify-between gap-6">
        <Link href="/" aria-label="DUC Ingénierie, accueil"><Logo className="h-13 w-auto" /></Link>
        <nav aria-label="Navigation principale" className="hidden items-center gap-5 md:flex lg:gap-7">{liens}<LienBouton href="/espace">Mon espace</LienBouton></nav>
        <button type="button" className="grid size-11 place-items-center md:hidden" aria-expanded={ouvert} aria-controls="menu-mobile" aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"} onClick={() => setOuvertSur(ouvert ? null : chemin)}>
          {ouvert ? <X aria-hidden /> : <Menu aria-hidden />}
        </button>
      </div>
      {ouvert && <nav id="menu-mobile" aria-label="Navigation principale" className="cadre flex flex-col gap-1 border-t border-trait bg-white pt-3 pb-5 text-lg md:hidden">{liens}<LienBouton href="/espace" className="mt-3">Mon espace</LienBouton></nav>}
    </header>
  );
}
