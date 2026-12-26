import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RapportsRecus } from "@/components/chantier/rapports-recus";
import { BoutonPublierVisite } from "@/components/chantier/relecture";
import { DemandesMateriaux, Releves, StockDuChantier } from "@/components/chantier/stock";
import * as C from "@/components/espace/champs";
import { DeposerDocument, ListeDocuments } from "@/components/espace/documents";
import { BoutonTransferer } from "@/components/espace/comptes";
import { Itineraire, Lien, ListeTaches } from "@/components/espace/morceaux";
import { PhotosPrivees } from "@/components/espace/photos-privees";
import { lireVisites, Visites } from "@/components/visite/visites-de";
import { Bloc, Chiffre, EnTetePage, Fiche, Jauge, LienBouton, Onglets, Statut, Tableau, Vide } from "@/components/ui/base";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { BoutonAnnulerTransaction, BoutonFormulaire, BoutonSupprimer, ChoixStatut } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsChefs, optionsClients, optionsEmployes, optionsProjets, optionsResponsables, type Recherche } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate, formaterNombre } from "@/lib/format";
import * as L from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Chantier" };
export default async function Chantier({ params, searchParams }: Recherche & { params: Promise<{ id: string }> }) {
  const { profil, d } = await avoir("encadreBtp", "client"), { id } = await params, s = await supabaseServeur();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: p } = await s.from("projets").select("*, clients(id, prenom, nom, telephone, email), profils!projets_conducteur_id_fkey(prenom, nom, telephone), main_oeuvre(montant)").eq("id", id).maybeSingle();
  if (!p) notFound();
  const gere = d.encadreBtp, rubriques: [string, string][] = [["suivi", "Suivi"], ["budget", "Dépenses"], ["materiaux", gere ? "Commandes" : "Matériaux"], ...(gere ? [["stock", "Stock et demandes"], ["soir", "Rapports du soir"]] as [string, string][] : []), ["rapports", gere ? "Rapports de visite" : "Rapports"], ["photos", "Photos"], ["documents", "Documents"], ...(gere ? [["equipe", "Équipe, tâches et machines"] as [string, string]] : [])];
  const onglet = choix((await searchParams).onglet, rubriques.map((x) => x[0]));
  // La main-d'œuvre n'est lue que par l'encadrement : un client ne voit jamais les salaires.
  const depense = Number(p.budget_depense) + (gere ? Number(p.main_oeuvre?.montant ?? 0) : 0), restant = Number(p.budget_total) - depense;
  const fixe = { projet_id: id };
  return (
    <>
      <EnTetePage retour={{ href: "/espace/chantiers", label: "chantiers" }} titre={p.nom} texte={<span className="flex flex-wrap items-center gap-3">{p.reference}<Statut code={p.statut} libelles={L.STATUTS_PROJET} />{p.localisation}</span>}
        action={<>
          {d.btp ? <BoutonFormulaire ressource="projets" id={id} valeurs={p} champs={C.champsProjet(await optionsClients(), await optionsChefs(), await optionsResponsables())} titre="Modifier le chantier">Modifier</BoutonFormulaire> : null}
          {gere && <BoutonFormulaire variante="secondaire" ressource="suivi" id={id} valeurs={p} champs={C.champsSuivi} titre="Avancement du chantier">Avancement</BoutonFormulaire>}
          {gere && <LienBouton variante="secondaire" href={`/espace/messages?chantier=${id}`}>Groupe de l&apos;équipe</LienBouton>}
          {(d.client || p.client_id) && <LienBouton variante="secondaire" href={`/espace/messages?chantier=${id}&avec=client`}>{d.client ? "Écrire à l'équipe" : "Écrire au client"}</LienBouton>}
          {gere && <Itineraire petit={false} latitude={p.latitude} longitude={p.longitude} lieu={p.localisation} nom={p.nom} />}
          <LienBouton variante="secondaire" href={`/api/chantiers/${id}/zip`} prefetch={false}>Télécharger le dossier (ZIP)</LienBouton>
          {d.admin && <BoutonSupprimer table="projets" id={id} nom={p.nom} vers="/espace/chantiers" consequence="Le chantier, ses étapes, ses rapports et ses documents seront effacés. Un chantier avec des factures, des paiements ou des paies ne peut pas être supprimé : passez-le plutôt en « Annulé »." />}
        </>} />
      <dl className="mb-6 grid gap-4 sm:grid-cols-3">
        <Chiffre titre="Avancement" valeur={`${p.avancement} %`} detail={<Jauge valeur={p.avancement} label="Avancement" />} />
        <Chiffre titre="Budget" valeur={fcfa(p.budget_total)} />
        <Chiffre titre={gere ? "Dépensé, main-d'œuvre comprise" : "Dépenses, hors main-d'œuvre"} valeur={fcfa(depense)} detail={Number(p.budget_total) > 0 && (restant >= 0 ? `Reste ${fcfa(restant)}` : <span className="font-semibold text-danger">Dépassement de {fcfa(-restant)}</span>)} />
      </dl>
      <Onglets base={`/espace/chantiers/${id}`} actif={onglet} onglets={rubriques} />
      {onglet === "suivi" && await (async () => {
        const [r, visites] = await Promise.all([s.from("jalons").select("*").eq("projet_id", id).order("ordre").order("created_at"), lireVisites(s, "projet_id", id)]), jalons = lignes(r);
        return <div className="space-y-6"><Visites visites={visites} /><div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
          <Bloc titre="Étapes" action={gere && <BoutonFormulaire petit ressource="jalons" fixes={fixe} champs={C.champsJalon} valeurs={{ ordre: jalons.length + 1 }} titre="Nouvelle étape">Ajouter une étape</BoutonFormulaire>}>
            <Tableau legende="Étapes du chantier" lignes={jalons} vide="Aucune étape n'est encore définie." colonnes={[{ titre: "Étape", cellule: (j) => j.nom }, { titre: "Date prévue", cellule: (j) => formaterDate(j.date_prevue) }, { titre: "État", cellule: (j) => gere ? <ChoixStatut table="jalons" id={j.id} valeur={j.statut} options={L.STATUTS_JALON} label={`État de ${j.nom}`} /> : <Statut code={j.statut} libelles={L.STATUTS_JALON} /> }]}
              actions={gere ? (j) => <><BoutonFormulaire petit variante="secondaire" ressource="jalons" id={j.id} fixes={fixe} champs={C.champsJalon} valeurs={j} titre="Modifier l'étape">Modifier</BoutonFormulaire><BoutonSupprimer table="jalons" id={j.id} nom={j.nom} /></> : undefined} />
          </Bloc>
          <div className="space-y-6"><Bloc titre="Informations"><div className="p-5"><Fiche className="sm:grid-cols-1!" lignes={[["Maître d'ouvrage", p.clients ? (d.btp ? <Lien href={`/espace/clients/${p.clients.id}`}>{nomDe(p.clients)}</Lien> : nomDe(p.clients)) : "Sans client"], ["Chef de chantier", nomDe(p.profils, "À désigner")], ["Type d'ouvrage", p.type_projet], ["Début", formaterDate(p.date_debut)], ["Livraison prévue", formaterDate(p.date_livraison)], ["Description", p.description && <span className="font-normal whitespace-pre-line">{p.description}</span>]]} /></div></Bloc>
            {p.latitude !== null && p.longitude !== null && <CarteLieux className="h-64" label="Emplacement du chantier" points={[{ id, latitude: p.latitude, longitude: p.longitude, titre: p.nom }]} />}</div>
        </div></div>;
      })()}
      {onglet === "budget" && <Bloc titre="Dépenses du chantier" action={gere && <BoutonFormulaire petit ressource="depenses" fixes={fixe} champs={C.champsDepense} titre="Nouvelle dépense">Ajouter une dépense</BoutonFormulaire>}>
        <Tableau legende="Dépenses" lignes={lignes(await s.from("depenses").select("*").eq("projet_id", id).order("date_depense", { ascending: false }).limit(500))} vide="Aucune dépense enregistrée." colonnes={[
          { titre: "Dépense", cellule: (x) => <span className={x.statut === "ANNULE" ? "line-through" : ""}>{x.libelle}</span> }, { titre: "Catégorie", cellule: (x) => x.categorie }, { titre: "Fournisseur", cellule: (x) => [x.fournisseur, x.reference_facture].filter(Boolean).join(", ") || "Non renseigné" }, { titre: "Date", cellule: (x) => formaterDate(x.date_depense) },
          { titre: "État", cellule: (x) => <><Statut code={x.statut} libelles={L.STATUTS_TRANSACTION} />{x.motif && <span className="block text-sm text-ardoise-fonce">{x.motif}</span>}</> }, { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) }]}
          actions={gere ? (x) => x.statut === "VALIDE" && <><BoutonFormulaire petit variante="secondaire" ressource="correction_depense" id={x.id} champs={C.champsCorrectionDepense} valeurs={{ ...x, motif: "" }} titre="Corriger la dépense">Corriger</BoutonFormulaire><BoutonAnnulerTransaction table="depenses" id={x.id} nom={x.libelle} /></> : undefined} /></Bloc>}
      {onglet === "materiaux" && <Bloc titre="Matériaux" action={gere && <BoutonFormulaire petit ressource="materiaux" fixes={fixe} champs={C.champsMateriau} titre="Nouveau matériau">Ajouter un matériau</BoutonFormulaire>}>
        <Tableau legende="Matériaux" lignes={lignes(await s.from("materiaux").select("*").eq("projet_id", id).order("created_at", { ascending: false }).limit(500))} vide="Aucun matériau enregistré." colonnes={[{ titre: "Matériau", cellule: (x) => x.nom }, { titre: "Quantité", nombre: true, cellule: (x) => `${formaterNombre(x.quantite)} ${x.unite}` }, { titre: "Reçu", cellule: (x) => x.reference_recu || "Non renseigné" }, { titre: "État", cellule: (x) => gere ? <ChoixStatut table="materiaux" id={x.id} valeur={x.statut} options={L.STATUTS_MATERIAU} label={`État de ${x.nom}`} /> : <Statut code={x.statut} libelles={L.STATUTS_MATERIAU} /> }]}
          actions={gere ? (x) => <><BoutonFormulaire petit variante="secondaire" ressource="materiaux" id={x.id} fixes={fixe} champs={C.champsMateriau} valeurs={x} titre="Modifier le matériau">Modifier</BoutonFormulaire><BoutonSupprimer table="materiaux" id={x.id} nom={x.nom} /></> : undefined} /></Bloc>}
      {onglet === "stock" && gere && await (async () => {
        const [stock, demandes, releves] = await Promise.all([s.from("stock_chantier").select("*").eq("projet_id", id).order("nom"), s.from("demandes_materiaux").select("*").eq("projet_id", id).order("created_at", { ascending: false }).limit(100), s.from("releves_stock").select("*, stock_chantier(nom, unite)").eq("projet_id", id).order("jour", { ascending: false }).order("created_at", { ascending: false }).limit(100)]);
        return <div className="space-y-6"><StockDuChantier gere projet={id} stock={lignes(stock)} /><DemandesMateriaux gere moi={profil.id} demandes={lignes(demandes)} /><Bloc titre="Mouvements et écarts"><Releves releves={lignes(releves)} /></Bloc></div>;
      })()}
      {onglet === "soir" && gere && <Bloc titre="Rapports du soir"><Tableau legende="Rapports du soir" lignes={lignes(await s.from("rapports_soir").select("id, jour, statut, travaux, travaille, auteur_nom, demande_correction").eq("projet_id", id).order("jour", { ascending: false }).limit(120))} vide="Aucun rapport du soir pour le moment." colonnes={[{ titre: "Jour", cellule: (x) => d.admin ? <Lien href={`/espace/rapports/${x.id}`}>{formaterDate(x.jour)}</Lien> : formaterDate(x.jour) }, { titre: "Travaux", cellule: (x) => <span className="line-clamp-3 max-w-prose">{x.travaille ? x.travaux : `Pas de travail. ${x.travaux}`}</span> }, { titre: "Envoyé par", cellule: (x) => x.auteur_nom }, { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={L.STATUTS_RAPPORT} /> }]} actions={(x) => <LienBouton petit variante="secondaire" prefetch={false} href={`/api/rapports-soir/${x.id}/pdf`}>PDF</LienBouton>} /></Bloc>}
      {onglet === "rapports" && !gere && <Bloc titre="Rapports reçus"><RapportsRecus projet={id} /></Bloc>}
      {onglet === "rapports" && gere && await (async () => {
        const rapports = lignes(await s.from("rapports").select("*").eq("projet_id", id).order("date_visite", { ascending: false }).limit(100));
        return <Bloc titre="Rapports de visite" action={gere && <BoutonFormulaire petit ressource="rapports" fixes={fixe} champs={C.champsRapport(id)} titre="Nouveau rapport">Écrire un rapport</BoutonFormulaire>}>
          {rapports.length ? <ul className="divide-y divide-trait">{rapports.map((x) => <li key={x.id} className="p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg">Visite du {formaterDate(x.date_visite)}</h3><p className="text-ardoise-fonce">{x.auteur_nom}. {x.envoye_le ? "Envoyé au client." : "Pas encore envoyé au client."}</p></div><div className="flex flex-wrap gap-2"><LienBouton petit variante="secondaire" href={`/api/rapports/${x.id}/pdf`} prefetch={false}>PDF</LienBouton>{d.admin && p.client_id && <BoutonPublierVisite id={x.id} envoye={!!x.envoye_le} />}{gere && (d.admin || !x.envoye_le) && <><BoutonFormulaire petit variante="secondaire" ressource="rapports" id={x.id} fixes={fixe} champs={C.champsRapport(id)} valeurs={x} titre="Modifier le rapport">Modifier</BoutonFormulaire><BoutonSupprimer table="rapports" id={x.id} nom={`rapport du ${formaterDate(x.date_visite)}`} /></>}</div></div><p className="mt-3 max-w-prose whitespace-pre-line">{x.contenu}</p>{x.photos.length > 0 && <PhotosPrivees chemins={x.photos} titre={`Visite du ${formaterDate(x.date_visite)}`} />}</li>)}</ul> : <Vide>Aucun rapport de visite pour le moment.</Vide>}
        </Bloc>;
      })()}
      {onglet === "photos" && await (async () => {
        const [visites, soirs] = await Promise.all([s.from("rapports").select("id, date_visite, photos").eq("projet_id", id).not("photos", "eq", "{}").order("date_visite", { ascending: false }).limit(20), s.from(gere ? "rapports_soir" : "rapports_client").select("id, jour, photos").eq("projet_id", id).not("photos", "eq", "{}").order("jour", { ascending: false }).limit(20)]);
        const avec = [...lignes(visites).map((x) => ({ id: x.id, jour: x.date_visite, titre: `Visite du ${formaterDate(x.date_visite)}`, photos: x.photos })), ...lignes(soirs).map((x) => ({ id: x.id, jour: x.jour, titre: `Journée du ${formaterDate(x.jour)}`, photos: x.photos }))].sort((a, b) => b.jour.localeCompare(a.jour));
        return <Bloc titre="Photos du chantier">{avec.length ? <div className="space-y-6 p-5">{avec.map((x) => <section key={x.id}><h3 className="text-lg">{x.titre}</h3><PhotosPrivees chemins={x.photos} titre={x.titre} /></section>)}</div> : <Vide>Aucune photo pour le moment. Les photos arrivent avec les rapports.</Vide>}</Bloc>;
      })()}
      {onglet === "documents" && <Bloc titre="Documents" action={<DeposerDocument dossiers={[{ valeur: `projet:${id}`, libelle: p.nom }]} gere={gere} />}><ListeDocuments documents={lignes(await s.from("documents").select("*").eq("projet_id", id).eq("derniere", true).order("created_at", { ascending: false }).limit(300))} gere={gere} moi={profil.id} /></Bloc>}
      {onglet === "equipe" && gere && await (async () => {
        const [affectations, taches, machines, employes, projets] = await Promise.all([s.from("affectations").select("*, employes(id, prenom, nom, specialite)").eq("projet_id", id).order("date_debut", { ascending: false }), s.from("taches").select("*, employes(prenom, nom)").eq("projet_id", id).order("statut").order("echeance", { nullsFirst: false }), s.from("machines").select("*").eq("projet_id", id), optionsEmployes(), d.btp ? optionsProjets() : []]), jour = aujourdhui();
        const listeTaches = lignes(taches), champsT = C.champsTache([{ valeur: id, libelle: p.nom }], employes, [{ valeur: "BTP", libelle: "BTP" }]);
        return <div className="space-y-6">
          <Bloc titre="Ouvriers affectés" action={d.btp && <BoutonFormulaire petit ressource="affectations" fixes={fixe} champs={C.champsAffectation(employes, null)} titre="Affecter une personne">Affecter une personne</BoutonFormulaire>}><Tableau legende="Ouvriers affectés" lignes={lignes(affectations)} vide="Personne n'est affecté à ce chantier." colonnes={[{ titre: "Personne", cellule: (a) => <Lien href={`/espace/equipes/${a.employe_id}`}>{nomDe(a.employes)}</Lien> }, { titre: "Métier", cellule: (a) => a.employes?.specialite }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Période", cellule: (a) => `${formaterDate(a.date_debut)} à ${formaterDate(a.date_fin, "sans date de fin")}` }]}
            actions={d.btp ? (a) => <>{(!a.date_fin || a.date_fin >= jour) && <BoutonTransferer affectation={a.id} nom={nomDe(a.employes)} fonction={a.fonction} projets={projets.filter((x) => x.valeur !== id)} />}<BoutonFormulaire petit variante="secondaire" ressource="affectations" id={a.id} fixes={{ ...fixe, employe_id: a.employe_id }} champs={C.champsAffectation(null, null)} valeurs={a} titre="Modifier l'affectation">Modifier</BoutonFormulaire></> : undefined} /></Bloc>
          <Bloc titre="Tâches" action={<BoutonFormulaire petit ressource="taches" champs={champsT} valeurs={{ projet_id: id }} titre="Nouvelle tâche">Ajouter une tâche</BoutonFormulaire>}><ListeTaches taches={listeTaches} vide="Aucune tâche sur ce chantier." actions={(t) => <><BoutonFormulaire petit variante="secondaire" ressource="taches" id={t} champs={champsT} valeurs={listeTaches.find((x) => x.id === t)} titre="Modifier la tâche">Modifier</BoutonFormulaire><BoutonSupprimer table="taches" id={t} nom="la tâche" /></>} /></Bloc>
          <Bloc titre="Machines sur place"><Tableau legende="Machines" lignes={lignes(machines)} vide="Aucune machine sur ce chantier." colonnes={[{ titre: "Machine", cellule: (m) => m.type }, { titre: "Immatriculation", cellule: (m) => m.immatriculation || "Non renseignée" }, { titre: "État", cellule: (m) => <Statut code={m.etat} libelles={L.ETATS_MACHINE} /> }]} /></Bloc>
        </div>;
      })()}
    </>
  );
}
