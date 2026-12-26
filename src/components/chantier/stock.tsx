import * as C from "@/components/espace/champs";
import { Bloc, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import type { Database } from "@/lib/base.types";
import { formaterDate, formaterHeure, formaterNombre } from "@/lib/format";
import { GENRES_DEMANDE, STATUTS_MATERIEL } from "@/lib/libelles";
type T = Database["public"]["Tables"];
export type StockChantier = T["stock_chantier"]["Row"];
export type DemandeMateriaux = T["demandes_materiaux"]["Row"] & { projets?: { nom: string } | null };
export const stockBas = (x: Pick<StockChantier, "quantite" | "seuil_alerte">) => Number(x.quantite) <= Number(x.seuil_alerte);

/** Quantités restantes sur un chantier. `gere` : ajouter, recevoir, compter. */
export function StockDuChantier({ projet, stock, gere, titre = "Stock du chantier" }: { projet: string; stock: StockChantier[]; gere?: boolean; titre?: string }) {
  return <Bloc titre={titre} action={gere && <BoutonFormulaire petit ressource="stock_chantier" fixes={{ projet_id: projet }} champs={C.champsStockChantier} titre="Nouveau matériau sur le chantier">Ajouter un matériau</BoutonFormulaire>}>
    <Tableau legende={titre} lignes={stock} vide="Aucun matériau suivi sur ce chantier." colonnes={[{ titre: "Matériau", cellule: (x) => x.nom }, { titre: "Reste", nombre: true, cellule: (x) => <span className={stockBas(x) ? "font-semibold text-danger" : ""}>{formaterNombre(x.quantite)} {x.unite}{stockBas(x) && ", stock bas"}</span> }, ...(gere ? [{ titre: "Alerte en dessous de", nombre: true, cellule: (x: StockChantier) => `${formaterNombre(x.seuil_alerte)} ${x.unite}` }] : [])]}
      actions={gere ? (x) => <><BoutonFormulaire petit variante="secondaire" ressource="livraison" fixes={{ stock_id: x.id, projet_id: projet }} champs={C.champsLivraison} titre={`${x.nom} : livraison`}>Livraison</BoutonFormulaire><BoutonFormulaire petit variante="secondaire" ressource="comptage" fixes={{ stock_id: x.id, projet_id: projet }} champs={C.champsComptage} titre={`${x.nom} : comptage`}>Compter</BoutonFormulaire><BoutonFormulaire petit variante="discret" ressource="stock_chantier" id={x.id} fixes={{ projet_id: projet }} champs={C.champsStockChantier} valeurs={x} titre="Modifier le matériau">Modifier</BoutonFormulaire><BoutonSupprimer table="stock_chantier" id={x.id} nom={x.nom} consequence="Possible seulement si ce matériau n'a encore aucun mouvement." /></> : undefined} />
  </Bloc>;
}
/** Manques signalés et demandes. Le responsable répond, l'auteur est prévenu. */
export function DemandesMateriaux({ demandes, gere, moi, avecChantier, titre = "Manques et demandes de matériaux" }: { demandes: DemandeMateriaux[]; gere?: boolean; moi?: string; avecChantier?: boolean; titre?: string }) {
  return <Bloc titre={titre}><Tableau legende={titre} lignes={demandes} vide="Aucun manque signalé." colonnes={[
    { titre: "Matériau", cellule: (x) => <>{x.nom}{x.quantite !== null ? `, ${formaterNombre(x.quantite)} ${x.unite ?? ""}` : x.unite ? `, ${x.unite}` : ""}{x.urgent && <span className="block text-danger">Urgent</span>}</> },
    ...(avecChantier ? [{ titre: "Chantier", cellule: (x: DemandeMateriaux) => x.projets?.nom ?? "" }] : []),
    { titre: "Signalé par", cellule: (x) => <>{x.auteur_nom}<span className="block text-sm text-ardoise-fonce">{GENRES_DEMANDE[x.genre]}, {formaterHeure(x.created_at)}</span>{x.note && <span className="block">{x.note}</span>}</> },
    { titre: "État", cellule: (x) => <><Statut code={x.statut} libelles={STATUTS_MATERIEL} />{x.reponse && <span className="block">{x.reponse}</span>}</> }]}
    actions={(x) => <>{gere && <BoutonFormulaire petit variante="secondaire" ressource="reponse_materiel" id={x.id} champs={C.champsReponseMateriel} valeurs={x} titre={`Répondre : ${x.nom}`}>Répondre</BoutonFormulaire>}{x.auteur_id === moi && x.statut === "NOUVELLE" && <BoutonSupprimer table="demandes_materiaux" id={x.id} nom={x.nom}>Retirer</BoutonSupprimer>}</>} /></Bloc>;
}
export type Releve = T["releves_stock"]["Row"] & { stock_chantier: { nom: string; unite: string } | null };
/** Chaque ligne : avant + reçu − utilisé = reste. Un écart apparaît quand la quantité comptée est différente. */
export function Releves({ releves, avecDate = true, legende = "Mouvements du stock" }: { releves: Releve[]; avecDate?: boolean; legende?: string }) {
  const u = (x: Releve, n: number | string | null) => `${formaterNombre(n)} ${x.stock_chantier?.unite ?? ""}`;
  return <Tableau legende={legende} lignes={releves} vide="Aucun mouvement de matériaux." colonnes={[
    { titre: "Matériau", cellule: (x) => x.stock_chantier?.nom }, ...(avecDate ? [{ titre: "Jour", cellule: (x: Releve) => <>{formaterDate(x.jour)}<span className="block text-sm text-ardoise-fonce">{x.auteur_nom}{x.note && `, ${x.note}`}</span></> }] : []),
    { titre: "Avant", nombre: true, cellule: (x) => u(x, x.avant) }, { titre: "Reçu", nombre: true, cellule: (x) => u(x, x.recu) }, { titre: "Utilisé", nombre: true, cellule: (x) => u(x, x.utilise) }, { titre: "Reste calculé", nombre: true, cellule: (x) => u(x, x.reste) },
    { titre: "Compté", nombre: true, cellule: (x) => x.compte === null ? "Non compté" : Number(x.ecart) === 0 ? `${u(x, x.compte)}, juste` : <span className="font-semibold text-danger">{u(x, x.compte)}<span className="block">Écart {Number(x.ecart) > 0 ? "+" : "−"}{formaterNombre(Math.abs(Number(x.ecart)))}</span></span> }]} />;
}
