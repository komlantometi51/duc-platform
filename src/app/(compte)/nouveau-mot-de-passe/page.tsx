import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NouveauMotDePasse } from "@/components/public/formulaires-compte";
import { profilActuel } from "@/lib/session";
export const metadata: Metadata = { title: "Nouveau mot de passe" };
export default async function Page() {
  if (!(await profilActuel())) redirect("/connexion?erreur=lien");
  return <NouveauMotDePasse />;
}
