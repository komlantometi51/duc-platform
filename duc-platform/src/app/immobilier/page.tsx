import { prisma } from "@/lib/prisma";
import PropertyCard from "@/components/PropertyCard";

const villes = ["Toutes", "Lomé", "Kara", "Sokodé", "Kpalimé"];
const types = ["Tous", "MAISON", "APPARTEMENT", "TERRAIN", "LOCAL_COMMERCIAL"];

export default async function ImmobilierPage({
  searchParams,
}: {
  searchParams: { ville?: string; type?: string; mode?: string };
}) {
  const where: Record<string, unknown> = {};
  if (searchParams.ville && searchParams.ville !== "Toutes") where.ville = searchParams.ville;
  if (searchParams.type && searchParams.type !== "Tous") where.type = searchParams.type;
  if (searchParams.mode) where.mode = searchParams.mode;

  // NOTE : nécessite une base de données connectée (voir prisma/schema.prisma + npm run prisma:migrate).
  // En attendant d'avoir des données réelles, remplacez cet appel par des données de démo si besoin.
  const biens = await prisma.bien.findMany({ where, orderBy: { createdAt: "desc" } }).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-6 py-16">
      <h1 className="font-display text-5xl font-extrabold text-white">Catalogue immobilier</h1>
      <p className="mt-3 max-w-2xl text-fog">
        Biens à louer ou à vendre, gérés directement par DUC. Filtrez par ville et typologie.
      </p>

      {/* Filtres */}
      <form className="mt-8 flex flex-wrap gap-3" method="get">
        <select
          name="ville"
          defaultValue={searchParams.ville ?? "Toutes"}
          className="rounded-md border border-slate-line bg-slate-card px-4 py-2 text-sm text-white"
        >
          {villes.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <select
          name="type"
          defaultValue={searchParams.type ?? "Tous"}
          className="rounded-md border border-slate-line bg-slate-card px-4 py-2 text-sm text-white"
        >
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-md bg-amber px-5 py-2 text-sm font-semibold text-navy hover:bg-amber-dim"
        >
          Filtrer
        </button>
      </form>

      {/* Résultats */}
      {biens.length === 0 ? (
        <div className="mt-16 rounded-lg border border-dashed border-slate-line p-12 text-center">
          <p className="text-fog">
            Aucun bien à afficher pour le moment. Connectez votre base de données et ajoutez des biens
            via Prisma Studio (<code className="font-mono text-amber">npm run prisma:studio</code>) pour
            les voir apparaître ici.
          </p>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {biens.map((bien) => (
            <PropertyCard
              key={bien.id}
              bien={{
                id: bien.id,
                titre: bien.titre,
                type: bien.type,
                mode: bien.mode as "LOCATION" | "VENTE",
                ville: bien.ville,
                prix: Number(bien.prix),
                superficie: Number(bien.superficie),
                photoUrl: bien.photos[0] ?? "https://placehold.co/600x400/1E293B/CBD5E1?text=DUC",
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
