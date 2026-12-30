"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type But } from "@/components/visite/formulaire-visite";
import { VisiteMaison } from "@/components/visite/visite-maison";

/** Le projet (construire ou louer) et les choix partagés viennent de l'adresse, lue dans le navigateur. */
export function MaisonDepuisAdresse() {
  const q = useSearchParams();
  return <MaisonTemoin but={q.get("pour") === "location" ? "location" : "construction"} choix={q.get("choix")} />;
}
export function MaisonTemoin({ but, choix }: { but: But; choix: string | null }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 bg-white px-[clamp(1rem,2vw,2rem)] py-2">
        <h1 className="text-xl sm:text-2xl">Maison témoin</h1>
        <nav aria-label="Votre projet" className="flex gap-1">{([["construction", "Je veux construire"], ["location", "Je cherche un logement"]] as const).map(([c, l]) => <Link key={c} href={`/visite-virtuelle/maison?pour=${c}`} scroll={false} aria-current={c === but ? "page" : undefined} className={`border-b-4 px-2 py-2 text-sm font-medium sm:text-base ${c === but ? "border-or" : "border-transparent text-ardoise-fonce hover:text-nuit"}`}>{l}</Link>)}</nav>
      </div>
      <VisiteMaison but={but} choixDepart={choix} />
    </>
  );
}
