import { absent, acces, type Ctx } from "@/lib/api";
import { reponsePdf } from "@/lib/pdf";
import { pdfRapportClient } from "@/lib/pdf-metier";
import { lireParametres } from "@/lib/supabase/public";
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: r } = await a.s.from("rapports_client").select("*, projets(nom, reference, localisation)").eq("id", id).maybeSingle();
  if (!r?.projets) return absent();
  return reponsePdf(await pdfRapportClient(a.s, r, r.projets, await lireParametres()), `rapport-${r.projets.reference}-${r.jour}`);
}
