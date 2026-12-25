# Audit des dépôts

Date : 25 décembre 2026. Les trois dépôts demandés ont été lus.

## Résumé
| Dépôt | Nature | État |
|---|---|---|
| duc-platform | Next.js 14, Prisma, NextAuth | Ne peut pas démarrer (fichiers mal placés, dépendances absentes) |
| DUC-CONSTRUCTION- | Next.js 14, Prisma, NextAuth | Le plus complet, mais fonctionne avec des données fictives en mémoire |
| node-site | React, Express, MySQL (« JO Construction ») | Application plus ancienne, modules utiles à reprendre |

## duc-platform
- 1 416 fichiers sur 1 455 étaient des `node_modules` enregistrés dans Git.
- Le projet se trouvait dans un sous-dossier `duc-platform/`.
- Fichiers mal placés :
  - `route.ts` (racine) : connexion NextAuth ;
  - `src/route.ts` : marquer un message comme lu ;
  - `src/lib/route.ts` : téléchargement d'un document ;
  - `(auth)/connexion/page.tsx` : en réalité la page d'administration d'un chantier, donc **aucune page de connexion n'existait** ;
  - `(auth)/connexion/route.ts` : PDF de rapport ; `(client)/mes-chantiers/route.ts` : envoi de document ;
  - `components/page.tsx` : administration des documents.
- Dépendance absente : `@supabase/supabase-js`. `pdfkit` et `uuid` étaient déclarés dans un autre `package.json`.
- Le code utilisait un champ `photosUrl` absent du schéma ; les polices du PDF n'existaient pas.
- Chiffres affichés sans source : « 120+ projets », « 35 ingénieurs », « 10 jours ». **Retirés.**

## DUC-CONSTRUCTION-
Modules repris : catalogue et fiche de bien, carte, chantiers, jalons, matériaux, rapports PDF, documents, messagerie, annonces, personnel, affectations, devis et factures PDF, machines, demandes immobilières, export ZIP, tableau de bord, pages légales, tests.

Problèmes corrigés dans la nouvelle version :
- **Mot de passe commun `password123`** pour tous les comptes, avec boutons de connexion rapide en administrateur.
- Mot de passe par défaut `Initial123!` pour chaque membre du personnel créé.
- 1 779 lignes de fausses données (clients, chantiers, biens) affichées comme réelles.
- Téléphone `+228 90 00 00 01` et adresse `contact@duc-ingenierie.com` non confirmés : remplacés par `[À COMPLÉTER]`.
- Taux de change dollar et livre écrits en dur : retirés, les prix restent en FCFA.
- Réalisations présentées comme livrées avec des photos de banque d'images : retirées.

## node-site
Modules repris : propriétaires, contrats de gestion, baux et locataires, stock de matériaux, demandes de projet par le client, annonces liées à un chantier, fiche client.

Problèmes : mot de passe administrateur `admin123` écrit dans le code, données de démonstration. Un nom et un téléphone de personne réelle figurent dans `schema.sql` : non repris.

Rôle « employé » : non repris, car vous avez demandé trois rôles. Le personnel existe comme fiches et affectations, visibles par le conducteur du chantier.

## Services
- **Supabase** : le compte est connecté mais ne contenait **aucun projet**. Le projet `duc-platform` a été créé à Paris, formule gratuite (0 €).
- **Vercel** : compte connecté, aucun projet n'était relié à `duc-platform`.
- **GitHub** : le dépôt `duc-platform` est **public**. Il ne contient aucun secret, mais le passer en privé est conseillé.
