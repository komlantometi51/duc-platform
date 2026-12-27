# Guide simple de la plateforme

## 1. Les premières choses à faire
1. Connectez-vous. La première fois, le site vous demande de relier votre téléphone : installez **Google Authenticator** ou **Microsoft Authenticator**, scannez le carré, puis recopiez les 6 chiffres. Ce code est demandé à chaque connexion.
2. Ouvrez **Mon profil** et reliez un **deuxième téléphone** de secours.
3. Dans le menu, ouvrez **Paramètres** et remplissez l'entreprise : adresse, téléphone, RCCM, NIF, coordonnées bancaires, TVA. Tant qu'un champ est vide, le site affiche `[À COMPLÉTER]`.
4. Créez les comptes (partie 2).
5. Ajoutez vos **Réalisations** et vos **biens** avec leurs photos.

## 2. Les quatre espaces et les comptes
| Espace | Pour qui | Adresse |
|---|---|---|
| Administrateur | vous seul | `/admin` |
| Équipe | chefs de département, chefs de chantier, secrétaire, employés et ouvriers | `/equipe` |
| Client | constructions, achats, propriétaires | `/client` |
| Location | logements à louer, visites, bail, loyers | `/location` |

La page de connexion propose trois portes : **Client**, **Location** et **Employé / Ouvrier**. La porte choisie ne donne aucun droit : le site regarde le compte et envoie la personne dans son espace. Vous, vous entrez par la porte « Employé / Ouvrier », avec votre code à 6 chiffres, et vous arrivez directement sur votre tableau de bord.

- **Client** et **Location** créent eux-mêmes leur compte, et confirment leur e-mail.
- **Employé ou ouvrier** ne s'inscrit jamais : vous créez son compte (voir plus bas).
- Une même personne peut avoir **les deux espaces, client et location, avec un seul compte** : un lien en bas du menu passe de l'un à l'autre. Vous ouvrez ou fermez un espace dans **Comptes et rôles**, **Changer le rôle**. Un bail enregistré ouvre l'espace location tout seul : la personne ne devient locataire qu'après votre validation.

Chacun arrive dans son espace et ne peut pas ouvrir ceux des autres. Il n'y a qu'un seul administrateur : ce rôle ne se donne pas, il se transmet (voir `docs/TRANSFERT.md`).

- **La personne a un e-mail** : **Comptes et rôles**, **Créer un compte avec e-mail**. Envoyez-lui le lien. Elle choisit son mot de passe. Le lien expire au bout d'une heure environ : **Nouveau lien** en refait un.
- **Elle n'a pas d'e-mail** : ouvrez sa fiche dans **Personnel et affectations**, puis **Créer son accès**. Le site affiche un identifiant et un mot de passe temporaire, une seule fois. Remettez-les en main propre. Elle doit choisir un nouveau mot de passe à la première connexion.
- **Elle a oublié son mot de passe** : **Comptes et rôles**, **Nouveau mot de passe**. Un client utilise plutôt « Mot de passe oublié ».
- **Elle part** : **Désactiver**. Tous ses appareils sont déconnectés et son historique reste.

## 3. Un chantier
1. **Registre des clients** : ajoutez le client, avec son e-mail s'il doit suivre son chantier en ligne.
2. **Chantiers**, **Nouveau chantier** : nom, client, chef de chantier, budget.
3. Dans le chantier, ajoutez les étapes. L'avancement se calcule tout seul.
4. Ajoutez les dépenses, les commandes, les rapports de visite et les documents. Le client voit un rapport de visite seulement après votre envoi.
5. **Télécharger le dossier (ZIP)** réunit tout le chantier.

6. **Modifier**, puis un clic sur la carte, enregistre la position du chantier. Les ouvriers affectés ont alors un bouton **Itinéraire**.

## 4. Le rapport du soir et le stock du chantier
**Préparer (une fois)**
1. Dans le chantier, **Modifier**, choisissez le **responsable du rapport du soir**. Sans choix, c'est le chef de chantier.
2. Onglet **Stock et demandes** : ajoutez les matériaux (ciment, sable, gravier, fer), le seuil d'alerte et la première livraison.

**Chaque soir, le responsable**, sur son téléphone : **Rapport du soir**. Il écrit les travaux, coche les présents, note ce qui est arrivé et ce qui a servi. Le reste se calcule tout seul : avant + reçu − utilisé. S'il compte le stock, l'écart est signalé.
- Sans réseau, le rapport et les photos restent sur le téléphone. Ils partent quand le réseau revient et que le site est ouvert. Il doit avoir ouvert la page du rapport une première fois avec du réseau.
- À 18 h 30, un rappel lui arrive dans le site si le rapport manque. À 6 h 30, vous êtes prévenu à votre tour.

**Vous**, dans **Rapports du soir** :
1. Ouvrez le rapport. Les écarts de stock sont en rouge.
2. **Demander une correction** avec un motif, ou **Valider le rapport**.
3. **Envoyer au client** : relisez le texte, choisissez les photos et ce qu'il doit voir. Il reçoit cette version dans son espace, avec un PDF. La note interne, les pannes, les noms et les salaires ne partent jamais.

**Les autres ouvriers** peuvent signaler un manque ou demander des matériaux dans **Mon chantier**. Vous répondez dans **Stocks et machines**, **Sur les chantiers**.

## 5. Affecter ou transférer un ouvrier
1. **Personnel et affectations**, puis **Affecter** : choisissez la personne, le chantier et les dates.
2. Si elle est déjà prise à ces dates, un message **Conflit** s'affiche. Changez les dates, ou cochez « Affecter malgré le conflit ».
3. **Transférer** termine la mission actuelle la veille et ouvre la nouvelle.
4. La personne reçoit un message privé et le personnel voit une annonce. Les clients ne la voient jamais.

## 6. Un devis, puis une facture
1. **Devis et factures**, **Nouveau devis ou facture** : c'est un brouillon, le client ne le voit pas.
2. Ajoutez les lignes, puis **Envoyer le devis**. Le client accepte ou refuse depuis son espace.
3. Pour la facture, faites pareil, puis **Enregistrer un paiement** quand l'argent arrive. Elle passe à « Payée » toute seule.

## 7. L'agence immobilière
1. Ajoutez le propriétaire et le locataire dans le **Registre des clients**.
2. **Parc immobilier** : ajoutez le bien. Cochez « Afficher sur le site public » pour le publier.
3. **Contrats, baux et ventes** : ajoutez le contrat de gestion (votre commission), puis le bail. Le bien devient « Loué » tout seul.
4. Chaque mois, **Finances**, **Registre des loyers** : cliquez sur **Encaisser**, ou sur **Relancer** pour écrire au locataire.

## 8. Corriger une erreur d'argent
Un paiement, une paie ou une dépense ne s'efface jamais. Cliquez sur **Corriger** ou **Annuler** et écrivez le motif. L'ancienne version reste dans **Corrections et annulations**.

## 9. Les messages
- **Équipes de chantier** : un groupe par chantier, pour les ouvriers affectés, le chef et la direction. Le client ne le voit pas.
- **Suivi du chantier** : le client, le chef de chantier et la direction.
- **Conversations privées** : lues par leurs deux participants seulement. Même l'administrateur ne voit pas celles des autres.
- Le trombone joint un PDF, une photo, un fichier Word ou Excel (20 Mo au plus).

## 10. Les annonces
Choisissez « Tout le monde », « Personnel » ou « Clients ». Le bouton **Lu par** montre qui a ouvert la page des annonces, et qui ne l'a pas encore fait.

## 11. Les documents
Rangez chaque document dans un chantier, un bien ou un client, puis cochez qui peut le voir. **Nouvelle version** garde les anciennes.

## 12. Le dépôt et les machines
- **Entrée**, **Sortie** et **Inventaire** mettent la quantité à jour et gardent une trace.
- **Signaler une panne** prévient la direction. **Réparée** remet la machine en service.

## 13. Le secrétariat
La secrétaire gère les documents, les messages, les annonces et saisit les paiements. Elle ne corrige ni n'annule un paiement, et ne voit ni les comptes, ni les budgets, ni les paies.

## 14. La visite virtuelle
- La **maison témoin** est à l'adresse `/visite-virtuelle`, avec la mention « Modèle de démonstration ». Pour la retirer : **Visites virtuelles**, **Retirer du site**.
- Pour un vrai bien ou un chantier : **Visites virtuelles**, **Ajouter une visite**. Choisissez un fichier **GLB** (demandez-le à votre architecte, 25 Mo au plus) ou des **photos à 360°**.
- Cochez « C'est bien ce bien » seulement si le modèle représente vraiment ce bien. Sinon la mention « Modèle de démonstration » reste affichée.
- **Publier** la montre, **Retirer** la cache.

## 15. La tour
- La tour est à l'adresse `/tour` : la façade au couchant et de nuit, la montée le long du vitrage, l'arrivée (hall et ascenseur panoramique), le choix d'un étage, l'appartement, la vue à 360° et les parties communes (piscine sur le toit, salle de sport, salon des résidents, parking).
- Tous ses réglages sont dans **Espace > Paramètres**, bloc **La tour** :
  - **Montrer la tour sur le site public** : décochez pour la retirer du site et du menu.
  - **La tour est construite** : laissez décoché tant qu'elle n'existe pas. La mention « Projet conceptuel » reste affichée.
  - **Nombre d'étages** et **hauteur d'un étage** : la page s'y adapte toute seule. Le visiteur choisit un étage de 1 au nombre indiqué, et la page affiche la hauteur calculée (étage × hauteur).
  - **Nom du projet** et **texte d'accueil** : vides, la page écrit un texte simple à partir du nombre d'étages.
- Bloc **Tranches d'étages de la tour** : donnez un titre et un texte à un groupe d'étages (par exemple 1 à 15). Le visiteur les voit quand il choisit un étage de cette tranche. Sans tranche, il voit seulement la hauteur.
- Le bouton **Jour / Nuit** change toutes les images de la page d'un coup, y compris celles des parties communes.
- Les images sont les mêmes pour toute une tranche : le site reste léger. Le visiteur peut passer en **version légère** (images plus petites, sans animation), choisie d'office sur un appareil économe.
- Aucun prix, aucune surface et aucune disponibilité ne sont annoncés sur cette page.

## 16. Sur le téléphone
Ouvrez le site, puis le menu du navigateur : **Installer l'application** (Android) ou **Partager**, **Sur l'écran d'accueil** (iPhone).
