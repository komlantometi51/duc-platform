import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { champsFacture, champsLigne, champsPaiement } from "@/components/espace/champs";
import { RepondreDevis } from "@/components/espace/repondre-devis";
import { Bloc, EnTetePage, Fiche, LienBouton, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonStatut, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, nomDe, optionsProjets } from "@/lib/donnees";
import { fcfa, formaterDate, formaterNombre } from "@/lib/format";
import * as L from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Devis ou facture" };
export default async function Facture({ params }: { params: Promise<{ id: string }> }) {
  const { d } = await avoir("encadreBtp", "client"), { id } = await params, s = await supabaseServeur();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: f } = await s.from("factures").select("*, projets(nom, reference, clients(prenom, nom)), lignes_facture(*), reponses_devis(*)").eq("id", id).order("ordre", { referencedTable: "lignes_facture" }).maybeSingle();
  if (!f) notFound();
  const brouillon = f.statut === "BROUILLON", devis = f.type === "DEVIS", nom = f.numero ?? `Brouillon de ${devis ? "devis" : "facture"}`, reste = Number(f.total_ttc) - Number(f.montant_paye);
  const paiements = devis || (!d.admin && !d.client) ? [] : lignes(await s.from("paiements").select("*").eq("facture_id", id).order("date_paiement"));
  const cFacture = d.admin ? champsFacture(await optionsProjets(), f.tva_taux) : [];
  const champsReglement = champsPaiement({ natures: [{ valeur: "FACTURE", libelle: "" }], baux: [], ventes: [], projets: [], factures: [], clients: [] }).filter((c) => ["montant", "date_paiement", "mode", "reference", "libelle"].includes(c.nom));
  return (
    <>
      <EnTetePage retour={{ href: `/espace/factures?onglet=${f.type}`, label: "devis et factures" }} titre={nom} texte={<span className="flex flex-wrap items-center gap-3">{f.objet}<Statut code={f.statut} libelles={L.STATUTS_FACTURE} /></span>} action={<>
        {!brouillon && <LienBouton variante={d.admin && f.statut === "EN_ATTENTE" ? "secondaire" : "principal"} href={`/api/factures/${id}/pdf`} prefetch={false}>Télécharger le PDF</LienBouton>}
        {d.admin && brouillon && <><BoutonStatut variante="principal" table="factures" id={id} statut="EN_ATTENTE">{devis ? "Envoyer le devis" : "Émettre la facture"}</BoutonStatut><BoutonFormulaire petit variante="secondaire" ressource="factures" id={id} champs={cFacture} valeurs={f} titre="Modifier le brouillon">Modifier</BoutonFormulaire><BoutonSupprimer table="factures" id={id} nom={nom} vers="/espace/factures" /></>}
        {d.admin && f.statut === "EN_ATTENTE" && !devis && <BoutonFormulaire ressource="paiements" fixes={{ nature: "FACTURE", facture_id: id }} champs={champsReglement} valeurs={{ montant: reste }} titre={`Paiement de ${nom}`} bouton="Enregistrer le paiement">Enregistrer un paiement</BoutonFormulaire>}
        {d.admin && f.statut === "EN_ATTENTE" && Number(f.montant_paye) === 0 && <BoutonStatut table="factures" id={id} statut="ANNULE">{devis ? "Annuler le devis" : "Annuler la facture"}</BoutonStatut>}</>} />
      {brouillon && <p className="mb-6 border-l-4 border-or bg-white px-4 py-3">Le client ne voit pas ce brouillon. Après l&apos;envoi, le numéro est attribué et le contenu ne change plus.</p>}
      {d.client && devis && f.statut === "EN_ATTENTE" && <RepondreDevis id={id} nom={nom} montant={fcfa(f.total_ttc)} />}
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <Bloc titre="Détail" action={d.admin && brouillon && <BoutonFormulaire petit ressource="lignes_facture" fixes={{ facture_id: id }} champs={champsLigne} valeurs={{ ordre: f.lignes_facture.length + 1 }} titre="Nouvelle ligne">Ajouter une ligne</BoutonFormulaire>}>
          <Tableau legende="Lignes" lignes={f.lignes_facture} vide="Ajoutez au moins une ligne avant l'envoi." colonnes={[{ titre: "Désignation", cellule: (x) => x.designation }, { titre: "Quantité", nombre: true, cellule: (x) => formaterNombre(x.quantite) }, { titre: "Prix unitaire", nombre: true, cellule: (x) => fcfa(x.prix_unitaire) }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(Number(x.quantite) * Number(x.prix_unitaire)) }]}
            actions={d.admin && brouillon ? (x) => <><BoutonFormulaire petit variante="secondaire" ressource="lignes_facture" id={x.id} fixes={{ facture_id: id }} champs={champsLigne} valeurs={x} titre="Modifier la ligne">Modifier</BoutonFormulaire><BoutonSupprimer table="lignes_facture" id={x.id} nom={x.designation} /></> : undefined} />
          <dl className="ml-auto max-w-sm space-y-1.5 border-t border-trait p-5 tabular-nums">{([["Total HT", fcfa(f.total_ht)], [`TVA ${formaterNombre(f.tva_taux)} %`, fcfa(Number(f.total_ttc) - Number(f.total_ht))], ["Total TTC", fcfa(f.total_ttc)], ...(!devis && !brouillon ? [["Déjà payé", fcfa(f.montant_paye)], ["Reste à payer", fcfa(reste)]] : [])] as [string, string][]).map(([t, v]) => <div key={t} className={`flex justify-between gap-6 ${t === "Total TTC" ? "text-xl font-semibold" : ""}`}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
        </Bloc>
        <div className="space-y-6">
          <Bloc titre="Informations"><div className="p-5"><Fiche className="sm:grid-cols-1!" lignes={[["Client", nomDe(f.projets?.clients, "Sans client")], ["Chantier", `${f.projets?.nom} (${f.projets?.reference})`], ["Date", formaterDate(f.date_emission)], ["Échéance", formaterDate(f.date_echeance)], ["Notes", f.notes && <span className="whitespace-pre-line">{f.notes}</span>]]} /></div></Bloc>
          {f.reponses_devis && <Bloc titre="Réponse du client"><div className="p-5"><Statut code={f.reponses_devis.reponse} libelles={L.STATUTS_FACTURE} /><p className="mt-2">{f.reponses_devis.commentaire}</p><p className="text-ardoise-fonce">{formaterDate(f.reponses_devis.created_at)}</p></div></Bloc>}
          {paiements.length > 0 && <Bloc titre="Paiements"><Tableau legende="Paiements" lignes={paiements} vide="" colonnes={[{ titre: "Reçu", cellule: (x) => x.numero }, { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_TRANSACTION} /> }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]} /></Bloc>}
        </div>
      </div>
    </>
  );
}
