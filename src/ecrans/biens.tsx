import type { Metadata } from "next";
import { champsBien } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { lieuBien, prixBien } from "@/components/public/carte-bien";
import { Bloc, EnTetePage, LienBouton, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsClients, termes, type Recherche } from "@/lib/donnees";
import { STATUTS_BIEN, TYPES_BIEN } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Parc immobilier" };
export default async function Biens({ searchParams }: Recherche) {
  await avoir("immo");
  const r = await searchParams, vue = choix(r.onglet, ["TOUS", "DISPONIBLE", "RESERVE", "LOUE", "VENDU"] as const), q = termes(r.q), page = numero(r.page), s = await supabaseServeur();
  let req = s.from("biens").select("*, clients(id, prenom, nom)").order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (vue !== "TOUS") req = req.eq("statut", vue);
  if (q) req = req.or(`titre.ilike.*${q}*,ville.ilike.*${q}*,zone.ilike.*${q}*,adresse.ilike.*${q}*`);
  const [biens, clients] = await Promise.all([req, optionsClients()]), champs = champsBien(clients), { l, suite } = decouper(lignes(biens));
  return (
    <>
      <EnTetePage titre="Parc immobilier" texte="Le statut d'un bien suit automatiquement ses baux et ses ventes." action={<BoutonFormulaire ressource="biens" champs={champs} titre="Nouveau bien">Ajouter un bien</BoutonFormulaire>} />
      <Onglets base="/espace/biens" actif={vue} onglets={[["TOUS", "Tous"], ...Object.entries(STATUTS_BIEN)]} />
      <FormRecherche valeur={q} label="Titre, ville ou quartier" caches={{ onglet: vue }} />
      <Bloc><Tableau legende="Biens immobiliers" lignes={l} vide={q || vue !== "TOUS" ? "Aucun bien dans cette liste." : "Aucun bien enregistré. Ajoutez le premier."} colonnes={[
        { titre: "Bien", cellule: (b) => <>{b.titre}<span className="block text-sm font-normal text-ardoise-fonce">{TYPES_BIEN[b.type]}, {lieuBien(b)}</span></> }, { titre: "Propriétaire", cellule: (b) => b.clients ? <Lien href={`/espace/clients/${b.clients.id}`}>{nomDe(b.clients)}</Lien> : "Agence" },
        { titre: "Loyer ou prix", nombre: true, cellule: (b) => prixBien(b) }, { titre: "Statut", cellule: (b) => <Statut code={b.statut} libelles={STATUTS_BIEN} /> }, { titre: "Site public", cellule: (b) => b.publie ? "Visible" : "Caché" }]}
        actions={(b) => <>{b.publie && <LienBouton petit variante="discret" href={`/immobilier/${b.id}`}>Voir</LienBouton>}<LienBouton petit variante="secondaire" href={`/espace/documents?dossier=bien:${b.id}`}>Documents</LienBouton><BoutonFormulaire petit variante="secondaire" ressource="biens" id={b.id} champs={champs} valeurs={b} titre="Modifier le bien">Modifier</BoutonFormulaire><BoutonSupprimer table="biens" id={b.id} nom={b.titre} consequence="Impossible si le bien a un bail, une vente ou un contrat. Pour le retirer du site, décochez plutôt « Afficher sur le site public »." /></>} /></Bloc>
      <Pages base="/espace/biens" page={page} suite={suite} garder={{ onglet: vue, q }} />
    </>
  );
}
