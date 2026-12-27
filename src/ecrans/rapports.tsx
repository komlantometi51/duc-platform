import type { Metadata } from "next";
import { BoutonPublierVisite } from "@/components/chantier/relecture";
import { Lien } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Onglets, Pages, Statut, Tableau } from "@/components/ui/base";
import { choix, lignes, nomDe, type Recherche } from "@/lib/donnees";
import { aujourdhui, formaterDate, ilYA } from "@/lib/format";
import { STATUTS_RAPPORT } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Rapports du soir" };
export default async function Rapports({ searchParams }: Recherche) {
  await avoir("admin");
  const r = await searchParams, page = numero(r.page), vue = choix(r.onglet, ["relire", "envoyer", "envoyes", "manquants", "visites"] as const), s = await supabaseServeur(), jour = aujourdhui(), hier = ilYA(1);
  const combien = async (l: ("A_RELIRE" | "A_CORRIGER" | "VALIDE" | "ENVOYE")[]) => (await s.from("rapports_soir").select("id", { count: "exact", head: true }).in("statut", l)).count ?? 0;
  const [relire, envoyer] = await Promise.all([combien(["A_RELIRE", "A_CORRIGER"]), combien(["VALIDE"])]);
  const visites = decouper(vue === "visites" ? lignes(await s.from("rapports").select("id, date_visite, auteur_nom, envoye_le, projet_id, projets(nom, client_id)").order("envoye_le", { ascending: false, nullsFirst: true }).order("date_visite", { ascending: false }).order("id").range(...bornes(page))) : []);
  const soirs = decouper(vue === "relire" || vue === "envoyer" || vue === "envoyes" ? lignes(await s.from("rapports_soir").select("id, jour, statut, auteur_nom, travaille, projets(nom), releves_stock(ecart), pannes, problemes").in("statut", vue === "relire" ? ["A_RELIRE", "A_CORRIGER"] : vue === "envoyer" ? ["VALIDE"] : ["ENVOYE"]).order("jour", { ascending: false }).order("id").range(...bornes(page))) : []);
  return <><EnTetePage titre="Rapports du soir" texte="Relisez chaque rapport, demandez une correction ou validez-le, puis envoyez-le au client du chantier." />
    <Onglets base="/espace/rapports" actif={vue} onglets={[["relire", "À relire", relire], ["envoyer", "Validés, à envoyer", envoyer], ["envoyes", "Envoyés"], ["manquants", "Manquants"], ["visites", "Rapports de visite"]]} />
    {vue === "manquants" ? await (async () => {
      const [projets, faits] = await Promise.all([s.from("projets").select("id, nom, created_at, conducteur:profils!projets_conducteur_id_fkey(prenom, nom), responsable:profils!projets_responsable_rapport_id_fkey(prenom, nom)").eq("statut", "EN_COURS").order("nom").then(lignes), s.from("rapports_soir").select("projet_id, jour").in("jour", [jour, hier]).then(lignes)]);
      const l = [hier, jour].flatMap((j) => projets.filter((p) => p.created_at.slice(0, 10) <= j && !faits.some((f) => f.projet_id === p.id && f.jour === j)).map((p) => ({ ...p, id: `${p.id}-${j}`, projet: p.id, j })));
      return <Bloc><Tableau legende="Rapports manquants" lignes={l} vide="Tous les chantiers en cours ont leur rapport d'hier et d'aujourd'hui." colonnes={[{ titre: "Chantier", cellule: (x) => <Lien href={`/espace/chantiers/${x.projet}?onglet=soir`}>{x.nom}</Lien> }, { titre: "Jour", cellule: (x) => x.j === jour ? "Aujourd'hui" : <span className="font-semibold text-danger">Hier</span> }, { titre: "Responsable", cellule: (x) => nomDe(x.responsable ?? x.conducteur, "À désigner") }]} /></Bloc>;
    })() : vue === "visites" ? <Bloc><Tableau legende="Rapports de visite" lignes={visites.l} vide="Aucun rapport de visite." colonnes={[{ titre: "Chantier", cellule: (x) => <Lien href={`/espace/chantiers/${x.projet_id}?onglet=rapports`}>{x.projets?.nom}</Lien> }, { titre: "Visite", cellule: (x) => formaterDate(x.date_visite) }, { titre: "Rédigé par", cellule: (x) => x.auteur_nom }, { titre: "État", cellule: (x) => x.envoye_le ? `Envoyé le ${formaterDate(x.envoye_le)}` : "Pas encore envoyé" }]}
      actions={(x) => <><LienBouton petit variante="secondaire" prefetch={false} href={`/api/rapports/${x.id}/pdf`}>PDF</LienBouton>{x.projets?.client_id && <BoutonPublierVisite id={x.id} envoye={!!x.envoye_le} />}</>} /></Bloc>
    : <Bloc><Tableau legende="Rapports du soir" lignes={soirs.l} vide={vue === "relire" ? "Rien à relire." : "Aucun rapport ici."} colonnes={[
      { titre: "Chantier", cellule: (x) => <Lien href={`/espace/rapports/${x.id}`}>{x.projets?.nom}</Lien> }, { titre: "Jour", cellule: (x) => formaterDate(x.jour) }, { titre: "Envoyé par", cellule: (x) => x.auteur_nom },
      { titre: "À noter", cellule: (x) => { const n = [!x.travaille && "Pas de travail", x.releves_stock.some((r) => r.ecart !== null && Number(r.ecart) !== 0) && "Écart de stock", x.pannes && "Panne", x.problemes && "Problème"].filter(Boolean); return n.length ? <span className="font-semibold text-danger">{n.join(", ")}</span> : "Rien de particulier"; } }, { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_RAPPORT} /> }]} /></Bloc>}
    <Pages base="/espace/rapports" page={page} suite={visites.suite || soirs.suite} garder={{ onglet: vue }} />
  </>;
}
