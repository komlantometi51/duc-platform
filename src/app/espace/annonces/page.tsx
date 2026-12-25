import type { Metadata } from "next";
import { champsAnnonce } from "@/components/espace/champs";
import { FilAnnonces } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Onglets } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, optionsProjets, type Recherche } from "@/lib/donnees";
import { AUDIENCES, options } from "@/lib/libelles";
import { droits, exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Annonces" };
export default async function Annonces({ searchParams }: Recherche) {
  const profil = await exiger(), d = droits(profil), vue = choix((await searchParams).onglet, ["toutes", "GENERALE", "AFFECTATION"] as const), s = await supabaseServeur();
  let q = s.from("annonces").select("*").order("created_at", { ascending: false }).limit(200);
  if (vue !== "toutes") q = q.eq("type", vue);
  const publie = d.admin || d.btp || d.immo || d.chef, projets = publie && d.encadreBtp ? await optionsProjets() : [];
  // Un chef de chantier s'adresse à un chantier précis ; un chef de département, au personnel.
  const audiences = options(AUDIENCES).filter((a) => d.admin || d.chef || a.valeur === "PERSONNEL"), champs = champsAnnonce(audiences, projets).map((c) => (d.chef && c.nom === "projet_id" ? { ...c, requis: true } : c));
  return (
    <>
      <EnTetePage titre="Annonces" action={publie && <BoutonFormulaire ressource="annonces" champs={champs} titre="Publier une annonce" bouton="Publier">Publier une annonce</BoutonFormulaire>} />
      {d.personnel && <Onglets base="/espace/annonces" actif={vue} onglets={[["toutes", "Toutes"], ["GENERALE", "Annonces générales"], ["AFFECTATION", "Affectations"]]} />}
      <Bloc><FilAnnonces annonces={lignes(await q)} supprimable={(a) => d.admin || (publie && a.type === "GENERALE" && (a as { auteur_id?: string }).auteur_id === profil.id)} /></Bloc>
    </>
  );
}
