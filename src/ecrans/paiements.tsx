import type { Metadata } from "next";
import { Bloc, EnTetePage, LienBouton, Pages, Statut, Tableau } from "@/components/ui/base";
import { lignes, type Recherche } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { NATURES_PAIEMENT, STATUTS_TRANSACTION } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Mes paiements" };
export default async function MesPaiements({ location = false, searchParams }: Recherche & { location?: boolean }) {
  await avoir("client");
  const page = numero((await searchParams).page), fiche = await maFiche(), { l, suite } = decouper(lignes(await (await supabaseServeur()).from("paiements").select("*, baux(biens(titre)), ventes(biens(titre)), projets(nom)").order("date_paiement", { ascending: false }).order("id").range(...bornes(page))));
  const miens = l.filter((x) => x.client_id === fiche?.id), loyers = l.filter((x) => x.client_id !== fiche?.id);
  const tableau = (x: typeof l, vide: string) => <Tableau legende="Paiements" lignes={x} vide={vide} colonnes={[{ titre: "Reçu", cellule: (p) => p.numero }, { titre: "Type", cellule: (p) => <>{NATURES_PAIEMENT[p.nature]}<span className="block text-sm text-ardoise-fonce">{[p.baux?.biens?.titre ?? p.ventes?.biens?.titre ?? p.projets?.nom, p.periode && formaterDate(p.periode).replace(/^1 /, "")].filter(Boolean).join(", ")}</span></> }, { titre: "Date", cellule: (p) => formaterDate(p.date_paiement) }, { titre: "État", cellule: (p) => <><Statut code={p.statut} libelles={STATUTS_TRANSACTION} />{p.motif && <span className="block text-sm">{p.motif}</span>}</> }, { titre: "Montant", nombre: true, cellule: (p) => fcfa(p.montant) }]} actions={(p) => <LienBouton petit variante="secondaire" href={`/api/paiements/${p.id}/pdf`} prefetch={false}>Reçu PDF</LienBouton>} />;
  return <><EnTetePage titre={location ? "Mes loyers" : "Mes paiements"} texte="Les versements enregistrés par l'agence. Une erreur ? Écrivez à la direction." /><div className="space-y-6"><Bloc titre={location ? "Mes loyers versés" : "Mes versements"}>{tableau(miens, "Aucun versement enregistré.")}</Bloc>{loyers.length > 0 && <Bloc titre="Loyers reçus pour mes biens">{tableau(loyers, "")}</Bloc>}<Pages base={location ? "/espace/loyers" : "/espace/paiements"} page={page} suite={suite} /></div></>;
}
