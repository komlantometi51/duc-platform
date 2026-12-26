import type { Metadata } from "next";
import { LienBouton } from "@/components/ui/base";
import { lireParametres, temoinVisible } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Services", description: "Génie civil, bureau d'études, vente, location et gestion immobilière à Lomé.", alternates: { canonical: "/services" } };
const SERVICES = [
  { id: "genie-civil", titre: "Génie civil", texte: "Nous construisons et nous rénovons. Un chef de chantier est votre interlocuteur du début à la fin.",
    points: ["Fondations, gros œuvre et second œuvre", "Rénovation et extension", "Suivi des matériaux, des ouvriers et des machines", "Rapports de visite avec photos"], lien: ["/contact", "Demander un devis"], visite: ["/visite-virtuelle?pour=construction", "Parcourir un modèle de maison en 3D"] },
  { id: "bureau-etudes", titre: "Bureau d'études", texte: "Une étude sérieuse évite les mauvaises surprises. Nous préparons votre projet avant l'ouverture du chantier.",
    points: ["Plans de construction", "Calculs de structure en béton armé", "Estimation des quantités et des coûts", "Conseil avant l'achat d'un terrain"], lien: ["/contact", "Présenter mon projet"], visite: null },
  { id: "immobilier", titre: "Immobilier", texte: "Nous vendons, louons et gérons des biens. Propriétaires et locataires ont chacun leur espace.",
    points: ["Vente de maisons, d'appartements et de terrains", "Location de logements et de locaux commerciaux", "Gestion locative : baux, loyers et reçus", "Suivi des biens confiés à l'agence"], lien: ["/immobilier", "Voir les biens"], visite: ["/visite-virtuelle?pour=location", "Visiter un logement en 3D"] },
] as const;
export default async function Services() {
  const p = await lireParametres();
  return (
    <div className="cadre py-12 lg:py-16">
      <h1 className="text-4xl sm:text-5xl">Services</h1>
      <div className="mt-10 space-y-16">
        {SERVICES.map((s) => (
          <section key={s.id} id={s.id} className="reveler grid scroll-mt-28 gap-6 border-t-4 border-nuit pt-6 lg:grid-cols-2 lg:gap-16">
            <div><h2 className="text-3xl">{s.titre}</h2><p className="mt-3 max-w-prose text-lg text-ardoise-fonce">{s.texte}</p><div className="mt-6 flex flex-wrap gap-3"><LienBouton href={s.lien[0]} variante="secondaire">{s.lien[1]}</LienBouton>{s.visite && temoinVisible(p) && <LienBouton href={s.visite[0]} variante="secondaire">{s.visite[1]}</LienBouton>}</div></div>
            <ul className="divide-y divide-trait self-start bg-white px-5">{s.points.map((p) => <li key={p} className="py-3.5 text-lg">{p}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
