import type { SupabaseClient } from "@supabase/supabase-js";
import { Visionneuse, type VisitePrete } from "@/components/visite/visionneuse";
import type { Database } from "@/lib/base.types";
import type { SceneVisite } from "@/lib/visite/glb";

/** Visites publiées d'un bien, d'un chantier ou d'une réalisation. Les fichiers passent par des liens valables une heure. */
export async function lireVisites(s: SupabaseClient<Database>, colonne: "bien_id" | "projet_id" | "realisation_id", id: string): Promise<VisitePrete[]> {
  const { data } = await s.from("visites").select("id, titre, genre, reel, scenes").eq(colonne, id).eq("publie", true).order("created_at"); if (!data?.length) return [];
  const chemins = data.flatMap((v) => (v.scenes as SceneVisite[]).map((x) => x.chemin)), liens = new Map(((await s.storage.from("visites").createSignedUrls(chemins, 3600)).data ?? []).map((x) => [x.path, x.signedUrl]));
  return data.map((v) => ({ id: v.id, titre: v.titre, genre: v.genre, reel: v.reel, scenes: (v.scenes as SceneVisite[]).flatMap((x) => { const url = liens.get(x.chemin); return url ? [{ url, titre: x.titre }] : []; }) })).filter((v) => v.scenes.length);
}
export function Visites({ visites, photo, titre = "Visite virtuelle" }: { visites: VisitePrete[]; photo?: string; titre?: string }) {
  if (!visites.length) return null;
  return <section id="visite" className="scroll-mt-24"><h2 className="mb-3 text-2xl">{titre}</h2><div className="space-y-6">{visites.map((v) => <Visionneuse key={v.id} visite={v} photo={photo} />)}</div></section>;
}
