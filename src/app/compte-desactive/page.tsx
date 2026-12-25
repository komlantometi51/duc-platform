import { redirect } from "next/navigation";
import { BoutonDeconnexion } from "@/components/espace/deconnexion";
import { PageMessage } from "@/components/page-message";
import { LienBouton } from "@/components/ui/base";
import { profilActuel } from "@/lib/session";
export const metadata = { title: "Compte désactivé", robots: { index: false } };
export default async function CompteDesactive() {
  const p = await profilActuel();
  if (p?.actif) redirect("/espace");
  return <PageMessage titre="Votre compte est désactivé" action={<><LienBouton variante="or" href="/contact">Contacter DUC</LienBouton>{p && <BoutonDeconnexion className="min-h-11 border border-white/60 px-5 font-semibold" />}</>}><p>L&apos;administrateur a suspendu cet accès. Écrivez-nous si vous pensez que c&apos;est une erreur.</p></PageMessage>;
}
