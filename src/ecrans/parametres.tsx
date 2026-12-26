import type { Metadata } from "next";
import { champsParametres, champsTour, champsTranche } from "@/components/espace/champs";
import { FormulaireProfil } from "@/components/espace/formulaire-ressource";
import { Bloc, EnTetePage, LienBouton, Tableau } from "@/components/ui/base";
import { BoutonFormulaire, BoutonSupprimer } from "@/components/ui/formulaire";
import { lignes } from "@/lib/donnees";
import { formaterNombre } from "@/lib/format";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Paramètres" };
export default async function Parametres() {
  await avoir("admin");
  const s = await supabaseServeur();
  const [{ data }, tranches] = await Promise.all([
    s.from("parametres").select("*").single(),
    s.from("tour_tranches").select("*").order("du_etage").limit(60),
  ]);
  const t = lignes(tranches), etages = data?.tour_etages ?? 40, hauteur = Number(data?.tour_hauteur_etage ?? 3.5);
  return (
    <>
      <EnTetePage titre="Paramètres" texte="Ces informations apparaissent sur le site, dans les mentions légales et sur les factures. Un champ vide affiche [À COMPLÉTER]." />
      <div className="space-y-6">
        <Bloc titre="L'entreprise"><div className="p-5"><FormulaireProfil ressource="parametres" id="true" champs={champsParametres} valeurs={data ?? {}} /></div></Bloc>
        <Bloc titre="La tour" action={<LienBouton petit variante="secondaire" href="/tour" prefetch={false}>Voir la page</LienBouton>}>
          <div className="p-5"><FormulaireProfil ressource="tour" id="true" champs={champsTour} valeurs={data ?? {}} /></div>
        </Bloc>
        <Bloc titre="Tranches d'étages de la tour" action={<BoutonFormulaire ressource="tour_tranches" champs={champsTranche} titre="Nouvelle tranche d'étages">Ajouter une tranche</BoutonFormulaire>}>
          <p className="px-4 pt-4 text-ardoise-fonce sm:px-5">Chaque tranche porte un titre et un texte montrés quand le visiteur choisit un étage de cette tranche. Sans tranche, la page affiche seulement la hauteur de l&apos;étage ({formaterNombre(hauteur)} m par étage, {etages} étages).</p>
          <Tableau legende="Tranches d'étages" lignes={t} vide="Aucune tranche. Le visiteur voit l'appartement et la hauteur, sans texte."
            colonnes={[
              { titre: "Étages", cellule: (x) => x.du_etage === x.au_etage ? `Étage ${x.du_etage}` : `${x.du_etage} à ${x.au_etage}` },
              { titre: "Titre", cellule: (x) => x.titre },
              { titre: "Description", cellule: (x) => x.texte ? <span className="block max-w-prose">{x.texte}</span> : <span className="text-ardoise-fonce">Aucune</span> },
              { titre: "Au-delà de la tour", cellule: (x) => x.au_etage > etages ? <span className="font-semibold text-danger">Oui, jamais montrée</span> : "Non" },
            ]}
            actions={(x) => <><BoutonFormulaire petit variante="secondaire" ressource="tour_tranches" id={x.id} champs={champsTranche} valeurs={x} titre="Modifier la tranche">Modifier</BoutonFormulaire><BoutonSupprimer table="tour_tranches" id={x.id} nom={x.titre} /></>} />
        </Bloc>
      </div>
    </>
  );
}
