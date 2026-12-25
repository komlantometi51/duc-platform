import JSZip from "jszip";
import { absent, acces, type Ctx } from "@/lib/api";
import { nomDe } from "@/lib/donnees";
import { nomFichier } from "@/lib/format";
import * as L from "@/lib/libelles";
import { pdfFacture, pdfRapport, SELECTION_FACTURE } from "@/lib/pdf-metier";
import { lireParametres } from "@/lib/supabase/public";

export const maxDuration = 120;
const MAX = 150 * 1024 * 1024;
/** Évite qu'une cellule commençant par = + - @ soit exécutée comme une formule par Excel. */
const cellule = (v: unknown) => { const t = String(v ?? ""); return `"${(/^[=+\-@\t]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
const csv = (titres: string[], lignes: unknown[][]) => `\ufeff${[titres, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n")}`;

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const s = a.s, { data: p } = await s.from("projets").select("*, clients(prenom, nom)").eq("id", id).maybeSingle();
  if (!p) return absent();
  const [jalons, depenses, materiaux, rapports, factures, documents, parametres] = await Promise.all([
    s.from("jalons").select("*").eq("projet_id", id).order("ordre"), s.from("depenses").select("*").eq("projet_id", id).order("date_depense"), s.from("materiaux").select("*").eq("projet_id", id),
    s.from("rapports").select("*").eq("projet_id", id).order("date_visite").limit(60), s.from("factures").select(SELECTION_FACTURE).eq("projet_id", id).neq("statut", "BROUILLON"), s.from("documents").select("*").eq("projet_id", id).eq("verifie", true), lireParametres(),
  ]);
  const zip = new JSZip(), oublies: string[] = [];
  zip.file("etapes.csv", csv(["Étape", "Date prévue", "État"], (jalons.data ?? []).map((x) => [x.nom, x.date_prevue, L.STATUTS_JALON[x.statut]])));
  zip.file("depenses.csv", csv(["Dépense", "Catégorie", "Fournisseur", "Facture", "Date", "Montant FCFA", "État", "Motif"], (depenses.data ?? []).map((x) => [x.libelle, x.categorie, x.fournisseur, x.reference_facture, x.date_depense, x.montant, L.STATUTS_TRANSACTION[x.statut], x.motif])));
  zip.file("materiaux.csv", csv(["Matériau", "Quantité", "Unité", "État", "Reçu"], (materiaux.data ?? []).map((x) => [x.nom, x.quantite, x.unite, L.STATUTS_MATERIAU[x.statut], x.reference_recu])));
  for (const r of rapports.data ?? []) zip.file(`rapports/rapport-${r.date_visite}-${r.id.slice(0, 4)}.pdf`, await pdfRapport(s, r, p, parametres));
  for (const f of factures.data ?? []) zip.file(`devis-et-factures/${f.numero}.pdf`, await pdfFacture(f, parametres));
  let total = 0;
  for (const x of documents.data ?? []) {
    if (total + Number(x.taille) > MAX) { oublies.push(`${x.nom} (dossier trop volumineux)`); continue; }
    const { data } = await s.storage.from("documents").download(x.chemin);
    if (!data) { oublies.push(`${x.nom} (lecture impossible)`); continue; }
    total += data.size;
    zip.file(`documents/${L.TYPES_DOCUMENT[x.type]}/${nomFichier(x.nom.replace(/\.[a-z0-9]{2,5}$/i, ""))}-${x.id.slice(0, 4)}.${x.chemin.split(".").pop()}`, await data.arrayBuffer());
  }
  zip.file("lisez-moi.txt", [`Chantier : ${p.nom} (${p.reference})`, `Client : ${nomDe(p.clients, "Sans client")}`, `Lieu : ${p.localisation}`, `Statut : ${L.STATUTS_PROJET[p.statut]}, avancement ${p.avancement} %`, `Budget : ${p.budget_total} FCFA, dépensé ${p.budget_depense} FCFA`, `Export du ${new Date().toISOString().slice(0, 10)}`, ...(oublies.length ? ["", "Documents absents de ce dossier :", ...oublies] : [])].join("\r\n"));
  const flux = zip.generateInternalStream({ type: "uint8array", streamFiles: true, compression: "DEFLATE" });
  const corps = new ReadableStream<Uint8Array>({ start(c) { flux.on("data", (b) => c.enqueue(b)).on("end", () => c.close()).on("error", (e) => c.error(e)).resume(); }, cancel() { flux.pause(); } });
  return new Response(corps, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${nomFichier(`${p.reference}-${p.nom}`)}.zip"`, "Cache-Control": "private, no-store" } });
}
