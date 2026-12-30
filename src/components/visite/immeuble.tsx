"use client";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Parcours, prefereImages, type Lieu, type Scene } from "@/components/parcours/parcours";
import { Bouton, LienBouton } from "@/components/ui/base";
import { FormulaireVisite, type But } from "@/components/visite/formulaire-visite";

const LIEUX: Lieu[] = [
  { cle: "jardin", nom: "Jardin", texte: "L'immeuble et ses quatre étages de balcons, vus de l'allée." },
  { cle: "hall", nom: "Hall", texte: "Boîtes aux lettres en noyer, banc et escalier en bois." },
  { cle: "salon", nom: "Salon", texte: "Ouvert sur le balcon par une grande baie coulissante." },
  { cle: "balcon", nom: "Balcon", texte: "Au-dessus du jardin, derrière un garde-corps en verre." },
  { cle: "cuisine", nom: "Cuisine", texte: "Au fond du séjour, avec rangements jusqu'au plafond." },
  { cle: "chambre", nom: "Chambre", texte: "Grande chambre avec placard et fenêtre sur le jardin." },
  { cle: "chambre2", nom: "Deuxième chambre", texte: "Au calme, à l'arrière de l'immeuble." },
];
const PASSAGES = { facade: "Le jardin", entree: "Le hall", escalier: "L'escalier", logement: "L'appartement" };
const IMAGES: [string, string][] = [["facade", "Façade de l'immeuble et jardin"], ["hall", "Hall d'entrée et escalier"], ["salon", "Salon ouvert sur le balcon"], ["cuisine", "Cuisine au fond du séjour"], ["chambre", "Grande chambre"], ["balcon", "Balcon au-dessus du jardin"]];
const charger = () => import("@/components/parcours/scene-immeuble").then((m) => (b: HTMLElement, o: ConstructorParameters<typeof m.VisiteImmeuble>[1]) => new m.VisiteImmeuble(b, o) as unknown as Scene);

/** Le projet (construire ou louer) vient de l'adresse. Les anciens liens de la maison témoin mènent à sa nouvelle page. */
export function ImmeubleDepuisAdresse() {
  const q = useSearchParams(), routeur = useRouter(), choix = q.get("choix"), pour = q.get("pour") === "location" ? "location" : "construction";
  useEffect(() => { if (choix) routeur.replace(`/visite-virtuelle/maison?pour=${pour}&choix=${encodeURIComponent(choix)}`); }, [choix, pour, routeur]);
  return <VisiteImmeuble but={pour} />;
}
export function VisiteImmeuble({ but }: { but: But }) {
  const [vue, setVue] = useState<"attente" | "3d" | "images">("attente"), [force, setForce] = useState(false), images = () => setVue("images");
  useEffect(() => { const n = requestAnimationFrame(() => setVue(prefereImages() ? "images" : "3d")); return () => cancelAnimationFrame(n); }, []);
  const titre = <><h1 className="text-4xl sm:text-6xl">Entrez dans l&apos;immeuble</h1><p className="max-w-prose text-lg">Suivez le visiteur : il traverse le jardin et le hall, monte l&apos;escalier et ouvre l&apos;appartement du premier étage. Vous pouvez aussi choisir vous-même où il va.</p></>;
  return (
    <>
      {vue === "images" ? (
        <section aria-label="Visite en images" data-photos className="cadre space-y-6 py-8">
          {titre}
          <Bouton onClick={() => { setForce(true); setVue("3d"); scrollTo({ top: 0, behavior: "instant" }); }}>Lancer la visite en 3D</Bouton>
          <ul className="grid gap-5 md:grid-cols-2">{IMAGES.map(([c, l], i) => <li key={c}><figure><span className="relative block aspect-[8/5] overflow-hidden"><Image src={`/images/immeuble/${c}-jour.webp`} alt={l} fill priority={i === 0} sizes="(min-width: 768px) 44rem, 100vw" className="object-cover" /><span className="absolute left-3 top-3 rounded-champ bg-or px-2.5 py-1 text-sm font-semibold text-nuit">Modèle de démonstration</span></span><figcaption className="mt-2 font-medium">{l}</figcaption></figure></li>)}</ul>
        </section>
      ) : (
        <Parcours nom="Visite de l'immeuble" charger={charger} force={force} lieux={LIEUX} passages={PASSAGES} affiche={{ large: "/images/immeuble/ouverture-large.webp", haut: "/images/immeuble/ouverture-haut.webp" }} entrer="Entrer dans l'immeuble" mention="Modèle de démonstration" surImages={images}>{titre}</Parcours>
      )}
      <div className="cadre grid gap-10 py-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="space-y-8">
          <section aria-labelledby="i-aide"><h2 id="i-aide" className="text-2xl">Se déplacer dans l&apos;immeuble</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5"><li>Touchez le sol : le visiteur y marche.</li><li>Faites glisser l&apos;image pour regarder autour de vous.</li><li>Choisissez une pièce en bas de l&apos;écran : il s&apos;y rend, par l&apos;escalier s&apos;il le faut.</li><li>Au clavier, les flèches font avancer et tourner.</li></ul></section>
          <section aria-labelledby="i-maison" className="border-l-4 border-or bg-white p-5"><h2 id="i-maison" className="text-2xl">Choisir les finitions d&apos;une maison</h2><p className="mt-2 text-ardoise-fonce">Dans la maison témoin, changez la couleur des murs, les sols et la place des meubles. Vos choix partent avec votre demande.</p><LienBouton href={`/visite-virtuelle/maison?pour=${but}`} variante="secondaire" className="mt-4">Ouvrir la maison témoin</LienBouton></section>
          <p className="text-sm text-ardoise-fonce"><strong>Modèle de démonstration.</strong> Cet immeuble n&apos;est pas construit et n&apos;est ni à vendre ni à louer. Le quartier est une image d&apos;illustration.</p>
        </div>
        <FormulaireVisite but={but} choix={null} />
      </div>
    </>
  );
}
