import { absent, acces, type Ctx } from "@/lib/api";
import { nomFichier } from "@/lib/format";
export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: x } = await a.s.from("documents").select("nom, chemin").eq("id", id).eq("verifie", true).maybeSingle();
  if (!x) return absent();
  const ext = x.chemin.split(".").pop()!, nom = nomFichier(x.nom.replace(/\.[a-z0-9]{2,5}$/i, ""));
  // Lien à usage immédiat : il expire au bout d'une minute.
  const { data } = await a.s.storage.from("documents").createSignedUrl(x.chemin, 60, { download: `${nom}.${ext}` });
  return data ? new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" } }) : absent();
}
