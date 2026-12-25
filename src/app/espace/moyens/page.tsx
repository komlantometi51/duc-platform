import type { Metadata } from "next";
import { champsMachine, champsStock } from "@/components/espace/champs";
import { Bloc, EnTetePage, Onglets, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, optionsProjets, type Recherche } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate, formaterNombre } from "@/lib/format";
import { ETATS_MACHINE } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Stock et machines" };
export default async function Moyens({ searchParams }: Recherche) {
  const { d } = await avoir("encadreBtp"), vue = choix((await searchParams).onglet, ["stock", "machines"] as const), s = await supabaseServeur(), jour = aujourdhui();
  const machines = champsMachine(await optionsProjets());
  const stock = vue === "stock" ? lignes(await s.from("stock").select("*").order("nom").limit(1000)) : [];
  return (
    <>
      <EnTetePage titre="Stock et machines" action={d.btp && (vue === "stock" ? <BoutonFormulaire ressource="stock" champs={champsStock} titre="Nouveau matériau en stock">Ajouter un matériau</BoutonFormulaire> : <BoutonFormulaire ressource="machines" champs={machines} titre="Nouvelle machine">Ajouter une machine</BoutonFormulaire>)} />
      <Onglets base="/espace/moyens" actif={vue} onglets={[["stock", "Stock"], ["machines", "Machines"]]} />
      {vue === "stock" ? <Bloc titre={`Valeur du stock : ${fcfa(stock.reduce((n, x) => n + Number(x.quantite) * Number(x.prix_unitaire), 0))}`}><Tableau legende="Stock de matériaux" lignes={stock} vide="Le stock est vide." colonnes={[{ titre: "Matériau", cellule: (x) => x.nom }, { titre: "Quantité", nombre: true, cellule: (x) => `${formaterNombre(x.quantite)} ${x.unite}` }, { titre: "Niveau", cellule: (x) => Number(x.quantite) <= Number(x.seuil_alerte) ? <Statut code="MANQUANT" libelles={{ MANQUANT: "Stock bas" }} /> : <Statut code="RECU" libelles={{ RECU: "Suffisant" }} /> }, { titre: "Prix unitaire", nombre: true, cellule: (x) => fcfa(x.prix_unitaire) }, { titre: "Fournisseur", cellule: (x) => x.fournisseur || "Non renseigné" }, { titre: "Approvisionné le", cellule: (x) => formaterDate(x.date_appro) }]}
          actions={d.btp ? (x) => <><BoutonFormulaire petit variante="secondaire" ressource="stock" id={x.id} champs={champsStock} valeurs={x} titre="Modifier le stock">Modifier</BoutonFormulaire><BoutonSupprimer table="stock" id={x.id} nom={x.nom} /></> : undefined} /></Bloc>
      : <Bloc><Tableau legende="Machines" lignes={lignes(await s.from("machines").select("*, projets(nom)").order("type").limit(500))} vide="Aucune machine enregistrée." colonnes={[{ titre: "Machine", cellule: (x) => <>{x.type}{x.immatriculation && <span className="block text-sm font-normal text-ardoise-fonce">{x.immatriculation}</span>}</> }, { titre: "État", cellule: (x) => <Statut code={x.etat} libelles={ETATS_MACHINE} /> }, { titre: "Chantier", cellule: (x) => x.projets?.nom ?? "Au dépôt" }, { titre: "Coût par jour", nombre: true, cellule: (x) => x.cout_journalier === null ? "Non renseigné" : fcfa(x.cout_journalier) }, { titre: "Prochain entretien", cellule: (x) => x.prochaine_maintenance && x.prochaine_maintenance < jour ? <span className="font-semibold text-danger">En retard, {formaterDate(x.prochaine_maintenance)}</span> : formaterDate(x.prochaine_maintenance) }]}
          actions={d.btp ? (x) => <><BoutonFormulaire petit variante="secondaire" ressource="machines" id={x.id} champs={machines} valeurs={x} titre="Modifier la machine">Modifier</BoutonFormulaire><BoutonSupprimer table="machines" id={x.id} nom={x.type} /></> : undefined} /></Bloc>}
    </>
  );
}
