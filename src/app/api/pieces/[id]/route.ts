import { absent, acces, type Ctx } from "@/lib/api";
import { nomFichier } from "@/lib/format";
/** Pièce jointe d'une conversation : lien signé d'une minute, seulement pour ses participants. */
export async function GET(r: Request, { params }: Ctx) {
  const { id } = await params, a = await acces(id);
  if (a.refus) return a.refus;
  const { data: x } = await a.s.from("pieces_jointes").select("nom, chemin, mime").eq("id", id).eq("verifie", true).maybeSingle();
  if (!x) return absent();
  const voir = new URL(r.url).searchParams.has("voir") && x.mime.startsWith("image/");
  const { data } = await a.s.storage.from("messages").createSignedUrl(x.chemin, 60, voir ? undefined : { download: `${nomFichier(x.nom.replace(/\.[a-z0-9]{2,5}$/i, ""))}.${x.chemin.split(".").pop()}` });
  return data ? new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "private, no-store" } }) : absent();
}
