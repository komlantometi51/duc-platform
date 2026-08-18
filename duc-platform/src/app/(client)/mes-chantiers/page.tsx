import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CheckCircle2, Clock, AlertTriangle, FileText } from "lucide-react";
import ProjectProgress from "@/components/ProjectProgress";
import ChatPanel from "@/components/ChatPanel";

const statutIcon = {
  TERMINE: <CheckCircle2 className="h-5 w-5 text-signal" />,
  EN_COURS: <Clock className="h-5 w-5 text-amber" />,
  A_VENIR: <Clock className="h-5 w-5 text-fog/40" />,
  // Ajout pour correspondre au schéma
  RECU: <CheckCircle2 className="h-5 w-5 text-signal" />,
  MANQUANT: <AlertTriangle className="h-5 w-5 text-alert" />,
  COMMANDE: <Clock className="h-5 w-5 text-fog/40" />,
};

export default async function MesChantiersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/connexion");
  }

  const projet = await prisma.projetConstruction.findFirst({
    where: { clientId: session.user.id },
    include: {
      jalons: true,
      materiaux: true,
      rapports: { orderBy: { createdAt: "desc" } },
    },
  });

  // NOTE: Le schéma ne lie pas un projet à un conducteur de travaux spécifique.
  // Pour cette démo, nous prenons le premier conducteur de travaux de la base.
  // En production, il faudrait un champ `conducteurId` sur le modèle `ProjetConstruction`.
  const conducteur = await prisma.user.findFirst({
    where: { role: "CONDUCTEUR_TRAVAUX" },
  });

  if (!projet || !conducteur) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-16 text-center">
        <h1 className="font-display text-4xl font-extrabold text-white">
          Aucun projet en cours
        </h1>
        <p className="mt-4 text-fog">
          Contactez DUC pour démarrer votre prochain chantier.
        </p>
      </div>
    );
  }

  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { expediteurId: session.user.id, destinataireId: conducteur.id },
        { expediteurId: conducteur.id, destinataireId: session.user.id },
      ],
    },
    include: { expediteur: { select: { prenom: true, nom: true } } },
    orderBy: { createdAt: "asc" },
  });

  const p = projet;
  const budgetRestant = p.budgetTotal.toNumber() - p.budgetDepense.toNumber();
  const dernierRapport = p.rapports[0];

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="font-mono text-sm uppercase tracking-widest text-amber">
        Projet en cours
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold text-white md:text-5xl">
        {p.nom}
      </h1>
      <p className="mt-2 text-fog">
        {p.localisation} · Début le {p.dateDebut?.toLocaleDateString("fr-FR")} ·
        Livraison estimée le {p.dateLivraisonEst?.toLocaleDateString("fr-FR")}
      </p>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-5">
        {/* Colonne principale avec les détails du projet */}
        <div className="space-y-6 lg:col-span-3">
          {/* Avancement + jalons */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <ProjectProgress pct={p.avancementPct} />
            <div className="mt-8 flex flex-wrap gap-6">
              {p.jalons.map((j) => (
                <div key={j.id} className="flex items-center gap-2">
                  {statutIcon[j.statut as keyof typeof statutIcon]}
                  <span className="text-sm text-white">{j.nom}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Budget */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Bilan financier
            </h2>
            <dl className="mt-4 space-y-3 font-mono text-sm">
              <div className="flex justify-between">
                <dt className="text-fog">Budget total</dt>
                <dd className="text-white">
                  {p.budgetTotal.toNumber().toLocaleString("fr-FR")} FCFA
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fog">Dépensé</dt>
                <dd className="text-amber">
                  {p.budgetDepense.toNumber().toLocaleString("fr-FR")} FCFA
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-line pt-3">
                <dt className="text-fog">Restant</dt>
                <dd className="text-signal">
                  {budgetRestant.toLocaleString("fr-FR")} FCFA
                </dd>
              </div>
            </dl>
          </div>

          {/* Matériaux */}
          <div className="rounded-lg border border-slate-line bg-slate-card p-6">
            <h2 className="font-display text-lg font-bold text-white">
              Matériaux de chantier
            </h2>
            <ul className="mt-4 divide-y divide-slate-line">
              {p.materiaux.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between py-3"
                >
                  <div className="flex items-center gap-3">
                    {statutIcon[m.statut]}
                    <span className="text-sm text-white">{m.nom}</span>
                  </div>
                  <span className="font-mono text-sm text-fog">
                    {m.quantite.toString()} {m.unite}{" "}
                    {m.referenceRecu && `(${m.referenceRecu})`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Dernier rapport */}
          {dernierRapport && (
            <div className="rounded-lg border border-slate-line bg-slate-card p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Dernier rapport d'ingénieur
              </h2>
              <p className="mt-3 text-sm text-fog">
                Rapport de visite du{" "}
                {dernierRapport.dateVisite.toLocaleDateString("fr-FR")} :{" "}
                {dernierRapport.contenu}
              </p>
              <Link
                href={`/api/rapports/${dernierRapport.id}/pdf`}
                target="_blank"
                className="mt-4 inline-flex items-center gap-2 rounded-md border border-slate-line px-4 py-2 text-sm font-medium text-white transition-colors hover:border-amber hover:text-amber"
              >
                <FileText className="h-4 w-4" /> Télécharger le PDF
              </Link>
            </div>
          )}
        </div>

        {/* Colonne latérale avec le chat */}
        <div className="lg:col-span-2">
          <ChatPanel
            initialMessages={messages}
            currentUser={session.user}
            recipient={conducteur}
          />
        </div>
      </div>
    </div>
  );
}
