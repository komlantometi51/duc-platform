# DUC — Plateforme Génie Civil & Promotion Immobilière

Fondations Next.js 14 (App Router) + TypeScript + Tailwind + Prisma/PostgreSQL,
construites à partir du cahier des charges technique v1.0.

## Ce qui est déjà en place

- **Design system DUC** : palette navy/ambre/ardoise (`tailwind.config.ts`), trio typographique
  (Big Shoulders Display / IBM Plex Sans / IBM Plex Mono), fond "plan d'architecte".
- **Schéma de données complet** (`prisma/schema.prisma`) : utilisateurs & rôles (Admin, Conducteur
  de travaux, Client), catalogue immobilier, suivi de chantier (jalons, matériaux, rapports),
  messagerie, coffre-fort documentaire.
- **Pages fonctionnelles** :
  - `/` — vitrine publique (hero, chiffres clés, services)
  - `/immobilier` — catalogue avec filtres (ville, type), branché sur Prisma
  - `/mes-chantiers` — espace client : avancement, budget, matériaux, dernier rapport (données de
    démo à remplacer par une vraie requête Prisma une fois l'authentification branchée)
  - `/connexion` — formulaire de connexion (à brancher sur NextAuth)

## Ce qu'il reste à construire

Le cahier des charges prévoit aussi (non scaffoldé ici, volontairement — ce sont des
briques plus complexes nécessitant des choix d'infra) :
- **Authentification réelle** : NextAuth avec `CredentialsProvider` + bcrypt (dépendances déjà
  dans `package.json`), gestion des rôles Admin/Conducteur/Client.
- **Messagerie temps réel** : Socket.io ou Supabase Realtime.
- **Coffre-fort documentaire** : upload vers S3/Supabase Storage + validation des documents.
- **Back-office administrateur** : vue ingénieur pour publier rapports, photos, gérer les
  affectations.
- **Génération de PDF** : PDFKit ou Puppeteer pour les rapports de chantier.

## Démarrage

1. **Installer les dépendances**
   ```bash
   npm install
   ```

2. **Configurer l'environnement**
   ```bash
   cp .env.example .env
   # éditer .env : DATABASE_URL, NEXTAUTH_SECRET, etc.
   ```

3. **Créer les tables en base** (PostgreSQL doit tourner et `DATABASE_URL` être valide)
   ```bash
   npm run prisma:migrate
   ```

4. **Ouvrir Prisma Studio** pour ajouter quelques biens/utilisateurs de test
   ```bash
   npm run prisma:studio
   ```

5. **Lancer le serveur de développement**
   ```bash
   npm run dev
   ```

L'app est disponible sur `http://localhost:3000`.

## Structure

```
duc-platform/
├── prisma/schema.prisma       # Modèle de données complet
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Layout racine (fonts, nav, footer)
│   │   ├── page.tsx             # Vitrine publique
│   │   ├── immobilier/page.tsx  # Catalogue immobilier
│   │   ├── (auth)/connexion/    # Connexion
│   │   └── (client)/mes-chantiers/ # Espace client
│   ├── components/              # Navbar, Footer, PropertyCard, ProjectProgress
│   └── lib/prisma.ts            # Client Prisma singleton
```
