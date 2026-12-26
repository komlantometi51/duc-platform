import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Relecture } from "@/components/chantier/relecture";
import { DemandesMateriaux, Releves } from "@/components/chantier/stock";
import { Lien } from "@/components/espace/morceaux";
import { PhotosPrivees } from "@/components/espace/photos-privees";
import { Bloc, EnTetePage, Fiche, LienBouton, Statut } from "@/components/ui/base";
import { lignes, nomDe } from "@/lib/donnees";
import { formaterDate, formaterHeure } from "@/lib/format";
import { STATUTS_RAPPORT } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Relire un rapport" };
export default async function Rapport({ params }: { params: Promise<{ id: string }> }) {
  await avoir("admin");
  const { id } = await params, s = await supabaseServeur(); if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r } = await s.from("rapports_soir").select("*, projets(id, nom, clients(prenom, nom))").eq("id", id).maybeSingle(); if (!r) notFound();
  const [releves, demandes, { data: envoye }, { data: liens }] = await Promise.all([s.from("releves_stock").select("*, stock_chantier(nom, unite)").eq("rapport_id", id).order("created_at").then(lignes), s.from("demandes_materiaux").select("*").eq("rapport_id", id).then(lignes), s.from("rapports_client").select("*").eq("rapport_id", id).maybeSingle(), s.storage.from("photos-chantier").createSignedUrls(r.photos, 3600)]);
  const titre = `Rapport du ${formaterDate(r.jour)}`, client = r.projets?.clients ? nomDe(r.projets.clients) : null, ecarts = releves.filter((x) => x.ecart !== null && Number(x.ecart) !== 0).length;
  return <>
    <EnTetePage retour={{ href: "/espace/rapports", label: "rapports du soir" }} titre={titre} texte={<span className="flex flex-wrap items-center gap-3"><Lien href={`/espace/chantiers/${r.projet_id}?onglet=soir`}>{r.projets?.nom}</Lien><Statut code={r.statut} libelles={STATUTS_RAPPORT} />envoyé par {r.auteur_nom}, {formaterHeure(r.updated_at)}</span>}
      action={<><Relecture key={r.updated_at + r.statut} id={id} statut={r.statut} client={client} travaux={r.travaux} points={r.problemes ?? ""} photos={(liens ?? []).filter((x) => x.signedUrl).map((x) => ({ chemin: x.path!, url: x.signedUrl! }))} envoye={envoye && { ...envoye, materiaux: envoye.materiaux as unknown[] }} /><LienBouton variante="secondaire" prefetch={false} href={`/api/rapports-soir/${id}/pdf`}>PDF interne</LienBouton>{envoye && <LienBouton variante="secondaire" prefetch={false} href={`/api/rapports-client/${envoye.id}/pdf`}>PDF du client</LienBouton>}</>} />
    <div className="space-y-6">
      {!client && <p className="border-l-4 border-or bg-white px-4 py-3">Ce chantier n&apos;a pas de client : le rapport reste interne. Choisissez le client dans la fiche du chantier pour pouvoir l&apos;envoyer.</p>}
      {ecarts > 0 && <p className="border-l-4 border-danger bg-[#f7dfdb] px-4 py-3">{ecarts > 1 ? `${ecarts} écarts de stock` : "Un écart de stock"} : la quantité comptée est différente du calcul.</p>}
      {r.demande_correction && <Bloc titre="Correction demandée"><p className="p-5 whitespace-pre-line">{r.demande_correction}</p></Bloc>}
      <Bloc titre={r.travaille ? "Travaux réalisés" : "Pas de travail ce jour"}><p className="max-w-prose p-5 whitespace-pre-line">{r.travaux || "Aucune explication."}</p></Bloc>
      <Bloc titre="Présents, pannes et problèmes"><div className="p-5"><Fiche lignes={[["Ouvriers présents", r.presents_noms.length ? r.presents_noms.join(", ") : "Aucun"], ["Autres personnes", String(r.autres_presents)], ["Panne", r.pannes || "Aucune"], ["Problème", r.problemes || "Aucun"], ["Note interne, jamais envoyée au client", r.note_interne || "Aucune"]]} /></div></Bloc>
      <Bloc titre="Matériaux"><Releves releves={releves} avecDate={false} legende="Matériaux du jour" /></Bloc>
      <DemandesMateriaux gere demandes={demandes} titre="Ce qui manque" />
      <Bloc titre="Photos">{r.photos.length ? <div className="px-5 pb-5"><PhotosPrivees chemins={r.photos} titre={titre} /></div> : <p className="p-5 text-ardoise-fonce">Aucune photo.</p>}</Bloc>
      {envoye && <Bloc titre={`Envoyé au client le ${formaterHeure(envoye.envoye_le)}`}><p className="max-w-prose p-5 whitespace-pre-line">{envoye.travaux}</p></Bloc>}
    </div></>;
}
