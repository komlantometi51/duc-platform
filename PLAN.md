# Plan

1. **Analyse** : lire les trois dépôts, écrire l'audit.
2. **Base** : projet à la racine, Supabase (tables, RLS, stockage, temps réel, tâches quotidiennes, fonction Edge).
3. **Design** : logo SVG à toit à double pente, favicon, couleurs imposées, police Archivo.
4. **Fonctions** : vitrine, comptes, espace par rôle, gestion complète.
5. **Contrôles** : tests unitaires, droits, parcours, accessibilité, vitesse, sécurité.
6. **Mise en ligne** : aperçu Vercel, production, vérification.

## Qui voit quoi
| Donnée | Administrateur | Conducteur | Client |
|---|---|---|---|
| Chantiers | tous | ceux qui lui sont confiés | les siens |
| Budget et dépenses | gère | gère les dépenses de ses chantiers | lit |
| Jalons, matériaux, rapports | gère | gère sur ses chantiers | lit |
| Documents | gère | valide sur ses chantiers | dépose et lit les siens |
| Messages | tous les chantiers | ses chantiers | ses chantiers |
| Devis et factures | gère | lit (hors brouillons) | lit, accepte ou refuse un devis |
| Personnel, machines, stock | gère | lit | aucun accès |
| Baux | gère | aucun accès | le sien |
| Propriétaires, contrats de gestion | gère | aucun accès | aucun accès |
| Comptes et rôles | gère, sauf son propre rôle | son profil | son profil |
| Journal des actions | lit | aucun accès | aucun accès |
