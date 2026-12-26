import type { Metadata } from "next";
import { Itineraire } from "@/components/espace/morceaux";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { Bloc, EnTetePage, LienBouton, Statut, Tableau, Vide } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { aujourdhui, fcfa, formaterDate } from "@/lib/format";
import { DISPONIBILITES, STATUTS_TRANSACTION } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";
export const metadata: Metadata = { title: "Mon travail" };
export default async function MonTravail() {
  const { profil } = await avoir("employe"), s = await supabaseServeur();
  const [{ data: moi }, affectations, paies] = await Promise.all([s.from("employes").select("*").eq("profil_id", profil.id).maybeSingle(), s.from("affectations").select("*").order("date_debut", { ascending: false }), s.from("paies").select("*").order("periode", { ascending: false }).limit(60)]);
  if (!moi) return <><EnTetePage titre="Mon travail" /><Bloc><Vide>Votre compte n&apos;est pas encore relié à votre fiche. Demandez à l&apos;administrateur de le faire.</Vide></Bloc></>;
  const jour = aujourdhui(), l = lignes(affectations), ouvertes = l.filter((a) => !a.date_fin || a.date_fin >= jour), places = ouvertes.filter((a) => a.projet_latitude !== null && a.projet_longitude !== null);
  return <><EnTetePage titre="Mon travail" texte={<span className="flex items-center gap-3">{moi.specialite}<Statut code={moi.disponibilite} libelles={DISPONIBILITES} /></span>} /><div className="space-y-6">
    <Bloc titre="Mes chantiers"><Tableau legende="Mes affectations" lignes={l} vide="Aucune affectation pour le moment." colonnes={[{ titre: "Chantier", cellule: (a) => a.projet_nom }, { titre: "Lieu", cellule: (a) => a.projet_lieu || "Non renseigné" }, { titre: "Fonction", cellule: (a) => a.fonction }, { titre: "Début", cellule: (a) => formaterDate(a.date_debut) }, { titre: "Fin", cellule: (a) => formaterDate(a.date_fin, "Sans date de fin") }]} actions={(a) => (!a.date_fin || a.date_fin >= jour) && <><Itineraire latitude={a.projet_latitude} longitude={a.projet_longitude} lieu={a.projet_lieu} nom={a.projet_nom} /><LienBouton petit variante="secondaire" href={`/espace/messages?chantier=${a.projet_id}`}>Groupe du chantier</LienBouton></>} /></Bloc>
    {places.length > 0 && <CarteLieux className="h-72" label="Carte de mes chantiers" points={places.map((a) => ({ id: a.id, latitude: a.projet_latitude!, longitude: a.projet_longitude!, titre: a.projet_nom, detail: a.fonction }))} />}
    <Bloc titre="Mes paies"><Tableau legende="Mes paies" lignes={lignes(paies)} vide="Aucune paie enregistrée." colonnes={[{ titre: "Mois", cellule: (p) => formaterDate(p.periode).replace(/^1 /, "") }, { titre: "Payée le", cellule: (p) => formaterDate(p.date_paiement) }, { titre: "État", cellule: (p) => <Statut code={p.statut} libelles={STATUTS_TRANSACTION} /> }, { titre: "Montant", nombre: true, cellule: (p) => fcfa(p.montant) }]} actions={(p) => <LienBouton petit variante="secondaire" href={`/api/paies/${p.id}/pdf`} prefetch={false}>Reçu PDF</LienBouton>} /></Bloc></div></>;
}
