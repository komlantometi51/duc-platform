import { supabaseServeur } from "@/lib/supabase/serveur";
/** Photos de chantier : liens signés valables une heure, seulement pour les personnes autorisées. */
export async function PhotosPrivees({ chemins, titre }: { chemins: string[]; titre: string }) {
  const s = await supabaseServeur();
  const { data } = await s.storage.from("photos-chantier").createSignedUrls(chemins, 3600);
  return <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{(data ?? []).filter((x) => x.signedUrl).map((x, i) => <li key={x.path}><a href={x.signedUrl!} target="_blank" rel="noopener" className="block aspect-[4/3] bg-fond">
    {/* eslint-disable-next-line @next/next/no-img-element -- lien signé temporaire, photo déjà réduite */}
    <img src={x.signedUrl!} alt={`${titre}, photo ${i + 1}`} loading="lazy" className="size-full object-cover" /></a></li>)}</ul>;
}
