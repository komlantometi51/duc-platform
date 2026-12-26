import { champsAnnonce, champsDemandeProjet } from "@/components/espace/champs";
import { DemandesMateriaux, stockBas } from "@/components/chantier/stock";
import { FilAnnonces, Itineraire, Lien, ListeFils, ListeTaches } from "@/components/espace/morceaux";
import { Bloc, Chiffre, EnTetePage, Jauge, LienBouton, Statut, Vide } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { lignes, lireFils, moisCourant, nomDe } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate, formaterHeure, formaterNombre, ilYA } from "@/lib/format";
import { AUDIENCES, NATURES_PAIEMENT, STATUTS_PROJET, STATUTS_RAPPORT, options } from "@/lib/libelles";
import { droits, exiger, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

type Indicateurs = { baux_actifs: number; loyers_mensuels: number; contrats_valides: number; commission_mensuelle: number; biens_a_louer: number; biens_a_vendre: number; biens_total: number };

export default async function TableauDeBord() {
  const profil = await exiger(), d = droits(profil), s = await supabaseServeur(), mois = moisCourant();
  const annonces = lignes(await s.from("annonces").select("*").order("created_at", { ascending: false }).limit(5));
  const bonjour = `Bonjour ${profil.prenom || nomDe(profil)}`;

  if (d.client) {
    const [fiche, projets, fils] = await Promise.all([maFiche(), s.from("projets").select("id, nom, reference, statut, avancement").order("created_at", { ascending: false }).limit(6), lireFils()]);
    const p = lignes(projets), immobilier = fiche?.types.some((t) => t !== "MAITRE_OUVRAGE");
    return (
      <>
        <EnTetePage titre={bonjour} action={<><BoutonFormulaire ressource="demande_projet" champs={champsDemandeProjet} titre="Décrire mon projet" bouton="Envoyer ma demande" vers="/espace/chantiers/">Nouveau projet</BoutonFormulaire><LienBouton variante="secondaire" href="/espace/rapports">Rapports de chantier</LienBouton>{immobilier && <LienBouton variante="secondaire" href="/espace/mon-immobilier">Mes biens et mon bail</LienBouton>}</>} />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Bloc titre="Mes chantiers">{p.length ? <ul className="divide-y divide-trait">{p.map((x) => <li key={x.id} className="space-y-2 px-4 py-4 sm:px-5"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg"><Lien href={`/espace/chantiers/${x.id}`}>{x.nom}</Lien></h3><Statut code={x.statut} libelles={STATUTS_PROJET} /></div><Jauge valeur={x.avancement} label={`Avancement de ${x.nom}`} /><p className="text-ardoise-fonce">{x.avancement} % réalisé</p></li>)}</ul> : <Vide>Vous n&apos;avez pas encore de chantier. Décrivez votre projet : l&apos;équipe vous répond ici.</Vide>}</Bloc>
          <div className="space-y-6"><Bloc titre="Messages"><ListeFils fils={fils.slice(0, 4)} /></Bloc><Bloc titre="Annonces"><FilAnnonces annonces={annonces} /></Bloc></div>
        </div>
      </>
    );
  }
  const taches = lignes(await s.from("taches").select("id, titre, statut, priorite, echeance, projet_nom, employes(prenom, nom)").in("statut", ["A_FAIRE", "EN_COURS"]).order("echeance", { nullsFirst: false }).limit(6));
  const miens = d.employe || d.chef ? lignes(await s.rpc("mes_chantiers")) : [];
  const mesChantiers = <ul className="divide-y divide-trait">{miens.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5"><div><h3 className="text-lg">{c.nom}</h3><p className="text-ardoise-fonce">{c.localisation || "Lieu non renseigné"}</p></div><div className="flex flex-wrap gap-2"><Itineraire latitude={c.latitude} longitude={c.longitude} lieu={c.localisation} nom={c.nom} />{c.redige && c.rapport !== "VALIDE" && c.rapport !== "ENVOYE" && <LienBouton petit prefetch={false} variante={c.rapport ? "secondaire" : "principal"} href={`/espace/rapport-du-soir/${c.id}`}>{c.rapport ? "Modifier le rapport" : "Rapport du soir"}</LienBouton>}</div></li>)}</ul>;
  if (d.employe) return (
    <><EnTetePage titre={bonjour} action={<LienBouton href="/espace/mon-chantier">Mon chantier</LienBouton>} />
      <div className="grid items-start gap-6 lg:grid-cols-2"><Bloc titre={miens.length > 1 ? "Mes chantiers" : "Mon chantier"}>{miens.length ? mesChantiers : <Vide>Vous n&apos;êtes affecté à aucun chantier en ce moment.</Vide>}</Bloc><Bloc titre="Mes tâches"><ListeTaches ouvrier taches={taches} vide="Aucune tâche en cours." /></Bloc><Bloc titre="Annonces"><FilAnnonces annonces={annonces} /></Bloc><Bloc titre="Messages"><ListeFils fils={(await lireFils()).slice(0, 4)} /></Bloc></div></>
  );

  const jour = aujourdhui(), voitPaiements = d.immo || d.secretaire;
  const hier = ilYA(1);
  const [fils, projets, stock, impayes, chiffres, recettes, documents, employes, etapes, retardTaches, machines, recents, journal, clients, soirs, demandesMat, stockSites] = await Promise.all([
    lireFils(),
    d.encadreBtp ? s.from("projets").select("id, nom, statut, avancement, budget_total, budget_depense, date_livraison, main_oeuvre(montant)").in("statut", ["NOUVELLE_DEMANDE", "EN_ETUDE", "EN_COURS", "EN_PAUSE"]).order("created_at", { ascending: false }).limit(200) : null,
    d.encadreBtp ? s.from("stock").select("id, nom, quantite, unite, seuil_alerte").limit(1000) : null,
    voitPaiements ? s.rpc("loyers_impayes") : null,
    d.immo ? s.rpc("indicateurs_immobilier") : null,
    voitPaiements ? s.from("paiements").select("nature, montant, commission").eq("statut", "VALIDE").gte("date_paiement", mois).limit(1000) : null,
    s.from("documents").select("id", { count: "exact", head: true }).eq("statut", "EN_ATTENTE"),
    d.btp ? s.from("employes").select("id, prenom, nom, specialite").eq("disponibilite", "DISPONIBLE").order("specialite").limit(500) : null,
    d.encadreBtp ? s.from("jalons").select("id, nom, date_prevue, projet_id, projets!inner(nom, statut)").neq("statut", "TERMINE").lt("date_prevue", jour).in("projets.statut", ["EN_ETUDE", "EN_COURS", "EN_PAUSE"]).order("date_prevue").limit(100) : null,
    s.from("taches").select("id, titre, echeance, projet_nom").in("statut", ["A_FAIRE", "EN_COURS"]).lt("echeance", jour).order("echeance").limit(100),
    d.encadreBtp ? s.from("interventions_machine").select("id, description, date_debut, machines(type)").eq("genre", "PANNE").is("date_fin", null).order("date_debut").limit(100) : null,
    voitPaiements ? s.from("paiements").select("id, numero, nature, montant, date_paiement, statut, clients(prenom, nom)").order("created_at", { ascending: false }).limit(6) : null,
    d.admin ? s.from("journal").select("id, acteur_nom, action, objet, resume, created_at").order("id", { ascending: false }).limit(8) : null,
    voitPaiements ? s.from("baux").select("id, biens(titre), clients(prenom, nom)").eq("statut", "ACTIF").limit(1000) : null,
    d.encadreBtp ? s.from("rapports_soir").select("id, projet_id, jour, statut, projets(nom)").or(`statut.in.(A_RELIRE,A_CORRIGER),jour.gte.${hier}`).order("jour", { ascending: false }).limit(200) : null,
    d.encadreBtp ? s.from("demandes_materiaux").select("*, projets(nom)").eq("statut", "NOUVELLE").order("urgent", { ascending: false }).order("created_at", { ascending: false }).limit(50) : null,
    d.encadreBtp ? s.from("stock_chantier").select("id, nom, unite, quantite, seuil_alerte, projet_id, projets(nom)").limit(1000) : null,
  ]);
  const p = projets ? lignes(projets) : [], bas = (stock ? lignes(stock) : []).filter((x) => Number(x.quantite) <= Number(x.seuil_alerte)), loyers = impayes ? lignes(impayes) : [], libres = employes ? lignes(employes) : [], pannes = machines ? lignes(machines) : [], baux = new Map((clients ? lignes(clients) : []).map((b) => [b.id, b]));
  const immo = chiffres?.data as unknown as Indicateurs | null, r = recettes ? lignes(recettes) : [];
  const revenu = r.reduce((n, x) => n + Number(x.commission) + (x.nature === "COMMISSION" ? Number(x.montant) : 0), 0), encaisse = r.reduce((n, x) => n + Number(x.montant), 0), nonLus = fils.reduce((n, f) => n + f.nonLus, 0);
  const rapports = soirs ? lignes(soirs) : [], aRelire = rapports.filter((x) => x.statut === "A_RELIRE"), demandesM = demandesMat ? lignes(demandesMat) : [], basSites = (stockSites ? lignes(stockSites) : []).filter(stockBas);
  const enCours = p.filter((x) => x.statut === "EN_COURS"), demandes = p.filter((x) => x.statut === "NOUVELLE_DEMANDE").length;
  const retards = [
    ...p.filter((x) => x.date_livraison && x.date_livraison < jour && x.statut !== "NOUVELLE_DEMANDE").map((x) => ({ id: x.id, quoi: `Livraison : ${x.nom}`, date: x.date_livraison!, href: `/espace/chantiers/${x.id}` })),
    ...(etapes ? lignes(etapes) : []).map((x) => ({ id: x.id, quoi: `Étape : ${x.nom}, ${x.projets.nom}`, date: x.date_prevue!, href: `/espace/chantiers/${x.projet_id}` })),
    ...lignes(retardTaches).map((x) => ({ id: x.id, quoi: `Tâche : ${x.titre}${x.projet_nom ? `, ${x.projet_nom}` : ""}`, date: x.echeance!, href: "/espace/taches" })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const audiences = d.admin || d.secretaire ? options(AUDIENCES) : [{ valeur: "PERSONNEL", libelle: "Personnel" }];
  const ligne = "flex justify-between gap-4 px-4 py-3 sm:px-5", metiers = [...Map.groupBy(libres, (x) => x.specialite)].sort((a, b) => b[1].length - a[1].length);
  return (
    <>
      <EnTetePage titre={bonjour} texte="Vue d'ensemble, calculée à partir des données enregistrées." />
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {d.encadreBtp && <Chiffre titre="Chantiers en cours" valeur={enCours.length} detail={demandes ? `${demandes} nouvelle${demandes > 1 ? "s" : ""} demande${demandes > 1 ? "s" : ""}` : undefined} href="/espace/chantiers" />}
        {!d.secretaire && <Chiffre titre="Retards" valeur={retards.length} href="#retards" />}
        {d.admin && <Chiffre titre="Rapports à relire" valeur={aRelire.length} href="/espace/rapports" />}
        {d.encadreBtp && <Chiffre titre="Manques et demandes" valeur={demandesM.length} href="#demandes" />}
        {d.btp && <Chiffre titre="Ouvriers disponibles" valeur={libres.length} href="/espace/equipes?etat=DISPONIBLE" />}
        <Chiffre titre="Messages non lus" valeur={nonLus} href="/espace/messages" />
        {voitPaiements && <Chiffre titre="Encaissé ce mois-ci" valeur={fcfa(encaisse)} href="/espace/finances" />}
        {voitPaiements && <Chiffre titre="Loyers impayés" valeur={loyers.length} detail={loyers.length ? fcfa(loyers.reduce((n, x) => n + Number(x.reste), 0)) : undefined} href="/espace/finances?onglet=impayes" />}
        {d.encadreBtp && <Chiffre titre="Stocks bas et pannes" valeur={bas.length + basSites.length + pannes.length} detail={`${bas.length + basSites.length} stock${bas.length + basSites.length > 1 ? "s" : ""}, ${pannes.length} panne${pannes.length > 1 ? "s" : ""}`} href="#materiel" />}
        <Chiffre titre="Documents à valider" valeur={documents.count ?? 0} href="/espace/documents?statut=EN_ATTENTE" />
      </dl>
      <div className="gap-6 lg:columns-2 [&>section]:mb-6 [&>section]:break-inside-avoid">
        {d.chef && miens.length > 0 && <Bloc titre="Mes chantiers du jour">{mesChantiers}</Bloc>}
        {d.encadreBtp && !d.chef && <Bloc titre="Rapports du soir" action={d.admin && <LienBouton petit variante="secondaire" href="/espace/rapports">Tous les rapports</LienBouton>}>{enCours.length ? <ul className="divide-y divide-trait">{enCours.slice(0, 8).map((x) => { const r = rapports.find((y) => y.projet_id === x.id && y.jour === hier); return <li key={x.id} className={ligne}><Lien href={`/espace/chantiers/${x.id}?onglet=soir`}>{x.nom}</Lien><span className={`text-right ${r ? "" : "text-danger"}`}>Hier : {r ? STATUTS_RAPPORT[r.statut].toLowerCase() : "manquant"}</span></li>; })}</ul> : <Vide>Aucun chantier en cours.</Vide>}</Bloc>}
        {d.encadreBtp && <div id="demandes" className="mb-6 break-inside-avoid"><DemandesMateriaux gere avecChantier demandes={demandesM.slice(0, 8)} /></div>}
        {!d.secretaire && <Bloc id="retards" titre="Retards" action={<LienBouton petit variante="secondaire" href="/espace/calendrier">Calendrier</LienBouton>}>{retards.length ? <ul className="divide-y divide-trait">{retards.slice(0, 7).map((x) => <li key={x.id} className={ligne}><span className="min-w-0"><Lien href={x.href}>{x.quoi}</Lien></span><span className="shrink-0 text-danger">{formaterDate(x.date)}</span></li>)}{retards.length > 7 && <li className="px-5 py-3 text-ardoise-fonce">Et {retards.length - 7} de plus.</li>}</ul> : <Vide>Aucun retard : étapes, livraisons et tâches sont à jour.</Vide>}</Bloc>}
        {d.encadreBtp && <Bloc titre="Avancement des chantiers" action={<LienBouton petit variante="secondaire" href="/espace/carte">Voir sur la carte</LienBouton>}>{enCours.length ? <ul className="divide-y divide-trait">{enCours.slice(0, 6).map((x) => { const depense = Number(x.budget_depense) + Number(x.main_oeuvre?.montant ?? 0), depasse = Number(x.budget_total) > 0 && depense > Number(x.budget_total); return <li key={x.id} className="space-y-1.5 px-4 py-3 sm:px-5"><div className="flex justify-between gap-3"><Lien href={`/espace/chantiers/${x.id}`}>{x.nom}</Lien><span className="tabular-nums">{x.avancement} %</span></div><Jauge valeur={x.avancement} label={`Avancement de ${x.nom}`} />{depasse && <p className="font-semibold text-danger">Budget dépassé de {fcfa(depense - Number(x.budget_total))}</p>}</li>; })}</ul> : <Vide>Aucun chantier en cours.</Vide>}</Bloc>}
        <Bloc titre="Messagerie" action={<LienBouton petit variante="secondaire" href="/espace/messages">Ouvrir</LienBouton>}><ListeFils fils={fils.toSorted((a, b) => Number(b.nonLus > 0) - Number(a.nonLus > 0)).slice(0, 5)} /></Bloc>
        <Bloc titre="Annonces" action={!d.chef && <BoutonFormulaire petit variante="secondaire" ressource="annonces" champs={champsAnnonce(audiences, [])} titre="Publier une annonce" bouton="Publier">Publier une annonce</BoutonFormulaire>}><FilAnnonces annonces={annonces.slice(0, 4)} /></Bloc>
        {!d.secretaire && <Bloc titre="Tâches à suivre" action={<LienBouton petit variante="secondaire" href="/espace/taches">Toutes les tâches</LienBouton>}><ListeTaches taches={taches} vide="Aucune tâche ouverte." /></Bloc>}
        {d.btp && <Bloc titre="Ouvriers disponibles" action={<LienBouton petit variante="secondaire" href="/espace/equipes?etat=DISPONIBLE">Affecter</LienBouton>}>{metiers.length ? <ul className="divide-y divide-trait">{metiers.slice(0, 7).map(([m, l]) => <li key={m} className={ligne}><span className="min-w-0"><span className="font-semibold">{m}</span><span className="block truncate text-ardoise-fonce">{l.map((x) => nomDe(x)).join(", ")}</span></span><span className="tabular-nums">{l.length}</span></li>)}</ul> : <Vide>Personne n&apos;est disponible en ce moment.</Vide>}</Bloc>}
        {recents && <Bloc titre="Derniers paiements reçus" action={<LienBouton petit variante="secondaire" href="/espace/finances">Tous les paiements</LienBouton>}>{lignes(recents).length ? <ul className="divide-y divide-trait">{lignes(recents).map((x) => <li key={x.id} className={ligne}><span className="min-w-0"><span className="font-semibold">{nomDe(x.clients, "Sans client")}</span><span className="block text-ardoise-fonce">{NATURES_PAIEMENT[x.nature]}, {formaterDate(x.date_paiement)}</span></span><span className="text-right whitespace-nowrap tabular-nums">{fcfa(x.montant)}{x.statut !== "VALIDE" && <span className="block text-danger">Annulé</span>}</span></li>)}</ul> : <Vide>Aucun paiement enregistré.</Vide>}</Bloc>}
        {voitPaiements && <Bloc titre="Loyers impayés" action={<LienBouton petit variante="secondaire" href="/espace/finances?onglet=impayes">Tous les impayés</LienBouton>}>{loyers.length ? <ul className="divide-y divide-trait">{loyers.slice(0, 6).map((l) => <li key={l.bail_id + l.periode} className={ligne}><span className="min-w-0"><span className="font-semibold">{nomDe(baux.get(l.bail_id)?.clients)}</span><span className="block text-ardoise-fonce">{baux.get(l.bail_id)?.biens?.titre}, {formaterDate(l.periode).replace(/^1(er)? /, "")}</span></span><span className="whitespace-nowrap tabular-nums">{fcfa(l.reste)}</span></li>)}</ul> : <Vide>Aucun loyer en retard.</Vide>}</Bloc>}
        {d.encadreBtp && <Bloc id="materiel" titre="Stocks bas et pannes" action={<LienBouton petit variante="secondaire" href="/espace/moyens">Stocks et machines</LienBouton>}>{bas.length + basSites.length + pannes.length ? <ul className="divide-y divide-trait">{pannes.slice(0, 5).map((x) => <li key={x.id} className={ligne}><span className="min-w-0"><Lien href="/espace/moyens?onglet=pannes">{x.machines?.type}</Lien><span className="block text-ardoise-fonce">{x.description}</span></span><span className="shrink-0 text-danger">En panne</span></li>)}{basSites.slice(0, 6).map((x) => <li key={x.id} className={ligne}><span className="min-w-0"><Lien href={`/espace/chantiers/${x.projet_id}?onglet=stock`}>{x.nom}</Lien><span className="block text-ardoise-fonce">{x.projets?.nom}</span></span><span className="text-right tabular-nums">{formaterNombre(x.quantite)} {x.unite}, seuil {formaterNombre(x.seuil_alerte)}</span></li>)}{bas.slice(0, 6).map((x) => <li key={x.id} className={ligne}><span>{x.nom}<span className="block text-ardoise-fonce">Dépôt</span></span><span className="text-right tabular-nums">{formaterNombre(x.quantite)} {x.unite}, seuil {formaterNombre(x.seuil_alerte)}</span></li>)}</ul> : <Vide>Aucun matériau sous son seuil, aucune machine en panne.</Vide>}</Bloc>}
        {journal && <Bloc titre="Activité récente" action={<LienBouton petit variante="secondaire" href="/espace/journal">Journal complet</LienBouton>}>{lignes(journal).length ? <ul className="divide-y divide-trait">{lignes(journal).map((x) => <li key={x.id} className="px-4 py-3 sm:px-5"><span className="font-semibold">{x.action} : {x.objet}</span>{x.resume && <span className="break-words">, {x.resume}</span>}<span className="block text-sm text-ardoise-fonce">{x.acteur_nom}, {formaterHeure(x.created_at)}</span></li>)}</ul> : <Vide>Aucune action pour le moment.</Vide>}</Bloc>}
        {d.immo && immo && <Bloc titre="Immobilier" className="[column-span:all]"><dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {([["Baux actifs", immo.baux_actifs, `${fcfa(immo.loyers_mensuels)} de loyers par mois`], ["Revenus de l'agence ce mois-ci", fcfa(revenu), "Commissions sur les loyers reçus et autres commissions"], ["Commission mensuelle attendue", fcfa(immo.commission_mensuelle), "Contrats valides avec un bail actif, chaque bien compté une fois"], ["Biens à louer disponibles", immo.biens_a_louer], ["Biens à vendre disponibles", immo.biens_a_vendre], ["Contrats de gestion valides", immo.contrats_valides]] as [string, string | number, string?][]).map(([t, v, x]) => <div key={t}><dt className="text-ardoise-fonce">{t}</dt><dd className="text-2xl font-semibold tabular-nums">{v}</dd>{x && <dd className="text-sm text-ardoise-fonce">{x}</dd>}</div>)}</dl></Bloc>}
      </div>
    </>
  );
}
