import type { Metadata } from "next";
import { champsAffectation, champsEmploye } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Onglets, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsEmployes, optionsProjets, termes, type Recherche } from "@/lib/donnees";
import { aujourdhui, formaterDate } from "@/lib/format";
import { DISPONIBILITES } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Ouvriers et affectations" };
export default async function Equipes({ searchParams }: Recherche) {
  const { d } = await avoir("encadreBtp"), r = await searchParams, vue = choix(r.onglet, ["registre", "affectations"] as const), q = termes(r.q), s = await supabaseServeur();
  const [employes, projets] = d.btp ? await Promise.all([optionsEmployes(), optionsProjets()]) : [[], []];
  let registre = s.from("employes").select("*, affectations(projet_nom, date_debut, date_fin)").order("nom").limit(500);
  if (q) registre = registre.or(`nom.ilike.*${q}*,prenom.ilike.*${q}*,specialite.ilike.*${q}*,competences.ilike.*${q}*`);
  const jour = aujourdhui();
  return (
    <>
      <EnTetePage titre="Ouvriers et affectations" texte="Chaque nouvelle affectation est annoncée automatiquement au personnel." action={d.btp && <><BoutonFormulaire ressource="affectations" champs={champsAffectation(employes, projets)} titre="Affecter une personne à un chantier" bouton="Affecter et annoncer">Affecter</BoutonFormulaire><BoutonFormulaire variante="secondaire" ressource="employes" champs={champsEmploye} titre="Nouvelle personne">Ajouter une personne</BoutonFormulaire></>} />
      <Onglets base="/espace/equipes" actif={vue} onglets={[["registre", "Registre"], ["affectations", "Affectations"]]} />
      {vue === "registre" ? <><FormRecherche valeur={q} label="Nom, métier ou compétence" /><Bloc><Tableau legende="Registre des employés et ouvriers" lignes={lignes(await registre)} vide={q ? "Personne ne correspond à cette recherche." : "Le registre est vide. Ajoutez une première personne."} colonnes={[
        { titre: "Personne", cellule: (e) => <Lien href={`/espace/equipes/${e.id}`}>{nomDe(e)}</Lien> }, { titre: "Métier", cellule: (e) => <>{e.specialite}{e.competences && <span className="block text-sm text-ardoise-fonce">{e.competences.slice(0, 90)}</span>}</> }, { titre: "Téléphone", cellule: (e) => e.telephone || "Non renseigné" },
        { titre: "Chantier actuel", cellule: (e) => e.affectations.filter((a) => a.date_debut <= jour && (!a.date_fin || a.date_fin >= jour)).map((a) => a.projet_nom).join(", ") || "Aucun" }, { titre: "Disponibilité", cellule: (e) => <Statut code={e.disponibilite} libelles={DISPONIBILITES} /> }]}
        actions={d.btp ? (e) => <><BoutonFormulaire petit variante="secondaire" ressource="employes" id={e.id} champs={champsEmploye} valeurs={e} titre="Modifier la fiche">Modifier</BoutonFormulaire></> : undefined} /></Bloc></>
      : <Bloc><Tableau legende="Affectations" lignes={lignes(await s.from("affectations").select("*, employes(prenom, nom, specialite)").order("date_debut", { ascending: false }).limit(500))} vide="Aucune affectation enregistrée." colonnes={[{ titre: "Personne", cellule: (a) => <Lien href={`/espace/equipes/${a.employe_id}`}>{nomDe(a.employes)}</Lien> }, { titre: "Chantier", cellule: (a) => <Lien href={`/espace/chantiers/${a.projet_id}`}>{a.projet_nom}</Lien> }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Début", cellule: (a) => formaterDate(a.date_debut) }, { titre: "Fin", cellule: (a) => formaterDate(a.date_fin, "Sans date de fin") }]}
          actions={d.btp ? (a) => <><BoutonFormulaire petit variante="secondaire" ressource="affectations" id={a.id} fixes={{ employe_id: a.employe_id, projet_id: a.projet_id }} champs={champsAffectation(null, null)} valeurs={a} titre="Modifier l'affectation">Modifier</BoutonFormulaire><BoutonSupprimer table="affectations" id={a.id} nom={nomDe(a.employes)} consequence="Pour garder l'historique, indiquez plutôt une date de fin. Supprimez seulement une erreur de saisie." /></> : undefined} /></Bloc>}
    </>
  );
}
