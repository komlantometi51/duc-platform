"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Parcours, prefereImages, type Lieu, type Scene } from "@/components/parcours/parcours";
import { TourImages, type Tranche } from "@/components/public/tour-images";
import { formaterNombre } from "@/lib/format";

export type { Tranche };
type Props = { etages: number; hauteur: number; nom: string | null; intro: string | null; reelle: boolean; tranches: Tranche[] };
const LIEUX: Lieu[] = [
  { cle: "hall", nom: "Hall", texte: "Double hauteur, sol et banque d'accueil en marbre." },
  { cle: "salon", nom: "Salon", texte: "Baies vitrées du sol au plafond, ouvertes sur le balcon." },
  { cle: "balcon", nom: "Balcon", texte: "La ville et la mer, depuis l'étage choisi." },
  { cle: "chambre", nom: "Chambre", texte: "Face à la vue, tête de lit capitonnée." },
  { cle: "bain", nom: "Salle de bain", texte: "Baignoire devant la vitre, double vasque et douche." },
  { cle: "cuisine", nom: "Cuisine", texte: "Ouverte sur le salon, îlot en marbre." },
  { cle: "piscine", nom: "Piscine", texte: "Sur le toit, bassin à débordement." },
  { cle: "bord", nom: "Vue du toit", texte: "Le point le plus haut de la visite." },
];
const PASSAGES = { parvis: "Le parvis", penthouse: "L'appartement", toit: "Le toit" };

/** La tour se visite en 3D : un personnage entre, prend l'ascenseur et parcourt l'appartement. Les images restent pour les appareils modestes. */
export function Tour(p: Props) {
  const [vue, setVue] = useState<"attente" | "3d" | "images">("attente"), [force, setForce] = useState(false), [etage, setEtage] = useState(p.etages), { etages, hauteur } = p;
  useEffect(() => { const n = requestAnimationFrame(() => setVue(prefereImages() ? "images" : "3d")); return () => cancelAnimationFrame(n); }, []);
  const charger = useCallback(() => import("@/components/parcours/scene-tour").then((m) => (b: HTMLElement, o: ConstructorParameters<typeof m.VisiteTour>[1]) => new m.VisiteTour(b, o, etages) as unknown as Scene), [etages]);
  const images = useCallback(() => setVue("images"), []);
  if (vue === "images") return <TourImages {...p} surTroisD={() => { setForce(true); setVue("3d"); scrollTo({ top: 0, behavior: "instant" }); }} />;
  const titre = p.nom?.trim() || `Tour de ${etages} étages`, tranche = p.tranches.find((t) => etage >= t.du_etage && etage <= t.au_etage);
  return (
    <>
      <Parcours nom={`Visite de la tour`} charger={charger} force={force} lieux={LIEUX} passages={PASSAGES} affiche={{ large: "/tour/ouverture-large.webp", haut: "/tour/ouverture-haut.webp" }} entrer="Entrer dans la tour" mention={p.reelle ? "Image d'illustration" : "Projet conceptuel"}
        etages={{ total: etages, hauteur, choisi: etage, choisir: setEtage }} surImages={images}>
        <h1 className="text-4xl sm:text-6xl">{titre}</h1>
        <p className="max-w-prose text-lg">{p.intro?.trim() || `${etages} étages vitrés, ${formaterNombre(Math.round(etages * hauteur))} mètres au-dessus de la ville. Suivez le visiteur : il entre dans le hall, monte par l'ascenseur panoramique et ouvre la porte de l'appartement.`}</p>
      </Parcours>
      <div className="cadre grid gap-8 py-10 lg:grid-cols-2">
        <section aria-labelledby="t-aide"><h2 id="t-aide" className="text-2xl">Se déplacer dans la tour</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5"><li>Touchez le sol : le visiteur y marche.</li><li>Faites glisser l&apos;image pour regarder autour de vous.</li><li>Choisissez un lieu en bas de l&apos;écran : il prend l&apos;ascenseur s&apos;il le faut.</li><li>Au clavier, les flèches font avancer et tourner.</li></ul></section>
        <section aria-labelledby="t-etage-titre"><h2 id="t-etage-titre" className="text-2xl">L&apos;étage {etage}</h2>
          <p className="mt-3">Environ {formaterNombre(Math.round(etage * hauteur))} m au-dessus du sol, à {formaterNombre(hauteur)} m par étage.</p>
          {tranche && <div className="mt-4 border-l-4 border-or bg-white p-5"><h3 className="text-xl">{tranche.titre}</h3>{tranche.texte && <p className="mt-2 max-w-prose whitespace-pre-line text-ardoise-fonce">{tranche.texte}</p>}</div>}
          <p className="mt-3 text-ardoise-fonce">L&apos;appartement montré est le même à tous les étages ; seule la hauteur change.</p></section>
      </div>
      <p className="cadre pb-12 text-sm text-ardoise-fonce">
        {!p.reelle && <><strong>Projet conceptuel.</strong> Cette tour n&apos;est pas construite : elle est dessinée par DUC Ingénierie. Le paysage est une image d&apos;illustration, pas une vue de Lomé. Aucun prix, aucune surface et aucune disponibilité ne sont annoncés ici. </>}
        Pour un projet réel, <Link href="/contact" className="underline underline-offset-4">écrivez-nous</Link>.
      </p>
    </>
  );
}
