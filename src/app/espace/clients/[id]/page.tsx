import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { champsClient, champsSolvabilite } from "@/components/espace/champs";
import { DeposerDocument, ListeDocuments } from "@/components/espace/documents";
import { Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Fiche, LienBouton, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, nomDe } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import * as L from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Fiche client" };
export default async function FicheClient({ params }: { params: Promise<{ id: string }> }) {
  const { profil, d } = await avoir("btp", "immo"), { id } = await params, s = await supabaseServeur();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: c } = await s.from("clients").select("*, solvabilites(*)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [projets, factures, biens, baux, ventes, paiements, documents] = await Promise.all([
    d.btp ? s.from("projets").select("*").eq("client_id", id).order("created_at", { ascending: false }) : null, d.btp ? s.from("factures").select("*, projets!inner(client_id)").eq("projets.client_id", id).neq("statut", "BROUILLON") : null,
    d.immo ? s.from("biens").select("id, titre, statut, zone, ville").eq("proprietaire_id", id) : null, d.immo ? s.from("baux").select("*, biens(titre)").eq("locataire_id", id).order("date_debut", { ascending: false }) : null, d.immo ? s.from("ventes").select("*, biens(titre)").eq("acheteur_id", id) : null,
    d.immo ? s.from("paiements").select("*").eq("client_id", id).order("date_paiement", { ascending: false }).limit(100) : null, d.immo ? s.from("documents").select("*").eq("client_id", id).eq("derniere", true).order("created_at", { ascending: false }) : null,
  ]);
  const so = c.solvabilites, f = factures ? lignes(factures).filter((x) => x.type === "FACTURE" && x.statut !== "ANNULE") : [], du = f.reduce((n, x) => n + Number(x.total_ttc) - Number(x.montant_paye), 0);
  return (
    <>
      <EnTetePage retour={{ href: "/espace/clients", label: "registre" }} titre={nomDe(c)} texte={c.types.map((t) => L.TYPES_CLIENT[t]).join(", ")} action={<><BoutonFormulaire ressource="clients" id={id} fixes={d.immo ? undefined : { types: c.types.join(",") }} champs={d.immo ? champsClient : champsClient.slice(1)} valeurs={c} titre="Modifier la fiche">Modifier</BoutonFormulaire>{c.profil_id && c.profil_id !== profil.id && <LienBouton variante="secondaire" prefetch={false} href={`/espace/messages?avec=${c.profil_id}`}>Envoyer un message</LienBouton>}{d.admin && <BoutonSupprimer table="clients" id={id} nom={nomDe(c)} vers="/espace/clients" consequence="Impossible si le client a un chantier, un bien, un bail, une vente ou un paiement." />}</>} />
      <div className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Bloc titre="Coordonnées"><div className="p-5"><Fiche lignes={[["Téléphone", c.telephone], ["E-mail", c.email], ["Adresse", c.adresse], ["Accès en ligne", c.profil_id ? "Compte relié" : "Pas encore de compte"], ...(d.btp && f.length ? [["Reste à payer sur les factures", fcfa(du)] as [string, string]] : [])]} /></div></Bloc>
          {d.immo && <Bloc titre="Solvabilité" action={<BoutonFormulaire petit variante="secondaire" ressource="solvabilites" fixes={{ client_id: id }} champs={champsSolvabilite} valeurs={so ?? {}} titre="Fiche de solvabilité">Mettre à jour</BoutonFormulaire>}><div className="p-5"><Fiche lignes={[["Évaluation", <Statut key="n" code={so?.niveau ?? "NON_EVALUEE"} libelles={L.SOLVABILITES} />], ["Profession", so?.profession], ["Revenu mensuel", so?.revenu_mensuel != null ? fcfa(so.revenu_mensuel) : null], ["Garant", so?.garant], ["Commentaire", so?.commentaire]]} /><p className="mt-4 text-sm text-ardoise-fonce">Information interne : le client ne la voit jamais.</p></div></Bloc>}
        </div>
        {projets && <Bloc titre="Chantiers commandés"><Tableau legende="Chantiers" lignes={lignes(projets)} vide="Aucun chantier." colonnes={[{ titre: "Chantier", cellule: (x) => <Lien href={`/espace/chantiers/${x.id}`}>{x.nom}</Lien> }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_PROJET} /> }, { titre: "Budget", nombre: true, cellule: (x) => fcfa(x.budget_total) }, { titre: "Dépensé", nombre: true, cellule: (x) => fcfa(x.budget_depense) }]} /></Bloc>}
        {factures && f.length > 0 && <Bloc titre="Factures"><Tableau legende="Factures" lignes={f} vide="" colonnes={[{ titre: "Numéro", cellule: (x) => <Lien href={`/espace/factures/${x.id}`}>{x.numero}</Lien> }, { titre: "Objet", cellule: (x) => x.objet }, { titre: "Total", nombre: true, cellule: (x) => fcfa(x.total_ttc) }, { titre: "Payé", nombre: true, cellule: (x) => fcfa(x.montant_paye) }]} /></Bloc>}
        {biens && <Bloc titre="Biens détenus"><Tableau legende="Biens détenus" lignes={lignes(biens)} vide="Aucun bien." colonnes={[{ titre: "Bien", cellule: (x) => x.titre }, { titre: "Lieu", cellule: (x) => [x.zone, x.ville].filter(Boolean).join(", ") }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_BIEN} /> }]} /></Bloc>}
        {baux && <Bloc titre="Baux"><Tableau legende="Baux" lignes={lignes(baux)} vide="Aucun bail." colonnes={[{ titre: "Bien loué", cellule: (x) => x.biens?.titre }, { titre: "Loyer", nombre: true, cellule: (x) => fcfa(x.loyer_mensuel) }, { titre: "Début", cellule: (x) => formaterDate(x.date_debut) }, { titre: "Fin", cellule: (x) => formaterDate(x.date_fin, "Sans date de fin") }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_CONTRAT} /> }]} /></Bloc>}
        {ventes && <Bloc titre="Achats"><Tableau legende="Achats" lignes={lignes(ventes)} vide="Aucun achat." colonnes={[{ titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Prix", nombre: true, cellule: (x) => fcfa(x.prix) }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_VENTE} /> }]} /></Bloc>}
        {paiements && <Bloc titre="Paiements"><Tableau legende="Paiements" lignes={lignes(paiements)} vide="Aucun paiement." colonnes={[{ titre: "Reçu", cellule: (x) => x.numero }, { titre: "Type", cellule: (x) => L.NATURES_PAIEMENT[x.nature] }, { titre: "Date", cellule: (x) => formaterDate(x.date_paiement) }, { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_TRANSACTION} /> }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]} /></Bloc>}
        {documents && <Bloc titre="Documents" action={<DeposerDocument dossiers={[{ valeur: `client:${id}`, libelle: nomDe(c) }]} gere />}><ListeDocuments documents={lignes(documents)} gere moi={profil.id} /></Bloc>}
      </div>
    </>
  );
}
