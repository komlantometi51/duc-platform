# Plan

1. **Analyse** : lire les trois dépôts, écrire l'audit.
2. **Base** : projet à la racine, Supabase (tables, RLS, stockage, temps réel, tâches quotidiennes, fonction Edge).
3. **Design** : logo SVG à toit à double pente, favicon, couleurs imposées, police Archivo.
4. **Fonctions** : vitrine, comptes, espace par rôle, gestion complète.
5. **Contrôles** : tests unitaires, droits, parcours, accessibilité, vitesse, sécurité.
6. **Mise en ligne** : aperçu Vercel, production, vérification.

## Cahier des charges (PDF) : ce qui est réalisé
Le PDF est prioritaire pour les fonctionnalités. Sa partie III (25 questions d'analyse) n'est pas réalisée, à la demande du propriétaire.

| Partie du PDF | Réalisation |
|---|---|
| I.1 Tableau de bord | documents classés et contrôlés, tâches par chantier et par agent, finances centralisées, correction et annulation avec motif et historique |
| I.2 Messagerie | annonces au personnel, annonce automatique à chaque affectation, fils privés direction et chefs, direction et clients, fil par chantier |
| I.3 Registres | employés et ouvriers, clients BTP, locataires, propriétaires et acheteurs, avec solvabilité, baux et biens |
| II Tables | toutes, avec les tables et champs manquants |
| IV Maquette | tableau de bord en quatre blocs, avec les vraies données seulement |

## Points corrigés dans le document
- **Tables ajoutées** : profils et rôles, clients, ventes, paiements, paies, factures, devis, tâches, documents, messages, annonces, historique des transactions.
- **Champs ajoutés** : type, statut, loyer mensuel et zone du bien ; le contrat de gestion est lié à un bien.
- **Une seule liste de statuts du bien** : disponible, réservé, loué, vendu. Elle suit automatiquement les baux et les ventes.
- **Commission** : loyer du bail actif × pourcentage du contrat valide. La base refuse deux contrats ou deux baux sur la même période pour un même bien : rien n'est compté deux fois.
- **Transactions** : aucune suppression possible. Une correction ou une annulation demande un motif et garde l'ancienne version.
- **Annonces d'affectation** : visibles par le personnel seulement.
- **Chiffres de la maquette** : jamais affichés.

## Qui voit quoi
| Donnée | Administrateur | Chef de département BTP | Chef de département immobilier | Chef de chantier | Employé | Client |
|---|---|---|---|---|---|---|
| Chantiers, jalons, dépenses, rapports | gère tout | gère tout | non | gère les siens | non | lit les siens |
| Ouvriers et affectations | gère | gère | non | lit | lit les siennes | non |
| Stock et machines | gère | gère | non | lit | non | non |
| Tâches | gère | celles du BTP | celles de l'immobilier | celles de ses chantiers | avance les siennes | non |
| Biens, contrats, baux, ventes | gère | non | gère | non | non | ceux qui le concernent |
| Clients | tous | maîtres d'ouvrage | tous | ceux de ses chantiers | non | sa fiche |
| Solvabilité | gère | non | gère | non | non | non |
| Devis et factures | gère | lit | non | lit ceux de ses chantiers | non | lit, répond aux devis |
| Paiements | gère | non | loyers, ventes, commissions | non | non | les siens |
| Paies | gère | non | non | non | lit les siennes | non |
| Messages privés | tous | avec la direction | avec la direction | avec la direction | non | avec la direction |
| Annonces du personnel | gère | publie | publie | lit | lit | non |
| Comptes et rôles, journal, paramètres | gère, sauf son propre rôle | non | non | non | non | non |

Un client peut être à la fois maître d'ouvrage, propriétaire, locataire et acheteur : son espace réunit alors toutes ses informations.
