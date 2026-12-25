import { LOGO } from "@/components/logo-traces";

/** Logo complet. Sur fond sombre, passer `clair`. */
export function Logo({ clair = false, className = "h-11 w-auto" }: { clair?: boolean; className?: string }) {
  const encre = clair ? "#ffffff" : "#0F172A";
  return (
    <svg viewBox={`0 0 ${LOGO.largeur} ${LOGO.hauteur}`} className={className} role="img" aria-label="DUC Ingénierie">
      <path d={LOGO.toit} fill="#D6B36A" />
      <path d={LOGO.duc} fill={encre} />
      <path d={LOGO.point} fill="#D6B36A" />
      <path d={LOGO.ingenierie} fill={clair ? "#F2E5C2" : "#536574"} />
    </svg>
  );
}
