import { SUPABASE_URL } from "./config";

/**
 * Règle de sécurité des scripts (CSP).
 * - Avec une clé : pages de connexion et espaces privés. Chaque page est refaite à chaque visite, avec sa clé unique.
 * - Sans clé : pages de la vitrine. Elles sont les mêmes pour tout le monde et gardées par le réseau de Vercel ;
 *   une clé unique y est impossible. Elles ne montrent aucune donnée privée et aucun mot de passe n'y est saisi.
 */
export function politique(cle?: string) {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' ${cle ? `'nonce-${cle}' 'strict-dynamic'` : "'unsafe-inline'"}${dev ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${SUPABASE_URL} https://tile.openstreetmap.org`,
    "font-src 'self'",
    `connect-src 'self' blob: ${SUPABASE_URL} ${SUPABASE_URL.replace(/^http/, "ws")}`,
    "worker-src 'self'", "manifest-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
    ...(SUPABASE_URL.startsWith("https") ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
