import type { Metadata } from "next";
import { ChoixConnexion } from "@/components/public/choix-compte";
import { Connexion } from "@/components/public/formulaires-compte";
import { profilDemande } from "@/lib/profils-compte";
export const metadata: Metadata = { title: "Connexion" };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string; profil?: string }> }) {
  const { suite, erreur, profil } = await searchParams;
  const message = erreur === "lien" ? "Ce lien a expiré ou a déjà servi. Si votre compte est confirmé, connectez-vous. Sinon, demandez un nouveau lien."
    : erreur === "fermee" ? "Vous venez de vous connecter sur un autre appareil. Par sécurité, reconnectez-vous ici."
    : suite ? "Connectez-vous pour continuer." : undefined;
  const choisi = profilDemande(profil);
  // Sans choix, on montre les trois portes. Le choix ne donne aucun droit : il n'habille que le formulaire.
  if (!choisi) return <ChoixConnexion suite={typeof suite === "string" ? suite : undefined} message={message} />;
  return <Connexion profil={choisi} suite={typeof suite === "string" ? suite : "/espace"} message={message} />;
}
