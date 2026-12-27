import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { A_COMPLETER, formaterDate } from "@/lib/format";
import { lireParametres, type Parametres } from "@/lib/supabase/public";

type Section = [string, ReactNode];
const MAJ = "2026-12-25";
const PAGES: Record<string, { titre: string; sections: (p: Partial<Parametres>) => Section[] }> = {
  "mentions-legales": { titre: "Mentions légales", sections: (p) => {
    const c = (v?: string | null) => v || A_COMPLETER;
    return [
      ["Éditeur du site", <ul key="e"><li>Raison sociale : {c(p.raison_sociale)}</li><li>Forme juridique : {c(p.forme_juridique)}</li><li>Capital : {c(p.capital)}</li><li>RCCM : {c(p.rccm)}</li><li>NIF : {c(p.nif)}</li><li>Siège : {c(p.adresse)}</li><li>Téléphone : {c(p.telephone)}</li><li>E-mail : {c(p.email)}</li></ul>],
      ["Directeur de la publication", c(p.directeur_publication)],
      ["Hébergement", <><p>Site : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis (vercel.com).</p><p>Base de données et fichiers : Supabase (supabase.com), serveurs situés à Paris, en France.</p></>],
      ["Images", "Les photos signalées « Image d'illustration » ne montrent pas des ouvrages réalisés par l'entreprise. Elles viennent de la banque d'images libre Unsplash (unsplash.com) ou ont été créées en 3D pour ce site. Fonds de carte : contributeurs OpenStreetMap."],
      ["Propriété", "Les textes, les photos et le logo ne peuvent pas être réutilisés sans l'accord écrit de l'éditeur."],
    ]; } },
  confidentialite: { titre: "Confidentialité", sections: (p) => [
    ["Qui utilise vos données", <>{p.raison_sociale || A_COMPLETER} est responsable de vos données. Personne à contacter : {p.delegue_donnees || p.email || A_COMPLETER}.</>],
    ["Ce que nous enregistrons", <ul key="d"><li>Compte : nom, prénom, e-mail ou identifiant, téléphone.</li><li>Dossier : chantiers, biens, baux, paiements, documents déposés, messages.</li><li>Location : les éléments utiles pour évaluer un dossier (profession, revenus, garant).</li><li>Chantier : rapports du soir, ouvriers présents, matériaux et photos.</li><li>Formulaire de contact : ce que vous y écrivez, et les finitions choisies dans la maison témoin.</li></ul>],
    ["Pourquoi", "Pour répondre à vos demandes, exécuter nos contrats, tenir la comptabilité et protéger les comptes. Vos données ne sont ni vendues, ni utilisées pour de la publicité."],
    ["Qui peut les voir", "Seulement les personnes de l'équipe qui en ont besoin pour votre dossier. Un client ne voit jamais le dossier d'un autre. Nos hébergeurs, Vercel et Supabase, stockent les données pour notre compte."],
    ["Combien de temps", <>Pendant la durée du contrat, puis pendant la durée exigée par la loi pour les pièces comptables et contractuelles. Durée retenue : {A_COMPLETER}.</>],
    ["Vos droits", "Vous pouvez demander à consulter, corriger ou supprimer vos données, conformément à la loi togolaise n° 2019-014 du 29 octobre 2019. Écrivez-nous depuis la page Contact. Vous pouvez aussi saisir l'Instance de protection des données à caractère personnel (IPDCP)."],
  ] },
  conditions: { titre: "Conditions d'utilisation", sections: () => [
    ["Votre compte", "Donnez des informations exactes et gardez votre mot de passe pour vous. Prévenez-nous si vous pensez que quelqu'un utilise votre compte. Un compte utilisé de façon abusive peut être désactivé."],
    ["Informations affichées", "L'avancement, les dépenses et les documents vous sont donnés pour suivre votre dossier. En cas de différence, le contrat signé et les pièces originales font foi."],
    ["Devis en ligne", "Accepter un devis depuis votre espace transmet votre accord à l'équipe. Les travaux commencent selon les conditions écrites dans le devis et le contrat."],
    ["Biens immobiliers", "Une annonce n'est pas une réservation. La disponibilité et le prix sont confirmés par l'agence."],
    ["Documents déposés", "Déposez seulement des fichiers qui vous appartiennent et qui concernent votre dossier."],
    ["Droit applicable", <>Droit togolais. Tribunal compétent : {A_COMPLETER}.</>],
  ] },
  cookies: { titre: "Cookies", sections: () => [
    ["Ce que le site dépose", "Un seul type de cookie : celui qui garde votre session ouverte quand vous êtes connecté. Il est indispensable et disparaît quand vous vous déconnectez."],
    ["Ce qui reste sur votre appareil", "Vos choix dans la maison témoin. Pour les équipes : le brouillon et les photos du rapport du soir, effacés dès que le rapport est envoyé. Rien de cela ne sert à vous suivre."],
    ["Ce que le site ne fait pas", "Aucun cookie publicitaire, aucune mesure d'audience, aucun suivi d'un site à l'autre. C'est pourquoi aucun bandeau ne vous est présenté."],
    ["Cartes", "Les pages avec une carte chargent des images depuis OpenStreetMap, qui reçoit alors votre adresse IP."],
  ] },
  remboursement: { titre: "Annulation et remboursement", sections: () => [
    ["Paiements", "Aucun paiement n'est prélevé sur ce site. Les versements faits à l'agence sont enregistrés par l'équipe et un reçu apparaît dans votre espace."],
    ["Acompte de chantier", <>Conditions d&apos;annulation et de remboursement : {A_COMPLETER}.</>],
    ["Réservation d'un bien et caution", <>Conditions de restitution : {A_COMPLETER}.</>],
    ["Erreur sur un paiement", "Signalez-la depuis la messagerie. Une correction garde toujours la trace du montant d'origine."],
  ] },
};
type P = { params: Promise<{ page: string }> };
/** Cinq pages légales, préparées d'avance. Toute autre adresse est introuvable. */
export const generateStaticParams = () => Object.keys(PAGES).map((page) => ({ page }));
export const dynamicParams = false;
const trouver = (page: string) => (Object.hasOwn(PAGES, page) ? PAGES[page] : null);
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { page } = await params;
  const p = trouver(page);
  return p ? { title: p.titre, alternates: { canonical: `/${page}` } } : { title: "Page introuvable" };
}
export default async function PageLegale({ params }: P) {
  const p = trouver((await params).page);
  if (!p) notFound();
  const parametres = await lireParametres();
  return (
    <article className="cadre max-w-4xl! py-12 lg:py-16">
      <h1 className="text-4xl sm:text-5xl">{p.titre}</h1>
      <p className="mt-3 text-ardoise-fonce">Mise à jour : {formaterDate(MAJ)}</p>
      <div className="mt-8 space-y-8">{p.sections(parametres).map(([t, c]) => <section key={t}><h2 className="text-2xl">{t}</h2><div className="mt-2 max-w-prose [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-2">{c}</div></section>)}</div>
    </article>
  );
}
