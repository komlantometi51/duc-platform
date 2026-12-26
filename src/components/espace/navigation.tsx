"use client";
import { Bell, Menu, X } from "lucide-react";
import Link from "@/components/ui/lien";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BoutonDeconnexion } from "@/components/espace/deconnexion";
import { Logo } from "@/components/ui/logo";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";

export type Groupe = { titre?: string; liens: { href: string; label: string; compte?: number }[] };
const Compte = ({ n }: { n?: number }) => (n ? <span className="ml-auto min-w-6 bg-or px-1.5 text-center text-sm font-semibold text-nuit tabular-nums">{n > 99 ? "99+" : n}<span className="sr-only"> à voir</span></span> : null);

function Liens({ groupes, chemin, accueil }: { groupes: Groupe[]; chemin: string; accueil: string }) {
  return groupes.map((g, i) => (
    <div key={g.titre ?? i} className="mb-5">
      {g.titre && <p className="mb-1 px-3 text-sm text-[#b7c2cd]">{g.titre}</p>}
      <ul>{g.liens.map((l) => {
        const actif = l.href === accueil ? chemin === accueil : chemin === l.href || chemin.startsWith(`${l.href}/`);
        return <li key={l.href}><Link href={l.href} aria-current={actif ? "page" : undefined} className={`flex min-h-10 items-center gap-2 border-l-4 px-3 py-1.5 ${actif ? "border-or bg-white/10 font-semibold" : "border-transparent hover:bg-white/5"}`}>{l.label}<Compte n={l.compte} /></Link></li>;
      })}</ul>
    </div>
  ));
}
export function Navigation({ accueil, espace, groupes, moi, nom, role, notifications, autre }: { accueil: string; espace: string; groupes: Groupe[]; moi: string; nom: string; role: string; notifications: number; autre?: { href: string; label: string } }) {
  const chemin = usePathname(), routeur = useRouter();
  const [ouvertSur, setOuvertSur] = useState<string | null>(null);
  const ouvert = ouvertSur === chemin;
  useEffect(() => {
    // Une nouvelle notification met la page à jour toute seule.
    const s = supabaseNavigateur();
    let annule = false, canal: ReturnType<typeof s.channel> | undefined;
    void s.realtime.setAuth().then(() => {
      if (annule) return;
      canal = s.channel(`notifications-${moi}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `utilisateur_id=eq.${moi}` }, () => routeur.refresh()).subscribe();
    });
    return () => { annule = true; if (canal) void s.removeChannel(canal); };
  }, [moi, routeur]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => { if (e.key === "Escape") setOuvertSur(null); };
    addEventListener("keydown", echap);
    return () => removeEventListener("keydown", echap);
  }, [ouvert]);
  const cloche = <Link href="/espace/notifications" className="relative grid size-11 place-items-center" aria-label={`Notifications${notifications ? `, ${notifications > 99 ? "99+" : notifications} non lues` : ""}`}><Bell aria-hidden />{notifications > 0 && <span aria-hidden className="absolute top-0.5 right-0 min-w-5 bg-or px-1 text-center text-xs leading-5 font-bold text-nuit">{notifications > 99 ? "99+" : notifications}</span>}</Link>;
  const pied = <div className="border-t border-white/20 px-3 pt-4">{autre && <Link href={autre.href} className="mb-3 block font-semibold text-or underline underline-offset-4">{autre.label}</Link>}<Link href="/espace/profil" className="block font-semibold break-words underline-offset-4 hover:underline">{nom}</Link><p className="text-sm text-[#b7c2cd]">{role}</p><div className="mt-3 flex flex-wrap gap-x-5"><Link href="/" className="py-1 underline underline-offset-4">Site public</Link><BoutonDeconnexion className="py-1 underline underline-offset-4" /></div></div>;
  return (
    <>
      <header className="sticky top-0 z-[1000] flex h-16 items-center justify-between bg-nuit px-4 text-white lg:hidden">
        <Link href="/espace" aria-label="Tableau de bord"><Logo clair className="h-11 w-auto" /></Link>
        <div className="flex">{cloche}<button type="button" className="grid size-11 place-items-center" aria-expanded={ouvert} aria-controls="menu-espace" aria-label={ouvert ? "Fermer le menu" : "Ouvrir le menu"} onClick={() => setOuvertSur(ouvert ? null : chemin)}>{ouvert ? <X aria-hidden /> : <Menu aria-hidden />}</button></div>
      </header>
      {ouvert && <nav id="menu-espace" aria-label="Menu de l'espace" className="fixed inset-x-0 top-16 bottom-0 z-[1000] overflow-y-auto bg-nuit px-3 py-5 text-white lg:hidden"><p className="mb-4 px-3 font-semibold text-or">{espace}</p><Liens groupes={groupes} chemin={chemin} accueil={accueil} />{pied}</nav>}
      <nav aria-label="Menu de l'espace" className="sticky top-0 hidden h-dvh w-66 shrink-0 flex-col overflow-y-auto bg-nuit px-3 py-5 text-white lg:flex">
        <div className="mb-6 flex items-center justify-between pl-3"><Link href="/espace" aria-label="Tableau de bord"><Logo clair className="h-14 w-auto" /></Link>{cloche}</div>
        <p className="mb-4 px-3 font-semibold text-or">{espace}</p>
        <div className="flex-1"><Liens groupes={groupes} chemin={chemin} accueil={accueil} /></div>{pied}
      </nav>
    </>
  );
}
