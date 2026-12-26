import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VisiteMaison } from "@/components/visite/visite-maison";
import { lireParametres, temoinVisible } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Visite virtuelle d'une maison témoin", description: "Promenez-vous dans une maison témoin en 3D : salon, chambre, cuisine et douche. Changez les murs, les sols et les meubles, puis demandez un devis ou une visite.", alternates: { canonical: "/visite-virtuelle" } };
export default async function Page({ searchParams }: { searchParams: Promise<{ pour?: string; choix?: string }> }) {
  const [{ pour, choix }, p] = await Promise.all([searchParams, lireParametres()]); if (!temoinVisible(p)) notFound();
  const but = pour === "location" ? "location" : "construction";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-white px-[clamp(1rem,2vw,2rem)] py-2">
        <h1 className="text-xl sm:text-2xl">Maison témoin</h1>
        <nav aria-label="Votre projet" className="flex gap-1">{([["construction", "Je veux construire"], ["location", "Je cherche un logement"]] as const).map(([c, l]) => <Link key={c} href={`/visite-virtuelle?pour=${c}`} scroll={false} aria-current={c === but ? "page" : undefined} className={`border-b-4 px-2 py-2 text-sm font-medium sm:text-base ${c === but ? "border-or" : "border-transparent text-ardoise-fonce hover:text-nuit"}`}>{l}</Link>)}</nav>
      </div>
      <VisiteMaison but={but} choixDepart={typeof choix === "string" ? choix : null} />
      <p className="cadre pb-10 text-sm text-ardoise-fonce">Meubles 3D : Furniture Kit de Kenney (kenney.nl), domaine public CC0. Murs, sols et plan : DUC Ingénierie. Le parcours s&apos;inspire de « bakery-tour » de MotionSites (licence MIT).</p>
    </>
  );
}
