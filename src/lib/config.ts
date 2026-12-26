export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_CLE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

/**
 * Options ajoutées à chaque cookie de session : envoyé par HTTPS seulement (sauf en local, sinon
 * la connexion ne marcherait pas), et jamais envoyé par un autre site. Le cookie reste lisible par
 * le JavaScript de la page : la bibliothèque Supabase en a besoin dans le navigateur.
 */
export const OPTIONS_COOKIE = { secure: SITE_URL.startsWith("https://"), sameSite: "lax" } as const;

/**
 * Contrôle des réglages : mieux vaut un arrêt net avec un message clair qu'un site en ligne qui ne
 * sait pas où est sa base, ou qui emporterait une clé secrète dans le navigateur.
 * Renvoie le problème trouvé, ou `null` si tout va bien. Le contenu des clés n'est jamais affiché.
 */
export function problemeDeReglages(url: string, cle: string, site: string): string | null {
  const manque = [["NEXT_PUBLIC_SUPABASE_URL", url], ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", cle]].filter(([, v]) => !v).map(([n]) => n);
  if (manque.length) return `Réglages manquants : ${manque.join(", ")}. Copiez .env.example en .env.local, ou ajoutez-les dans Vercel.`;
  if (!/^https?:\/\//.test(url)) return "NEXT_PUBLIC_SUPABASE_URL doit commencer par http:// ou https://.";
  // La clé « secret » ou « service_role » ne doit jamais arriver jusqu'au navigateur.
  if (cle.startsWith("sb_secret_") || cle.includes("service_role")) return "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contient une clé secrète. Mettez la clé « publishable ».";
  if (url.startsWith("https") && !site.startsWith("https://")) return "NEXT_PUBLIC_SITE_URL doit commencer par https:// en production.";
  return null;
}
// Au démarrage du serveur du site seulement (NEXT_RUNTIME) : les outils de test n'ont pas ces réglages.
if (typeof window === "undefined" && process.env.NEXT_RUNTIME) {
  const probleme = problemeDeReglages(SUPABASE_URL, SUPABASE_CLE, SITE_URL);
  if (probleme) throw new Error(probleme);
}
