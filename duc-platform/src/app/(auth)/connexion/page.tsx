import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import RapportForm from "@/components/admin/RapportForm";
import {
  updateMateriauStatut,
  updateProjetAvancement,
} from "@/app/(admin)/admin/projets/[id]/actions";
import { StatutMateriau } from "@prisma/client";
import { CheckCircle2, Clock, AlertTriangle } from "lucide-react";
import Link from "next/link";

const statutIcon = {
  RECU: <CheckCircle2 className="h-5 w-5 text-signal" />,
  MANQUANT: <AlertTriangle className="h-5 w-5 text-alert" />,
  COMMANDE: <Clock className="h-5 w-5 text-fog/40" />,
};

export default async function AdminProjetDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const projet = await prisma.projetConstruction.findUnique({
    where: { id: params.id },
    include: {
      client: { select: { nom: true, prenom: true } },
      materiaux: { orderBy: { nom: "asc" } },
      rapports: { orderBy: { dateVisite: "desc" } },
    },
  });

  if (!projet) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-amber">
        Client: {projet.client.prenom} {projet.client.nom}
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold text-white md:text-5xl">
        {projet.nom}
      </h1>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Publication de rapport */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Publier un rapport de chantier
            </h2>
            <div className="mt-4">
              <RapportForm projetId={projet.id} />
            </div>
          </div>

          {/* Historique des rapports */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Historique des rapports
            </h2>
            <ul className="mt-4 divide-y divide-slate-line">
              {projet.rapports.map((rapport) => (
                <li
                  key={rapport.id}
                  className="flex items-start justify-between gap-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      Rapport du{" "}
                      {rapport.dateVisite.toLocaleDateString("fr-FR")}
                    </p>
                    <p className="mt-1 text-sm text-fog">{rapport.contenu}</p>
                    {rapport.photosUrl.length > 0 && (
                      <p className="text-xs text-amber mt-1">
                        {rapport.photosUrl.length} photo(s) jointe(s)
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/api/rapports/${rapport.id}/pdf`}
                    target="_blank"
                    className="flex-shrink-0 rounded-md border border-slate-line px-3 py-1.5 text-xs font-medium text-white transition-colors hover:border-amber hover:text-amber"
                  >
                    Télécharger
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-6">
          {/* Gestion de l'avancement */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Avancement du projet
            </h2>
            <form
              action={updateProjetAvancement.bind(null, projet.id)}
              className="mt-4 flex items-center gap-2"
            >
              <input
                type="number"
                name="avancement"
                defaultValue={projet.avancementPct}
                min="0"
                max="100"
                className="w-24 rounded-md border border-slate-line bg-navy px-3 py-2 text-center font-mono text-white"
              />
              <span className="font-mono text-xl text-amber">%</span>
              <button
                type="submit"
                className="ml-auto rounded-md bg-amber px-3 py-2 text-sm font-semibold text-navy"
              >
                Mettre à jour
              </button>
            </form>
          </div>

          {/* Gestion des matériaux */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Gestion des matériaux
            </h2>
            <ul className="mt-4 divide-y divide-slate-line">
              {projet.materiaux.map((mat) => (
                <li
                  key={mat.id}
                  className="flex items-center justify-between py-3"
                >
                  <div>
                    <p className="text-sm text-white">{mat.nom}</p>
                    <p className="text-xs text-fog">
                      {mat.quantite} {mat.unite}
                    </p>
                  </div>
                  <form className="flex items-center gap-2">
                    {Object.values(StatutMateriau).map((statut) => (
                      <button
                        key={statut}
                        formAction={updateMateriauStatut.bind(
                          null,
                          mat.id,
                          projet.id,
                          statut,
                        )}
                        title={`Marquer comme ${statut.toLowerCase()}`}
                        className={`rounded p-1.5 ${mat.statut === statut ? "bg-amber/20" : "hover:bg-slate-line"}`}
                      >
                        {statutIcon[statut]}
                      </button>
                    ))}
                  </form>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
