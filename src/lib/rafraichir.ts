import "server-only";
import { refresh, updateTag } from "next/cache";

/** Tables dont le contenu apparaît sur les pages publiques. Un bail ou une vente change le statut d'un bien. */
const VISIBLES = ["biens", "realisations", "parametres", "tour_tranches", "visites", "baux", "ventes"];
/**
 * Après une modification : la page ouverte est relue. Les pages publiques gardées en mémoire sont refaites seulement
 * si la modification les concerne ; avant, chaque message ou pointage les effaçait toutes.
 */
export function rafraichir(table?: string) {
  if (table && VISIBLES.includes(table)) updateTag("vitrine");
  refresh();
}
