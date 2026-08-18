export default function Footer() {
  return (
    <footer className="border-t border-slate-line/60 bg-navy">
      <div className="mx-auto max-w-7xl px-6 py-10 text-sm text-fog/70">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <p className="font-display text-lg font-bold text-white">
            DUC<span className="text-amber">.</span>
          </p>
          <p>Génie Civil & Promotion Immobilière — Suivi de chantier en temps réel.</p>
          <p className="font-mono text-xs">© {new Date().getFullYear()} DUC. Tous droits réservés.</p>
        </div>
      </div>
    </footer>
  );
}
