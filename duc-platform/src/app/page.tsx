import Link from "next/link";
import { Building2, HardHat, MessageSquare, ShieldCheck } from "lucide-react";

const stats = [
  { value: "120+", label: "Projets livrés" },
  { value: "100%", label: "Chantiers suivis en direct" },
  { value: "35", label: "Ingénieurs & conducteurs" },
  { value: "10j", label: "Délai moyen d'étude" },
];

const services = [
  {
    icon: HardHat,
    title: "Suivi de chantier en direct",
    text: "Chaque jalon, chaque livraison de matériaux et chaque rapport d'ingénieur remonte dans votre espace client, en temps réel.",
  },
  {
    icon: Building2,
    title: "Catalogue immobilier",
    text: "Maisons, appartements et terrains à louer ou à vendre, avec filtres par ville, budget et typologie.",
  },
  {
    icon: MessageSquare,
    title: "Messagerie directe",
    text: "Un canal privé avec votre conducteur de travaux — aucune information ne se perd dans les e-mails.",
  },
  {
    icon: ShieldCheck,
    title: "Coffre-fort documentaire",
    text: "Contrats, reçus, plans d'architecte et factures, centralisés et validés au fil de l'avancement.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* HERO — le plan d'architecte comme thèse visuelle */}
      <section className="relative overflow-hidden bg-blueprint-grid">
        <div className="mx-auto max-w-7xl px-6 py-28 md:py-36">
          <p className="mb-4 font-mono text-sm uppercase tracking-[0.2em] text-amber">
            Génie Civil — Promotion Immobilière
          </p>
          <h1 className="max-w-3xl font-display text-6xl font-extrabold leading-[0.95] text-white md:text-8xl">
            Construire, <span className="text-amber">suivre</span>, livrer.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-fog">
            DUC pilote vos projets de construction du premier plan à la remise des clés,
            et vous ouvre son catalogue de biens à louer ou à vendre.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/connexion"
              className="rounded-md bg-amber px-6 py-3 font-body font-semibold text-navy transition-colors hover:bg-amber-dim"
            >
              Lancer un projet
            </Link>
            <Link
              href="/immobilier"
              className="rounded-md border border-slate-line px-6 py-3 font-body font-semibold text-white transition-colors hover:border-amber hover:text-amber"
            >
              Explorer nos biens
            </Link>
          </div>
        </div>
      </section>

      {/* CHIFFRES CLÉS — registre "carnet d'ingénieur" en mono */}
      <section className="border-y border-slate-line/60 bg-slate-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-14 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label}>
              <p className="font-mono text-4xl font-semibold text-amber">{s.value}</p>
              <p className="mt-1 text-sm text-fog">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <h2 className="font-display text-4xl font-bold text-white">Un portail, deux métiers</h2>
        <p className="mt-3 max-w-2xl text-fog">
          La même plateforme pilote vos chantiers de génie civil et la gestion de votre patrimoine immobilier.
        </p>
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <div
              key={s.title}
              className="rounded-lg border border-slate-line bg-slate-card p-6 transition-colors hover:border-amber/50"
            >
              <s.icon className="h-8 w-8 text-amber" strokeWidth={1.5} />
              <h3 className="mt-4 font-display text-xl font-bold text-white">{s.title}</h3>
              <p className="mt-2 text-sm text-fog">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="border-t border-slate-line/60 bg-slate-card">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 py-16 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">Prêt à démarrer votre projet ?</h2>
            <p className="mt-2 text-fog">Déposez votre demande, un ingénieur DUC revient vers vous sous 48h.</p>
          </div>
          <Link
            href="/connexion"
            className="rounded-md bg-amber px-6 py-3 font-body font-semibold text-navy transition-colors hover:bg-amber-dim"
          >
            Déposer ma demande
          </Link>
        </div>
      </section>
    </>
  );
}
