import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BoutonIdentifiant } from "@/components/compte/acces";
import { champsAffectation, champsEmploye, champsPaie } from "@/components/espace/champs";
import { BoutonTransferer } from "@/components/espace/comptes";
import { Lien, ListeTaches } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Fiche, LienBouton, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, nomDe, optionsProjets } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate } from "@/lib/format";
import { adresseVisible } from "@/lib/identifiants";
import { DISPONIBILITES, STATUTS_TRANSACTION } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Fiche du personnel" };
export default async function FicheEmploye({ params }: { params: Promise<{ id: string }> }) {
  const { d } = await avoir("encadreBtp"), { id } = await params, s = await supabaseServeur();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: e } = await s.from("employes").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const [affectations, taches, paies, projets, comptes] = await Promise.all([
    s.from("affectations").select("*").eq("employe_id", id).order("date_debut", { ascending: false }), s.from("taches").select("*").eq("employe_id", id).order("statut").order("echeance").limit(100),
    d.admin ? s.from("paies").select("*, projets(nom)").eq("employe_id", id).order("periode", { ascending: false }).limit(60) : null, d.btp ? optionsProjets() : [],
    d.admin ? s.from("profils").select("id, prenom, nom, email").neq("role", "CLIENT").order("nom").limit(500) : null,
  ]);
  const jour = aujourdhui(), ecrire = e.profil_id && <LienBouton variante="secondaire" prefetch={false} href={`/espace/messages?avec=${e.profil_id}`}>Écrire</LienBouton>;
  return (
    <>
      <EnTetePage retour={{ href: "/espace/equipes", label: "registre" }} titre={nomDe(e)} texte={<span className="flex flex-wrap items-center gap-3">{e.specialite}<Statut code={e.disponibilite} libelles={DISPONIBILITES} /></span>} action={!d.btp ? ecrire : <><BoutonFormulaire ressource="affectations" fixes={{ employe_id: id }} champs={champsAffectation(null, projets)} titre={`Affecter ${nomDe(e)}`} bouton="Affecter et annoncer">Affecter</BoutonFormulaire><BoutonFormulaire variante="secondaire" ressource="employes" id={id} champs={champsEmploye} valeurs={e} titre="Modifier la fiche">Modifier</BoutonFormulaire>{ecrire}
        {d.admin && !e.profil_id && <BoutonIdentifiant employe={id} valeurs={{ prenom: e.prenom, nom: e.nom, telephone: e.telephone }}>Créer son accès</BoutonIdentifiant>}
        {d.admin && <BoutonFormulaire variante="secondaire" ressource="compte_employe" id={id} valeurs={e} titre="Relier un compte existant" champs={[{ nom: "profil_id", label: "Compte relié à cette fiche", type: "liste", vide: "Aucun compte", large: true, options: (comptes?.data ?? []).map((c) => ({ valeur: c.id, libelle: `${nomDe(c)}, ${adresseVisible(c.email)}` })), aide: "La personne voit alors ses tâches, ses affectations et ses paies." }]}>{e.profil_id ? "Compte relié" : "Relier un compte existant"}</BoutonFormulaire>}
        <BoutonSupprimer table="employes" id={id} nom={nomDe(e)} vers="/espace/equipes" consequence="Impossible si la personne a déjà été affectée ou payée : son historique est conservé." /></>} />
      <div className="space-y-6">
        <Bloc titre="Fiche"><div className="p-5"><Fiche lignes={[["Téléphone", e.telephone], ["E-mail", e.email], ["Compétences", e.competences && <span className="whitespace-pre-line">{e.competences}</span>], ["Accès à la plateforme", e.profil_id ? "Compte relié" : "Aucun compte relié"]]} /></div></Bloc>
        <Bloc titre="Historique des affectations"><Tableau legende="Historique des affectations" lignes={lignes(affectations)} vide="Jamais affecté à un chantier." colonnes={[{ titre: "Chantier", cellule: (a) => <Lien href={`/espace/chantiers/${a.projet_id}`}>{a.projet_nom}</Lien> }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Début", cellule: (a) => formaterDate(a.date_debut) }, { titre: "Fin", cellule: (a) => formaterDate(a.date_fin, "Sans date de fin") }]} actions={d.btp ? (a) => (!a.date_fin || a.date_fin >= jour) && <BoutonTransferer affectation={a.id} nom={nomDe(e)} fonction={a.fonction} projets={projets} /> : undefined} /></Bloc>
        <Bloc titre="Tâches"><ListeTaches taches={lignes(taches)} vide="Aucune tâche confiée." /></Bloc>
        {paies && <Bloc titre="Paies" action={<BoutonFormulaire petit ressource="paies" fixes={{ employe_id: id }} champs={champsPaie([], projets).slice(1)} titre={`Paie de ${nomDe(e)}`}>Enregistrer une paie</BoutonFormulaire>}><Tableau legende="Paies" lignes={lignes(paies)} vide="Aucune paie enregistrée." colonnes={[{ titre: "Mois", cellule: (x) => formaterDate(x.periode).replace(/^1 /, "") }, { titre: "Chantier", cellule: (x) => x.projets?.nom ?? "Hors chantier" }, { titre: "Payée le", cellule: (x) => formaterDate(x.date_paiement) }, { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_TRANSACTION} /> }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]} actions={(x) => <LienBouton petit variante="secondaire" href={`/api/paies/${x.id}/pdf`} prefetch={false}>Reçu PDF</LienBouton>} /></Bloc>}
      </div>
    </>
  );
}
