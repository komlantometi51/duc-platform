import type { Metadata } from "next";
import { Connexion } from "@/components/public/formulaires-compte";
export const metadata: Metadata = { title: "Connexion" };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const { suite, erreur } = await searchParams;
  return <Connexion suite={typeof suite === "string" ? suite : "/espace"} message={erreur === "lien" ? "Ce lien a expiré ou a déjà servi. Si votre compte est confirmé, connectez-vous. Sinon, demandez un nouveau lien." : erreur === "fermee" ? "Vous venez de vous connecter sur un autre appareil. Par sécurité, reconnectez-vous ici." : suite ? "Connectez-vous pour continuer." : undefined} />;
}
