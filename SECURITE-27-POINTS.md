# Les 27 protections, point par point

Contrôle fait le 26 décembre 2026 sur le site DUC Ingénierie, par essais réels sur la base **locale**
et par lecture du site **en ligne** (https://duc-platform.vercel.app). Aucune donnée réelle n'a été
touchée. Aucune clé n'est recopiée ici.

**Résumé :** 21 points étaient déjà en place, **5 ont été corrigés aujourd'hui**, 1 ne s'applique pas.
Il reste **4 actions qui n'appartiennent qu'à vous** (trois interrupteurs chez Supabase et les
sauvegardes), détaillées à la fin.

| # | Protection | État |
|---|---|---|
| 1 | Vraie authentification | Fait |
| 2 | Clés API cachées | Fait |
| 3 | Base protégée (RLS) | Fait |
| 4 | HTTPS forcé | Fait |
| 5 | Mots de passe hachés | Fait |
| 6 | Formulaires validés côté serveur | Fait |
| 7 | Protection XSS | Fait |
| 8 | Journal et surveillance | **Corrigé** (tableau de surveillance ajouté) |
| 9 | Routes admin verrouillées | Fait |
| 10 | Requêtes paramétrées | Fait |
| 11 | Variables d'environnement vérifiées | **Corrigé** (contrôle au démarrage) |
| 12 | Limites de tentatives | **Corrigé** (adresse du visiteur fiable) |
| 13 | CORS restreint | **Corrigé** (plus d'étoile) |
| 14 | En-têtes de sécurité | Fait |
| 15 | Cookies de session sécurisés | **Corrigé** (`secure` + `sameSite`) |
| 16 | Protection CSRF | Fait |
| 17 | Expiration des liens de réinitialisation | Fait en local, **à confirmer en ligne par vous** |
| 18 | Types et tailles de fichiers limités | Fait |
| 19 | Prix et paiements vérifiés côté serveur | Fait |
| 20 | Mode debug désactivé | Fait |
| 21 | Dépendances vulnérables | Fait (zéro) |
| 22 | Paquets inutilisés | Fait (aucun) |
| 23 | Fichiers exposés | Fait (aucun) |
| 24 | Identifiants dans l'historique Git | Fait (aucun) |
| 25 | Clés compromises | Non applicable (rien n'a fuité) |
| 26 | Audit complet | Fait |
| 27 | Tests des protections | Fait |

---

## ACCÈS ET COMPTES

### 1. Vraie authentification — **fait**
Les comptes sont gérés par Supabase Auth (jamais par du code maison). À chaque page privée, le
serveur relit la session, et la base recalcule le rôle à chaque requête.
**Preuves :** en ligne, `/admin`, `/equipe`, `/client` et `/location` répondent **307** vers
`/connexion?suite=…` sans session. Les 214 parcours de navigateur comprennent un essai par rôle
(administrateur, chef de département, chef de chantier, secrétaire, employé, client, locataire,
candidat) : chacun ouvre ses pages et se fait refuser celles des autres.
Un seul administrateur, avec double authentification : sans le code à six chiffres, `private.mon_role()`
renvoie `null`, donc **aucun** droit. Essai : `3 admin sans code change le mot de passe => REFUS
insufficient_aal`.

### 2. Clés API cachées — **fait**
Le site n'utilise que la clé **publiable** (faite pour le navigateur) ; la clé **secrète**
(`service_role`) n'apparaît nulle part dans le code du site.
**Preuves :** `grep service_role src/` → aucun résultat. Aucun fichier `.env` n'est suivi par Git
(seul `.env.example`, sans valeurs). `.gitignore` couvre `.env`, `.env.*` et `*.pem`.
La clé secrète n'est connue que des deux fonctions Edge, qui la lisent dans les réglages Supabase.
**Ajouté aujourd'hui :** le site refuse de démarrer si on lui donne par erreur une clé secrète à la
place de la clé publiable (voir point 11).

### 3. Base protégée (RLS) — **fait**
**Preuve :** les **48 tables** du schéma `public` ont la protection par ligne active et au moins une
règle (relevé complet en base). Le schéma `private` (fonctions internes, compteurs) n'est tout
simplement pas joignable depuis l'extérieur : une tentative d'y accéder répond
`PGRST106 Invalid schema: private. Only the following schemas are exposed: public, graphql_public`.
Les 189 tests de droits et le fichier d'attaques vérifient, rôle par rôle, qu'un client ne lit ni les
salaires, ni les rapports internes, ni le chantier d'un autre.

### 4. HTTPS forcé — **fait**
**Preuves :** `http://duc-platform.vercel.app` répond **308** vers `https://…`. L'en-tête
`Strict-Transport-Security: max-age=63072000; includeSubDomains; preload` est présent sur toutes les
pages. La politique de sécurité ajoute `upgrade-insecure-requests`.

### 5. Mots de passe hachés — **fait**
Aucune table du site ne contient de mot de passe : la seule colonne qui y ressemble,
`profils.mot_de_passe_temporaire`, est un **oui/non** (type `boolean`).
**Preuve :** dans `auth.users`, le mot de passe est stocké au format **bcrypt** (`$2a$10$…`,
60 caractères). C'est Supabase qui le calcule, jamais nous.

### 6. Formulaires validés côté serveur — **fait**
Chaque formulaire passe par un schéma de contrôle (longueurs, types, listes de valeurs) exécuté sur le
serveur, puis la base revérifie tout (contraintes et déclencheurs). Le navigateur ne décide de rien.
**Preuves :** essais du fichier d'attaques — un client qui demande le rôle `ADMIN` à l'inscription
obtient `CLIENT` ; un chantier créé avec le statut « en cours » est refusé ; un auteur de message
usurpé est réécrit. Le texte de recherche est nettoyé avant toute requête (seules lettres, chiffres,
espace et `@._+'-`), ce qui ferme aussi l'injection de filtres.

### 7. Protection XSS — **fait**
React échappe tout ce qu'il affiche. Un seul endroit écrit du HTML brut : la fiche d'entreprise au
format moteur de recherche, dont les `<` sont remplacés.
**Preuves :** injection `<svg onload=alert(1)>"><script>alert(1)</script>` dans `?q=` et `?suite=` sur
trois pages : **aucune** trace du code dans la réponse. Politique de sécurité du contenu stricte en
ligne : `script-src 'self' 'nonce-…' 'strict-dynamic'`, `object-src 'none'`, `frame-ancestors 'none'`.

### 8. Journal et surveillance — **corrigé**
Le journal existait déjà : chaque création, modification et suppression est enregistrée avec l'auteur,
l'heure et les champs touchés, et il ne peut être ni modifié ni effacé depuis le site.
**Ce qui manquait :** rien ne montrait une activité anormale.
**Ajouté :** un bloc **« Surveillance des dernières 24 heures »** en haut de *Espace > Journal*
(administrateur seulement). Il compte les envois surveillés (contacts, messages, demandes, documents)
et les mouvements de comptes (connexions, changements de mot de passe, invitations, double
authentification), avec l'heure du dernier. Aucun contenu de conversation n'y apparaît.
**Preuve :** 3 nouveaux tests — l'administrateur voit le tableau, un client reçoit une liste vide, un
visiteur sans compte est refusé.

### 9. Routes admin verrouillées — **fait**
Trois verrous successifs : le filtre d'entrée (`src/proxy.ts`) renvoie à la connexion, chaque page
appelle `avoir("admin")` (31 contrôles d'espace, dont 8 pages réservées à l'administrateur), et la
base refuse de toute façon les données.
**Preuve :** `3 client/ouvrier/chef/secrétaire/chef de département se nomme administrateur => REFUS
42501` pour les cinq rôles, et le même refus pour « efface les données » et « demande un transfert ».

---

## SERVEUR ET SESSIONS

### 10. Requêtes paramétrées — **fait**
Le site ne compose jamais de SQL : il passe par l'interface de Supabase, qui envoie des requêtes
paramétrées. Dans la base, le seul SQL construit par assemblage se trouve dans les fichiers
d'installation, avec des noms de tables écrits en dur et les protections `%I` / `%L` de PostgreSQL.
**Preuve :** aucune concaténation de chaîne SQL dans `src/`.

### 11. Variables d'environnement vérifiées — **corrigé**
**Avant :** un réglage oublié donnait un site en ligne silencieusement cassé.
**Maintenant :** au démarrage du serveur, le site s'arrête avec un message clair s'il manque l'adresse
de la base ou la clé publiable, si l'adresse ne commence pas par `http`, si l'adresse du site n'est pas
en `https` en production, ou **si une clé secrète a été mise à la place de la clé publiable**. Le
message ne montre jamais le contenu d'une clé.
**Preuve :** 9 tests unitaires, dont un qui vérifie qu'une clé secrète n'apparaît pas dans le message.

### 12. Limites de tentatives — **corrigé**
Les limites existaient : 5 messages de contact par heure et par adresse, 200 par jour au total,
30 messages par minute, 10 demandes immobilières par jour, 60 documents par heure.
**Le défaut :** l'adresse du visiteur était lue dans la **première** valeur de l'en-tête
`x-forwarded-for`, que n'importe quel robot écrit lui-même ; il suffisait d'en changer pour envoyer
sans limite.
**Corrigé :** l'adresse est maintenant celle posée par l'hébergeur (`cf-connecting-ip`, réécrite par le
serveur de façade), sinon la **dernière** valeur de `x-forwarded-for`, celle qu'ajoute le serveur le
plus proche.
**Preuve :** nouveau test — six envois avec une adresse différente écrite à chaque fois dans
`x-forwarded-for` : le sixième est **refusé** (« Trop de demandes »). Avant la correction, les six
passaient.
*Réserve :* les limites de **connexion** (mauvais mots de passe) sont celles de Supabase ; elles ne
peuvent pas être lues d'ici. À vérifier dans votre tableau de bord (voir la fin).

### 13. CORS restreint — **corrigé**
**Avant :** les deux fonctions Edge répondaient `Access-Control-Allow-Origin: *`, c'est-à-dire
« n'importe quel site peut m'appeler depuis un navigateur ».
**Maintenant :** seules les adresses du site sont acceptées (le site en ligne, ses aperçus
`duc-platform-….vercel.app`, et la machine locale pour le développement), avec `Vary: Origin`.
Les fonctions vérifiaient déjà le jeton, le rôle et la double authentification : c'est une protection
de plus, pas la seule.
**Preuve :** les deux fonctions passent le contrôle de types Deno ; essais existants inchangés —
`8 creer-compte inviter, sans jeton => 401`, `…, client => 403 Action réservée à l'administrateur`.

### 14. En-têtes de sécurité — **fait**
Relevés en ligne : `strict-transport-security`, `x-content-type-options: nosniff`,
`x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`,
`permissions-policy: camera=(), microphone=(), geolocation=(self), payment=()`,
`cross-origin-opener-policy: same-origin`, `content-security-policy` avec nonce.
L'en-tête `x-powered-by` est retiré.

### 15. Cookies de session sécurisés — **corrigé**
**Avant :** la bibliothèque posait ses cookies sans `secure` ni `sameSite`.
**Maintenant :** tous les cookies de session sont marqués `secure` (envoyés par HTTPS seulement, sauf
en local où le site tourne en `http`) et `sameSite: lax` (jamais envoyés par un autre site).
Le cookie reste lisible par le JavaScript de la page : la bibliothèque Supabase en a besoin dans le
navigateur. Ce qui protège ici, c'est la politique de sécurité du contenu (point 7) : aucun script
extérieur ne peut s'exécuter.

### 16. Protection CSRF — **fait**
Toutes les routes d'adresse (`/api/…`) sont en **lecture seule** (10 routes, toutes `GET`). Les
écritures passent par les actions de serveur de Next.js, qui compare l'origine de la demande à celle
du site.
**Preuve :** une demande d'action envoyée avec `Origin: https://pirate.example` est **refusée** —
journal du serveur : « `x-forwarded-host` … does not match `origin` … Aborting the action. »

### 17. Expiration des liens de réinitialisation — **fait en local, à confirmer en ligne**
Réglages du projet : lien de réinitialisation valable **1 heure** (`otp_expiry: 3600`), jeton de
session 1 heure, rotation des jetons de rafraîchissement activée, lien d'activation à usage unique.
Ces valeurs sont celles du fichier de réglages ; les valeurs **en ligne** ne peuvent pas être lues
d'ici. Elles se vérifient en deux clics (voir la fin).

---

## FICHIERS, PAIEMENTS ET CODE

### 18. Types et tailles de fichiers — **fait**
Les limites sont posées sur le stockage lui-même, donc appliquées par le serveur, pas par la page :
vitrine et photos de chantier **5 Mo** (JPEG, PNG, WebP) ; documents et pièces jointes **20 Mo** (PDF,
images, Word, Excel) ; visites 3D **25 Mo**. Ensuite, la fonction `verifier-fichier` ouvre le fichier
et compare sa **signature réelle** à son extension : un programme renommé en `.pdf` est supprimé.
**Preuves :** `2b dépôt .bat => REFUS` ; `2 remplacement par un programme => REFUS` ; le rapport du
soir de 3 Mo est maintenant refusé (point ci-dessous).
**Ajouté aujourd'hui :** un rapport du soir est limité (5000 caractères pour les travaux, 2000 pour
les autres textes, 40 matériaux, 20 photos, 300 personnes, 150 ko au total).
**Preuve :** `7 rapport du soir de 3 Mo => REFUS 23514 Ce rapport est trop long.` (il passait avant).

### 19. Prix et paiements vérifiés côté serveur — **fait**
Il n'y a **pas de paiement en ligne** sur le site : les paiements sont saisis par l'entreprise. Tous
les totaux sont calculés par la base, jamais envoyés par le navigateur : le total d'une facture, le
montant déjà payé et le statut « payée » sont réécrits par des déclencheurs. Un paiement supérieur au
reste dû est refusé, et une facture ne peut pas être passée à « payée » à la main.
**Preuve :** `private.preparer_paiement` et `private.solder_facture` ; essais de rôles : un client ne
crée ni paiement ni facture, une secrétaire saisit mais ne corrige ni n'annule.
Règle respectée : **une transaction ne se supprime jamais**, elle se corrige ou s'annule avec un motif
et reste dans l'historique.

### 20. Mode debug désactivé — **fait**
Aucun `console.log` dans le code du site. Aucune carte de source (`.js.map`) publiée. Les pages
d'erreur montrent un message simple, jamais le détail technique. L'en-tête `x-powered-by` est retiré.

### 21. Dépendances vulnérables — **fait**
`npm audit` : **0 vulnérabilité** (avec et sans les outils de développement).

### 22. Paquets inutilisés — **fait**
Les 13 paquets du site sont tous utilisés (vérifié un par un). Rien à retirer.

### 23. Fichiers exposés — **fait**
Essais sur le site en ligne : `/.env`, `/.env.local`, `/.env.production`, `/.git/config`, `/.git/HEAD`,
`/supabase/config.jsonc`, `/package.json`, `/next.config.ts`, `/AUDIT-SECURITE.md`, `/CLAUDE.md`,
`/backup.sql`, `/dump.sql` → **404 partout**.

### 24. Identifiants dans l'historique Git — **fait, rien trouvé**
Recherche sur les **34 commits** et toutes les branches (jetons JWT, `sb_secret_`, `service_role`,
clés AWS, clés privées, fichiers `.env`, `.pem`, `.key`) : **aucun identifiant du projet**.
Un seul fichier contient des motifs qui ressemblent à des clés : `node_modules/pdfkit/.yarn/releases/
yarn-4.16.0.cjs`, un outil recopié par erreur dans le tout premier commit et retiré depuis — ce sont
des morceaux de programme, pas des clés. **Aucune réécriture d'historique n'est nécessaire.**

### 25. Clés compromises — **non applicable**
Rien n'a fuité (points 2, 23 et 24), donc **aucune clé n'est à remplacer**. Il reste une précaution
d'hygiène, qui n'est pas une fuite : l'**ancienne clé `anon`** du projet Supabase est encore active
alors que le site utilise la nouvelle clé publiable. La désactiver est un clic (voir la fin).
Si un jour une clé venait à fuiter, la marche à suivre est : Supabase → *Project Settings* → *API Keys*
→ créer la nouvelle clé, la coller dans Vercel (*Settings* → *Environment Variables*), redéployer,
puis seulement désactiver l'ancienne. Je vous accompagnerai à ce moment-là.

---

## CONTRÔLE FINAL

### 26. Audit complet — **fait**
Celui du 26 décembre (`AUDIT-SECURITE.md`) reste valable : le point critique et les deux points élevés
ont été corrigés et revérifiés. Le présent document reprend les 27 protections une par une et corrige
cinq points supplémentaires (8, 11, 12, 13, 15) ainsi que la taille des rapports.

### 27. Tests après corrections — **fait**
Tout a été relancé après les corrections :

| Contrôle | Résultat |
|---|---|
| Types (`npm run typecheck`) | aucune erreur |
| Qualité du code (`npm run lint`) | aucun avertissement |
| Tests unitaires (`npm test`) | **47 / 47** (dont 9 nouveaux sur les réglages) |
| Droits de chaque rôle (`npm run test:droits`) | **189 / 189** (dont 7 nouveaux sur la sécurité) |
| Attaques et fonctions Edge (`npm run test:audit`) | **3 / 3** |
| Construction du site (`npm run build`) | réussie |
| Parcours de navigateur (ordinateur, téléphone, tablette) | **214 / 214** |

Le navigateur Edge n'est pas installé sur la machine de travail : ses parcours n'ont pas tourné.

---

## Mise en ligne (26 décembre 2026, soir)

Tout ce qui précède est **en service** sur https://duc-platform.vercel.app :

- base : migrations `tour` et `securite` appliquées (6 colonnes de la tour, table `tour_tranches`
  protégée par 4 règles, déclencheur de taille des rapports, fonctions de surveillance) ;
  **aucune donnée touchée** (mêmes comptes qu'avant, 0 message de contact supprimé) ;
- fonctions Edge `creer-compte` et `verifier-fichier` redéployées avec le CORS restreint.
  Contrôle en ligne : une demande venant de `https://pirate.example` ne reçoit **pas** son origine en
  retour, donc le navigateur bloque la réponse ; sans jeton, la fonction répond toujours 401 ;
- site : déploiement `fa81261` **prêt**. Pages publiques en 0,14 à 0,58 s, `/admin`, `/equipe`,
  `/client`, `/location` et `/espace/journal` en **307** vers la connexion, en-têtes de sécurité tous
  présents, aucune erreur d'exécution dans l'heure qui a suivi.

Les deux seules remarques du conseiller Supabase restent celles déjà expliquées : les tables internes
`private.compteurs` et `private.tentatives` (hors d'atteinte depuis l'extérieur) et la protection
contre les mots de passe divulgués, qui vous revient.

## Ce qui n'appartient qu'à vous (4 actions, environ 10 minutes)

Je ne peux pas faire ces réglages à votre place : ils se trouvent dans votre tableau de bord Supabase.

1. **Changement de mot de passe protégé.** Supabase → *Authentication* → *Sign In / Providers* →
   cocher **« Secure password change »**. Aujourd'hui, un navigateur laissé ouvert suffit pour changer
   le mot de passe d'un employé ou d'un client (preuve : `3 changement de mot de passe sans redonner
   l'ancien => OK`). Vous, l'administrateur, êtes déjà protégé par la double authentification.
2. **Mots de passe trop connus refusés.** Même page → cocher **« Leaked password protection »**.
   Preuve : `Password123` est accepté aujourd'hui ; le conseiller Supabase le signale aussi.
3. **Ancienne clé `anon` désactivée.** Supabase → *Project Settings* → *API Keys* → désactiver
   l'ancienne clé `anon`. Le site n'en a plus besoin : il utilise la clé publiable.
   Pendant que vous y êtes, vérifiez *Authentication* → *Rate Limits* : **30** connexions et
   inscriptions par 5 minutes et par adresse, et *Email* → lien de réinitialisation valable **1 heure**
   (ce sont les valeurs d'origine de Supabase ; c'est le point 17).
4. **Sauvegardes.** Vérifier dans *Database* → *Backups* à quelle fréquence la base est sauvegardée et
   combien de temps les copies sont gardées, puis écrire en deux lignes qui restaure et en combien de
   temps. C'est le seul point de l'audit qui reste entièrement ouvert.

Dites-moi quand c'est fait : je relancerai les essais pour confirmer, en une minute.

## Ce qui n'a pas pu être vérifié d'ici

- Les réglages **en ligne** de Supabase Auth (durées, limites, interrupteurs) : lisibles seulement dans
  votre tableau de bord.
- L'adresse `cf-connecting-ip` en ligne : pour la vérifier il faudrait envoyer de vrais messages par le
  formulaire de contact du site public. Le trou connu (`x-forwarded-for`) est fermé et prouvé en local.
- Le niveau de sauvegarde du projet (point 4 ci-dessus).
- Le navigateur Edge (non installé sur la machine de travail).
