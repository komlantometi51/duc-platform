import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MaisonDepuisAdresse, MaisonTemoin } from "@/components/visite/maison-temoin";
import { lireParametres, temoinVisible } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Maison témoin en 3D : choisir les finitions", description: "Promenez-vous dans une maison témoin en 3D : salon, chambre, cuisine et douche. Changez les murs, les sols et les meubles, puis demandez un devis ou une visite.", alternates: { canonical: "/visite-virtuelle/maison" } };
export default async function Page() {
  if (!temoinVisible(await lireParametres())) notFound();
  return (
    <>
      <Suspense fallback={<MaisonTemoin but="construction" choix={null} />}><MaisonDepuisAdresse /></Suspense>
      <p className="cadre pb-10 text-sm text-ardoise-fonce">Meubles 3D : Furniture Kit de Kenney (kenney.nl), domaine public CC0. Murs, sols et plan : DUC Ingénierie. Le parcours s&apos;inspire de « bakery-tour » de MotionSites (licence MIT).</p>
    </>
  );
}
