export default function ProjectProgress({ pct }: { pct: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-fog">Avancement Général</span>
        <span className="font-mono text-2xl font-bold text-amber">{pct}%</span>
      </div>
      <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-navy">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-dim to-amber transition-all"
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </div>
  );
}
