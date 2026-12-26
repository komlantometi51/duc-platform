# DUC Ingénierie

Plateforme de DUC Ingénierie (génie civil, bureau d'études, immobilier) à Lomé : site public, suivi de chantier, agence immobilière, finances, messagerie.

- **Utiliser la plateforme** : [GUIDE.md](GUIDE.md)
- **Fonctionnalités et droits de chaque rôle** : [PLAN.md](PLAN.md)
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
Les tests n'utilisent que la base locale, jamais les vraies données.

## Mise en ligne
Chaque envoi sur `main` met le site à jour sur Vercel. Une modification de la base s'ajoute dans `supabase/migrations`, puis s'applique au projet Supabase.
