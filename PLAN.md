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
| I.2 Messagerie | annonces au personnel, annonce automatique à chaque affectation, groupe par chantier, suivi avec le client, conversations privées à deux, pièces jointes |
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

## Espace administrateur (demande du propriétaire, en complément du PDF)
Tableau de bord, chantiers, localisation, personnel, affectations et transferts, annonces avec accusés de lecture, messagerie, immobilier, finances avec export, documents avec versions, stocks et machines, tâches et calendrier, comptes. Les personnes ne sont jamais localisées.

## Trois espaces séparés (demande du propriétaire)
- `/admin` : un seul compte, double authentification obligatoire. `/equipe` : tout le personnel. `/client` : maîtres d'ouvrage, propriétaires, locataires, acheteurs.
- Une page absente d'un espace n'y existe pas. La base refuse aussi les données : la séparation ne dépend pas de l'affichage.
- Comptes du personnel avec ou sans e-mail, mot de passe temporaire à changer, réinitialisation, désactivation qui ferme les sessions.
- Transfert de l'administration et effacement des essais : `docs/TRANSFERT.md`.
- Rapport du soir : un par chantier et par jour, brouillon hors réseau, stock recalculé, écarts, relecture, copie choisie envoyée au client avec PDF.
- La main-d'œuvre est comptée à part des dépenses : un client ne peut pas déduire les salaires.
- Visites virtuelles : maison témoin en 3D, modèles GLB et photos à 360° par bien, chantier ou réalisation.

## Qui voit quoi
| Donnée | Administrateur | Chef de département BTP | Chef de département immobilier | Chef de chantier | Secrétaire | Employé | Client |
|---|---|---|---|---|---|---|---|
| Chantiers, jalons, dépenses, rapports | gère tout | gère tout | non | gère les siens | nom et référence | non | lit les siens |
| Ouvriers et affectations | gère | gère | non | lit | non | lit les siennes | non |
| Dépôt et machines | gère | gère | non | lit, note ses sorties et ses pannes | non | non | non |
| Stock du chantier, demandes de matériaux | gère | gère | non | gère les siens | non | lit et signale sur ses chantiers | non |
| Rapport du soir | relit, envoie au client | lit | non | lit, rédige s'il est responsable | non | rédige s'il est responsable | la copie envoyée |
| Main-d'œuvre du chantier | lit | lit | non | lit le total | non | non | non |
| Visites virtuelles | gère | celles publiées | celles publiées | celles publiées | celles publiées | celles de ses chantiers | celles publiées |
| Tâches | gère | celles du BTP | celles de l'immobilier | celles de ses chantiers | non | avance les siennes | non |
| Biens, contrats, baux, ventes | gère | non | gère | non | lit biens, baux, ventes | non | ceux qui le concernent |
| Clients | tous | maîtres d'ouvrage | tous | ceux de ses chantiers | lit | non | sa fiche |
| Solvabilité | gère | non | gère | non | non | non | non |
| Devis et factures | gère | lit | non | lit ceux de ses chantiers | lit ceux envoyés | non | lit, répond aux devis |
| Paiements | gère | non | loyers, ventes, commissions | non | saisit et lit | non | les siens |
| Paies | gère | non | non | non | non | lit les siennes | non |
| Messages privés | les siens | les siens | les siens | les siens | les siens | les siens | les siens |
| Annonces du personnel | gère | publie | publie | lit | publie | lit | non |
| Groupe de chantier | tous | tous | non | les siens | non | ses chantiers en cours | non |
| Documents | gère tout | ceux des chantiers | clients et biens | ceux de ses chantiers | gère, n'efface que les siens | ceux partagés avec l'équipe | ceux partagés avec lui |
| Comptes et rôles, journal, paramètres | gère, sauf son propre rôle ; administrateur unique | non | non | non | non | non | non |

Un client peut être à la fois maître d'ouvrage, propriétaire, locataire et acheteur : son espace réunit alors toutes ses informations.
