import { champsAnnonce, champsDemandeProjet } from "@/components/espace/champs";
import { FilAnnonces, Lien, ListeFils, ListeTaches } from "@/components/espace/morceaux";
import { Bloc, Chiffre, EnTetePage, Jauge, LienBouton, Statut, Vide } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { lignes, lireFils, loyersDuMois, moisCourant, nomDe } from "@/lib/donnees";
import { fcfa, formaterNombre } from "@/lib/format";
import { AUDIENCES, STATUTS_PROJET, options } from "@/lib/libelles";
import { droits, exiger, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

type Indicateurs = { baux_actifs: number; loyers_mensuels: number; contrats_valides: number; commission_mensuelle: number; biens_a_louer: number; biens_a_vendre: number; biens_total: number };

export default async function TableauDeBord() {
  const profil = await exiger(), d = droits(profil), s = await supabaseServeur(), mois = moisCourant();
  const annonces = lignes(await s.from("annonces").select("*").order("created_at", { ascending: false }).limit(5));
  const bonjour = `Bonjour ${profil.prenom || nomDe(profil)}`;

  if (d.client) {
    const [fiche, projets, fils] = await Promise.all([maFiche(), s.from("projets").select("id, nom, reference, statut, avancement").order("created_at", { ascending: false }).limit(6), lireFils(profil.id, false, true)]);
    const p = lignes(projets), immobilier = fiche?.types.some((t) => t !== "MAITRE_OUVRAGE");
    return (
      <>
        <EnTetePage titre={bonjour} action={<><BoutonFormulaire ressource="demande_projet" champs={champsDemandeProjet} titre="Décrire mon projet" bouton="Envoyer ma demande" vers="/espace/chantiers/">Nouveau projet</BoutonFormulaire>{immobilier && <LienBouton variante="secondaire" href="/espace/mon-immobilier">Mes biens et mon bail</LienBouton>}</>} />
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <Bloc titre="Mes chantiers">{p.length ? <ul className="divide-y divide-trait">{p.map((x) => <li key={x.id} className="space-y-2 px-4 py-4 sm:px-5"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg"><Lien href={`/espace/chantiers/${x.id}`}>{x.nom}</Lien></h3><Statut code={x.statut} libelles={STATUTS_PROJET} /></div><Jauge valeur={x.avancement} label={`Avancement de ${x.nom}`} /><p className="text-ardoise-fonce">{x.avancement} % réalisé</p></li>)}</ul> : <Vide>Vous n&apos;avez pas encore de chantier. Décrivez votre projet : l&apos;équipe vous répond ici.</Vide>}</Bloc>
          <div className="space-y-6"><Bloc titre="Messages"><ListeFils fils={fils.slice(0, 4)} /></Bloc><Bloc titre="Annonces"><FilAnnonces annonces={annonces} /></Bloc></div>
        </div>
      </>
    );
  }
  const taches = lignes(await s.from("taches").select("id, titre, statut, priorite, echeance, projet_nom, employes(prenom, nom)").in("statut", ["A_FAIRE", "EN_COURS"]).order("echeance", { nullsFirst: false }).limit(6));
  if (d.employe) return (
    <><EnTetePage titre={bonjour} action={<LienBouton href="/espace/mon-travail">Mes chantiers et mes paies</LienBouton>} />
      <div className="grid gap-6 lg:grid-cols-2"><Bloc titre="Mes tâches"><ListeTaches ouvrier taches={taches} vide="Aucune tâche en cours." /></Bloc><Bloc titre="Fil d'actualité"><FilAnnonces annonces={annonces} /></Bloc></div></>
  );

  const [fils, projets, stock, loyers, chiffres, recettes, documents] = await Promise.all([
    lireFils(profil.id, d.admin, true),
    d.encadreBtp ? s.from("projets").select("id, nom, statut, avancement, budget_total, budget_depense").in("statut", ["NOUVELLE_DEMANDE", "EN_ETUDE", "EN_COURS", "EN_PAUSE"]).order("created_at", { ascending: false }).limit(200) : null,
    d.encadreBtp ? s.from("stock").select("id, nom, quantite, unite, seuil_alerte").limit(1000) : null,
    d.immo ? loyersDuMois(mois) : [],
    d.immo ? s.rpc("indicateurs_immobilier") : null,
    d.immo ? s.from("paiements").select("nature, montant, commission").eq("statut", "VALIDE").gte("date_paiement", mois).limit(1000) : null,
    s.from("documents").select("id", { count: "exact", head: true }).eq("statut", "EN_ATTENTE"),
  ]);
  const p = projets ? lignes(projets) : [], bas = (stock ? lignes(stock) : []).filter((x) => Number(x.quantite) <= Number(x.seuil_alerte)), impayes = loyers.filter((l) => l.reste > 0);
  const immo = chiffres?.data as unknown as Indicateurs | null, r = recettes ? lignes(recettes) : [];
  const revenu = r.reduce((n, x) => n + Number(x.commission) + (x.nature === "COMMISSION" ? Number(x.montant) : 0), 0), encaisse = r.reduce((n, x) => n + Number(x.montant), 0);
  const enCours = p.filter((x) => x.statut === "EN_COURS"), demandes = p.filter((x) => x.statut === "NOUVELLE_DEMANDE").length;
  const audiences = d.admin ? options(AUDIENCES) : [{ valeur: "PERSONNEL", libelle: "Personnel" }];
  return (
    <>
      <EnTetePage titre={bonjour} texte="Vue d'ensemble, calculée à partir des données enregistrées." />
      <dl className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {d.encadreBtp && <Chiffre titre="Chantiers en cours" valeur={enCours.length} detail={demandes ? `${demandes} nouvelle${demandes > 1 ? "s" : ""} demande${demandes > 1 ? "s" : ""}` : undefined} href="/espace/chantiers" />}
        {d.immo && <Chiffre titre="Encaissé ce mois-ci" valeur={fcfa(encaisse)} href="/espace/finances" />}
        <Chiffre titre="Tâches ouvertes" valeur={taches.length >= 6 ? "6 et plus" : taches.length} href="/espace/taches" />
        <Chiffre titre="Documents à valider" valeur={documents.count ?? 0} href="/espace/documents?statut=EN_ATTENTE" />
      </dl>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Bloc titre="Fil d'actualité" action={!d.chef && <BoutonFormulaire petit variante="secondaire" ressource="annonces" champs={champsAnnonce(audiences, [])} titre="Publier une annonce" bouton="Publier">Publier une annonce</BoutonFormulaire>}><FilAnnonces annonces={annonces} /></Bloc>
        <Bloc titre="Messagerie" action={<LienBouton petit variante="secondaire" href="/espace/messages">Ouvrir</LienBouton>}><ListeFils fils={fils.slice(0, 5)} /></Bloc>
        <Bloc titre="Tâches à suivre" action={<LienBouton petit variante="secondaire" href="/espace/taches">Toutes les tâches</LienBouton>}><ListeTaches taches={taches} vide="Aucune tâche ouverte." /></Bloc>
        {d.immo && <Bloc titre="Loyers du mois à recevoir" action={<LienBouton petit variante="secondaire" href="/espace/finances?onglet=loyers">Registre des loyers</LienBouton>}>{impayes.length ? <ul className="divide-y divide-trait">{impayes.slice(0, 6).map((l) => <li key={l.id} className="flex justify-between gap-4 px-4 py-3 sm:px-5"><span className="min-w-0"><span className="font-semibold">{nomDe(l.clients)}</span><span className="block text-ardoise-fonce">{l.biens?.titre}</span></span><span className="whitespace-nowrap tabular-nums">{fcfa(l.reste)}</span></li>)}</ul> : <Vide>{loyers.length ? "Tous les loyers du mois sont reçus." : "Aucun bail actif ce mois-ci."}</Vide>}</Bloc>}
        {d.encadreBtp && <Bloc titre="Avancement des chantiers">{enCours.length ? <ul className="divide-y divide-trait">{enCours.slice(0, 6).map((x) => { const depasse = Number(x.budget_total) > 0 && Number(x.budget_depense) > Number(x.budget_total); return <li key={x.id} className="space-y-1.5 px-4 py-3 sm:px-5"><div className="flex justify-between gap-3"><Lien href={`/espace/chantiers/${x.id}`}>{x.nom}</Lien><span className="tabular-nums">{x.avancement} %</span></div><Jauge valeur={x.avancement} label={`Avancement de ${x.nom}`} />{depasse && <p className="font-semibold text-danger">Budget dépassé de {fcfa(Number(x.budget_depense) - Number(x.budget_total))}</p>}</li>; })}</ul> : <Vide>Aucun chantier en cours.</Vide>}</Bloc>}
        {d.encadreBtp && <Bloc titre="Stocks bas" action={<LienBouton petit variante="secondaire" href="/espace/moyens">Voir le stock</LienBouton>}>{bas.length ? <ul className="divide-y divide-trait">{bas.slice(0, 6).map((x) => <li key={x.id} className="flex justify-between gap-4 px-4 py-3 sm:px-5"><span>{x.nom}</span><span className="tabular-nums">{formaterNombre(x.quantite)} {x.unite}, seuil {formaterNombre(x.seuil_alerte)}</span></li>)}</ul> : <Vide>Aucun matériau sous son seuil d&apos;alerte.</Vide>}</Bloc>}
        {d.immo && immo && <Bloc titre="Immobilier" className="lg:col-span-2"><dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {([["Baux actifs", immo.baux_actifs, `${fcfa(immo.loyers_mensuels)} de loyers par mois`], ["Revenus de l'agence ce mois-ci", fcfa(revenu), "Commissions sur les loyers reçus et autres commissions"], ["Commission mensuelle attendue", fcfa(immo.commission_mensuelle), "Contrats valides avec un bail actif, chaque bien compté une fois"], ["Biens à louer disponibles", immo.biens_a_louer], ["Biens à vendre disponibles", immo.biens_a_vendre], ["Contrats de gestion valides", immo.contrats_valides]] as [string, string | number, string?][]).map(([t, v, x]) => <div key={t}><dt className="text-ardoise-fonce">{t}</dt><dd className="text-2xl font-semibold tabular-nums">{v}</dd>{x && <dd className="text-sm text-ardoise-fonce">{x}</dd>}</div>)}</dl></Bloc>}
      </div>
    </>
  );
}
