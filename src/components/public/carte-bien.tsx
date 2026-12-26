import Image from "next/image";
import Link from "next/link";
import { Statut } from "@/components/ui/base";
import { fcfa, formaterNombre } from "@/lib/format";
import { MODES, STATUTS_BIEN, TYPES_BIEN } from "@/lib/libelles";
import { photoPublique } from "@/lib/supabase/public";

export type BienPublic = { id: string; titre: string; type: keyof typeof TYPES_BIEN; mode: keyof typeof MODES; statut: keyof typeof STATUTS_BIEN; ville: string; zone: string | null; loyer_mensuel: number | null; prix_vente: number | null; superficie: number | null; chambres: number | null; photos: string[] };
export const prixBien = (b: Pick<BienPublic, "mode" | "loyer_mensuel" | "prix_vente">) => (b.mode === "LOCATION" ? `${fcfa(b.loyer_mensuel)} par mois` : fcfa(b.prix_vente));
export const lieuBien = (b: Pick<BienPublic, "ville" | "zone">) => [b.zone, b.ville].filter(Boolean).join(", ");

export function CarteBien({ b, prioritaire }: { b: BienPublic; prioritaire?: boolean }) {
  return (
    <article data-incliner className="reveler survol-image group relative flex flex-col bg-white">
      <div className="relative aspect-[4/3] overflow-hidden bg-[#dfe5e9]">
        {b.photos[0] ? <Image src={photoPublique(b.photos[0])} alt="" fill preload={prioritaire} sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw" className="object-cover" />
          : <p className="absolute inset-0 grid place-items-center text-ardoise-fonce">Photo à venir</p>}
      </div>
      <div className="flex flex-1 flex-col gap-1 border-x border-b border-trait p-4">
        <p className="text-xl font-semibold tabular-nums">{prixBien(b)}</p>
        <h3 className="text-lg"><Link href={`/immobilier/${b.id}`} className="underline-offset-4 group-hover:underline after:absolute after:inset-0">{b.titre}</Link></h3>
        <p className="text-ardoise-fonce">{TYPES_BIEN[b.type]}, {MODES[b.mode].toLowerCase()}, {lieuBien(b)}</p>
        <p className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-ardoise-fonce">
          {b.superficie && <span>{formaterNombre(b.superficie)} m²</span>}{b.chambres ? <span>{b.chambres} chambre{b.chambres > 1 ? "s" : ""}</span> : null}
          {b.statut !== "DISPONIBLE" && <Statut code={b.statut} libelles={STATUTS_BIEN} />}
        </p>
      </div>
    </article>
  );
}
