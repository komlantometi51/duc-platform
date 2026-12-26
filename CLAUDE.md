# DUC Ingénierie : règles du projet

## Règles données par le propriétaire
- Le propriétaire n'est pas développeur : lui parler en français simple.
- Technologies : Next.js, TypeScript, Tailwind, Supabase (remplace Prisma et NextAuth), Vercel. Pas de Netlify.
- Aucun secret dans GitHub.
- Aucune donnée inventée : écrire `[À COMPLÉTER]`.
- Demander son accord avant de supprimer des données existantes, de dépenser de l'argent ou d'acheter un domaine.
- Ne jamais dire qu'un test a réussi sans l'avoir lancé.
- S'arrêter seulement pour un accès manquant, une information indispensable ou une action qui demande son accord.
- Prix en FCFA. Rôles : administrateur, chef de département (BTP ou immobilier), chef de chantier, secrétaire (documents, messages, annonces, saisie des paiements ; ni comptes ni rôles), employé, client (maître d'ouvrage, propriétaire, locataire, acheteur). Personne ne change son propre rôle.
- Le cahier des charges PDF est prioritaire pour les fonctionnalités, sauf sa partie III (non réalisée). Voir `PLAN.md`.
- Une transaction ne se supprime jamais : elle se corrige ou s'annule avec un motif, et reste dans l'historique.
- Les annonces d'affectation sont visibles par le personnel seulement.
- Une conversation privée n'est visible que par ses deux participants, même pour l'administrateur, qui voit en plus les groupes de chantier.
- Les chantiers sont localisés, jamais les personnes.
- Couleurs : #536574, #D6B36A, #F2E5C2, #3D3024, #0F172A.

## Repères techniques
- `src/app/(public)` : vitrine. `src/app/(compte)` : connexion et inscription. `src/app/espace` : espace connecté (tous rôles).
- `supabase/migrations` : seule source de vérité de la base. Toute table a la RLS activée.
- Les droits sont appliqués par la base (RLS et déclencheurs du schéma `private`), l'interface ne fait que les refléter.
- La clé `service_role` n'est jamais utilisée par le site.
- Les fichiers vont du navigateur au stockage Supabase, puis la fonction Edge `verifier-fichier` contrôle leur contenu (documents et pièces jointes).
- La fonction Edge `creer-compte` donne à l'administrateur un lien d'activation. Elle ne fixe jamais de mot de passe et refuse un compte déjà activé.
- Le stock change seulement par `mouvements_stock`, l'état d'une machine par `interventions_machine`.
- Les informations de l'entreprise sont dans la table `parametres`, modifiable dans Espace > Paramètres.
- Next.js 16 : le fichier d'interception s'appelle `src/proxy.ts`.

## Commandes
- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm test` : tests unitaires
- `npx supabase start` puis `npm run test:droits` : droits de chaque rôle sur une base locale
- `npm run test:e2e` : parcours Playwright (base locale démarrée)
