import type { Metadata } from "next";
import { Bloc, EnTetePage, Statut, Tableau } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { fcfa, formaterDate, formaterNombre } from "@/lib/format";
import { STATUTS_BIEN, STATUTS_CONTRAT, STATUTS_VENTE } from "@/lib/libelles";
import { avoir, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Mes biens et mon bail" };
export default async function MonImmobilier({ location = false }: { location?: boolean } = {}) {
  await avoir("client");
  const s = await supabaseServeur(), fiche = await maFiche(), id = fiche?.id ?? "00000000-0000-0000-0000-000000000000";
  const [mesBaux, achats, biens] = await Promise.all([
    s.from("baux").select("*, biens(titre, adresse, zone, ville)").eq("locataire_id", id).order("date_debut", { ascending: false }), s.from("ventes").select("*, biens(titre), paiements(montant, statut)").eq("acheteur_id", id),
    s.from("biens").select("*, contrats_gestion(pourcentage, date_fin, statut), baux(loyer_mensuel, statut, date_debut, date_fin)").eq("proprietaire_id", id).order("titre"),
  ]);
  const b = lignes(mesBaux), a = lignes(achats), p = lignes(biens);
  return <><EnTetePage titre={location ? "Mon logement et mon bail" : "Mes biens et mon bail"} texte="Pour toute question, écrivez à l'équipe depuis la messagerie." /><div className="space-y-6">
    {(b.length > 0 || (!a.length && !p.length)) && <Bloc titre="Mon logement"><Tableau legende="Mes baux" lignes={b} vide="Aucun bail à votre nom." colonnes={[{ titre: "Bien", cellule: (x) => <>{x.biens?.titre}<span className="block text-sm font-normal text-ardoise-fonce">{[x.biens?.adresse, x.biens?.zone, x.biens?.ville].filter(Boolean).join(", ")}</span></> }, { titre: "Loyer mensuel", nombre: true, cellule: (x) => fcfa(x.loyer_mensuel) }, { titre: "Caution", nombre: true, cellule: (x) => x.caution === null ? "Non renseignée" : fcfa(x.caution) }, { titre: "Début", cellule: (x) => formaterDate(x.date_debut) }, { titre: "Fin", cellule: (x) => formaterDate(x.date_fin, "Sans date de fin") }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_CONTRAT} /> }]} /></Bloc>}
    {p.length > 0 && <Bloc titre="Mes biens confiés à l'agence"><Tableau legende="Mes biens" lignes={p} vide="" colonnes={[{ titre: "Bien", cellule: (x) => x.titre }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_BIEN} /> }, { titre: "Loyer actuel", nombre: true, cellule: (x) => { const l = x.baux.find((y) => y.statut === "ACTIF"); return l ? fcfa(l.loyer_mensuel) : "Non loué"; } }, { titre: "Commission de l'agence", cellule: (x) => { const c = x.contrats_gestion.find((y) => y.statut === "ACTIF"); return c ? `${formaterNombre(c.pourcentage)} %, jusqu'au ${formaterDate(c.date_fin, "sans date de fin")}` : "Aucun contrat"; } }]} /></Bloc>}
    {a.length > 0 && <Bloc titre="Mes achats"><Tableau legende="Mes achats" lignes={a} vide="" colonnes={[{ titre: "Bien", cellule: (x) => x.biens?.titre }, { titre: "Prix", nombre: true, cellule: (x) => fcfa(x.prix) }, { titre: "Déjà versé", nombre: true, cellule: (x) => fcfa(x.paiements.filter((y) => y.statut === "VALIDE").reduce((n, y) => n + Number(y.montant), 0)) }, { titre: "Statut", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_VENTE} /> }]} /></Bloc>}</div></>;
}
