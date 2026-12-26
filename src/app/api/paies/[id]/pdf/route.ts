import { absent, acces, type Ctx } from "@/lib/api";
import { nomDe } from "@/lib/donnees";
import { fcfa, formaterDate } from "@/lib/format";
import { MODES_PAIEMENT } from "@/lib/libelles";
import { creerPdf, informations, reponsePdf } from "@/lib/pdf";
import { lireParametres } from "@/lib/supabase/public";
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: x } = await a.s.from("paies").select("*, employes(prenom, nom, specialite)").eq("id", id).maybeSingle();
  if (!x) return absent();
  const pdf = await creerPdf("Reçu de paie", await lireParametres(), (d) => {
    if (x.statut === "ANNULE") d.font("gras").fillColor("#9B2C1F").text(`PAIE ANNULÉE. Motif : ${x.motif}`).fillColor("#0F172A").moveDown();
    informations(d, [["Versé à", nomDe(x.employes)], ["Métier", x.employes?.specialite ?? ""], ["Mois travaillé", formaterDate(x.periode).replace(/^1(er)? /, "")], ["Montant", fcfa(x.montant)], ["Date du paiement", formaterDate(x.date_paiement)], ["Moyen de paiement", MODES_PAIEMENT[x.mode]], ...(x.reference ? [["Référence", x.reference] as [string, string]] : [])]);
    d.moveDown(2).text("Signature de l'employeur :").moveDown(3).text("Signature de la personne payée :");
  });
  return reponsePdf(pdf, `paie-${x.periode.slice(0, 7)}`);
}
