# Remettre le site au propriétaire, étape par étape

À la fin, le propriétaire est le seul administrateur. Toutes les données restent. Votre accès administrateur s'arrête au moment exact où il accepte.

## Avant de commencer
- Vérifiez avec lui son adresse e-mail, lettre par lettre.
- Il installe une application gratuite sur son téléphone : **Google Authenticator** ou **Microsoft Authenticator**.
- Prévoyez de faire la remise ensemble, par exemple au téléphone. Il faut dix minutes.

## 1. Effacer les données de test (seulement si vous êtes d'accord)
1. Connectez-vous et ouvrez **Remise du site** dans le menu.
2. Si la page le demande, cliquez sur **Saisir mon code** et recopiez le code de votre téléphone.
3. Lisez la liste : elle compte tout ce que contient le site. **Téléchargez d'abord ce que vous voulez garder.**
4. Cliquez sur **Effacer les données de test**. Laissez cochée la case qui garde les réalisations publiées, si vous voulez les conserver.
5. Écrivez la phrase demandée, puis **Effacer définitivement**.

L'effacement ne se récupère pas. Il n'est plus possible après le transfert, pour protéger les vraies données. Votre compte, les paramètres et le journal sont toujours gardés.

## 2. Préparer le transfert
1. Dans **Remise du site**, cliquez sur **Préparer le transfert**.
2. Écrivez l'e-mail du propriétaire, son prénom et son nom, puis **Créer le lien**.
3. Cliquez sur **Ouvrir ma messagerie** et envoyez le message **à cette adresse seulement**. C'est la réception de ce message qui prouve que l'adresse est la sienne : ne donnez pas le lien par WhatsApp.

Le lien marche une seule fois et expire au bout d'une heure environ. S'il a expiré, cliquez sur **Préparer un nouveau lien**. Tant que le propriétaire n'a pas accepté, vous pouvez **Annuler le transfert**.

## 3. Ce que fait le propriétaire
1. Il ouvre le lien reçu. Son adresse est alors confirmée.
2. Il choisit son mot de passe. Personne d'autre ne le connaît.
3. Il clique sur **L'application est installée**, scanne le carré avec son téléphone et recopie les 6 chiffres.
4. Il lit le résumé et clique sur **Devenir administrateur**.

S'il a déjà un compte sur le site, le message lui demande seulement de se connecter, puis il reprend à l'étape 3.

## 4. Vérifier ensemble
- Il voit **Espace administrateur** et tous les chantiers.
- Dans **Journal**, il voit « Transfert préparé », puis « Transfert terminé », avec la date et les deux noms.
- De votre côté, vos pages d'administrateur se ferment tout de suite : vous arrivez dans un espace client vide.
- Il ouvre **Mon profil**, **Double authentification**, et relie un **deuxième téléphone** de secours.
- Il peut ensuite désactiver votre ancien compte dans **Comptes et rôles**.

## 5. Transférer aussi les services
Le site utilise trois comptes que cette page ne transfère pas : **GitHub** (le code), **Vercel** (l'hébergement) et **Supabase** (la base de données). Tant qu'ils sont à votre nom, vous gardez un accès technique aux données. Faites-les passer au nom du propriétaire, ou convenez ensemble par écrit de qui les garde.

## En cas de problème
| Problème | Solution |
|---|---|
| Il a perdu son téléphone | Il se connecte avec le deuxième téléphone. |
| Il a perdu ses deux téléphones | La personne qui possède le compte Supabase ouvre **Authentication**, **Users**, choisit son compte et retire ses facteurs MFA. À la connexion suivante, le site lui demande d'en relier un. |
| Le lien a expiré | **Préparer un nouveau lien**. |
| « Aucun transfert ne vous attend » | Il est connecté avec une autre adresse, ou le transfert a été annulé. |
