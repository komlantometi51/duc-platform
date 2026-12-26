import type { Metadata } from "next";
import { Bloc, EnTetePage, LienBouton, Statut, Tableau } from "@/components/ui/base";
import { Lien } from "@/components/espace/morceaux";
import { lignes } from "@/lib/donnees";
import { formaterDate } from "@/lib/format";
import { STATUTS_DEMANDE } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Mes demandes de visite" };

/** Espace location : les demandes envoyées depuis la fiche d'un logement, et la réponse de l'agence. */
export default async function MesVisites() {
  const { profil } = await avoir("client");
  const s = await supabaseServeur();
  const demandes = lignes(await s.from("demandes_immo").select("*, biens(id, titre, ville, zone)")
    .eq("utilisateur_id", profil.id).order("created_at", { ascending: false }).limit(100));
  return (
    <>
      <EnTetePage titre="Mes demandes de visite" texte="Chaque demande part à l'agence immobilière, qui vous rappelle ou vous répond dans la messagerie."
        action={<LienBouton href="/espace/logements">Voir les logements</LienBouton>} />
      <Bloc titre="Mes demandes">
        <Tableau legende="Mes demandes de visite" lignes={demandes} vide="Vous n'avez envoyé aucune demande. Ouvrez la fiche d'un logement pour demander une visite."
          colonnes={[
            { titre: "Logement", cellule: (x) => x.biens ? <>{x.biens.titre}<span className="block text-sm font-normal text-ardoise-fonce">{[x.biens.zone, x.biens.ville].filter(Boolean).join(", ")}</span></> : "Logement retiré" },
            { titre: "Ma demande", cellule: (x) => <span className="block max-w-prose">{x.message}</span> },
            { titre: "Envoyée le", cellule: (x) => formaterDate(x.created_at) },
            { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_DEMANDE} /> },
          ]}
          actions={(x) => x.biens ? <Lien href={`/immobilier/${x.biens.id}`}>Voir le logement</Lien> : null} />
      </Bloc>
    </>
  );
}
