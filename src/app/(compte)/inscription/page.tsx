import type { Metadata } from "next";
import { ChoixInscription } from "@/components/public/choix-compte";
import { Inscription } from "@/components/public/formulaires-compte";
import { profilDemande } from "@/lib/profils-compte";
export const metadata: Metadata = { title: "Créer mon espace" };
export default async function Page({ searchParams }: { searchParams: Promise<{ profil?: string }> }) {
  const choisi = profilDemande((await searchParams).profil);
  // Le personnel ne s'inscrit pas : son compte vient de l'administrateur.
  if (choisi !== "client" && choisi !== "location") return <ChoixInscription />;
  return <Inscription profil={choisi} />;
}
