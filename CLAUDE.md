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
- Quatre espaces séparés : admin, équipe (tout le personnel), client (construction, achat, propriété) et location (logement loué). Personne n'ouvre une page d'un autre espace. Une même personne peut avoir client et location avec un seul compte : colonnes `espace_client` et `espace_location` de `profils`, que seul l'administrateur modifie, jamais la personne elle-même. Le bouton choisi à la connexion ou à l'inscription ne donne aucun droit.
- Un seul administrateur, avec double authentification. Ce rôle ne s'attribue jamais : il se transfère (`docs/TRANSFERT.md`). Aucune adresse e-mail en dur dans le code.
- Le client ne voit que les rapports envoyés par l'administrateur, sans notes internes, noms ni salaires.
- L'effacement des données de test se fait seulement avec l'accord du propriétaire, avant la mise en service.
- Couleurs : #536574, #D6B36A, #F2E5C2, #3D3024, #0F172A.

## Repères techniques
- `src/app/(public)` : vitrine. `src/app/(compte)` : connexion et inscription (trois choix : client, location, employé ; le personnel ne s'inscrit pas). `src/app/{admin,equipe,client,location}` : pages fines des quatre espaces, contenu dans `src/ecrans`. Liste des pages par espace : `src/lib/espaces.ts`.
- Les liens s'écrivent `/espace/…` (code et notifications) : `components/ui/lien.tsx` et `src/app/espace/[[...chemin]]` les mènent à l'espace de la personne.
- `private.mon_role()` renvoie `null` pour un compte inactif, un mot de passe temporaire ou un administrateur sans code (aal2) : tous les droits en dépendent.
- Le reste d'un matériau n'est jamais écrit à la main : `releves_stock` recalcule toute la suite. Un client lit `rapports_client`, jamais `rapports_soir` ni `main_oeuvre`.
- Animations : `src/components/effets`. Halo (`data-halo`), inclinaison (`data-incliner`), apparition (`.reveler`) et curseur : pages publiques seulement. Les espaces privés n'ont que le court enfoncement des boutons et « Retour en haut ».
- Accueil : `src/components/public/accueil.tsx`. Essai en 3D sur `/essai-accueil` (caché, `src/components/chantier3d`), non retenu : le propriétaire garde l'accueil actuel (décision du 30 décembre 2026). Images de remplacement dans `public/images/chantier`, à refaire si la scène change ; « Modèle de démonstration » reste affiché.
- Visites 3D (`/tour` et `/visite-virtuelle`) : `src/components/parcours`, un visiteur marche dans des volumes 3D de `public/3d/v1`, faits par `rendus/cuire.py` (`rendus/SOURCES.md`). Un fichier changé après une mise en ligne va dans un nouveau dossier `v2`. Version en images pour les appareils modestes. Ancienne maison témoin : `/visite-virtuelle/maison`.
- Rapport hors réseau : `src/lib/hors-ligne.ts` et `public/sw.js`.
- `supabase/migrations` : seule source de vérité de la base. Toute table a la RLS activée.
- Dans une règle de lecture ou une liste, comparer à une liste calculée une fois (`projet_id = any ((select private.projets_diriges())::uuid[])`), jamais une fonction appelée pour chaque ligne : sinon la page dépasse la limite de temps.
- Les droits sont appliqués par la base (RLS et déclencheurs du schéma `private`), l'interface ne fait que les refléter.
- La clé `service_role` n'est jamais utilisée par le site.
- Les fichiers vont du navigateur au stockage Supabase, puis la fonction Edge `verifier-fichier` contrôle leur contenu (documents et pièces jointes).
- E-mails (inscription, mot de passe oublié) : envoyés par Supabase, réglages et textes dans `docs/EMAILS.md` et `supabase/templates`. Les liens passent par `/activer#…`, valables sur tout appareil. Les trois limites d'envoi sont distinguées par `attenteAuth` (`src/lib/erreurs.ts`).
- La fonction Edge `creer-compte` donne un lien d'activation, ou un identifiant avec un mot de passe temporaire pour le personnel sans e-mail. Elle exige l'administrateur avec son code.
- Le stock change seulement par `mouvements_stock`, l'état d'une machine par `interventions_machine`.
- Les informations de l'entreprise sont dans la table `parametres`, modifiable dans Espace > Paramètres.
- Pages publiques : identiques pour tous, gardées 60 s en mémoire, sans cookie ni nonce ; après un enregistrement, `rafraichir(table)` (`src/lib/rafraichir.ts`) les renouvelle. Les pages avec session passent par `src/proxy.ts` ; sa liste est celle de `src/lib/protection.ts`.
- Temps réel : seulement `useDirect` (`src/lib/direct.ts`), sur une conversation ouverte ou les notifications. Les nombres du menu viennent de la fonction `compteurs`, jamais du temps réel.
- Toute liste qui grandit est affichée page par page (`src/lib/pages.ts`, composant `Pages`), et ses totaux sont calculés par la base (`totaux_mois`), jamais en additionnant les lignes reçues.
- Dans un espace privé, un lien passe par `components/ui/lien.tsx` : la page n'est préparée que lorsqu'on vise le lien.
- Next.js 16 : le fichier d'interception s'appelle `src/proxy.ts`.

## Commandes
- `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`
- `npm test` : tests unitaires
- `npx supabase start` puis `npm run test:droits` : droits de chaque rôle sur une base locale
- `npm run test:e2e` : parcours Playwright (base locale démarrée). Le projet `remise` efface et transfère la base locale : il passe en dernier.
- Essais de charge : `docs/RAPPORT-CHARGE.md`, dossier `tests/charge`. Base locale et comptes fictifs seulement ; jamais vers Vercel ni la base en ligne.
