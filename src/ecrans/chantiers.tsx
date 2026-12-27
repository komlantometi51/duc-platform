import type { Metadata } from "next";
import { champsDemandeProjet, champsProjet } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Jauge, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsChefs, optionsClients, optionsResponsables, termes, type Recherche } from "@/lib/donnees";
import { fcfa } from "@/lib/format";
import { STATUTS_PROJET } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Chantiers" };
export default async function Chantiers({ searchParams }: Recherche) {
  const { d } = await avoir("encadreBtp", "client"), r = await searchParams, q = termes(r.q), page = numero(r.page);
  const vue = choix(r.onglet, ["ouverts", "demandes", "finis"] as const), s = await supabaseServeur();
  let requete = s.from("projets").select("*, clients(prenom, nom), profils!projets_conducteur_id_fkey(prenom, nom)").order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (!d.client) requete = requete.in("statut", vue === "ouverts" ? ["EN_ETUDE", "EN_COURS", "EN_PAUSE"] : vue === "demandes" ? ["NOUVELLE_DEMANDE"] : ["TERMINE", "ANNULE"]);
  if (q) requete = requete.or(`nom.ilike.*${q}*,localisation.ilike.*${q}*,reference.ilike.*${q}*`);
  const [projets, clients, chefs, responsables] = await Promise.all([requete, d.btp ? optionsClients() : [], d.btp ? optionsChefs() : [], d.btp ? optionsResponsables() : []]), { l, suite } = decouper(lignes(projets));
  return (
    <>
      <EnTetePage titre={d.client ? "Mes chantiers" : "Chantiers"} action={d.btp ? <BoutonFormulaire ressource="projets" champs={champsProjet(clients, chefs, responsables)} titre="Nouveau chantier" vers="/espace/chantiers/">Nouveau chantier</BoutonFormulaire>
        : d.client && <BoutonFormulaire ressource="demande_projet" champs={champsDemandeProjet} titre="Décrire mon projet" bouton="Envoyer ma demande" vers="/espace/chantiers/">Nouveau projet</BoutonFormulaire>} />
      {!d.client && <><Onglets base="/espace/chantiers" actif={vue} onglets={[["ouverts", "Ouverts"], ["demandes", "Demandes reçues"], ["finis", "Terminés et annulés"]]} /><FormRecherche valeur={q} label="Nom, lieu ou référence" caches={{ onglet: vue }} /></>}
      <Bloc><Tableau legende="Liste des chantiers" lignes={l} vide={q ? "Aucun chantier ne correspond à cette recherche." : d.client ? "Vous n'avez pas encore de chantier." : "Aucun chantier dans cette liste."} colonnes={[
        { titre: "Chantier", cellule: (p) => <><Lien href={`/espace/chantiers/${p.id}`}>{p.nom}</Lien><span className="block text-sm font-normal text-ardoise-fonce">{[p.reference, p.localisation].filter(Boolean).join(", ")}</span></> },
        ...(d.client ? [] : [{ titre: "Maître d'ouvrage", cellule: (p: { clients: { prenom: string; nom: string } | null }) => nomDe(p.clients, "Sans client") }]),
        { titre: "Chef de chantier", cellule: (p) => nomDe(p.profils, "À désigner") }, { titre: "Statut", cellule: (p) => <Statut code={p.statut} libelles={STATUTS_PROJET} /> },
        { titre: "Avancement", cellule: (p) => <div className="w-28"><Jauge valeur={p.avancement} label={`Avancement de ${p.nom}`} /><span className="text-sm">{p.avancement} %</span></div> },
        { titre: "Budget", nombre: true, cellule: (p) => fcfa(p.budget_total) },
      ]} /></Bloc>
      <Pages base="/espace/chantiers" page={page} suite={suite} garder={{ onglet: vue, q }} />
    </>
  );
}
