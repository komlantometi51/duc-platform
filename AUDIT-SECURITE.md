# Audit de sécurité et revue du site DUC Ingénierie

Date : 26 décembre 2026. Travail fait **sans faire confiance au code existant** : chaque droit a été
réellement essayé, rôle par rôle, sur une **copie locale** de la base, avec des données de test.
La base en ligne et les données réelles n'ont **pas** été attaquées.

## Comment les essais ont été faits
- Une base Supabase locale identique (mêmes fichiers `supabase/migrations`, mêmes fonctions Edge).
- Dix comptes de test : administrateur (avec double authentification), chef BTP, chef immobilier,
  chef de chantier, secrétaire, employé, et quatre clients (dont un « pirate » et une « victime »).
- Deux scripts : `tests/audit/attaques.test.ts` (105 attaques) et `tests/audit/matrice.test.ts`
  (ce que chaque rôle peut lire, table par table).
- En plus : lecture complète de la base et des fonctions Edge, recherche de secrets dans le code et dans
  tout l'historique Git, contrôle des en-têtes du site en ligne, des variables Vercel, des dépendances,
  et les 205 parcours automatiques (ordinateur, téléphone, tablette) avec contrôle d'accessibilité.

## Résumé
| Gravité | Nombre | En clair |
|---|---|---|
| Critique | 1 | N'importe quel compte connecté pouvait supprimer **n'importe quel compte ou fichier**. **Corrigé.** |
| Élevée | 2 | Un fichier déjà contrôlé pouvait être remplacé ; un ancien employé devenu client gardait l'accès au groupe de chantier. **Corrigés.** |
| Moyenne | 7 | Mots de passe, antispam, jeton de session, taille des envois. |
| Faible | 6 | Réglages et formulations à améliorer. |

Ce qui a bien tenu : les trois espaces sont séparés, personne ne change son propre rôle, aucun secret
n'est présent dans le code ni dans l'historique Git, l'administrateur sans son code à six chiffres n'a
**aucun** droit, les conversations privées restent invisibles même pour l'administrateur, les transactions
ne se suppriment pas, et aucune dépendance n'est vulnérable.

---

# CRITIQUE

## C1. Un client peut supprimer n'importe quel compte (y compris le vôtre) ou n'importe quel fichier
**Où :** `supabase/functions/verifier-fichier/index.ts`, et la règle d'insertion de `documents` et
`pieces_jointes` dans la base.

**Pourquoi :** quand on dépose un document, c'est le navigateur qui écrit le chemin du fichier. La base
ne vérifie que le **début** du chemin (le dossier du chantier). On peut donc écrire un chemin qui remonte
les dossiers, comme `<chantier>/../../../../../auth/v1/admin/users/<identifiant d'un compte>`.
La fonction Edge va ensuite chercher ce « fichier » **avec la clé maîtresse** (`service_role`) ; l'adresse
se simplifie toute seule et vise alors le serveur des comptes. Le contenu n'étant pas un vrai fichier, la
fonction « nettoie » en envoyant un **DELETE** à cette même adresse, toujours avec la clé maîtresse.

**Preuve (essai réel sur la base locale) :**
```
1b chemin piégé vers la suppression d'un compte => 422 « Le contenu du fichier ne correspond pas… »
1b le compte cible existe encore ?              => NON, SUPPRIMÉ
1c chemin piégé vers le fichier d'un autre client => 422 …
1c le fichier de la victime existe encore ?       => NON, SUPPRIMÉ
```
L'attaque a été faite avec un simple compte **client**.

**Risque :** la suppression du compte administrateur, donc la perte de tout contrôle du site ; la
destruction des documents et des pièces jointes des clients. Irréversible.

**Correction :** n'accepter qu'un chemin de la forme `<identifiant>/<nom-simple.ext>` (36 caractères,
une seule barre oblique, pas de `..`, pas de `%`), le vérifier **dans la fonction Edge et dans la base**,
et encoder chaque morceau de l'adresse. En plus : la fonction Edge ne doit jamais utiliser la clé
maîtresse pour aller chercher un fichier dont le chemin vient du navigateur.

---

# ÉLEVÉE

## E1. Un fichier déjà contrôlé peut être remplacé, et un nom `.bat` est accepté
**Preuve :**
```
2 contrôle du vrai PDF        => 200 {"verifie":true}
2 suppression du fichier contrôlé => OK          (celui qui l'a déposé peut l'effacer)
2 toujours marqué vérifié ?   => {"verifie":true} (la fiche reste « vérifiée », sans fichier)
2b dépôt .bat                 => OK
2b .bat accepté par le contrôle => 200 {"verifie":true}
```
**Risque :** une personne dépose un vrai PDF, le fait valider, puis le remplace ; vous téléchargez autre
chose que ce qui a été contrôlé. Un fichier nommé `facture.bat` (programme Windows) est accepté dès lors
que ses premiers octets ressemblent à un PDF : un double clic peut lancer un programme.

**Correction :** interdire la suppression d'un fichier déjà vérifié (ou remettre `verifie` à faux et
prévenir), et n'accepter que les extensions `.pdf .jpg .jpeg .png .webp .docx .xlsx`, en accord avec le
type annoncé.

## E2. Un ancien employé devenu client lit encore le groupe de chantier
**Où :** `private.est_affecte()` et `private.projets_affectes()` : l'accès dépend seulement d'une
affectation ouverte, **jamais du rôle**.

**Preuve :**
```
5 ex-employé devenu CLIENT lit le groupe d'équipe => OK [{"contenu":"message d'équipe"}]
```
**Risque :** vos règles disent « trois espaces séparés » et « les annonces d'affectation sont visibles par
le personnel seulement ». Quelqu'un qui quitte l'entreprise et garde un compte client continue de lire les
échanges internes du chantier, ses documents marqués « équipe » et ses visites, tant que son affectation
n'est pas fermée à la main.

**Correction :** ajouter la condition « est membre du personnel » à `est_affecte()` (une ligne), et fermer
l'affectation quand le rôle change.

---

# MOYENNE

## M1. On change un mot de passe sans redonner l'ancien
**Preuve :** `3 changement de mot de passe sans redonner l'ancien => OK`.
**Risque :** un navigateur laissé ouvert sur un téléphone ou un cybercafé suffit pour changer le mot de
passe et garder le compte. L'administrateur est protégé (sa double authentification est exigée :
`AAL2 session is required to update email or password`), les autres non.
**Correction :** activer « Secure password change » dans Supabase (Authentication → Sign In / Providers).

## M2. Les mots de passe très connus sont acceptés
**Preuve :** `3 mot de passe très connu Password123 => ACCEPTÉ`. Le conseiller de sécurité Supabase du
projet en ligne le confirme : « Leaked Password Protection Disabled ».
**Correction :** activer la protection contre les mots de passe divulgués (HaveIBeenPwned), un seul
interrupteur. Longueur minimale conseillée : 10 caractères avec lettres et chiffres (déjà prévu en local).

## M3. L'antispam se contourne en changeant un en-tête
**Où :** `private.ip_client()` fait confiance à `cf-connecting-ip` / `x-forwarded-for` envoyés par le
visiteur. Un robot met une adresse différente à chaque envoi et la limite de 5 messages par heure ne
s'applique plus. Seule la limite générale (200 par jour) reste.
**Correction :** utiliser l'en-tête que seul l'hébergeur pose (`x-vercel-forwarded-for`, ou la dernière
valeur de `x-forwarded-for`), et ajouter un captcha sur le formulaire de contact et l'inscription.

## M4. Le jeton de session est lisible par le JavaScript de la page
**Où :** `@supabase/ssr` pose ses cookies avec `httpOnly: false` et sans `secure` (valeurs par défaut de
la bibliothèque). Une seule faille d'affichage (XSS) permettrait de voler une session.
**Ce qui protège aujourd'hui :** une politique de sécurité du contenu stricte (nonce + `strict-dynamic`,
aucun script extérieur, `object-src 'none'`, `frame-ancestors 'none'`), vérifiée en ligne, et aucun
traceur publicitaire. Aucun `innerHTML` dangereux dans le code (une seule donnée structurée, échappée).
**Correction :** ajouter `secure: true` aux options de cookies, et ne jamais ajouter de script extérieur
sans revoir la politique.

## M5. Un rapport du soir de 3 Mo est accepté
**Preuve :** `7 rapport du soir de 3 Mo dans « manquants » => OK`.
**Risque :** base qui gonfle, pages lentes, coûts. **Correction :** limiter la taille du texte et le
nombre d'éléments dans la fonction `envoyer_rapport_soir`.

## M6. Le fichier de réglages local contient des limites très permissives
**Où :** `supabase/config.jsonc` : `sign_in_sign_ups: 1000` et `email_sent: 1000` par tranche de 5 minutes
ou par heure (relevés pour que les tests passent). Ces valeurs ne sont pas appliquées en ligne
aujourd'hui, mais une commande `supabase config push` les y enverrait.
**Correction :** écrire dans le fichier un commentaire d'avertissement, ou séparer les réglages de test.

## M7. Aucune protection anti-robot sur la connexion et l'inscription
Les limites de tentatives du projet en ligne n'ont pas pu être lues (voir « non vérifié »). Sur la base
locale, 40 mauvais mots de passe d'affilée ont tous reçu une réponse, sans blocage.
**Correction :** vérifier dans Supabase que la limite de connexions est bien celle d'origine (30 par
5 minutes et par adresse) et activer un captcha.

---

# FAIBLE

- **F1. Ancienne clé `anon` encore active** sur le projet Supabase, alors que le site utilise la nouvelle
  clé publiable (`sb_publishable_…`, vérifié sur le site en ligne). À désactiver dans Supabase →
  API Keys, pour qu'une ancienne copie ne serve plus.
- **F2. L'identifiant interne du propriétaire d'un bien publié** est lisible par tout compte connecté
  (`6 un client lit le propriétaire d'un bien publié => OK`). Aucun nom ni téléphone n'est exposé, mais
  la colonne pourrait être retirée de la lecture.
- **F3. `style-src 'unsafe-inline'`** dans la politique de sécurité du contenu (nécessaire à Tailwind
  aujourd'hui). À réduire le jour où c'est possible.
- **F4. Sauvegardes** : aucune procédure écrite, et le niveau de sauvegarde du projet Supabase n'a pas pu
  être vérifié ici. À faire avant la mise en service : savoir qui restaure, comment, et en combien de temps.
- **F5. « Ouvrages terminés »** sur la page Réalisations : les images portent bien la mention « Images
  d'illustration », mais le titre peut laisser croire que ce sont vos chantiers. À reformuler en
  « Exemples d'ouvrages de ce type ».
- **F6. Un avertissement de `npm run lint`** (variable inutilisée) dans mes propres fichiers d'audit.

---

# Revue du site
- **Types, lint, tests unitaires, dépendances :** `npm run typecheck` sans erreur, `npm run lint`
  1 avertissement, `npm test` 37 tests passés, `npm audit` **0 vulnérabilité**.
- **Vitesse (site en ligne) :** page d'accueil 0,61 s et 72 Ko ; `/services` 0,48 s ; `/immobilier` 0,50 s.
- **En-têtes de sécurité (site en ligne) :** HSTS avec préchargement, `X-Content-Type-Options`,
  `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`,
  politique de sécurité du contenu stricte. Rien à corriger.
- **Secrets :** aucun dans le code, aucun dans les 28 enregistrements de l'historique Git, aucun dans
  Vercel (deux variables, toutes deux publiques par nature), aucun dans `.env.local`. La clé maîtresse
  n'est utilisée que par les deux fonctions Edge, jamais par le site.
- **Données personnelles :** aucun traceur (ni Google Analytics, ni PostHog, ni Sentry). Mentions légales
  présentes, hébergement indiqué (Vercel, Supabase à Paris).
- **Accessibilité, téléphone et ordinateur, liens et boutons :** mesurés par les 205 parcours
  automatiques (Chrome, Pixel 7, Galaxy Tab) avec contrôle WCAG 2.2 AA : **205 parcours passés**, aucun
  lien ni bouton cassé, aucune erreur de console, aucun manquement d'accessibilité. Les 78 essais sous
  Microsoft Edge n'ont pas pu démarrer : ce navigateur n'est pas installé sur ma machine de travail
  (`msedge is not found`), ce n'est pas un défaut du site. Le parcours « remise » (effacement des données
  de test) dépend d'Edge : il n'a donc pas tourné cette fois.
- **Contenus inventés :** aucun chiffre inventé trouvé. Les prix viennent de la base, les informations de
  l'entreprise de la table `parametres`, et un champ vide affiche `[À COMPLÉTER]`.

# Ce que je n'ai pas pu vérifier
1. **Les réglages d'authentification du projet en ligne** (longueur minimale du mot de passe, limites de
   connexion, modèles d'e-mails) : ils ne sont pas lisibles par un outil, seulement dans votre tableau de
   bord Supabase. Les essais de mots de passe ci-dessus ont été faits sur la base **locale**.
2. **La base de données en ligne et les données réelles** : aucune attaque, selon votre consigne.
3. **Le niveau de sauvegarde** du projet Supabase (restauration à un instant donné).
4. **L'arrivée réelle des e-mails** d'invitation et de réinitialisation (serveur d'envoi, dossier
   indésirable).
5. **Un vrai téléphone** : tout a été mesuré sur des téléphones simulés.
6. **Les fichiers déjà en ligne** : je n'ai pas cherché si un chemin piégé avait déjà été déposé dans la
   base réelle (cela demande votre accord pour lire les données réelles).


---

# Corrections faites le 26 décembre 2026
Les trois problèmes critiques et élevés sont corrigés. Les autres attendent votre décision (deux d'entre
eux se règlent par un interrupteur dans Supabase, voir plus bas).

**Appliqué en ligne le 26 décembre 2026 à 20 h 03 (UTC)**, avec votre accord : la base en ligne porte la
douzième mise à jour (`20261226200336 corrections_audit`) et la fonction de contrôle des fichiers est en
version 3. Vérifié directement sur la base en ligne : la fonction `chemin_valide` y refuse un chemin piégé
et un nom `.bat`, accepte un chemin normal ; les cinq règles (dépôt de documents, dépôt de pièces jointes,
dépôt et suppression dans le stockage, dépôt de la messagerie) sont bien les nouvelles ; et les
affectations ne donnent plus de droits hors du personnel. Les six pages publiques répondent toujours
(code 200, moins d'une seconde).

**Aucune trace d'utilisation de la faille** : la base en ligne contient 0 document, 0 pièce jointe et
2 comptes. Le site n'avait donc pas encore servi quand la faille a été fermée.

**Ce qui a changé** (fichiers `supabase/migrations/20261226200336_corrections_audit.sql` et
`supabase/functions/verifier-fichier/index.ts`) :
1. **Le chemin d'un fichier est contrôlé** par la base *et* par la fonction Edge : un seul dossier (un
   identifiant), un nom simple, une extension connue (`pdf jpg jpeg png webp docx xlsx`), jamais de `..`.
   La fonction Edge encode aussi chaque morceau de l'adresse, et son type annoncé doit correspondre à
   l'extension du nom.
2. **Un fichier déjà contrôlé ne s'efface plus du stockage** : impossible de le remplacer après coup.
   Les fiches, elles, se suppriment comme avant (la secrétaire garde la main sur ses dépôts).
3. **Une affectation ne donne plus aucun droit à qui n'est plus du personnel** : `projets_affectes()`
   vérifie d'abord le rôle.

**Essais refaits après la correction** (base locale reconstruite entièrement avec
`npx supabase db reset`, donc toutes les règles rejouées depuis zéro) :
```
1b chemin piégé vers la suppression d'un compte => REFUS (la base refuse la fiche)
1b le compte cible existe encore ?              => oui
1c le fichier de la victime existe encore ?     => oui
2b dépôt .bat                                   => REFUS
2  suppression du fichier contrôlé              => 0 fichier retiré ; le vrai PDF est toujours là
5  ex-employé devenu CLIENT lit le groupe d'équipe => OK []   (plus rien)
```
Et, pour vérifier la **deuxième barrière**, une fiche piégée a été insérée de force avec la clé maîtresse
(ce qu'un client ne peut plus faire), puis contrôlée par la fonction Edge (`tests/audit/edge.test.ts`) :
```
a chemin piégé vers un compte          => 422 « Ce fichier n'est pas accepté »
a le compte cible existe encore ?      => oui
b le fichier existe encore ?           => oui
c nom .bat annoncé en PDF              => 422
d type qui ne va pas avec l'extension  => 422
e vrai PDF toujours accepté            => 200 {"verifie":true}
```

**Rien n'est cassé** : `npm run typecheck` sans erreur, `npm run lint` sans avertissement,
`npm test` 37 tests passés, et **205 parcours passés** (Chrome 156 + tablette 49, dont le dépôt de
documents, les nouvelles versions, la messagerie avec pièces jointes et les rapports avec photos).

**Les scripts d'audit restent dans le dépôt** : `npm run test:audit` les rejoue quand vous voulez
(base locale démarrée).

## Ce qui reste à faire, et qui n'appartient qu'à vous
Ces trois réglages sont dans vos tableaux de bord ; je ne les touche pas sans votre accord.
1. **Supabase → Authentication → Sign In / Providers** : activer « Secure password change » (M1) et
   « Leaked password protection » (M2). Deux cases à cocher, sans effet sur les comptes existants.
2. **Supabase → Project Settings → API Keys** : désactiver l'ancienne clé `anon` (F1). Le site utilise
   déjà la nouvelle clé publiable : rien ne s'arrêtera. À faire après avoir vérifié qu'aucun autre outil
   ne s'en sert.
3. **Sauvegardes** (F4) : vérifier le niveau de sauvegarde du projet avant la mise en service.

## Faut-il remplacer une clé ?
**Non.** Aucune clé n'a été exposée : rien dans le code, rien dans les 28 enregistrements de l'historique
Git, rien dans Vercel, rien dans `.env.local`. Si un jour cela arrivait, la marche à suivre serait :
1. Supabase → Project Settings → API Keys → créer une nouvelle clé, puis désactiver l'ancienne.
2. Vercel → Settings → Environment Variables → remplacer `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Redéployer le site, puis vérifier la connexion d'un compte de test.
4. Pour la clé maîtresse (`service_role`), la remplacer dans Supabase suffit : les fonctions Edge la
   lisent toutes seules, elle n'est écrite nulle part dans le dépôt.
