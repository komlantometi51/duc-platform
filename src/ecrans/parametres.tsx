import type { Metadata } from "next";
import { champsParametres } from "@/components/espace/champs";
import { FormulaireProfil } from "@/components/espace/formulaire-ressource";
import { Bloc, EnTetePage } from "@/components/ui/base";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Paramètres" };
export default async function Parametres() {
  await avoir("admin");
  const { data } = await (await supabaseServeur()).from("parametres").select("*").single();
  return <><EnTetePage titre="Paramètres" texte="Ces informations apparaissent sur le site, dans les mentions légales et sur les factures. Un champ vide affiche [À COMPLÉTER]." /><Bloc titre="L'entreprise"><div className="p-5"><FormulaireProfil ressource="parametres" id="true" champs={champsParametres} valeurs={data ?? {}} /></div></Bloc></>;
}
