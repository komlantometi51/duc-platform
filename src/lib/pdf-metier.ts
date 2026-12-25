import "server-only";
import sharp from "sharp";
import type { Database } from "@/lib/base.types";
import { nomDe } from "@/lib/donnees";
import { A_COMPLETER, fcfa, formaterDate, formaterNombre } from "@/lib/format";
import { creerPdf, informations, LARGEUR, MARGE, propre, tableau } from "@/lib/pdf";
import type { Parametres } from "@/lib/supabase/public";
import type { supabaseServeur } from "@/lib/supabase/serveur";

type T = Database["public"]["Tables"];
type Client = Awaited<ReturnType<typeof supabaseServeur>>;
export async function pdfRapport(s: Client, r: T["rapports"]["Row"], projet: { nom: string; reference: string | null; localisation: string }, p: Partial<Parametres>) {
  const images: Buffer[] = [];
  for (const chemin of r.photos) {
    const { data } = await s.storage.from("photos-chantier").download(chemin);
    if (data) images.push(await sharp(Buffer.from(await data.arrayBuffer())).resize(1000, 750, { fit: "cover" }).jpeg({ quality: 78 }).toBuffer());
  }
  return creerPdf("Rapport de visite de chantier", p, (d) => {
    informations(d, [["Chantier", `${projet.nom} (${projet.reference})`], ["Lieu", projet.localisation || "Non renseigné"], ["Date de la visite", formaterDate(r.date_visite)], ["Rédigé par", r.auteur_nom]]);
    d.fontSize(10.5).text(propre(r.contenu), { width: LARGEUR, lineGap: 2 }).moveDown();
    const l = (LARGEUR - 12) / 2, h = l * 0.75;
    images.forEach((im, i) => {
      if (i % 2 === 0 && d.y + h > 750) d.addPage();
      const y = d.y; d.image(im, MARGE + (i % 2) * (l + 12), y, { width: l, height: h });
      d.y = i % 2 === 1 || i === images.length - 1 ? y + h + 12 : y;
    });
  });
}
type FactureComplete = T["factures"]["Row"] & { projets: { nom: string; reference: string | null; clients: { prenom: string; nom: string; adresse: string | null } | null } | null; lignes_facture: T["lignes_facture"]["Row"][] };
export const SELECTION_FACTURE = "*, projets(nom, reference, clients(prenom, nom, adresse)), lignes_facture(*)";
export function pdfFacture(f: FactureComplete, p: Partial<Parametres>) {
  const devis = f.type === "DEVIS";
  return creerPdf(`${devis ? "Devis" : "Facture"} ${f.numero ?? "(brouillon)"}`, p, (d) => {
    if (f.statut === "ANNULE") d.font("gras").fillColor("#9B2C1F").text("DOCUMENT ANNULÉ").fillColor("#0F172A").moveDown(0.5);
    informations(d, [["Client", nomDe(f.projets?.clients, "Sans client")], ...(f.projets?.clients?.adresse ? [["Adresse", f.projets.clients.adresse] as [string, string]] : []), ["Chantier", `${f.projets?.nom} (${f.projets?.reference})`], ["Objet", f.objet], ["Date", formaterDate(f.date_emission)], [devis ? "Valable jusqu'au" : "À payer avant le", formaterDate(f.date_echeance)]]);
    tableau(d, [{ titre: "Désignation", largeur: 235 }, { titre: "Quantité", largeur: 60, droite: true }, { titre: "Prix unitaire", largeur: 95, droite: true }, { titre: "Montant", largeur: 105, droite: true }],
      f.lignes_facture.sort((a, b) => a.ordre - b.ordre).map((l) => [l.designation, formaterNombre(l.quantite), fcfa(l.prix_unitaire), fcfa(Number(l.quantite) * Number(l.prix_unitaire))]));
    if (d.y > 640) d.addPage();
    const total = (t: string, v: string, gras = false) => { const y = d.y; d.font(gras ? "gras" : "normal").fontSize(gras ? 13 : 10.5).fillColor("#0F172A").text(propre(t), 300, y, { width: 110 }).text(propre(v), 400, y, { width: 145, align: "right" }); d.y = y + (gras ? 22 : 17); d.x = MARGE; };
    total("Total HT", fcfa(f.total_ht)); total(`TVA ${formaterNombre(f.tva_taux)} %`, fcfa(Number(f.total_ttc) - Number(f.total_ht))); total("Total TTC", fcfa(f.total_ttc), true);
    if (!devis && Number(f.montant_paye) > 0) { total("Déjà payé", fcfa(f.montant_paye)); total("Reste à payer", fcfa(Number(f.total_ttc) - Number(f.montant_paye))); }
    d.moveDown().fontSize(10).font("normal");
    if (f.notes) d.text(propre(f.notes), MARGE, d.y, { width: LARGEUR }).moveDown();
    if (!devis) d.text(propre(`Paiement : ${p.coordonnees_bancaires || A_COMPLETER}`), MARGE, d.y, { width: LARGEUR });
    else d.text("Bon pour accord, date et signature :", MARGE, d.y + 10, { width: LARGEUR });
  });
}
