import type { Metadata } from "next";
import { champsAffectation, champsEmploye } from "@/components/espace/champs";
import { BoutonTransferer } from "@/components/espace/comptes";
import { Lien } from "@/components/espace/morceaux";
import { Bloc, Bouton, EnTetePage, LienBouton, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsEmployes, optionsProjets, termes, type Recherche } from "@/lib/donnees";
import { aujourdhui, formaterDate } from "@/lib/format";
import { DISPONIBILITES, METIERS } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Personnel et affectations" };
export default async function Equipes({ searchParams }: Recherche) {
  const { d } = await avoir("encadreBtp"), r = await searchParams, vue = choix(r.onglet, ["registre", "affectations"] as const), q = termes(r.q), page = numero(r.page), s = await supabaseServeur();
  const [employes, projets] = d.btp ? await Promise.all([optionsEmployes(), optionsProjets()]) : [[], []];
  let registre = s.from("employes").select("*, affectations(id, fonction, projet_nom, date_debut, date_fin)").order("nom").order("id").range(...bornes(page));
  if (q) registre = registre.or(`nom.ilike.*${q}*,prenom.ilike.*${q}*,specialite.ilike.*${q}*,competences.ilike.*${q}*`);
  const metier = termes(r.metier), etat = typeof r.etat === "string" && r.etat in DISPONIBILITES ? (r.etat as keyof typeof DISPONIBILITES) : "";
  if (metier) registre = registre.ilike("specialite", `%${metier}%`);
  if (etat) registre = registre.eq("disponibilite", etat);
  const jour = aujourdhui(), enCours = (a: { date_debut: string; date_fin: string | null }) => a.date_debut <= jour && (!a.date_fin || a.date_fin >= jour);
  const personnes = decouper(vue === "registre" ? lignes(await registre) : []), affectations = decouper(vue === "affectations" ? lignes(await s.from("affectations").select("*, employes(prenom, nom, specialite)").order("date_debut", { ascending: false }).order("id").range(...bornes(page))) : []);
  return (
    <>
      <EnTetePage titre="Personnel et affectations" texte="Une affectation prévient la personne par message privé et s'affiche dans les annonces du personnel." action={d.btp && <><BoutonFormulaire ressource="affectations" champs={champsAffectation(employes, projets)} titre="Affecter une personne à un chantier" bouton="Affecter et annoncer">Affecter</BoutonFormulaire><BoutonFormulaire variante="secondaire" ressource="employes" champs={champsEmploye} titre="Nouvelle personne">Ajouter une personne</BoutonFormulaire></>} />
      <Onglets base="/espace/equipes" actif={vue} onglets={[["registre", "Registre"], ["affectations", "Affectations"]]} />
      {vue === "registre" ? <><form role="search" className="mb-5 flex flex-wrap items-end gap-3"><label className="flex-1 basis-52">Nom ou compétence<input name="q" defaultValue={q} className="champ mt-1" /></label><label className="flex-1 basis-40">Métier<select name="metier" defaultValue={metier} className="champ mt-1"><option value="">Tous</option>{METIERS.map((m) => <option key={m}>{m}</option>)}</select></label><label className="flex-1 basis-40">Disponibilité<select name="etat" defaultValue={etat} className="champ mt-1"><option value="">Toutes</option>{Object.entries(DISPONIBILITES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label><Bouton type="submit" variante="secondaire">Filtrer</Bouton></form><Bloc><Tableau legende="Registre des employés et ouvriers" lignes={personnes.l} vide={q || metier || etat ? "Personne ne correspond à cette recherche." : "Le registre est vide. Ajoutez une première personne."} colonnes={[
        { titre: "Personne", cellule: (e) => <Lien href={`/espace/equipes/${e.id}`}>{nomDe(e)}</Lien> }, { titre: "Métier", cellule: (e) => <>{e.specialite}{e.competences && <span className="block text-sm text-ardoise-fonce">{e.competences.slice(0, 90)}</span>}</> }, { titre: "Téléphone", cellule: (e) => e.telephone || "Non renseigné" },
        { titre: "Chantier actuel", cellule: (e) => e.affectations.filter(enCours).map((a) => a.projet_nom).join(", ") || "Aucun" }, { titre: "Disponibilité", cellule: (e) => <Statut code={e.disponibilite} libelles={DISPONIBILITES} /> }]}
        actions={d.btp ? (e) => <>{e.affectations.filter(enCours).slice(0, 1).map((a) => <BoutonTransferer key={a.id} affectation={a.id} nom={nomDe(e)} fonction={a.fonction} projets={projets} />)}{e.profil_id && <LienBouton petit variante="secondaire" prefetch={false} href={`/espace/messages?avec=${e.profil_id}`}>Écrire</LienBouton>}<BoutonFormulaire petit variante="secondaire" ressource="employes" id={e.id} champs={champsEmploye} valeurs={e} titre="Modifier la fiche">Modifier</BoutonFormulaire></> : undefined} /></Bloc></>
      : <Bloc><Tableau legende="Affectations" lignes={affectations.l} vide="Aucune affectation enregistrée." colonnes={[{ titre: "Personne", cellule: (a) => <Lien href={`/espace/equipes/${a.employe_id}`}>{nomDe(a.employes)}</Lien> }, { titre: "Chantier", cellule: (a) => <Lien href={`/espace/chantiers/${a.projet_id}`}>{a.projet_nom}</Lien> }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Début", cellule: (a) => formaterDate(a.date_debut) }, { titre: "Fin", cellule: (a) => formaterDate(a.date_fin, "Sans date de fin") }]}
          actions={d.btp ? (a) => <>{(!a.date_fin || a.date_fin >= jour) && <BoutonTransferer affectation={a.id} nom={nomDe(a.employes)} fonction={a.fonction} projets={projets} />}<BoutonFormulaire petit variante="secondaire" ressource="affectations" id={a.id} fixes={{ employe_id: a.employe_id, projet_id: a.projet_id }} champs={champsAffectation(null, null)} valeurs={a} titre="Modifier l'affectation">Modifier</BoutonFormulaire><BoutonSupprimer table="affectations" id={a.id} nom={nomDe(a.employes)} consequence="Pour garder l'historique, indiquez plutôt une date de fin. Supprimez seulement une erreur de saisie." /></> : undefined} /></Bloc>}
      <Pages base="/espace/equipes" page={page} suite={personnes.suite || affectations.suite} garder={{ onglet: vue, q, metier, etat }} />
    </>
  );
}
