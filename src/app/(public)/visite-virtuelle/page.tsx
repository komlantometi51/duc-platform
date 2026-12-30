import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImmeubleDepuisAdresse, VisiteImmeuble } from "@/components/visite/immeuble";
import { lireParametres, temoinVisible } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Visite 3D d'un immeuble", description: "Entrez dans un immeuble en 3D : traversez le jardin et le hall, montez l'escalier et parcourez un appartement meublé, de jour comme de nuit.", alternates: { canonical: "/visite-virtuelle" } };
export default async function Page() {
  if (!temoinVisible(await lireParametres())) notFound();
  return (
    <>
      <Suspense fallback={<VisiteImmeuble but="construction" />}><ImmeubleDepuisAdresse /></Suspense>
      <p className="cadre pb-10 text-sm text-ardoise-fonce">Immeuble, plan et lumière : DUC Ingénierie. Meubles, plantes, matières et paysage : Poly Haven (polyhaven.com), domaine public CC0. Personnage : MakeHuman, CC0.</p>
    </>
  );
}
