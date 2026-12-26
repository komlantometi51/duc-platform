import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccepterTransfert } from "@/components/compte/transfert";
import { LienBouton } from "@/components/ui/base";
import { formaterHeure } from "@/lib/format";
import { sessionActuelle } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Devenir administrateur", robots: { index: false, follow: false } };
export default async function Page() {
  const session = await sessionActuelle();
  if (!session?.profil) redirect("/connexion?suite=/transfert");
  if (session.profil.role === "ADMIN") redirect("/admin/remise");
  const { data: t } = await (await supabaseServeur()).from("transferts_admin").select("de_nom, vers_email, expire_le").eq("statut", "EN_ATTENTE").maybeSingle();
  if (!t) return <><h1 className="text-3xl">Aucun transfert ne vous attend</h1><p className="mt-4 mb-6">Le lien a expiré, a été annulé, ou s&apos;adresse à une autre adresse e-mail. Demandez à l&apos;administrateur d&apos;en préparer un nouveau.</p><LienBouton href="/espace">Aller à mon espace</LienBouton></>;
  if (!session.codeRecent) redirect("/double-authentification?suite=/transfert");
  return (
    <>
      <h1 className="text-3xl">Devenir administrateur</h1>
      <p className="mt-4"><strong>{t.de_nom}</strong> vous transmet l&apos;administration de la plateforme DUC Ingénierie.</p>
      <ul className="mt-4 list-disc space-y-1 pl-5"><li>Votre adresse : <strong className="break-all">{t.vers_email}</strong></li><li>Toutes les données restent en place.</li><li>L&apos;accès administrateur de {t.de_nom} s&apos;arrête tout de suite.</li><li>L&apos;opération est inscrite dans le journal.</li></ul>
      <p className="mt-4 text-ardoise-fonce">Proposition valable jusqu&apos;au {formaterHeure(t.expire_le)}.</p>
      <AccepterTransfert />
    </>
  );
}
