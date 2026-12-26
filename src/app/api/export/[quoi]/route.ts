import { csv } from "@/lib/csv";
import { nomDe } from "@/lib/donnees";
import * as L from "@/lib/libelles";
import { droits, profilActuel } from "@/lib/session";
import { supabaseServeur } from "@/lib/supabase/serveur";

/** Export d'un mois pour Excel. Les lignes sont celles que la personne a le droit de lire. */
export async function GET(r: Request, { params }: { params: Promise<{ quoi: string }> }) {
  const profil = await profilActuel();
  if (!profil?.actif) return new Response("Connectez-vous pour télécharger ce fichier.", { status: 401 });
  const { quoi } = await params, d = droits(profil), mois = new URL(r.url).searchParams.get("mois") ?? "";
  if (!(d.immo || d.secretaire) || (quoi !== "paiements" && !d.admin)) return new Response("Export réservé à la direction.", { status: 403 });
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(mois)) return new Response("Mois inconnu.", { status: 400 });
  const debut = `${mois}-01`, fin = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5)), 1)).toISOString().slice(0, 10), s = await supabaseServeur();
  let texte: string | null = null;
  if (quoi === "paiements") {
    const { data } = await s.from("paiements").select("*, clients(prenom, nom), baux(biens(titre)), ventes(biens(titre)), factures(numero), projets(nom)").gte("date_paiement", debut).lt("date_paiement", fin).order("date_paiement").limit(5000);
    if (data) texte = csv(["Reçu", "Date", "Client", "Type", "Concerne", "Mois payé", "Moyen", "Référence", "Montant FCFA", "Commission FCFA", "État", "Motif"], data.map((x) => [x.numero, x.date_paiement, nomDe(x.clients, ""), L.NATURES_PAIEMENT[x.nature], x.baux?.biens?.titre ?? x.ventes?.biens?.titre ?? x.factures?.numero ?? x.projets?.nom, x.periode?.slice(0, 7), L.MODES_PAIEMENT[x.mode], x.reference, x.montant, x.commission, L.STATUTS_TRANSACTION[x.statut], x.motif]));
  } else if (quoi === "paies") {
    const { data } = await s.from("paies").select("*, employes(prenom, nom, specialite), projets(nom)").gte("date_paiement", debut).lt("date_paiement", fin).order("date_paiement").limit(5000);
    if (data) texte = csv(["Date", "Personne", "Métier", "Mois travaillé", "Chantier", "Moyen", "Référence", "Montant FCFA", "État", "Motif"], data.map((x) => [x.date_paiement, nomDe(x.employes), x.employes?.specialite, x.periode.slice(0, 7), x.projets?.nom, L.MODES_PAIEMENT[x.mode], x.reference, x.montant, L.STATUTS_TRANSACTION[x.statut], x.motif]));
  } else if (quoi === "depenses") {
    const { data } = await s.from("depenses").select("*, projets(nom)").gte("date_depense", debut).lt("date_depense", fin).order("date_depense").limit(5000);
    if (data) texte = csv(["Date", "Chantier", "Dépense", "Catégorie", "Fournisseur", "Facture", "Montant FCFA", "État", "Motif"], data.map((x) => [x.date_depense, x.projets?.nom, x.libelle, x.categorie, x.fournisseur, x.reference_facture, x.montant, L.STATUTS_TRANSACTION[x.statut], x.motif]));
  } else if (quoi === "factures") {
    const { data } = await s.from("factures").select("*, projets(nom, clients(prenom, nom))").neq("statut", "BROUILLON").gte("date_emission", debut).lt("date_emission", fin).order("date_emission").limit(5000);
    if (data) texte = csv(["Numéro", "Type", "Date", "Échéance", "Client", "Chantier", "Objet", "Total HT", "TVA %", "Total TTC", "Payé", "État"], data.map((x) => [x.numero, L.TYPES_FACTURE[x.type], x.date_emission, x.date_echeance, nomDe(x.projets?.clients, ""), x.projets?.nom, x.objet, x.total_ht, x.tva_taux, x.total_ttc, x.montant_paye, L.STATUTS_FACTURE[x.statut]]));
  } else return new Response("Export inconnu.", { status: 404 });
  if (texte === null) return new Response("Export impossible pour le moment.", { status: 500 });
  return new Response(texte, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${quoi}-${mois}.csv"`, "Cache-Control": "private, no-store" } });
}
