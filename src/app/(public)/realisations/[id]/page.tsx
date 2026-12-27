import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EnTetePage } from "@/components/ui/base";
import { lireVisites, Visites } from "@/components/visite/visites-de";
import { photoPublique, publique, supabasePublic } from "@/lib/supabase/public";

const UUID = /^[0-9a-f-]{36}$/i;
const lire = cache(async (id: string) => (UUID.test(id) ? publique(await supabasePublic().from("realisations").select("*").eq("id", id).eq("publie", true).maybeSingle()) : null));
/** Chaque fiche est préparée à sa première visite, puis gardée. */
export const generateStaticParams = () => [];
export const revalidate = 60;
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params; const r = await lire(id);
  return r ? { title: r.titre, description: r.description?.slice(0, 155), alternates: { canonical: `/realisations/${id}` }, openGraph: r.photos[0] ? { images: [photoPublique(r.photos[0])] } : undefined } : { title: "Page introuvable" };
}
export default async function Realisation({ params }: P) {
  const r = await lire((await params).id);
  if (!r) notFound();
  const visites = await lireVisites(supabasePublic(), "realisation_id", r.id);
  return (
    <article className="cadre py-10 lg:py-14">
      <EnTetePage titre={r.titre} texte={[r.categorie, r.lieu, r.annee].filter(Boolean).join(", ")} retour={{ href: "/realisations", label: "réalisations" }} />
      {r.description && <p className="mb-8 max-w-prose text-lg whitespace-pre-line">{r.description}</p>}
      <div className="grid gap-4 md:grid-cols-2">{r.photos.map((p, i) => <div key={p} className={`relative ${i === 0 ? "aspect-[16/9] md:col-span-2" : "aspect-[4/3]"}`}><Image src={photoPublique(p)} alt={`${r.titre}, photo ${i + 1}`} fill preload={i === 0} sizes={i === 0 ? "76rem" : "(min-width: 768px) 38rem, 100vw"} className="object-cover" /></div>)}</div>
      {visites.length > 0 && <div className="mt-10"><Visites visites={visites} photo={r.photos[0] && photoPublique(r.photos[0])} /></div>}
    </article>
  );
}
