import { absent, acces, type Ctx } from "@/lib/api";
import { nomDe } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { MODES_PAIEMENT, NATURES_PAIEMENT } from "@/lib/libelles";
import { creerPdf, informations, reponsePdf } from "@/lib/pdf";
import { lireParametres } from "@/lib/supabase/public";
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: x } = await a.s.from("paiements").select("*, clients(prenom, nom), baux(biens(titre)), ventes(biens(titre)), projets(nom), factures(numero)").eq("id", id).maybeSingle();
  if (!x) return absent();
  const objet = x.baux?.biens?.titre ?? x.ventes?.biens?.titre ?? x.factures?.numero ?? x.projets?.nom;
  const pdf = await creerPdf(`Reçu ${x.numero}`, await lireParametres(), (d) => {
    if (x.statut === "ANNULE") d.font("gras").fillColor("#9B2C1F").text(`REÇU ANNULÉ. Motif : ${x.motif}`).fillColor("#0F172A").moveDown();
    informations(d, [["Reçu de", nomDe(x.clients)], ["Montant", fcfa(x.montant)], ["Pour", [NATURES_PAIEMENT[x.nature], objet].filter(Boolean).join(", ")], ...(x.periode ? [["Mois payé", formaterDate(x.periode).replace(/^1(er)? /, "")] as [string, string]] : []), ["Date du paiement", formaterDate(x.date_paiement)], ["Moyen de paiement", MODES_PAIEMENT[x.mode]], ...(x.reference ? [["Référence", x.reference] as [string, string]] : []), ...(x.libelle ? [["Note", x.libelle] as [string, string]] : [])]);
    d.moveDown(2).text("Signature et cachet :");
  });
  return reponsePdf(pdf, x.numero ?? "recu");
}
