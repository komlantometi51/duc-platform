import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Tour, type Tranche } from "@/components/public/tour";
import { lireParametres, supabasePublic } from "@/lib/supabase/public";

export const metadata: Metadata = {
  title: "Tour de 40 étages, projet conceptuel",
  description: "Montez le long d'une tour entièrement vitrée, choisissez un étage, entrez dans l'appartement et regardez la vue à 360°. Projet conceptuel de DUC Ingénierie.",
  alternates: { canonical: "/tour" },
};

export default async function Page() {
  const p = await lireParametres();
  // L'administrateur peut retirer la tour du site public.
  if (p.tour_visible === false) notFound();
  const etages = p.tour_etages ?? 40;
  const { data } = await supabasePublic().from("tour_tranches").select("*").lte("du_etage", etages).order("du_etage").limit(60);
  return (
    <Tour etages={etages} hauteur={Number(p.tour_hauteur_etage ?? 3.5)} nom={p.tour_nom ?? null} intro={p.tour_intro ?? null}
      reelle={p.tour_reelle === true} tranches={(data ?? []) as Tranche[]} />
  );
}
