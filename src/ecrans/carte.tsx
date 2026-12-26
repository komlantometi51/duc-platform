import type { Metadata } from "next";
import { Itineraire, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Statut, Tableau } from "@/components/ui/base";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { lignes } from "@/lib/donnees";
import { STATUTS_PROJET } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Localisation des chantiers" };
export default async function Carte() {
  await avoir("encadreBtp");
  const l = lignes(await (await supabaseServeur()).from("projets").select("id, nom, localisation, latitude, longitude, statut, avancement").not("statut", "in", "(TERMINE,ANNULE)").limit(500));
  return <><EnTetePage titre="Localisation des chantiers" texte="Pour placer un chantier : ouvrez sa fiche, cliquez sur « Modifier », puis sur la carte. Seuls les chantiers sont localisés, jamais les personnes." />
    <CarteLieux className="mb-6 h-[30rem]" label="Carte des chantiers" points={l.filter((p) => p.latitude !== null && p.longitude !== null).map((p) => ({ id: p.id, latitude: p.latitude!, longitude: p.longitude!, titre: p.nom, detail: `${STATUTS_PROJET[p.statut]}, ${p.avancement} %`, href: `/espace/chantiers/${p.id}` }))} />
    <Bloc><Tableau legende="Chantiers ouverts" lignes={l} vide="Aucun chantier ouvert." colonnes={[{ titre: "Chantier", cellule: (p) => <Lien href={`/espace/chantiers/${p.id}`}>{p.nom}</Lien> }, { titre: "Lieu", cellule: (p) => p.localisation || "Non renseigné" }, { titre: "Carte", cellule: (p) => p.latitude === null ? "Emplacement à placer" : "Placé" }, { titre: "Statut", cellule: (p) => <Statut code={p.statut} libelles={STATUTS_PROJET} /> }]} actions={(p) => <Itineraire latitude={p.latitude} longitude={p.longitude} lieu={p.localisation} nom={p.nom} />} /></Bloc></>;
}
