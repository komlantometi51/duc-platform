import { supabaseNavigateur } from "@/lib/supabase/navigateur";
export const MIMES: Record<string, string> = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
export const ACCEPTES = Object.keys(MIMES).map((x) => `.${x}`).join(",");
export const extension = (f: File) => f.name.split(".").pop()?.toLowerCase() ?? "";
/** Vérifie le fichier avant l'envoi. Renvoie le problème, ou rien si tout va bien. */
export function refus(f: File | null | undefined) {
  if (!f?.size) return "Choisissez un fichier.";
  if (!MIMES[extension(f)]) return "Format non accepté. Choisissez un PDF, une image, un fichier Word (.docx) ou Excel (.xlsx).";
  if (f.size > 20 * 1024 * 1024) return "Le fichier dépasse 20 Mo.";
  return null;
}
/** Contrôle du contenu réel par le serveur. Un fichier trompeur est supprimé. */
export async function controler(id: string, sorte: "document" | "piece") {
  const { error } = await supabaseNavigateur().functions.invoke("verifier-fichier", { body: { id, sorte } });
  return error ? "Ce fichier n'est pas ce que son nom annonce, ou il est abîmé. Il a été refusé." : null;
}
