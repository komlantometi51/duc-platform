import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import { LOGO } from "@/components/logo-traces";
import { A_COMPLETER } from "@/lib/format";
import type { Parametres } from "@/lib/supabase/public";

const police = (n: string) => readFileSync(join(process.cwd(), "src/assets/polices", n));
let polices: { normal: Buffer; gras: Buffer } | undefined;
/** Remplace les espaces fines, absentes de la police, par des espaces insécables. */
export const propre = (s: unknown) => String(s ?? "").replace(/[\u202f\u2009]/g, "\u00a0").replace(/\r/g, "");
export type Pdf = InstanceType<typeof PDFDocument>;
const M = 50, L = 595 - 2 * M;

/** Crée un PDF A4 avec l'en-tête et le pied de page de l'entreprise. */
export async function creerPdf(titre: string, p: Partial<Parametres>, contenu: (d: Pdf) => void | Promise<void>): Promise<Buffer> {
  polices ??= { normal: police("Archivo-Regular.ttf"), gras: police("Archivo-Bold.ttf") };
  const d = new PDFDocument({ size: "A4", margins: { top: M, left: M, right: M, bottom: 80 }, bufferPages: true, lang: "fr-FR", info: { Title: propre(titre), Author: "DUC Ingénierie" }, font: polices.normal as unknown as string });
  const morceaux: Buffer[] = [];
  const fini = new Promise<Buffer>((ok, ko) => { d.on("data", (b: Buffer) => morceaux.push(b)); d.on("end", () => ok(Buffer.concat(morceaux))); d.on("error", ko); });
  d.registerFont("normal", polices.normal); d.registerFont("gras", polices.gras);
  const e = 130 / LOGO.largeur;
  d.save().translate(M, 36).scale(e);
  for (const [trace, couleur] of [[LOGO.toit, "#D6B36A"], [LOGO.duc, "#0F172A"], [LOGO.point, "#D6B36A"], [LOGO.ingenierie, "#536574"]]) d.path(trace).fill(couleur);
  d.restore();
  d.font("normal").fontSize(9).fillColor("#3F4E5A").text(propre([p.raison_sociale || "DUC Ingénierie", p.adresse || `Adresse : ${A_COMPLETER}`, p.telephone || `Téléphone : ${A_COMPLETER}`, p.email || `E-mail : ${A_COMPLETER}`].join("\n")), 330, 42, { width: 215, align: "right" });
  d.fillColor("#0F172A").font("gras").fontSize(19).text(propre(titre), M, 125, { width: L });
  d.moveDown(0.5).font("normal").fontSize(10.5);
  await contenu(d);
  const { start, count } = d.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    d.switchToPage(i); d.page.margins.bottom = 0;
    d.font("normal").fontSize(8).fillColor("#3F4E5A").text(propre([p.forme_juridique, `RCCM : ${p.rccm || A_COMPLETER}`, `NIF : ${p.nif || A_COMPLETER}`].filter(Boolean).join("   ")), M, 795, { width: L - 80, lineBreak: false });
    d.text(`Page ${i + 1} sur ${count}`, M + L - 80, 795, { width: 80, align: "right", lineBreak: false });
  }
  d.end();
  return fini;
}
export function informations(d: Pdf, lignes: [string, string][]) {
  for (const [t, v] of lignes) { const y = d.y; d.font("normal").fillColor("#3F4E5A").text(propre(t), M, y, { width: 130 }); const bas = d.y; d.fillColor("#0F172A").font("gras").text(propre(v), M + 135, y, { width: L - 135 }); d.y = Math.max(bas, d.y) + 3; }
  d.font("normal").moveDown(0.8); d.x = M;
}
export function tableau(d: Pdf, colonnes: { titre: string; largeur: number; droite?: boolean }[], lignes: string[][]) {
  const tracer = (cellules: string[], gras: boolean, fond?: string) => {
    d.font(gras ? "gras" : "normal").fontSize(9.5);
    const h = Math.max(...cellules.map((c, i) => d.heightOfString(propre(c), { width: colonnes[i].largeur - 12 }))) + 10;
    if (d.y + h > 750) { d.addPage(); }
    const y = d.y; let x = M;
    if (fond) d.rect(M, y, L, h).fill(fond);
    d.fillColor(fond ? "#FFFFFF" : "#0F172A");
    cellules.forEach((c, i) => { d.text(propre(c), x + 6, y + 5, { width: colonnes[i].largeur - 12, align: colonnes[i].droite ? "right" : "left" }); x += colonnes[i].largeur; });
    if (!fond) d.moveTo(M, y + h).lineTo(M + L, y + h).lineWidth(0.5).strokeColor("#CBD3D9").stroke();
    d.y = y + h; d.x = M;
  };
  tracer(colonnes.map((c) => c.titre), true, "#0F172A");
  lignes.forEach((l) => tracer(l, false));
  d.moveDown(0.8);
}
export const reponsePdf = (b: Buffer, nom: string) => new Response(new Uint8Array(b), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${nom}.pdf"`, "Cache-Control": "private, no-store" } });
export const LARGEUR = L, MARGE = M;
