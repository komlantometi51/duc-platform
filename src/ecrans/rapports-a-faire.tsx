import type { Metadata } from "next";
import { Bloc, EnTetePage, LienBouton, Statut, Tableau, Vide } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { aujourdhui, formaterDate, ilYA } from "@/lib/format";
import { STATUTS_RAPPORT } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Rapport du soir" };
export default async function RapportsAFaire() {
  await avoir("employe", "chef");
  const s = await supabaseServeur(), jour = aujourdhui(), semaine = ilYA(7);
  const miens = lignes(await s.rpc("mes_chantiers")).filter((c) => c.redige), ids = miens.map((c) => c.id);
  const l = ids.length ? lignes(await s.from("rapports_soir").select("id, projet_id, jour, statut, demande_correction").in("projet_id", ids).order("jour", { ascending: false }).limit(60)) : [];
  const nom = (id: string) => miens.find((c) => c.id === id)?.nom ?? "Chantier";
  return <><EnTetePage titre="Rapport du soir" texte="Un rapport par chantier et par jour, à envoyer avant de partir." /><div className="space-y-6">
    <Bloc titre={`Aujourd'hui, ${formaterDate(jour)}`}>{miens.length ? <ul className="divide-y divide-trait">{miens.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5"><span className="font-semibold">{c.nom}</span><span className="flex flex-wrap items-center gap-3">{c.rapport && <Statut code={c.rapport} libelles={STATUTS_RAPPORT} />}{c.rapport !== "VALIDE" && c.rapport !== "ENVOYE" && <LienBouton prefetch={false} variante={c.rapport ? "secondaire" : "principal"} href={`/espace/rapport-du-soir/${c.id}`}>{c.rapport ? "Modifier" : "Faire le rapport"}<span className="sr-only"> de {c.nom}</span></LienBouton>}</span></li>)}</ul> : <Vide>Vous n&apos;êtes responsable du rapport d&apos;aucun chantier.</Vide>}</Bloc>
    <Bloc titre="Rapports déjà envoyés"><Tableau legende="Rapports envoyés" lignes={l} vide="Aucun rapport envoyé pour le moment." colonnes={[{ titre: "Jour", cellule: (x) => formaterDate(x.jour) }, { titre: "Chantier", cellule: (x) => nom(x.projet_id) }, { titre: "État", cellule: (x) => <><Statut code={x.statut} libelles={STATUTS_RAPPORT} />{x.statut === "A_CORRIGER" && <span className="block">{x.demande_correction}</span>}</> }]}
      actions={(x) => <>{(x.statut === "A_CORRIGER" || (x.statut === "A_RELIRE" && x.jour >= semaine)) && <LienBouton petit prefetch={false} variante={x.statut === "A_CORRIGER" ? "principal" : "secondaire"} href={`/espace/rapport-du-soir/${x.projet_id}?jour=${x.jour}`}>{x.statut === "A_CORRIGER" ? "Corriger" : "Modifier"}</LienBouton>}<LienBouton petit variante="secondaire" prefetch={false} href={`/api/rapports-soir/${x.id}/pdf`}>PDF</LienBouton></>} /></Bloc></div></>;
}
