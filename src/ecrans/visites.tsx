import type { Metadata } from "next";
import { BoutonMaison, BoutonPublier, BoutonVisite, type Cibles, type VisiteAdmin } from "@/components/espace/visites";
import { Bloc, EnTetePage, LienBouton, Tableau } from "@/components/ui/base";
import { BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes, optionsBiens, optionsProjets } from "@/lib/donnees";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
import type { SceneVisite } from "@/lib/visite/glb";

export const metadata: Metadata = { title: "Visites virtuelles" };
export default async function Visites() {
  await avoir("admin"); const s = await supabaseServeur();
  const [visites, p, biens, projets, realisations] = await Promise.all([s.from("visites").select("*, biens(titre, publie), projets(nom), realisations(titre, publie)").order("created_at", { ascending: false }).limit(300), s.from("parametres").select("maison_temoin").single(), optionsBiens(), optionsProjets(), s.from("realisations").select("id, titre").order("titre").limit(300)]);
  const avec = (t: string, l: { valeur: string; libelle: string }[]) => l.map((o) => ({ ...o, valeur: `${t}:${o.valeur}` })), actif = p.data?.maison_temoin ?? false;
  const cibles: Cibles = [{ titre: "Biens", options: avec("bien", biens) }, { titre: "Chantiers", options: avec("projet", projets) }, { titre: "Réalisations", options: avec("realisation", lignes(realisations).map((r) => ({ valeur: r.id, libelle: r.titre }))) }];
  const l = lignes(visites).map((v) => ({ ...v, sur: v.biens?.titre ?? v.projets?.nom ?? v.realisations?.titre ?? "", ou: v.projet_id ? "Client et équipe du chantier" : (v.biens?.publie ?? v.realisations?.publie) ? "Site public" : "Site public, dès que la fiche sera publiée",
    fiche: { id: v.id, titre: v.titre, genre: v.genre, reel: v.reel, publie: v.publie, scenes: v.scenes as SceneVisite[], cible: v.bien_id ? `bien:${v.bien_id}` : v.projet_id ? `projet:${v.projet_id}` : `realisation:${v.realisation_id}` } satisfies VisiteAdmin }));
  return <><EnTetePage titre="Visites virtuelles" texte="Associez un modèle 3D ou des photos à 360° à un bien, un chantier ou une réalisation." action={<BoutonVisite cibles={cibles}>Ajouter une visite</BoutonVisite>} />
    <div className="space-y-6"><Bloc titre="Visite 3D du site" action={<BoutonMaison actif={actif} />}><div className="flex flex-wrap items-center justify-between gap-3 p-5"><p className="max-w-prose">{actif ? "L'immeuble et la maison témoin sont visibles sur le site, avec la mention « Modèle de démonstration »." : "L'immeuble et la maison témoin sont retirés du site. Leurs pages ne sont plus accessibles."}</p>{actif && <LienBouton petit variante="secondaire" href="/visite-virtuelle">Ouvrir la visite</LienBouton>}</div></Bloc>
      <Bloc titre="Visites de vos biens et chantiers"><Tableau legende="Visites virtuelles" lignes={l} vide="Aucune visite pour le moment. Ajoutez un fichier GLB fourni par votre architecte, ou des photos prises avec un appareil à 360°." colonnes={[{ titre: "Visite", cellule: (v) => <>{v.titre}<span className="block text-sm text-ardoise-fonce">{v.sur}</span></> }, { titre: "Type", cellule: (v) => v.genre === "MODELE_3D" ? "Modèle 3D" : `Photos 360° (${v.fiche.scenes.length})` }, { titre: "Mention", cellule: (v) => v.reel ? "Vrai bien" : "Modèle de démonstration" }, { titre: "Visible", cellule: (v) => v.publie ? v.ou : "Non publiée" }]}
        actions={(v) => <><BoutonPublier id={v.id} titre={v.titre} publie={v.publie} /><BoutonVisite visite={v.fiche} cibles={cibles}>Modifier</BoutonVisite><BoutonSupprimer table="visites" id={v.id} nom={v.titre} consequence="La visite et ses fichiers seront effacés." /></>} /></Bloc></div></>;
}
