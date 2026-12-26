import type { Metadata } from "next";
import { DemandesMateriaux, StockDuChantier } from "@/components/chantier/stock";
import { champsDemandeMateriaux } from "@/components/espace/champs";
import { Itineraire } from "@/components/espace/morceaux";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { Bloc, EnTetePage, Jauge, LienBouton, Statut, Tableau, Vide } from "@/components/ui/base";
import { BoutonFormulaire } from "@/components/ui/formulaire";
import { lignes } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { DISPONIBILITES, STATUTS_PROJET, STATUTS_RAPPORT, STATUTS_TRANSACTION } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Mon chantier" };
export default async function MonChantier() {
  const { profil, d } = await avoir("employe", "chef"), s = await supabaseServeur();
  const [chantiers, { data: moi }] = await Promise.all([s.rpc("mes_chantiers").then(lignes), s.from("employes").select("*").eq("profil_id", profil.id).maybeSingle()]), ids = chantiers.map((c) => c.id);
  const [stock, demandes, affectations, paies] = await Promise.all([
    ids.length ? s.from("stock_chantier").select("*").in("projet_id", ids).order("nom").then(lignes) : [], ids.length ? s.from("demandes_materiaux").select("*").in("projet_id", ids).order("created_at", { ascending: false }).limit(100).then(lignes) : [],
    moi ? s.from("affectations").select("*").eq("employe_id", moi.id).order("date_debut", { ascending: false }).then(lignes) : [], moi ? s.from("paies").select("*").eq("employe_id", moi.id).order("periode", { ascending: false }).limit(60).then(lignes) : [],
  ]);
  const places = chantiers.filter((c) => c.latitude !== null && c.longitude !== null);
  return <>
    <EnTetePage titre={chantiers.length > 1 ? "Mes chantiers" : "Mon chantier"} texte={moi && <span className="flex items-center gap-3">{moi.specialite}<Statut code={moi.disponibilite} libelles={DISPONIBILITES} /></span>} />
    <div className="space-y-6">
      {!chantiers.length && <Bloc><Vide>{!moi && d.employe ? "Votre compte n'est pas encore relié à votre fiche. Demandez à l'administrateur de le faire." : "Vous n'êtes affecté à aucun chantier en ce moment. Vous serez prévenu ici dès qu'il y en aura un."}</Vide></Bloc>}
      {chantiers.map((c) => <section key={c.id} aria-labelledby={`c-${c.id}`} className="space-y-4">
        <div className="border border-l-4 border-trait border-l-or bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><h2 id={`c-${c.id}`} className="text-2xl">{c.nom}</h2><Statut code={c.statut} libelles={STATUTS_PROJET} /></div>
          <p className="mt-1">{c.localisation || "Lieu non renseigné"}</p><p className="text-ardoise-fonce">Chef de chantier : {c.chef ?? "à désigner"}. Rapport du soir : {c.redige ? "vous" : (c.responsable ?? "à désigner")}.</p>
          <div className="mt-3 flex items-center gap-3"><Jauge valeur={c.avancement} label={`Avancement de ${c.nom}`} /><span className="shrink-0 tabular-nums">{c.avancement} %</span></div>
          <div className="mt-4 flex flex-wrap gap-2">
            {c.redige && (c.rapport === "VALIDE" || c.rapport === "ENVOYE" ? <Statut code="VALIDE" libelles={{ VALIDE: "Rapport d'aujourd'hui validé" }} /> : <LienBouton prefetch={false} href={`/espace/rapport-du-soir/${c.id}`}>{c.rapport ? `Rapport du soir : ${STATUTS_RAPPORT[c.rapport].toLowerCase()}` : "Faire le rapport du soir"}</LienBouton>)}
            {c.correction && <LienBouton variante="or" href="/espace/rapport-du-soir">Un rapport est à corriger</LienBouton>}
            <Itineraire petit={false} latitude={c.latitude} longitude={c.longitude} lieu={c.localisation} nom={c.nom} />
            <BoutonFormulaire variante="secondaire" ressource="demandes_materiaux" fixes={{ projet_id: c.id, genre: "MANQUE" }} champs={champsDemandeMateriaux} titre="Signaler ce qui manque" bouton="Envoyer">Il manque quelque chose</BoutonFormulaire>
            <BoutonFormulaire variante="secondaire" ressource="demandes_materiaux" fixes={{ projet_id: c.id, genre: "DEMANDE" }} champs={champsDemandeMateriaux} titre="Demander des matériaux" bouton="Envoyer la demande">Demander des matériaux</BoutonFormulaire>
            <LienBouton variante="secondaire" prefetch={false} href={`/espace/messages?chantier=${c.id}`}>Groupe du chantier</LienBouton>
            {d.chef && <LienBouton variante="secondaire" href={`/espace/chantiers/${c.id}`}>Dossier complet</LienBouton>}
          </div>
        </div>
        <div className="grid items-start gap-4 xl:grid-cols-2"><StockDuChantier projet={c.id} stock={stock.filter((x) => x.projet_id === c.id)} /><DemandesMateriaux moi={profil.id} demandes={demandes.filter((x) => x.projet_id === c.id).slice(0, 15)} /></div>
      </section>)}
      {places.length > 0 && <CarteLieux className="h-72" label="Carte de mes chantiers" points={places.map((c) => ({ id: c.id, latitude: c.latitude!, longitude: c.longitude!, titre: c.nom, detail: c.localisation }))} />}
      {moi && <Bloc titre="Mes affectations"><Tableau legende="Mes affectations" lignes={affectations} vide="Aucune affectation pour le moment." colonnes={[{ titre: "Chantier", cellule: (a) => a.projet_nom }, { titre: "Lieu", cellule: (a) => a.projet_lieu || "Non renseigné" }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Début", cellule: (a) => formaterDate(a.date_debut) }, { titre: "Fin", cellule: (a) => formaterDate(a.date_fin, "Sans date de fin") }]} /></Bloc>}
      {moi && <Bloc titre="Mes paies"><Tableau legende="Mes paies" lignes={paies} vide="Aucune paie enregistrée." colonnes={[{ titre: "Mois", cellule: (p) => formaterDate(p.periode).replace(/^1 /, "") }, { titre: "Payée le", cellule: (p) => formaterDate(p.date_paiement) }, { titre: "État", cellule: (p) => <Statut code={p.statut} libelles={STATUTS_TRANSACTION} /> }, { titre: "Montant", nombre: true, cellule: (p) => fcfa(p.montant) }]} actions={(p) => <LienBouton petit variante="secondaire" href={`/api/paies/${p.id}/pdf`} prefetch={false}>Reçu PDF</LienBouton>} /></Bloc>}
    </div></>;
}
