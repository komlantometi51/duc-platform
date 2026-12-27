# Les e-mails du site

Le site envoie deux e-mails : la confirmation d'inscription et le lien « mot de passe oublié ». C'est Supabase qui les envoie.

## Pourquoi un service d'envoi à soi

Avec le service d'origine de Supabase, **tout le site** ne peut envoyer que **2 e-mails par heure**, quelle que soit la formule, même payante. Au 3e, l'inscription est refusée. Ce service est prévu pour les essais seulement, et peut refuser les adresses qui ne font pas partie de l'équipe du projet.
Source : https://supabase.com/docs/guides/auth/auth-smtp

| Service gratuit | Sans nom de domaine | Limite | Expéditeur vu par le client |
|---|---|---|---|
| **Gmail** (conseillé) | oui | environ 500 par jour, moins pour un compte tout neuf | votre adresse Gmail |
| Brevo | oui, mais avec une adresse remplacée | 300 par jour | une adresse de Brevo, pas la vôtre |
| Resend | non | 100 par jour | |

Sources : https://developers.google.com/workspace/gmail/imap/imap-smtp et https://help.brevo.com/hc/en-us/articles/14925263522578

Quand DUC aura un nom de domaine, il faudra passer à un vrai service d'envoi : les messages arriveront mieux.

## Partie 1 : brancher Gmail

Prenez une boîte Gmail **réservée au site**, pas votre boîte personnelle : le mot de passe d'application donne accès à toute la boîte.

1. Créez la boîte sur https://accounts.google.com/signup (exemple de nom : [À COMPLÉTER]).
2. Connecté à cette boîte, ouvrez https://myaccount.google.com/signinoptions/twosv et activez la **validation en deux étapes** avec votre téléphone.
3. Ouvrez https://myaccount.google.com/apppasswords, écrivez `Site DUC`, cliquez sur **Créer**. Google affiche 16 lettres : gardez la page ouverte. Ne les envoyez à personne.
4. Ouvrez https://supabase.com/dashboard/project/_/auth/smtp, choisissez le projet DUC, puis activez **Enable custom SMTP**.
5. Remplissez :

| Case | Valeur |
|---|---|
| Sender email address | l'adresse Gmail du site |
| Sender name | `DUC Ingénierie` |
| Host | `smtp.gmail.com` |
| Port number | `465` |
| Minimum interval per user | `60` |
| Username | l'adresse Gmail du site, en entier |
| Password | les 16 lettres, sans espace |

6. Cliquez sur **Save changes**. La limite passe à 30 e-mails par heure. Laissez **Confirm email** activé.

Si vous changez le mot de passe de la boîte Gmail, Google annule les 16 lettres : refaites les étapes 3 à 6.

## Partie 2 : coller les textes en français

À faire **après** la mise en ligne de la version du site qui les accompagne. Avant, le lien ne marcherait pas.
Avec ces textes, le lien marche sur n'importe quel appareil. Avec les textes d'origine, « mot de passe oublié » ne marche que dans le navigateur où il a été demandé.

Ouvrez https://supabase.com/dashboard/project/_/auth/templates

**Confirm sign up.** Subject : `Confirmez votre adresse e-mail`. Body :

```html
<div style="max-width:520px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#3D3024">
  <p style="margin:0 0 20px;font-size:20px;font-weight:bold;color:#0F172A">DUC Ingénierie</p>
  <p>Bonjour,</p>
  <p>Vous venez de créer un espace sur le site de DUC Ingénierie. Confirmez votre adresse e-mail pour l'ouvrir.</p>
  <p style="margin:28px 0"><a href="{{ .SiteURL }}/activer#signup.{{ .TokenHash }}" style="display:inline-block;padding:13px 22px;background:#0F172A;color:#ffffff;text-decoration:none;font-weight:bold">Confirmer mon adresse</a></p>
  <p>Ce lien marche une seule fois, pendant 1 heure.</p>
  <p style="font-size:14px;color:#536574">Vous n'avez rien demandé ? Ignorez ce message : aucun espace ne sera ouvert.</p>
</div>
```

**Reset password.** Subject : `Choisissez un nouveau mot de passe`. Body :

```html
<div style="max-width:520px;margin:0 auto;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#3D3024">
  <p style="margin:0 0 20px;font-size:20px;font-weight:bold;color:#0F172A">DUC Ingénierie</p>
  <p>Bonjour,</p>
  <p>Vous avez demandé un nouveau mot de passe pour votre espace DUC Ingénierie.</p>
  <p style="margin:28px 0"><a href="{{ .SiteURL }}/activer#recovery.{{ .TokenHash }}" style="display:inline-block;padding:13px 22px;background:#0F172A;color:#ffffff;text-decoration:none;font-weight:bold">Choisir un nouveau mot de passe</a></p>
  <p>Ce lien marche une seule fois, pendant 1 heure.</p>
  <p style="font-size:14px;color:#536574">Vous n'avez rien demandé ? Ignorez ce message : votre mot de passe ne change pas.</p>
</div>
```

## En cas de problème

- « Notre service d'e-mails a atteint sa limite » : attendre l'heure affichée. Si cela revient souvent, relever la limite dans https://supabase.com/dashboard/project/_/auth/rate-limits, sans dépasser celle de Gmail.
- « La demande a échoué » à chaque inscription : l'adresse ou les 16 lettres sont fausses. Refaire les étapes 3 à 6.
