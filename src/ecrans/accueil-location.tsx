import { FilAnnonces, Lien, ListeFils } from "@/components/espace/morceaux";
import { Bloc, EnTetePage, LienBouton, Statut, Tableau, Vide } from "@/components/ui/base";
import { lignes, lireFils, nomDe } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { NATURES_PAIEMENT, STATUTS_CONTRAT, STATUTS_TRANSACTION } from "@/lib/libelles";
import { exiger, maFiche } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

/** Tableau de bord de l'espace location : le bail s'il existe, les derniers loyers, les messages et les annonces. */
export default async function AccueilLocation() {
  const profil = await exiger(), s = await supabaseServeur(), fiche = await maFiche();
  const id = fiche?.id ?? "00000000-0000-0000-0000-000000000000";
  const [baux, paiements, demandes, fils, annonces] = await Promise.all([
    s.from("baux").select("*, biens(titre, adresse, zone, ville)").eq("locataire_id", id).order("date_debut", { ascending: false }).limit(5),
    s.from("paiements").select("*, baux(biens(titre))").eq("client_id", id).order("date_paiement", { ascending: false }).limit(5),
    s.from("demandes_immo").select("id, statut").eq("utilisateur_id", profil.id).eq("statut", "NOUVELLE"),
    lireFils(4),
    s.from("annonces").select("*").order("created_at", { ascending: false }).limit(5),
  ]);
  const b = lignes(baux), p = lignes(paiements), enAttente = lignes(demandes).length;
  const actif = b.find((x) => x.statut === "ACTIF") ?? b[0];
  return (
    <>
      <EnTetePage titre={`Bonjour ${profil.prenom || nomDe(profil)}`} action={<><LienBouton href="/espace/logements">Voir les logements</LienBouton><LienBouton variante="secondaire" href="/espace/visites">Mes demandes de visite{enAttente ? ` (${enAttente})` : ""}</LienBouton></>} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Bloc titre="Mon logement" action={actif ? <LienBouton petit variante="secondaire" href="/espace/mon-bail">Mon bail</LienBouton> : undefined}>
            {actif ? (
              <div className="space-y-2 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg">{actif.biens?.titre}</h3>
                  <Statut code={actif.statut} libelles={STATUTS_CONTRAT} />
                </div>
                <p className="text-ardoise-fonce">{[actif.biens?.adresse, actif.biens?.zone, actif.biens?.ville].filter(Boolean).join(", ")}</p>
                <p className="text-xl font-semibold tabular-nums">{fcfa(actif.loyer_mensuel)} par mois</p>
                <p className="text-ardoise-fonce">Depuis le {formaterDate(actif.date_debut)}{actif.date_fin ? `, jusqu'au ${formaterDate(actif.date_fin)}` : ", sans date de fin"}.</p>
              </div>
            ) : (
              <Vide action={<LienBouton variante="secondaire" href="/espace/logements">Choisir un logement</LienBouton>}>
                Vous n&apos;avez pas encore de bail. Demandez la visite d&apos;un logement : l&apos;agence étudie votre dossier, puis prépare le bail.
              </Vide>
            )}
          </Bloc>
          <Bloc titre="Mes derniers loyers" action={p.length ? <LienBouton petit variante="secondaire" href="/espace/loyers">Tous mes loyers</LienBouton> : undefined}>
            <Tableau legende="Derniers loyers" lignes={p} vide="Aucun loyer enregistré pour le moment."
              colonnes={[
                { titre: "Reçu", cellule: (x) => x.numero },
                { titre: "Type", cellule: (x) => <>{NATURES_PAIEMENT[x.nature]}<span className="block text-sm text-ardoise-fonce">{x.baux?.biens?.titre}</span></> },
                { titre: "Date", cellule: (x) => formaterDate(x.date_paiement) },
                { titre: "État", cellule: (x) => <Statut code={x.statut} libelles={STATUTS_TRANSACTION} /> },
                { titre: "Montant", nombre: true, cellule: (x) => fcfa(x.montant) },
              ]} />
          </Bloc>
        </div>
        <div className="space-y-6">
          <Bloc titre="Messages" action={<Lien href="/espace/messages">Ouvrir la messagerie</Lien>}><ListeFils fils={fils.slice(0, 4)} /></Bloc>
          <Bloc titre="Annonces"><FilAnnonces annonces={lignes(annonces)} /></Bloc>
        </div>
      </div>
    </>
  );
}
