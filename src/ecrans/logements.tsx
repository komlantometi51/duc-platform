import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Bloc, EnTetePage, LienBouton, Statut, Vide } from "@/components/ui/base";
import { lignes } from "@/lib/donnees";
import { fcfa, formaterNombre } from "@/lib/format";
import { STATUTS_BIEN, TYPES_BIEN } from "@/lib/libelles";
import { avoir } from "@/lib/session";
import { photoPublique } from "@/lib/supabase/public";
import { supabaseServeur } from "@/lib/supabase/serveur";

export const metadata: Metadata = { title: "Logements à louer" };

/** Espace location : les logements proposés par l'agence. La demande de visite se fait sur la fiche du logement. */
export default async function Logements() {
  await avoir("client");
  const s = await supabaseServeur();
  const biens = lignes(await s.from("biens").select("id, titre, type, statut, ville, zone, loyer_mensuel, superficie, chambres, photos")
    .eq("publie", true).eq("mode", "LOCATION").order("statut").order("created_at", { ascending: false }).limit(60));
  const libres = biens.filter((b) => b.statut === "DISPONIBLE"), autres = biens.filter((b) => b.statut !== "DISPONIBLE");
  const liste = (x: typeof biens) => (
    <ul className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
      {x.map((b) => (
        <li key={b.id} className="flex flex-col border border-trait bg-white">
          <div className="relative aspect-[4/3] bg-[#dfe5e9]">
            {b.photos[0] ? <Image src={photoPublique(b.photos[0])} alt="" fill sizes="(min-width: 1024px) 20rem, (min-width: 640px) 45vw, 90vw" className="object-cover" />
              : <p className="absolute inset-0 grid place-items-center text-ardoise-fonce">Photo à venir</p>}
          </div>
          <div className="flex flex-1 flex-col gap-1 p-4">
            <p className="text-xl font-semibold tabular-nums">{fcfa(b.loyer_mensuel)} par mois</p>
            <h3 className="text-lg"><Link href={`/immobilier/${b.id}`} className="underline underline-offset-4">{b.titre}</Link></h3>
            <p className="text-ardoise-fonce">{TYPES_BIEN[b.type]}, {[b.zone, b.ville].filter(Boolean).join(", ")}</p>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ardoise-fonce">
              {b.superficie && <span>{formaterNombre(b.superficie)} m²</span>}
              {b.chambres ? <span>{b.chambres} chambre{b.chambres > 1 ? "s" : ""}</span> : null}
              {b.statut !== "DISPONIBLE" && <Statut code={b.statut} libelles={STATUTS_BIEN} />}
            </p>
            <div className="mt-auto pt-3"><LienBouton petit variante="secondaire" href={`/immobilier/${b.id}`}>Voir et demander une visite</LienBouton></div>
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <EnTetePage titre="Logements à louer" texte="Choisissez un logement, puis demandez une visite depuis sa fiche. L'agence vous répond dans votre messagerie."
        action={<LienBouton variante="secondaire" href="/immobilier?mode=LOCATION">Recherche détaillée</LienBouton>} />
      <div className="space-y-6">
        <Bloc titre="Disponibles">{libres.length ? liste(libres) : <Vide action={<LienBouton variante="secondaire" href="/espace/messages">Écrire à l&apos;agence</LienBouton>}>Aucun logement n&apos;est libre en ce moment. Dites-nous ce que vous cherchez : nous vous préviendrons.</Vide>}</Bloc>
        {autres.length > 0 && <Bloc titre="Déjà loués ou réservés">{liste(autres)}</Bloc>}
      </div>
    </>
  );
}
