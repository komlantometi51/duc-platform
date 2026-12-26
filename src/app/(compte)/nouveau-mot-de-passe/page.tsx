import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NouveauMotDePasse } from "@/components/public/formulaires-compte";
import { sessionActuelle } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Nouveau mot de passe" };
export default async function Page() {
  const session = await sessionActuelle();
  if (!session?.profil) redirect("/connexion?erreur=lien");
  // Réinitialisé pendant que la personne était connectée : elle repasse par la connexion avec le nouveau mot de passe temporaire.
  if (session.profil.mot_de_passe_temporaire && (await (await supabaseServeur()).auth.getUser()).error) redirect("/auth/sortir");
  // Avec la double authentification, un lien reçu par e-mail ne suffit pas pour changer le mot de passe.
  if (!session.double) {
    const { data } = await (await supabaseServeur()).auth.mfa.getAuthenticatorAssuranceLevel();
    if (data?.nextLevel === "aal2") redirect("/double-authentification?suite=/nouveau-mot-de-passe");
  }
  return <NouveauMotDePasse temporaire={session.profil.mot_de_passe_temporaire} />;
}
