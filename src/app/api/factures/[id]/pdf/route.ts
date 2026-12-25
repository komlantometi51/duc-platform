import { absent, acces, type Ctx } from "@/lib/api";
import { reponsePdf } from "@/lib/pdf";
import { pdfFacture, SELECTION_FACTURE } from "@/lib/pdf-metier";
import { lireParametres } from "@/lib/supabase/public";
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: f } = await a.s.from("factures").select(SELECTION_FACTURE).eq("id", id).maybeSingle();
  return f ? reponsePdf(await pdfFacture(f, await lireParametres()), f.numero ?? "brouillon") : absent();
}
