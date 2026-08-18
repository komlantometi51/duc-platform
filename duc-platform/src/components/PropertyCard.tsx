import { MapPin, Ruler } from "lucide-react";

export type BienCard = {
  id: string;
  titre: string;
  type: string;
  mode: "LOCATION" | "VENTE";
  ville: string;
  prix: number;
  superficie: number;
  photoUrl: string;
};

export default function PropertyCard({ bien }: { bien: BienCard }) {
  const prixFormate = new Intl.NumberFormat("fr-FR").format(bien.prix);

  return (
    <div className="group overflow-hidden rounded-lg border border-slate-line bg-slate-card transition-colors hover:border-amber/50">
      <div
        className="h-48 w-full bg-slate-line bg-cover bg-center"
        style={{ backgroundImage: `url(${bien.photoUrl})` }}
        role="img"
        aria-label={bien.titre}
      />
      <div className="p-5">
        <div className="flex items-center justify-between">
          <span className="rounded bg-navy px-2 py-1 font-mono text-xs uppercase tracking-wide text-amber">
            {bien.mode === "LOCATION" ? "À louer" : "À vendre"}
          </span>
          <span className="text-xs text-fog/70">{bien.type}</span>
        </div>
        <h3 className="mt-3 font-display text-xl font-bold text-white">{bien.titre}</h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-fog">
          <MapPin className="h-4 w-4" /> {bien.ville}
        </p>
        <p className="mt-1 flex items-center gap-1 text-sm text-fog">
          <Ruler className="h-4 w-4" /> {bien.superficie} m²
        </p>
        <p className="mt-4 font-mono text-lg font-semibold text-amber">
          {prixFormate} FCFA {bien.mode === "LOCATION" && <span className="text-sm text-fog">/ mois</span>}
        </p>
      </div>
    </div>
  );
}
