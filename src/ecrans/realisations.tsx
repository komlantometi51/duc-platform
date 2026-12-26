import type { Metadata } from "next";
import { champsRealisation } from "@/components/espace/champs";
import { Bloc, EnTetePage, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes } from "@/lib/donnees";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Réalisations publiées" };
export default async function Realisations() {
  await avoir("admin");
  const l = lignes(await (await supabaseServeur()).from("realisations").select("*").order("created_at", { ascending: false }).limit(300));
  return <><EnTetePage titre="Réalisations publiées" texte="Les ouvrages montrés sur le site public." action={<BoutonFormulaire ressource="realisations" champs={champsRealisation} titre="Nouvelle réalisation">Ajouter une réalisation</BoutonFormulaire>} /><Bloc><Tableau legende="Réalisations" lignes={l} vide="Aucune réalisation. Ajoutez un ouvrage terminé avec ses photos." colonnes={[{ titre: "Titre", cellule: (x) => x.titre }, { titre: "Catégorie", cellule: (x) => x.categorie }, { titre: "Lieu", cellule: (x) => [x.lieu, x.annee].filter(Boolean).join(", ") || "Non renseigné" }, { titre: "Photos", nombre: true, cellule: (x) => x.photos.length }, { titre: "Site public", cellule: (x) => x.publie ? "Visible" : "Caché" }]} actions={(x) => <><BoutonFormulaire petit variante="secondaire" ressource="realisations" id={x.id} champs={champsRealisation} valeurs={x} titre="Modifier la réalisation">Modifier</BoutonFormulaire><BoutonSupprimer table="realisations" id={x.id} nom={x.titre} /></>} /></Bloc></>;
}
