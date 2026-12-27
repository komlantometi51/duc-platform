import type { Metadata } from "next";
import { champsBail, champsContrat, champsVente } from "@/components/espace/champs";
import { FormRecherche, Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, nomDe, optionsBiens, optionsClients, termes, type Recherche } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate, formaterNombre } from "@/lib/format";
import { STATUTS_CONTRAT, STATUTS_VENTE } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Contrats, baux et ventes" };
export default async function Contrats({ searchParams }: Recherche) {
  await avoir("immo");
  const r = await searchParams, page = numero(r.page), q = termes(r.q), vue = choix(r.onglet, ["baux", "gestion", "ventes", "echeances"] as const), s = await supabaseServeur(), jour = aujourdhui();
  const [biens, clients] = await Promise.all([optionsBiens(), optionsClients()]);
  const etat = (x: { statut: string; date_fin: string | null }) => x.statut === "ACTIF" && x.date_fin && x.date_fin < jour ? <Statut code="RESILIE" libelles={{ RESILIE: "Expiré" }} /> : <Statut code={x.statut} libelles={STATUTS_CONTRAT} />;
  const cB = champsBail(biens, clients), cC = champsContrat(biens), cV = champsVente(biens, clients), effacer = "Supprimez seulement une erreur de saisie. Sinon, changez le statut pour garder l'historique.";
  // La recherche porte sur le nom du bien. Chaque contrat a un bien, et l'agence les voit tous : aucun contrat n'est écarté.
  const bien = q ? `%${q}%` : "%";
  const baux = decouper(vue === "baux" ? lignes(await s.from("baux").select("*, biens!inner(titre, zone, ville), clients(id, prenom, nom)").ilike("biens.titre", bien).order("statut").order("date_debut", { ascending: false }).order("id").range(...bornes(page))) : []);
  const gestion = decouper(vue === "gestion" ? lignes(await s.from("contrats_gestion").select("*, biens!inner(titre, clients(id, prenom, nom))").ilike("biens.titre", bien).order("statut").order("date_debut", { ascending: false }).order("id").range(...bornes(page))) : []);
  const ventes = decouper(vue === "ventes" ? lignes(await s.from("ventes").select("*, biens!inner(titre), clients(id, prenom, nom), paiements(montant, statut)").ilike("biens.titre", bien).order("date_compromis", { ascending: false }).order("id").range(...bornes(page))) : []);
  return (
    <>
      <EnTetePage titre="Contrats, baux et ventes" action={vue === "baux" ? <BoutonFormulaire ressource="baux" champs={cB} titre="Nouveau bail">Nouveau bail</BoutonFormulaire> : vue === "gestion" ? <BoutonFormulaire ressource="contrats_gestion" champs={cC} titre="Nouveau contrat de gestion">Nouveau contrat</BoutonFormulaire> : vue === "echeances" ? undefined : <BoutonFormulaire ressource="ventes" champs={cV} titre="Nouvelle vente">Nouvelle vente</BoutonFormulaire>} />
      <Onglets base="/espace/contrats" actif={vue} onglets={[["baux", "Baux"], ["gestion", "Contrats de gestion"], ["ventes", "Ventes"], ["echeances", "Échéances"]]} />
      {vue !== "echeances" && <FormRecherche valeur={q} label="Nom du bien" caches={{ onglet: vue }} />}
      <Bloc>
        {vue === "baux" && <Tableau legende="Baux" lignes={baux.l} vide="Aucun bail enregistré." colonnes={[{ titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Locataire", cellule: (x) => <Lien href={`/espace/clients/${x.locataire_id}`}>{nomDe(x.clients)}</Lien> }, { titre: "Loyer", nombre: true, cellule: (x) => fcfa(x.loyer_mensuel) }, { titre: "Période", cellule: (x) => `${formaterDate(x.date_debut)} à ${formaterDate(x.date_fin, "sans date de fin")}` }, { titre: "Statut", cellule: etat }]}
          actions={(x) => <><BoutonFormulaire petit variante="secondaire" ressource="baux" id={x.id} champs={cB} valeurs={x} titre="Modifier le bail">Modifier</BoutonFormulaire><BoutonSupprimer table="baux" id={x.id} nom="le bail" consequence={effacer} /></>} />}
        {vue === "gestion" && <Tableau legende="Contrats de gestion" lignes={gestion.l} vide="Aucun contrat de gestion enregistré." colonnes={[{ titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Propriétaire", cellule: (x) => x.biens?.clients ? <Lien href={`/espace/clients/${x.biens.clients.id}`}>{nomDe(x.biens.clients)}</Lien> : "Agence" }, { titre: "Commission", nombre: true, cellule: (x) => `${formaterNombre(x.pourcentage)} %` }, { titre: "Début", cellule: (x) => formaterDate(x.date_debut) }, { titre: "Expiration", cellule: (x) => formaterDate(x.date_fin, "Sans date de fin") }, { titre: "Statut", cellule: etat }]}
          actions={(x) => <><BoutonFormulaire petit variante="secondaire" ressource="contrats_gestion" id={x.id} champs={cC} valeurs={x} titre="Modifier le contrat">Modifier</BoutonFormulaire><BoutonSupprimer table="contrats_gestion" id={x.id} nom="le contrat" consequence={effacer} /></>} />}
        {vue === "echeances" && await (async () => {
          const limite = new Date(Date.parse(jour) + 90 * 864e5).toISOString().slice(0, 10);
          const [b, c] = await Promise.all([s.from("baux").select("id, date_fin, biens(titre), clients(id, prenom, nom)").eq("statut", "ACTIF").lte("date_fin", limite).order("date_fin").limit(500), s.from("contrats_gestion").select("id, date_fin, biens(titre, clients(id, prenom, nom))").eq("statut", "ACTIF").lte("date_fin", limite).order("date_fin").limit(500)]);
          const l = [...lignes(b).map((x) => ({ id: x.id, fin: x.date_fin!, quoi: "Bail", onglet: "baux", bien: x.biens?.titre, qui: x.clients })), ...lignes(c).map((x) => ({ id: x.id, fin: x.date_fin!, quoi: "Contrat de gestion", onglet: "gestion", bien: x.biens?.titre, qui: x.biens?.clients ?? null }))].sort((x, y) => x.fin.localeCompare(y.fin));
          return <Tableau legende="Échéances des 90 prochains jours" lignes={l} vide="Aucun bail ni contrat ne se termine dans les 90 prochains jours." colonnes={[{ titre: "Bien", cellule: (x) => x.bien }, { titre: "Type", cellule: (x) => x.quoi }, { titre: "Personne", cellule: (x) => x.qui ? <Lien href={`/espace/clients/${x.qui.id}`}>{nomDe(x.qui)}</Lien> : "Agence" }, { titre: "Fin", cellule: (x) => x.fin < jour ? <span className="font-semibold text-danger">Terminé le {formaterDate(x.fin)}</span> : formaterDate(x.fin) }]} actions={(x) => <LienBouton petit variante="secondaire" href={`/espace/contrats?onglet=${x.onglet}`}>Prolonger ou clore</LienBouton>} />;
        })()}
        {vue === "ventes" && <Tableau legende="Ventes" lignes={ventes.l} vide="Aucune vente enregistrée." colonnes={[{ titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Acheteur", cellule: (x) => <Lien href={`/espace/clients/${x.acheteur_id}`}>{nomDe(x.clients)}</Lien> }, { titre: "Prix", nombre: true, cellule: (x) => fcfa(x.prix) }, { titre: "Reçu", nombre: true, cellule: (x) => fcfa(x.paiements.filter((p) => p.statut === "VALIDE").reduce((n, p) => n + Number(p.montant), 0)) }, { titre: "Compromis", cellule: (x) => formaterDate(x.date_compromis) }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_VENTE} /> }]}
          actions={(x) => <><BoutonFormulaire petit variante="secondaire" ressource="ventes" id={x.id} champs={cV} valeurs={x} titre="Modifier la vente">Modifier</BoutonFormulaire><BoutonSupprimer table="ventes" id={x.id} nom="la vente" consequence={effacer} /></>} />}
      </Bloc>
      <Pages base="/espace/contrats" page={page} suite={baux.suite || gestion.suite || ventes.suite} garder={{ onglet: vue, q }} />
    </>
  );
}
