# DUC Ingénierie

Plateforme de DUC Ingénierie (génie civil, bureau d'études, immobilier) à Lomé : site public, suivi de chantier, agence immobilière, finances, messagerie, visite virtuelle en 3D. Quatre espaces séparés : administrateur, équipe, client et location.

- **Utiliser la plateforme** : [GUIDE.md](GUIDE.md)
- **Fonctionnalités et droits de chaque rôle** : [PLAN.md](PLAN.md)
- **Remettre le site au propriétaire** : [docs/TRANSFERT.md](docs/TRANSFERT.md)
- **Modèles 3D et licences** : [public/3d/SOURCES.md](public/3d/SOURCES.md)
- **État des anciens dépôts** : [AUDIT.md](AUDIT.md)

## Technique
Next.js 16, TypeScript, Tailwind CSS 4, Supabase (base, comptes, fichiers, temps réel, fonctions Edge), Vercel.

```bash
npm install
cp .env.example .env.local   # puis remplir les deux valeurs publiques
npm run dev
```

## Tests
```bash
npm test                      # règles de calcul et formulaires
npx supabase start            # base locale (Docker)
npm run test:droits           # droits de chaque rôle
npm run build && npm run test:e2e   # parcours complets : Chrome, Edge, téléphone, tablette
```
Les tests n'utilisent que la base locale, jamais les vraies données. Le dernier parcours, `remise`, efface et transfère cette base locale.

## Mise en ligne
Chaque envoi sur `main` met le site à jour sur Vercel. Une modification de la base s'ajoute dans `supabase/migrations`, puis s'applique au projet Supabase.

E-mails d'inscription et de mot de passe oublié : `docs/EMAILS.md`.
