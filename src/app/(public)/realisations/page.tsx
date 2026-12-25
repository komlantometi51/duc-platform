import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LienBouton, Vide } from "@/components/ui/base";
import { photoPublique, supabasePublic } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Réalisations", description: "Les ouvrages construits et étudiés par DUC Ingénierie.", alternates: { canonical: "/realisations" } };
export default async function Realisations() {
  const { data } = await supabasePublic().from("realisations").select("id, titre, categorie, lieu, annee, photos").eq("publie", true).order("annee", { ascending: false, nullsFirst: false });
  return (
    <div className="cadre py-12 lg:py-16">
      <h1 className="text-4xl sm:text-5xl">Réalisations</h1>
      {data?.length ? (
        <div className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-2">
          {data.map((r) => (
            <article key={r.id} className="relative">
              <div className="relative aspect-[3/2] bg-[#dfe5e9]">{r.photos[0] ? <Image src={photoPublique(r.photos[0])} alt="" fill sizes="(min-width: 768px) 38rem, 100vw" className="object-cover" /> : <p className="absolute inset-0 grid place-items-center text-ardoise-fonce">Photo à venir</p>}</div>
              <h2 className="mt-3 text-2xl"><Link href={`/realisations/${r.id}`} className="after:absolute after:inset-0 hover:underline">{r.titre}</Link></h2>
              <p className="text-ardoise-fonce">{[r.categorie, r.lieu, r.annee].filter(Boolean).join(", ")}</p>
            </article>
          ))}
        </div>
      ) : <div className="mt-8 border border-trait bg-white"><Vide action={<LienBouton href="/contact" variante="secondaire">Nous écrire</LienBouton>}>Les réalisations seront publiées ici prochainement. En attendant, écrivez-nous pour parler de votre projet.</Vide></div>}
    </div>
  );
}
