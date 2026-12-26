import { absent, acces, type Ctx } from "@/lib/api";
import { reponsePdf } from "@/lib/pdf";
import { pdfRapportSoir } from "@/lib/pdf-metier";
import { lireParametres } from "@/lib/supabase/public";
/** Version interne, avec la note du bureau. Un client n'y a pas accès : la base ne lui renvoie rien. */
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: r } = await a.s.from("rapports_soir").select("*, releves_stock(*, stock_chantier(nom, unite))").eq("id", id).maybeSingle();
  if (!r) return absent();
  // Un ouvrier responsable du rapport ne lit pas la fiche du chantier, seulement son nom.
  const { data: p } = await a.s.from("projets").select("nom, reference, localisation").eq("id", r.projet_id).maybeSingle();
  const projet = p ?? (await a.s.rpc("mes_chantiers")).data?.find((x) => x.id === r.projet_id) ?? { nom: "Chantier", reference: null, localisation: "" };
  return reponsePdf(await pdfRapportSoir(a.s, r, projet, await lireParametres()), `rapport-soir-${projet.reference ?? "chantier"}-${r.jour}`);
}
