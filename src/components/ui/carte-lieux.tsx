"use client";
import dynamic from "next/dynamic";
/** Carte chargée seulement quand elle est affichée. */
export const CarteLieux = dynamic(() => import("@/components/ui/carte"), { ssr: false, loading: () => <div className="grid h-96 place-items-center bg-[#dfe5e9]">Chargement de la carte</div> });
