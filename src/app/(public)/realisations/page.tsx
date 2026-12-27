import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LienBouton } from "@/components/ui/base";
import { GENRES, ILLUSTRATIONS } from "@/lib/illustrations";
import { photoPublique, publique, supabasePublic } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Réalisations", description: "Les ouvrages construits et étudiés par DUC Ingénierie.", alternates: { canonical: "/realisations" } };
export default async function Realisations() {
  const data = publique(await supabasePublic().from("realisations").select("id, titre, categorie, lieu, annee, photos").eq("publie", true).order("annee", { ascending: false, nullsFirst: false }).limit(100));
  return (
    <div className="cadre py-12 lg:py-16">
      <h1 className="text-4xl sm:text-5xl">Réalisations</h1>
      {data?.length ? (
        <div className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-2">
          {data.map((r) => (
            <article key={r.id} data-incliner className="reveler survol-image relative">
              <div className="relative aspect-[3/2] overflow-hidden bg-[#dfe5e9]">{r.photos[0] ? <Image src={photoPublique(r.photos[0])} alt="" fill sizes="(min-width: 768px) 38rem, 100vw" className="object-cover" /> : <p className="absolute inset-0 grid place-items-center text-ardoise-fonce">Photo à venir</p>}</div>
              <h2 className="mt-3 text-2xl"><Link href={`/realisations/${r.id}`} className="after:absolute after:inset-0 hover:underline">{r.titre}</Link></h2>
              <p className="text-ardoise-fonce">{[r.categorie, r.lieu, r.annee].filter(Boolean).join(", ")}</p>
            </article>
          ))}
        </div>
      ) : <p className="mt-4 max-w-prose text-lg text-ardoise-fonce">Les photos de nos propres chantiers arrivent bientôt. En attendant, voici des images d&apos;illustration des ouvrages que nous étudions et construisons.</p>}
      {(["chantier", "ouvrage", "maquette"] as const).map((g) => (
        <section key={g} id={g} className="mt-14 scroll-mt-24">
          <h2 className="text-3xl">{GENRES[g].titre}</h2><p className="mt-1 text-ardoise-fonce">{GENRES[g].texte} Images d&apos;illustration.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {ILLUSTRATIONS.filter((i) => i.genre === g).map((i, n, l) => <div key={i.src} className={`reveler survol-image relative aspect-[8/5] overflow-hidden bg-[#dfe5e9] ${l.length % 2 && !n ? "sm:col-span-2 sm:aspect-[2/1]" : ""}`}><Image src={i.src} alt={i.alt} fill sizes={l.length % 2 && !n ? "(min-width: 640px) 76rem, 100vw" : "(min-width: 640px) 38rem, 100vw"} className="object-cover" /></div>)}
          </div>
        </section>
      ))}
      <LienBouton href="/contact" className="mt-12">Parler de mon projet</LienBouton>
    </div>
  );
}
