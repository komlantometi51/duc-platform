# Rapport de charge : 1 000 utilisateurs connectés

Essais du 27 décembre 2026.

## Réponse courte

- **Sur ma copie d'essai : oui, sauf si tout le monde arrive d'un coup.** 1 000 personnes sont restées connectées 4 minutes : 0 % d'erreurs, et 95 % des réponses en moins de 0,08 seconde.
- **Quand les 1 000 se connectent en 15 secondes : non.** Tout le monde finit par entrer et rien n'échoue, mais l'attente à la connexion va jusqu'à 33 secondes pour 95 % des gens (45 au pire).
- **Avant les corrections : non.** À 1 000, le site répondait en 11 secondes et 62 personnes ne pouvaient pas entrer.

**Le site en ligne n'a pas été testé à 1 000 utilisateurs.** Je ne peux donc pas dire qu'il les supporte. Voir « Ce que je n'ai pas pu tester ».

## Où les essais ont été faits

- Sur une copie complète du site et de la base, dans une machine séparée, avec des comptes et des données fictifs : 2 000 comptes, 600 chantiers, 500 biens, 3 600 documents, 5 400 paiements et 61 000 messages.
- La vraie base et le site en ligne n'ont reçu aucun essai de charge. Les scripts refusent toute autre adresse que la machine locale.
- Outil : k6. Chaque personne simulée ouvre l'accueil, se connecte, change de page toutes les 10 à 30 secondes, lit et écrit des messages, et envoie parfois une photo de 220 Ko.
- Composition : 600 clients, 250 locataires, 120 employés, 20 chefs de chantier, 4 chefs de département et 6 secrétaires.
- Cette machine a 4 processeurs. Elle fait tourner en même temps le site, la base et les 1 000 personnes simulées. C'est plus dur que la réalité pour le calcul, mais plus facile pour le réseau, car il n'y a pas de distance entre le Togo et le serveur.

## Résultats

Critères : moins de 1 % d'erreurs, et 95 % des réponses en moins de 2 secondes. Les colonnes de temps donnent la durée sous laquelle se trouvent 95 % des réponses. Sauf indication contraire, les personnes arrivent en 40 secondes, puis restent 1 minute.

### Avant les corrections

| Essai | Connectés | Erreurs | 95 % des réponses en moins de | Connexion | Pages privées | Message | Fichier | Temps réel refusé | Critères atteints |
|---|---|---|---|---|---|---|---|---|---|
| 100 personnes | 100 | 0 % | 0,08 s | 0,09 s | 0,07 s | 0,01 s | 0,07 s | 0 | oui |
| 300 personnes | 300 | 0 % | 0,09 s | 0,10 s | 0,09 s | 0,01 s | 0,08 s | 100 | oui |
| 500 personnes | 500 | 0 % | 0,17 s | 0,16 s | 0,17 s | 0,02 s | 0,14 s | 300 | oui |
| 1 000 personnes | 938 | 1 % | 11,30 s | 10,03 s | 14,70 s | 2,07 s | 6,93 s | 738 | **non** |
| 1 000 en 15 secondes | 473 | 12 % | 10,08 s | 10,14 s | 1,70 s | 0,17 s | 0,10 s | 0 | **non** |

Ces chiffres sont même favorables à l'ancienne version : l'essai ne simulait pas les pages préparées en arrière-plan par le navigateur (voir plus bas), et elle en demandait beaucoup.

Pendant ces essais, la base locale avait la limite de la formule gratuite de Supabase : 200 liaisons en direct. C'est pourquoi 100 personnes sur 300, puis 300 sur 500, n'avaient plus la messagerie en direct. Cette limite était levée pour l'essai « 1 000 en 15 secondes » et pour tous ceux d'après.

### Après les corrections

| Essai | Connectés | Erreurs | 95 % des réponses en moins de | Connexion | Pages privées | Message | Fichier | Temps réel refusé | Critères atteints |
|---|---|---|---|---|---|---|---|---|---|
| 100 personnes | 100 | 0 % | 0,07 s | 0,07 s | 0,05 s | 0,01 s | 0,05 s | 0 | oui |
| 300 personnes | 300 | 0 % | 0,07 s | 0,09 s | 0,06 s | 0,01 s | 0,05 s | 0 | oui |
| 500 personnes | 500 | 0 % | 0,08 s | 0,10 s | 0,07 s | 0,01 s | 0,05 s | 0 | oui |
| 1 000 personnes | 1 000 | 0 % | 1,02 s | 2,07 s | 1,14 s | 0,12 s | 0,44 s | 0 | oui |
| 1 000, arrivée en 90 s puis 2 min 30 | 1 000 | 0 % | 0,08 s | 0,14 s | 0,09 s | 0,01 s | 0,08 s | 0 | oui |
| 1 000 en 15 secondes | 1 000 | 0 % | 20,88 s | 32,74 s | 1,19 s | 0,31 s | 1,06 s | 0 | **non** |

**Ce qu'il faut retenir :**

- **Le critère est atteint jusqu'à 1 000 personnes** quand elles arrivent en 40 secondes ou plus. Dans l'essai de 40 secondes, la connexion seule dépasse un peu les 2 secondes (2,07 s) : le processeur était à 99 %.
- **Il n'est pas atteint quand 1 000 personnes se connectent en 15 secondes.** Vérifier un mot de passe demande beaucoup de calcul, exprès, pour décourager les pirates. La machine ne peut en vérifier qu'un certain nombre par seconde, et seule une machine plus puissante réduit cette attente. Le site prévient la personne et réessaie tout seul : 651 nouveaux essais automatiques, aucun échec. Avant, 527 personnes sur 1 000 voyaient un échec.
- Une fois tout le monde entré, le processeur reste à environ 45 % : il reste de la marge.
- Les messages arrivent en direct en 0,6 seconde (95 % d'entre eux).
- L'essai de 4 minutes n'a pas été fait sur l'ancienne version. L'essai de 40 secondes et celui de 15 secondes sont les deux comparaisons directes.

## Points faibles trouvés et corrigés

| Point faible | Correction | Mesure |
|---|---|---|
| Chaque page publique était recalculée à chaque visite | Pages gardées en mémoire et renouvelées toutes les 60 secondes, ou dès que vous enregistrez une modification | Accueil : de 21 à 5 ms |
| La base recalculait le plan de toutes les règles de droits à chaque lecture | Plans gardés en mémoire, règles inchangées | Nombres du menu : de 5,9 à 0,9 ms |
| Six demandes à la base pour les nombres du menu, sur chaque page | Une seule demande | Tableau de bord client : 8 demandes à la base avant, 6 maintenant |
| Listes envoyées en entier | 40 lignes par page, avec recherche | Liste des biens : de 3 795 à 424 Ko. Clients : de 2 427 à 235 Ko |
| Conversations relues en entier à chaque message | Date du dernier message gardée, 60 conversations au plus, 50 messages à la fois | Page Messages d'un chef de département : de 1 046 à 128 Ko |
| Liaison en direct ouverte sur toutes les pages | Ouverte seulement dans la messagerie et les notifications, fermée 2 secondes après le départ, ou après une minute d'absence | 0 liaison ailleurs, contre 1 par personne |
| Le navigateur préparait toutes les pages visibles du menu et des listes | Une page est préparée quand on vise son lien | Tableau de bord d'un chef de département : 49 pages préparées avant, 0 maintenant |
| Images de la tour trop lourdes | Format WebP, gardées une semaine | 4,4 Mo avant, 1,5 Mo maintenant |
| 16 index manquants pour les listes triées | Ajoutés | |
| Totaux du mois additionnés sur 1 000 lignes au plus : faux au-delà | Calculés par la base sur tout le mois | |

**Réseau mondial de Vercel.** Vérifié sur l'aperçu privé avec quelques visites, sans essai de charge : la page Contact est servie déjà prête, et la page Immobilier est servie depuis la mémoire du réseau dès la deuxième visite.

Il n'y a aucune vidéo sur le site. Les documents et photos privés étaient déjà servis depuis le stockage de Supabase. Les photos lourdes envoyées par message sont maintenant réduites avant l'envoi.

**Droits.** Les accès de 12 comptes, de tous les rôles sauf administrateur, ont été comparés avant et après : 648 contrôles, aucune différence. Les 197 tests de droits réussissent aussi.

**Connexions faibles.** Si la liaison est coupée, la messagerie le dit, relit les messages toutes les 15 secondes et réessaie de plus en plus lentement. Au retour du réseau, les messages manqués apparaissent. Un message renvoyé n'est jamais enregistré deux fois.

**Compromis de sécurité à connaître.** Pour garder les pages publiques en mémoire, j'ai allégé une protection contre les scripts étrangers sur ces pages seulement. Elles n'ont ni compte ni donnée privée. La connexion et tous les espaces privés gardent la protection stricte.

## Ce que je n'ai pas pu tester

- **Le site hébergé chez Vercel.** Un essai de charge sans leur accord peut faire bloquer l'adresse ou le compte ([règle de Vercel](https://vercel.com/kb/guide/what-s-vercel-s-policy-regarding-load-testing-deployments)). Il faut leur écrire avant.
- **La vraie base Supabase.** Supabase recommande ces essais, de préférence sur un projet séparé ([guide](https://supabase.com/docs/guides/deployment/going-into-prod)). Un projet gratuit ne donnerait pas une réponse utile : ses limites sont trop basses.
- **1 000 connexions venant de 1 000 adresses.** Mes essais partent d'une seule adresse. J'ai donc levé, sur la copie locale seulement, la limite de connexions par adresse.
- **Le réseau mobile au Togo**, et la distance jusqu'aux serveurs.
- **L'administrateur sous charge**, car son code à 6 chiffres empêche de le simuler. Ses pages sont testées, mais pas dans la foule.

## Limites en ligne à connaître

| Limite | Valeur | Conséquence |
|---|---|---|
| Connexions depuis une même adresse internet | 1 800 par heure, 30 d'un coup ([source](https://supabase.com/docs/guides/auth/rate-limits)) | Au bureau, si plus de 30 personnes se connectent au même instant avec le même Wi-Fi, certaines attendent. Le site réessaie maintenant tout seul. Limite réglable. |
| Codes de l'application d'authentification | 15 par minute et par adresse | Sans effet : un seul administrateur |
| Liaisons en direct, formule gratuite | 200 à la fois, 100 messages par seconde ([source](https://supabase.com/docs/guides/realtime/limits)) | Au-delà, la messagerie passe en relecture toutes les 15 secondes |
| E-mails d'inscription du service intégré | Quelques-uns par heure ([source](https://supabase.com/docs/guides/auth/rate-limits)) | Insuffisant pour des inscriptions réelles : il faut un service d'e-mail |

## Formules et prix

Vos deux comptes sont aujourd'hui en formule gratuite (vérifié le 27 décembre 2026). **Je n'ai rien activé.** Prix en dollars, par mois, hors taxes.

| Service | Formule conseillée | Prix | Pourquoi |
|---|---|---|---|
| Supabase | Pro | 25 $, avec 10 $ de puissance de calcul inclus ([prix](https://supabase.com/pricing)) | 500 liaisons en direct incluses, puis 10 $ par millier ([source](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-peak-connections)) |
| Supabase, puissance | Medium pour commencer | 60 $ | 4 Go de mémoire, processeur partagé |
| Supabase, puissance | Large pour viser 1 000 personnes | 110 $ | 2 processeurs réservés, 8 Go de mémoire |
| Vercel | Pro | 20 $, avec 20 $ d'usage inclus ([prix](https://vercel.com/docs/plans/pro-plan)) | La formule gratuite est réservée à un usage personnel ou non commercial ([conditions](https://vercel.com/legal/terms)) |
| E-mails (exemple : Resend) | Gratuite | 0 $ jusqu'à 100 e-mails par jour, puis 20 $ ([prix](https://resend.com/pricing)) | Demande un nom de domaine |

**Total estimé :**
- Pour commencer : 25 + 60 − 10 + 20 = **95 $ par mois**.
- Pour viser 1 000 personnes à la fois : 25 + 110 − 10 + 20 = **145 $ par mois**.

La puissance conseillée est mon estimation à partir des essais locaux. Seul un essai sur un vrai projet Supabase peut la confirmer. Elle est facturée à l'heure : on peut l'augmenter pour un essai, puis la baisser.

## Pour obtenir une vraie preuve à 1 000

1. Vous acceptez de passer à Supabase Pro et Vercel Pro.
2. Je crée un projet Supabase séparé, avec des données fictives, et j'y relève la limite de connexions par adresse.
3. Nous écrivons à Vercel pour annoncer l'essai et attendons leur accord.
4. Je lance les mêmes essais sur cette copie en ligne, puis je supprime le projet d'essai.

## Refaire les essais (pour un technicien)

Docker et la base locale démarrés, site construit et lancé sur le port 3100 :

```bash
npx supabase db reset --local && node tests/charge/donnees.mjs
bash tests/charge/limites.sh lever
node tests/charge/pages.mjs
bash tests/charge/lancer.sh essai-1000 1000 40 60
bash tests/charge/limites.sh remettre
```
