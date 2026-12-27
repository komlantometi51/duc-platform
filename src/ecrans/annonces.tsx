import type { Metadata } from "next";
import { champsAnnonce } from "@/components/espace/champs";
import { BoutonLecteurs, MarquerLues } from "@/components/espace/lecteurs";
import { FilAnnonces } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, Onglets, Pages } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { choix, lignes, optionsProjets, type Recherche } from "@/lib/donnees";
import { AUDIENCES, options } from "@/lib/libelles";
import { bornes, decouper, numero } from "@/lib/pages";
import { droits, exiger } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Annonces" };
export default async function Annonces({ searchParams }: Recherche) {
  const profil = await exiger(), d = droits(profil), r = await searchParams, page = numero(r.page), vue = choix(r.onglet, ["toutes", "GENERALE", "AFFECTATION"] as const), s = await supabaseServeur();
  let q = s.from("annonces").select("*").order("created_at", { ascending: false }).order("id").range(...bornes(page, 20));
  if (vue !== "toutes") q = q.eq("type", vue);
  const publie = d.admin || d.secretaire || d.btp || d.immo || d.chef, projets = publie && d.encadreBtp ? await optionsProjets() : [];
  const { l: liste, suite } = decouper(lignes(await q), 20), ids = liste.map((a) => a.id);
  // Lectures et bilan : seulement pour les annonces affichées.
  const [lues, bilans] = await Promise.all([s.from("lectures_annonces").select("annonce_id").eq("utilisateur_id", profil.id).in("annonce_id", ids), publie ? s.rpc("bilan_annonces", { seulement: ids }) : null]), vues = new Set(lignes(lues).map((x) => x.annonce_id)), bilan = new Map((bilans?.data ?? []).map((b) => [b.annonce_id, b]));
  // Un chef de chantier s'adresse à un chantier précis ; un chef de département, au personnel.
  const audiences = options(AUDIENCES).filter((a) => d.admin || d.secretaire || d.chef || a.valeur === "PERSONNEL"), champs = champsAnnonce(audiences, projets).map((c) => (d.chef && c.nom === "projet_id" ? { ...c, requis: true } : c));
  return (
    <>
      <EnTetePage titre="Annonces" action={publie && <BoutonFormulaire ressource="annonces" champs={champs} titre="Publier une annonce" bouton="Publier">Publier une annonce</BoutonFormulaire>} />
      {d.personnel && <Onglets base="/espace/annonces" actif={vue} onglets={[["toutes", "Toutes"], ["GENERALE", "Annonces générales"], ["AFFECTATION", "Affectations"]]} />}
      <MarquerLues annonces={liste.filter((a) => a.auteur_id !== profil.id && !vues.has(a.id)).map((a) => a.id)} />
      <Bloc><FilAnnonces annonces={liste} suivi={publie ? (a) => { const b = bilan.get(a.id); return b && <BoutonLecteurs id={a.id} titre={a.titre} lus={b.lus} total={b.total} />; } : undefined} supprimable={(a) => d.admin || (publie && a.type === "GENERALE" && (a as { auteur_id?: string }).auteur_id === profil.id)} /></Bloc>
      <Pages base="/espace/annonces" page={page} suite={suite} garder={{ onglet: vue }} />
    </>
  );
}
