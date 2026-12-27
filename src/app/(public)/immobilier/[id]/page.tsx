import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { lieuBien, prixBien } from "@/components/public/carte-bien";
import { DemandeBien } from "@/components/public/demande-bien";
import { EnTetePage, Fiche, Statut } from "@/components/ui/base";
import { CarteLieux } from "@/components/ui/carte-lieux";
import { lireVisites, Visites } from "@/components/visite/visites-de";
import { formaterNombre } from "@/lib/format";
import { MODES, STATUTS_BIEN, TYPES_BIEN } from "@/lib/libelles";
import { COLONNES_BIEN, photoPublique, publique, supabasePublic } from "@/lib/supabase/public";

const UUID = /^[0-9a-f-]{36}$/i;
const lire = cache(async (id: string) => (UUID.test(id) ? publique(await supabasePublic().from("biens").select(COLONNES_BIEN).eq("id", id).eq("publie", true).maybeSingle()) : null));
/** Chaque fiche est préparée à sa première visite, puis gardée. */
export const generateStaticParams = () => [];
export const revalidate = 60;
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params; const b = await lire(id);
  return b ? { title: `${b.titre}, ${lieuBien(b)}`, description: b.description?.slice(0, 155) ?? `${TYPES_BIEN[b.type]} ${MODES[b.mode].toLowerCase()} : ${prixBien(b)}`, alternates: { canonical: `/immobilier/${id}` }, openGraph: b.photos[0] ? { images: [photoPublique(b.photos[0])] } : undefined } : { title: "Page introuvable" };
}
export default async function Bien({ params }: P) {
  const { id } = await params;
  const b = await lire(id);
  if (!b) notFound();
  const visites = await lireVisites(supabasePublic(), "bien_id", b.id);
  return (
    <article className="cadre py-10 lg:py-14">
      <EnTetePage titre={b.titre} texte={<span className="flex flex-wrap items-center gap-3">{TYPES_BIEN[b.type]} {MODES[b.mode].toLowerCase()}, {lieuBien(b)} <Statut code={b.statut} libelles={STATUTS_BIEN} /></span>} retour={{ href: "/immobilier", label: "tous les biens" }} />
      <div className="grid gap-8 lg:grid-cols-[1.7fr_1fr]">
        <div className="min-w-0 space-y-8">
          {b.photos.length ? <div className="grid grid-cols-2 gap-3">{b.photos.map((p, i) => <div key={p} className={`relative ${i === 0 ? "col-span-2 aspect-[16/10]" : "aspect-[4/3]"}`}><Image src={photoPublique(p)} alt={`${b.titre}, photo ${i + 1}`} fill preload={i === 0} sizes={i === 0 ? "(min-width: 1024px) 48rem, 100vw" : "24rem"} className="object-cover" /></div>)}</div>
            : <p className="grid aspect-[16/9] place-items-center bg-[#dfe5e9] text-ardoise-fonce">Photos à venir</p>}
          <Visites visites={visites} photo={b.photos[0] && photoPublique(b.photos[0])} />
          {b.description && <p className="max-w-prose text-lg whitespace-pre-line">{b.description}</p>}
          {b.latitude !== null && b.longitude !== null && <section><h2 className="mb-3 text-2xl">Où se trouve ce bien</h2><CarteLieux label={`Emplacement de ${b.titre}`} points={[{ id: b.id, latitude: b.latitude, longitude: b.longitude, titre: b.titre }]} /></section>}
        </div>
        <aside className="self-start border-t-4 border-or bg-white p-5 lg:sticky lg:top-24">
          <p className="text-3xl font-semibold tabular-nums">{prixBien(b)}</p>
          <Fiche className="mt-5 sm:grid-cols-2!" lignes={[["Superficie", b.superficie ? `${formaterNombre(b.superficie)} m²` : null], ["Chambres", b.chambres ? String(b.chambres) : null], ["Adresse", b.adresse], ["Quartier", b.zone]]} />
          <div id="demande" className="mt-6 scroll-mt-24 border-t border-trait pt-5">{["LOUE", "VENDU"].includes(b.statut) ? <p>Ce bien n&apos;est plus disponible.</p> : <DemandeBien id={b.id} titre={b.titre} />}</div>
        </aside>
      </div>
    </article>
  );
}
