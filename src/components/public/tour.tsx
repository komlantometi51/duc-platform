"use client";
import Image from "next/image";
import Link from "next/link";
import { Minus, Moon, Plus, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bouton } from "@/components/ui/base";
import { Vue360 } from "@/components/public/vue-360";
import { formaterNombre } from "@/lib/format";

export type Tranche = { id: string; du_etage: number; au_etage: number; titre: string; texte: string | null; modele: string };
type Props = { etages: number; hauteur: number; nom: string | null; intro: string | null; reelle: boolean; tranches: Tranche[] };

const ARRIVEE = [
  { cle: "hall", titre: "Le hall", texte: "Double hauteur, sol et banque d'accueil en marbre, claustra en bronze devant les ascenseurs." },
  { cle: "ascenseur", titre: "L'ascenseur panoramique", texte: "Une cabine vitrée le long de la façade : la ville descend pendant que vous montez." },
] as const;

const COMMUNES = [
  { cle: "piscine", titre: "La piscine sur le toit", texte: "Bassin à débordement tourné vers la ville, plage en pierre et bains de soleil." },
  { cle: "sport", titre: "La salle de sport", texte: "Plateau entièrement vitré, appareils face à la vue, mur de miroirs et coin tapis." },
  { cle: "salon", titre: "Le salon des résidents", texte: "Bar, cheminée linéaire et fauteuils, ouverts sur la façade vitrée." },
  { cle: "parking", titre: "Le parking", texte: "Niveau de stationnement éclairé, places tracées et sas d'ascenseur vitré." },
] as const;

const PIECES = [
  { cle: "salon", titre: "Le salon", texte: "Baies vitrées du sol au plafond, marbre au sol, ouverture sur le balcon." },
  { cle: "cuisine", titre: "La cuisine", texte: "Cuisine ouverte sur le salon, plan de travail en marbre." },
  { cle: "chambre", titre: "La chambre", texte: "Chambre sur la façade vitrée, rangements toute hauteur." },
  { cle: "bain", titre: "La salle de bain", texte: "Douche à l'italienne et double vasque, murs en marbre." },
] as const;

/** Grille d'images d'une partie de la tour, de jour ou de nuit. */
function Galerie({ vues, moment, nuit }: { vues: readonly { cle: string; titre: string; texte: string }[]; moment: string; nuit: boolean }) {
  return (
    <div className="mt-8 grid gap-6 sm:grid-cols-2">
      {vues.map((v) => (
        <figure key={v.cle} className="m-0">
          <div className="relative aspect-[8/5] w-full overflow-hidden bg-[#dfe5e9]">
            <Image src={`/tour/commun/${v.cle}-${moment}.webp`} alt={`${v.titre} de la tour, ${nuit ? "de nuit" : "de jour"}.`} fill
              sizes="(min-width: 640px) 40vw, 90vw" className="object-cover" loading="lazy" />
          </div>
          <figcaption className="mt-2"><span className="block text-lg font-semibold">{v.titre}</span><span className="text-ardoise-fonce">{v.texte}</span></figcaption>
        </figure>
      ))}
    </div>
  );
}

/** Parcours de la tour : façade, montée, arrivée, choix de l'étage, appartement, vue à 360° et parties communes. */
export function Tour({ etages, hauteur, nom, intro, reelle, tranches }: Props) {
  const [nuit, setNuit] = useState(false), [etage, setEtage] = useState(etages), [choix, setChoix] = useState<boolean | null>(null);
  const [montee, setMontee] = useState(0);
  const colonne = useRef<HTMLDivElement>(null);
  const moment = nuit ? "nuit" : "jour";

  // Appareil économe, connexion limitée ou animations refusées : version légère d'office, tant que le visiteur n'a pas choisi.
  const abonner = useCallback((prevenir: () => void) => {
    const douce = matchMedia("(prefers-reduced-motion: reduce)");
    douce.addEventListener("change", prevenir);
    return () => douce.removeEventListener("change", prevenir);
  }, []);
  const auto = useSyncExternalStore(abonner,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true,
    () => false);
  const legere = choix ?? auto;

  // Le défilement fait monter le regard le long du vitrage. Rien ne bouge en version légère.
  useEffect(() => {
    if (legere) return;
    const el = colonne.current;
    if (!el) return;
    let image = 0;
    const suivre = () => {
      image = 0;
      const b = el.getBoundingClientRect(), course = b.height - innerHeight;
      setMontee(course > 0 ? Math.min(1, Math.max(0, -b.top / course)) : 0);
    };
    const demander = () => { if (!image) image = requestAnimationFrame(suivre); };
    suivre();
    addEventListener("scroll", demander, { passive: true });
    addEventListener("resize", demander);
    return () => { cancelAnimationFrame(image); removeEventListener("scroll", demander); removeEventListener("resize", demander); };
  }, [legere]);

  const altitude = Math.round(etage * hauteur);
  const tranche = tranches.find((t) => etage >= t.du_etage && etage <= t.au_etage) ?? null;
  const titre = nom?.trim() || `Tour de ${etages} étages`;
  const bouger = (n: number) => setEtage((e) => Math.min(etages, Math.max(1, e + n)));

  return (
    <>
      {/* 1. La façade ------------------------------------------------------------------ */}
      <section aria-labelledby="t-titre" className="relative min-h-[min(100svh,54rem)] overflow-hidden bg-nuit text-white">
        <Image src={`/tour/facade-${nuit ? "nuit" : "soir"}.webp`} alt="" fill priority sizes="100vw" className="object-cover object-center opacity-80" />
        <div className="relative mx-auto flex min-h-[min(100svh,54rem)] max-w-[80rem] flex-col justify-end gap-5 px-[clamp(1rem,4vw,3rem)] py-12">
          {!reelle && <p className="w-fit bg-or px-3 py-1 font-semibold text-nuit">Projet conceptuel</p>}
          <h1 id="t-titre" className="max-w-3xl text-4xl sm:text-6xl">{titre}</h1>
          <p className="max-w-prose text-lg">{intro?.trim() || `Une tour de ${etages} étages entièrement vitrée, ${formaterNombre(Math.round(etages * hauteur))} mètres au-dessus de la ville. Montez, choisissez un étage, entrez dans l'appartement et regardez autour de vous.`}</p>
          <div className="flex flex-wrap gap-3">
            <Bouton onClick={() => document.getElementById("t-montee")?.scrollIntoView({ behavior: legere ? "auto" : "smooth" })}>Monter dans la tour</Bouton>
            <Bouton variante="secondaire" onClick={() => document.getElementById("t-etage")?.scrollIntoView({ behavior: "instant" })}>Passer au choix de l&apos;étage</Bouton>
          </div>
        </div>
      </section>

      {/* Réglages : jour ou nuit, version légère ---------------------------------------- */}
      <div className="sticky top-18 z-30 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-[clamp(1rem,2vw,2rem)] py-2 shadow-sm">
        <div role="group" aria-label="Moment de la journée" className="flex gap-1">
          {([[false, "Jour", Sun], [true, "Nuit", Moon]] as const).map(([v, l, Icone]) => (
            <button key={l} type="button" aria-pressed={nuit === v} onClick={() => setNuit(v)}
              className={`flex min-h-11 items-center gap-2 rounded-champ border px-4 font-semibold ${nuit === v ? "border-nuit bg-nuit text-white" : "border-ardoise hover:bg-ivoire/50"}`}>
              <Icone aria-hidden className="size-5" />{l}
            </button>
          ))}
        </div>
        <button type="button" aria-pressed={legere} onClick={() => setChoix(!legere)} className="min-h-11 px-2 underline underline-offset-4">
          {legere ? "Version complète" : "Version légère"}
        </button>
      </div>

      {/* 2. La montée le long du vitrage ------------------------------------------------- */}
      <section id="t-montee" aria-labelledby="t-montee-titre" className="scroll-mt-32 bg-nuit text-white">
        <div ref={colonne} className={legere ? "" : "relative h-[260svh]"}>
          <div className={legere ? "relative aspect-[3/2] w-full overflow-hidden" : "sticky top-0 h-svh overflow-hidden"}>
            <Image src={`/tour/facade-${nuit ? "nuit" : "soir"}.webp`} alt="La façade vitrée de la tour, vue depuis le ciel." fill sizes="100vw"
              className="object-cover" style={legere ? undefined : { objectPosition: `50% ${12 + montee * 76}%`, transform: `scale(${1.08 + montee * 0.22})` }} />
          </div>
          {!legere && (
            <div className="pointer-events-none absolute inset-0">
              {[0.1, 0.45, 0.8].map((seuil, i) => (
                <p key={seuil} aria-hidden={montee < seuil - 0.1} style={{ opacity: Math.max(0, Math.min(1, 1.6 - Math.abs(montee - seuil) * 9)) }}
                  className="sticky top-[62svh] mx-auto w-fit max-w-[80rem] bg-nuit/75 px-5 py-3 text-2xl font-semibold text-white sm:text-3xl">
                  {[`${etages} étages, ${formaterNombre(Math.round(etages * hauteur))} m`, "Une façade entièrement vitrée", "Chaque appartement donne sur la ville et la mer"][i]}
                </p>
              ))}
            </div>
          )}
        </div>
        <h2 id="t-montee-titre" className="sr-only">La montée le long de la façade</h2>
      </section>

      {/* 3. L'arrivée : hall et ascenseur -------------------------------------------------- */}
      <section aria-labelledby="t-arrivee" className="bg-white py-12 lg:py-16">
        <div className="cadre">
          <h2 id="t-arrivee" className="text-3xl sm:text-4xl">L&apos;arrivée dans la tour</h2>
          <Galerie vues={ARRIVEE} moment={moment} nuit={nuit} />
        </div>
      </section>

      {/* 4. Choisir un étage -------------------------------------------------------------- */}
      <section id="t-etage" aria-labelledby="t-etage-titre" className="cadre scroll-mt-32 py-12 lg:py-16">
        <h2 id="t-etage-titre" className="text-3xl sm:text-4xl">Choisissez un étage</h2>
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <div>
            <label htmlFor="t-curseur" className="block font-medium">Étage, de 1 à {etages}</label>
            <div className="mt-2 flex items-center gap-3">
              <button type="button" aria-label="Étage du dessous" onClick={() => bouger(-1)} className="grid size-11 shrink-0 place-items-center rounded-champ border border-ardoise hover:bg-ivoire/50"><Minus aria-hidden /></button>
              <input id="t-curseur" type="range" min={1} max={etages} step={1} value={etage} onChange={(e) => setEtage(Number(e.target.value))}
                aria-describedby="t-altitude" className="h-11 w-full accent-[#D6B36A]" />
              <button type="button" aria-label="Étage du dessus" onClick={() => bouger(1)} className="grid size-11 shrink-0 place-items-center rounded-champ border border-ardoise hover:bg-ivoire/50"><Plus aria-hidden /></button>
            </div>
            <p className="mt-4 text-4xl font-semibold tabular-nums">Étage {etage}</p>
            <p id="t-altitude" role="status" className="text-lg text-ardoise-fonce">Environ {formaterNombre(altitude)} m au-dessus du sol, à {formaterNombre(hauteur)} m par étage.</p>
            {tranche && <div className="mt-5 border-l-4 border-or bg-white p-5"><h3 className="text-xl">{tranche.titre}</h3>{tranche.texte && <p className="mt-2 max-w-prose whitespace-pre-line text-ardoise-fonce">{tranche.texte}</p>}</div>}
          </div>
          <figure className="m-0">
            <div className="relative aspect-[8/5] w-full overflow-hidden bg-[#dfe5e9]">
              <Image src={`/tour/salon-${moment}.webp`} alt={`Aperçu de l'appartement de l'étage ${etage}, ${nuit ? "de nuit" : "de jour"}.`} fill sizes="(min-width: 1024px) 40rem, 90vw" className="object-cover" />
            </div>
            <figcaption className="mt-3 text-ardoise-fonce">L&apos;appartement montré est le même pour toute la tranche d&apos;étages : la tour reste légère à charger.</figcaption>
          </figure>
        </div>
      </section>

      {/* 5. L'appartement ------------------------------------------------------------------ */}
      <section aria-labelledby="t-appart" className="bg-white py-12 lg:py-16">
        <div className="cadre">
          <h2 id="t-appart" className="text-3xl sm:text-4xl">L&apos;appartement de l&apos;étage {etage}</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {PIECES.map((p) => (
              <figure key={p.cle} className="m-0">
                <div className="relative aspect-[8/5] w-full overflow-hidden bg-[#dfe5e9]">
                  <Image src={`/tour/${p.cle}-${moment}.webp`} alt={`${p.titre} de l'appartement, ${nuit ? "de nuit" : "de jour"}.`} fill sizes="(min-width: 640px) 40vw, 90vw" className="object-cover" loading="lazy" />
                </div>
                <figcaption className="mt-2"><span className="block text-lg font-semibold">{p.titre}</span><span className="text-ardoise-fonce">{p.texte}</span></figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 6. La vue -------------------------------------------------------------------------- */}
      <section aria-labelledby="t-vue" className="cadre py-12 lg:py-16">
        <h2 id="t-vue" className="text-3xl sm:text-4xl">La vue depuis l&apos;appartement</h2>
        <div className="mt-6">
          <Vue360 url={`/tour/vue-${moment}${legere ? "-legere" : ""}.webp`} affiche={nuit ? "nuit" : "jour"}
            legende={`La vue à 360° prise depuis le balcon, ${nuit ? "de nuit" : "de jour"}.`} />
        </div>
      </section>

      {/* 7. Les parties communes ------------------------------------------------------------ */}
      <section aria-labelledby="t-communes" className="bg-white py-12 lg:py-16">
        <div className="cadre">
          <h2 id="t-communes" className="text-3xl sm:text-4xl">Les parties communes</h2>
          <p className="mt-2 max-w-prose text-ardoise-fonce">Les espaces partagés par tous les habitants de la tour, du toit au sous-sol.</p>
          <Galerie vues={COMMUNES} moment={moment} nuit={nuit} />
        </div>
      </section>

      <p className="cadre pb-12 text-sm text-ardoise-fonce">
        {!reelle && <><strong>Projet conceptuel.</strong> Cette tour n&apos;est pas construite : les images sont des vues d&apos;architecte calculées par DUC Ingénierie. Aucun prix, aucune surface et aucune disponibilité ne sont annoncés ici. </>}
        Pour un projet réel, <Link href="/contact" className="underline underline-offset-4">écrivez-nous</Link>.
      </p>
    </>
  );
}
