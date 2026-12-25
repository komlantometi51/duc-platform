import { DeposerDocument } from "@/components/espace/deposer-document";
import { champsDocument } from "@/components/espace/champs";
import { LienBouton, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonStatut, BoutonSupprimer } from "@/components/ui/formulaire";
import type { Database } from "@/lib/base.types";
import { formaterDate, formaterTaille } from "@/lib/format";
import { STATUTS_DOCUMENT, TYPES_DOCUMENT } from "@/lib/libelles";
export { DeposerDocument };

type Doc = Database["public"]["Tables"]["documents"]["Row"] & { dossier_nom?: string };
export function ListeDocuments({ documents, gere, moi, vide = "Aucun document pour le moment." }: { documents: Doc[]; gere: boolean | ((d: Doc) => boolean); moi: string; vide?: string }) {
  const peut = (d: Doc) => (typeof gere === "function" ? gere(d) : gere);
  return <Tableau legende="Documents" lignes={documents} vide={vide} colonnes={[
    { titre: "Document", cellule: (x) => <>{x.nom}{!x.visible_client && <span className="block text-sm font-normal text-ardoise-fonce">Interne, caché au client</span>}</> },
    ...(documents.some((x) => x.dossier_nom) ? [{ titre: "Dossier", cellule: (x: Doc) => x.dossier_nom }] : []),
    { titre: "Type", cellule: (x) => TYPES_DOCUMENT[x.type] }, { titre: "Ajouté le", cellule: (x) => <>{formaterDate(x.created_at)}<span className="block text-sm text-ardoise-fonce">{formaterTaille(x.taille)}</span></> },
    { titre: "Validation", cellule: (x) => <><Statut code={x.statut} libelles={STATUTS_DOCUMENT} />{x.motif_rejet && x.statut === "REJETE" && <span className="block text-sm">{x.motif_rejet}</span>}</> },
  ]} actions={(x) => <>
    {x.verifie ? <LienBouton petit variante="secondaire" href={`/api/documents/${x.id}`} prefetch={false}>Télécharger<span className="sr-only"> {x.nom}</span></LienBouton> : <span className="text-sm text-ardoise-fonce">Contrôle du fichier non terminé</span>}
    {peut(x) && x.statut === "EN_ATTENTE" && <BoutonStatut table="documents" id={x.id} statut="APPROUVE">Approuver</BoutonStatut>}
    {peut(x) && <BoutonFormulaire petit variante="secondaire" ressource="documents" id={x.id} champs={champsDocument} valeurs={x} titre="Modifier le document">Modifier</BoutonFormulaire>}
    {(peut(x) || (x.depose_par === moi && x.statut === "EN_ATTENTE")) && <BoutonSupprimer table="documents" id={x.id} nom={x.nom} />}
  </>} />;
}
