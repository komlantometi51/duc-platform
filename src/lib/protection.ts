/**
 * Pages qui passent par `src/proxy.ts` : connexion, espaces privés et fichiers privés.
 * Toutes les autres sont publiques, identiques pour tout le monde, et gardées par le réseau de Vercel.
 * La même liste est écrite en toutes lettres dans `src/proxy.ts` (Next.js l'exige) ; un test vérifie qu'elles sont identiques.
 */
export const PROTEGEES = ["admin", "equipe", "client", "location", "espace", "transfert", "double-authentification", "connexion", "inscription", "activer", "mot-de-passe-oublie", "nouveau-mot-de-passe", "compte-desactive", "auth", "api"];
/** Adresses des pages publiques, pour les en-têtes de `next.config.ts`. */
export const SOURCE_PUBLIQUE = `/((?!(?:${PROTEGEES.join("|")})(?:/|$)).*)`;
