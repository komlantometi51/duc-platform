import type { Metadata } from "next";
import { EffacerTest, PreparerTransfert } from "@/components/compte/remise";
import { Bloc, EnTetePage, LienBouton, Tableau } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { formaterDate, formaterHeure } from "@/lib/format";
import { avoir, sessionActuelle } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Remise du site" };
const NOMS: Record<string, string> = { projets: "Chantiers", rapports_soir: "Rapports du soir", employes: "Fiches du personnel", clients: "Fiches clients", biens: "Biens", baux: "Baux", ventes: "Ventes", paiements: "Paiements", paies: "Paies", depenses: "Dépenses", factures: "Devis et factures", documents: "Documents", messages: "Messages", annonces: "Annonces", taches: "Tâches", stock: "Matériaux du dépôt", machines: "Machines", contacts: "Messages du site", demandes_immo: "Demandes sur les biens", realisations: "Réalisations publiées", visites: "Visites virtuelles", comptes: "Comptes, sans le vôtre" };
const ETATS = { EN_ATTENTE: "En attente", TERMINE: "Terminé", ANNULE: "Annulé" } as const;
/** Avant de remettre le site au propriétaire : effacer les essais, puis transmettre le compte administrateur. */
export default async function Remise() {
  await avoir("admin");
  const s = await supabaseServeur(), session = await sessionActuelle();
  const [inventaire, transferts, { data: p }] = await Promise.all([s.rpc("inventaire"), s.from("transferts_admin").select("*").order("created_at", { ascending: false }).limit(20), s.from("parametres").select("mise_en_service").maybeSingle()]);
  if (inventaire.error) throw new Error(inventaire.error.message);
  const nombres = Object.entries(inventaire.data as Record<string, number>).filter(([, n]) => n > 0), l = lignes(transferts), enCours = l.find((t) => t.statut === "EN_ATTENTE"), code = <LienBouton href="/double-authentification?suite=/admin/remise">Saisir mon code</LienBouton>;
  return <><EnTetePage titre="Remise du site" texte="Deux étapes pour remettre la plateforme à son propriétaire. Chacune demande votre code et reste inscrite dans le journal." />
    <div className="space-y-6">
      {!session?.codeRecent && <div className="flex flex-wrap items-center gap-4 border-l-4 border-or bg-white px-4 py-3"><p>Pour débloquer cette page pendant quelques minutes, saisissez à nouveau le code de votre téléphone.</p>{code}</div>}
      <Bloc titre="1. Effacer les données de test">
        <div className="space-y-4 p-5">
          {p?.mise_en_service ? <p>Le site est en service depuis le {formaterDate(p.mise_en_service)}. Cet effacement général n&apos;est plus possible, pour protéger les vraies données.</p> : <>
            <p className="max-w-prose">Voici ce que contient la plateforme. Si ce sont seulement des essais, vous pouvez tout effacer avant la remise. L&apos;effacement est définitif : téléchargez d&apos;abord ce que vous voulez garder.</p>
            {nombres.length ? <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">{nombres.map(([k, n]) => <div key={k} className="flex justify-between gap-3 border-b border-trait py-1"><dt>{NOMS[k] ?? k}</dt><dd className="font-semibold tabular-nums">{n}</dd></div>)}</dl> : <p>Il n&apos;y a aucune donnée à effacer.</p>}
            <p className="max-w-prose text-ardoise-fonce">Votre compte, les paramètres de l&apos;entreprise et le journal sont toujours gardés.</p>
            {nombres.length > 0 && session?.codeRecent && <EffacerTest />}</>}
        </div>
      </Bloc>
      <Bloc titre="2. Transférer l'administration">
        <div className="space-y-4 p-5">
          <ol className="max-w-prose list-decimal space-y-1 pl-5"><li>Vous écrivez l&apos;adresse e-mail du propriétaire.</li><li>Vous lui envoyez le lien par e-mail, à cette adresse seulement.</li><li>Il ouvre le lien, choisit son mot de passe et relie son téléphone.</li><li>Il clique sur « Devenir administrateur ». Votre accès s&apos;arrête à cet instant.</li></ol>
          <p className="max-w-prose text-ardoise-fonce">Toutes les données restent. Tant qu&apos;il n&apos;a pas accepté, vous restez administrateur et vous pouvez annuler.</p>
          {enCours && <p className="border-l-4 border-or bg-ivoire px-4 py-3">En attente de <strong className="break-all">{enCours.vers_email}</strong>, jusqu&apos;au {formaterHeure(enCours.expire_le)}.</p>}
          <PreparerTransfert pret={!!session?.codeRecent} enCours={enCours?.vers_email ?? null} />
        </div>
        {l.length > 0 && <Tableau legende="Transferts" lignes={l} vide="" colonnes={[{ titre: "Vers", cellule: (t) => <span className="break-all">{t.vers_email}</span> }, { titre: "Préparé par", cellule: (t) => t.de_nom }, { titre: "Le", cellule: (t) => formaterHeure(t.created_at) }, { titre: "État", cellule: (t) => t.statut === "EN_ATTENTE" && new Date(t.expire_le) < new Date() ? "Expiré" : ETATS[t.statut] }]} />}
      </Bloc>
    </div></>;
}
