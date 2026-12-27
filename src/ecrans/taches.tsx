import type { Metadata } from "next";
import { champsTache } from "@/components/espace/champs";
import { ListeTaches } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Onglets, Pages } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { choix, lignes, optionsEmployes, optionsProjets, type Recherche } from "@/lib/donnees";
import { DEPARTEMENTS, options } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Tâches" };
export default async function Taches({ searchParams }: Recherche) {
  const { d } = await avoir("personnel"), executant = d.employe || d.secretaire, r = await searchParams, vue = choix(r.onglet, ["ouvertes", "finies"] as const), page = numero(r.page), s = await supabaseServeur();
  const agent = typeof r.agent === "string" && /^[0-9a-f-]{36}$/i.test(r.agent) ? r.agent : "", chantier = typeof r.chantier === "string" && /^[0-9a-f-]{36}$/i.test(r.chantier) ? r.chantier : "";
  let q = s.from("taches").select("*, employes(prenom, nom)").in("statut", vue === "ouvertes" ? ["A_FAIRE", "EN_COURS"] : ["TERMINEE", "ANNULEE"]).order("echeance", { nullsFirst: false }).order("created_at", { ascending: false }).order("id").range(...bornes(page));
  if (agent) q = q.eq("employe_id", agent);
  if (chantier) q = q.eq("projet_id", chantier);
  const [taches, projets, employes] = await Promise.all([q, d.encadreBtp ? optionsProjets() : [], d.encadreBtp ? optionsEmployes() : []]);
  const { l, suite } = decouper(lignes(taches)), departements = d.admin ? options(DEPARTEMENTS) : [d.immo ? { valeur: "IMMOBILIER", libelle: "Immobilier" } : { valeur: "BTP", libelle: "BTP" }];
  const champs = champsTache(projets, employes, departements);
  return (
    <>
      <EnTetePage titre={executant ? "Mes tâches" : "Tâches"} action={!executant && <BoutonFormulaire ressource="taches" champs={champs} titre="Nouvelle tâche">Nouvelle tâche</BoutonFormulaire>} />
      <Onglets base="/espace/taches" actif={vue} onglets={[["ouvertes", "À faire et en cours"], ["finies", "Terminées et annulées"]]} />
      {d.encadreBtp && <form className="mb-5 flex flex-wrap items-end gap-3"><input type="hidden" name="onglet" value={vue} />
        {([["chantier", "Chantier", projets, chantier], ["agent", "Personne", employes, agent]] as const).map(([n, t, o, v]) => <label key={n} className="flex-1 basis-52">{t}<select name={n} defaultValue={v} className="champ mt-1"><option value="">Tous</option>{o.map((x) => <option key={x.valeur} value={x.valeur}>{x.libelle}</option>)}</select></label>)}
        <button className="min-h-11 border border-ardoise bg-white px-5 font-semibold">Filtrer</button></form>}
      <Bloc><ListeTaches ouvrier={executant} taches={l} vide={vue === "ouvertes" ? "Aucune tâche ouverte." : "Aucune tâche terminée."} actions={executant ? undefined : (id) => <><BoutonFormulaire petit variante="secondaire" ressource="taches" id={id} champs={champs} valeurs={l.find((x) => x.id === id)} titre="Modifier la tâche">Modifier</BoutonFormulaire><BoutonSupprimer table="taches" id={id} nom={l.find((x) => x.id === id)!.titre} /></>} /></Bloc>
      <Pages base="/espace/taches" page={page} suite={suite} garder={{ onglet: vue, agent, chantier }} />
    </>
  );
}
