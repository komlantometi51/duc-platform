import Image from "next/image";
import Link from "next/link";
import { Chantier, Etape } from "@/components/chantier3d/chantier";
import { CarteBien } from "@/components/public/carte-bien";
import { Diaporama } from "@/components/public/diaporama";
import { LienBouton } from "@/components/ui/base";
import { SITE_URL } from "@/lib/config";
import { GENRES, ILLUSTRATIONS } from "@/lib/illustrations";
import { COLONNES_BIEN, lireParametres, photoPublique, publique, supabasePublic, temoinVisible } from "@/lib/supabase/public";

const METIERS = [
  ["Génie civil", "Construction de villas, d'immeubles et d'ouvrages. Un chef de chantier suit les travaux, les matériaux et les délais.", "genie-civil"],
  ["Bureau d'études", "Plans, calculs de structure et estimation des coûts, avant le premier coup de pelle.", "bureau-etudes"],
  ["Immobilier", "Vente, location et gestion de maisons, d'appartements, de terrains et de locaux commerciaux.", "immobilier"],
];
const ACTES = [
  ["Tout commence par un plan", "Le bureau d'études dessine les plans, calcule la structure et estime les coûts, avant le premier coup de pelle.", "Le bureau d'études", "/services#bureau-etudes"],
  ["La structure monte, étage par étage", "En génie civil, un chef de chantier suit les travaux, les matériaux et les délais. Vous retrouvez les étapes et les photos dans votre espace.", "Le génie civil", "/services#genie-civil"],
  ["La façade fait de l'ombre", "Sur ce modèle, des claustras ajourés, des volets de bois et des balcons profonds coupent le soleil et laissent passer l'air.", "Voir la galerie", "/realisations"],
  ["Le soir, on rentre chez soi", "L'immobilier prend le relais : vente, location et gestion de maisons, d'appartements, de terrains et de locaux commerciaux.", "Voir les biens", "/immobilier"],
];
const ETAPES = [
  ["Vous décrivez votre projet", "Le lieu, le budget prévu, vos besoins. La demande part directement à l'équipe."],
  ["Nous étudions et chiffrons", "Vous recevez un devis dans votre espace. Vous l'acceptez ou le refusez en ligne."],
  ["Vous suivez le chantier", "Étapes, photos, dépenses et rapports de visite, consultables à tout moment."],
  ["Vous gardez tout", "Plans, factures et reçus restent classés dans votre espace après la livraison."],
];

/** Accueil du site. `essai` : version avec l'immeuble en 3D, en attente de l'accord du propriétaire. */
export async function Accueil({ essai = false }: { essai?: boolean }) {
  const s = supabasePublic();
  const [p, lesBiens, lesRealisations] = await Promise.all([
    lireParametres(),
    s.from("biens").select(COLONNES_BIEN).eq("publie", true).in("statut", ["DISPONIBLE", "RESERVE"]).order("created_at", { ascending: false }).limit(3),
    s.from("realisations").select("id, titre, lieu, categorie, photos").eq("publie", true).order("created_at", { ascending: false }).limit(6),
  ]);
  const biens = publique(lesBiens), realisations = publique(lesRealisations);
  // Dès que trois vraies réalisations ont une photo, elles remplacent les images d'illustration.
  const vraies = (realisations ?? []).filter((r) => r.photos[0]).map((r) => ({ src: photoPublique(r.photos[0]), alt: r.titre, legende: [r.titre, r.lieu].filter(Boolean).join(", ") }));
  const vues = vraies.length >= 3 ? vraies : ILLUSTRATIONS.slice(0, 8).map((i) => ({ src: i.src, alt: i.alt, legende: `${GENRES[i.genre].titre} (image d'illustration)` }));
  const entreprise = { "@context": "https://schema.org", "@type": "GeneralContractor", name: p.raison_sociale || "DUC Ingénierie", url: SITE_URL, logo: `${SITE_URL}/icone-512.png`,
    areaServed: "Togo", address: { "@type": "PostalAddress", addressLocality: "Lomé", addressCountry: "TG", ...(p.adresse && { streetAddress: p.adresse }) }, ...(p.telephone && { telephone: p.telephone }), ...(p.email && { email: p.email }) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(entreprise).replace(/</g, "\\u003c") }} />
      {essai ? (
        <Chantier>
          <Etape>
            <h1 className="text-[clamp(1.75rem,1.1rem+3vw,3.6rem)]">Construire, étudier, gérer votre bien à Lomé</h1>
            <p className="mt-4 max-w-lg text-[#e6ebf0] sm:text-lg">DUC Ingénierie réunit le génie civil, le bureau d&apos;études et l&apos;immobilier. Vous suivez chaque étape depuis votre téléphone.</p>
            <div className="mt-6 flex flex-wrap gap-3"><LienBouton variante="or" href="/contact">Parler de mon projet</LienBouton><LienBouton variante="surSombre" href="/realisations">Voir les chantiers</LienBouton></div>
          </Etape>
          {ACTES.map(([titre, texte, lien, vers]) => (
            <Etape key={titre}><h2 className="text-[clamp(1.6rem,1.1rem+2.1vw,2.9rem)]">{titre}</h2><p className="mt-4 text-[#e6ebf0] sm:text-lg">{texte}</p><LienBouton variante="surSombre" href={vers} className="mt-6">{lien}</LienBouton></Etape>
          ))}
        </Chantier>
      ) : (
        <>
          <Diaporama vues={vues}>
            <div className="max-w-2xl">
              <h1 className="text-[clamp(2.3rem,5.4vw,4.2rem)]">Construire, étudier, gérer votre bien à Lomé</h1>
              <p className="mt-5 max-w-lg text-lg text-[#e6ebf0]">DUC Ingénierie réunit le génie civil, le bureau d&apos;études et l&apos;immobilier. Vous suivez chaque étape depuis votre téléphone.</p>
              <div className="mt-8 flex flex-wrap gap-3"><LienBouton variante="or" href="/contact">Parler de mon projet</LienBouton><LienBouton variante="surSombre" href="/realisations">Voir les chantiers</LienBouton></div>
            </div>
          </Diaporama>

          <section className="cadre grid gap-10 py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-16 lg:py-24">
            <figure className="reveler order-last lg:order-first">
              <div className="relative aspect-[4/3] lg:h-full lg:aspect-auto"><Image src="/images/illustrations/plans.webp" alt="Architecte dessinant un plan de maison à la règle" fill sizes="(min-width: 1024px) 34rem, 100vw" className="object-cover" /></div>
              <figcaption className="mt-2 text-sm text-ardoise-fonce">Image d&apos;illustration</figcaption>
            </figure>
            <div>
              <h2 className="text-3xl sm:text-4xl">Trois métiers, une seule équipe</h2>
              <ul className="mt-8 space-y-9">
                {METIERS.map(([t, d, a]) => (
                  <li key={t} className="reveler border-l-4 border-or pl-5"><h3 className="text-2xl"><Link href={`/services#${a}`} className="underline decoration-trait decoration-2 underline-offset-6 hover:decoration-or">{t}</Link></h3><p className="mt-2 max-w-prose text-ardoise-fonce">{d}</p></li>
                ))}
              </ul>
            </div>
          </section>
        </>
      )}

      <section data-halo className="bg-nuit text-white">
        <div className="cadre py-16 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4"><h2 className="text-3xl sm:text-4xl">De la maquette au bâtiment</h2><Link href="/realisations" className="font-semibold underline underline-offset-4">Toute la galerie</Link></div>
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {(["maquette", "chantier", "ouvrage"] as const).map((g) => { const im = ILLUSTRATIONS.find((i) => i.genre === g)!; return (
              <li key={g} data-incliner className="reveler survol-image relative"><div className="relative aspect-[8/5] overflow-hidden"><Image src={im.src} alt="" fill sizes="(min-width: 768px) 25rem, 100vw" className="object-cover" /></div>
                <h3 className="mt-3 text-xl"><Link href={`/realisations#${g}`} className="after:absolute after:inset-0 hover:underline">{GENRES[g].titre}</Link></h3><p className="text-[#d5dce3]">{GENRES[g].texte}</p></li>); })}
          </ul>
          <p className="mt-6 text-sm text-[#d5dce3]">Images d&apos;illustration.</p>
        </div>
      </section>

      {temoinVisible(p) && (
        <section className="cadre grid items-center gap-8 py-16 lg:grid-cols-[1.35fr_1fr] lg:gap-14 lg:py-24">
          <Link href="/visite-virtuelle" className="reveler survol-image relative block aspect-[8/5] overflow-hidden"><Image src="/images/immeuble/facade-jour.webp" alt="Immeuble de quatre étages en 3D, avec balcons et jardin" fill sizes="(min-width: 1024px) 44rem, 100vw" className="object-cover" /><span className="absolute top-3 left-3 rounded-champ bg-or px-3 py-1.5 text-sm font-semibold text-nuit">Modèle de démonstration</span></Link>
          <div><h2 className="text-3xl sm:text-4xl">Entrez dans l&apos;immeuble avant qu&apos;il existe</h2><p className="mt-4 max-w-prose text-lg text-ardoise-fonce">Suivez le visiteur dans le jardin, le hall et l&apos;escalier, jusqu&apos;au balcon de l&apos;appartement. Ensuite, choisissez vous-même les finitions d&apos;une maison et envoyez-les avec votre demande de devis.</p><LienBouton href="/visite-virtuelle" className="mt-7">Visiter l&apos;immeuble</LienBouton></div>
        </section>
      )}

      {!!biens?.length && (
        <section className="cadre py-12 lg:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><h2 className="text-3xl sm:text-4xl">Derniers biens publiés</h2><Link href="/immobilier" className="font-semibold underline underline-offset-4">Tous les biens</Link></div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{biens.map((b) => <CarteBien key={b.id} b={b} />)}</div>
        </section>
      )}
      {!!realisations?.length && (
        <section className="cadre py-12 lg:py-16">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><h2 className="text-3xl sm:text-4xl">Ce que nous avons construit</h2><Link href="/realisations" className="font-semibold underline underline-offset-4">Toutes les réalisations</Link></div>
          <div className="grid gap-6 md:grid-cols-2">{realisations.slice(0, 2).map((r) => (
            <article key={r.id} data-incliner className="reveler survol-image relative">{r.photos[0] && <div className="relative aspect-[3/2] overflow-hidden"><Image src={photoPublique(r.photos[0])} alt="" fill sizes="(min-width: 768px) 38rem, 100vw" className="object-cover" /></div>}
              <h3 className="mt-3 text-xl"><Link href={`/realisations/${r.id}`} className="after:absolute after:inset-0 hover:underline">{r.titre}</Link></h3><p className="text-ardoise-fonce">{[r.categorie, r.lieu].filter(Boolean).join(", ")}</p></article>))}</div>
        </section>
      )}

      <section className="bg-white">
        <div className="cadre py-16 lg:py-24">
          <h2 className="max-w-2xl text-3xl sm:text-4xl">De votre première demande à la remise des clés</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {ETAPES.map(([t, d], i) => <li key={t} className="reveler border-t-4 border-nuit pt-4"><p className="text-3xl font-semibold text-ardoise tabular-nums" aria-hidden="true">{i + 1}</p><h3 className="mt-2 text-xl">{t}</h3><p className="mt-2 text-ardoise-fonce">{d}</p></li>)}
          </ol>
          <LienBouton href="/inscription" className="mt-10">Créer mon espace</LienBouton>
        </div>
      </section>
    </>
  );
}
