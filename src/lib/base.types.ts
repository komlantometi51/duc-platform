
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "affectations": {
                  Row: {
                    "created_at": string,"date_debut": string,"date_fin": string | null,"employe_id": string,"fonction": string,"id": string,"projet_id": string,"projet_lieu": string,"projet_nom": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"employe_id": string,"fonction": string,"id"?: string,"projet_id": string,"projet_lieu"?: string,"projet_nom"?: string
                  }
                  Update: {
                    "created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"employe_id"?: string,"fonction"?: string,"id"?: string,"projet_id"?: string,"projet_lieu"?: string,"projet_nom"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "affectations_employe_id_fkey"
      columns: ["employe_id"]
isOneToOne: false
      referencedRelation: "employes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "affectations_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"annonces": {
                  Row: {
                    "audience": Database["public"]['Enums']["audience"],"auteur_id": string | null,"contenu": string,"created_at": string,"id": string,"projet_id": string | null,"titre": string,"type": Database["public"]['Enums']["type_annonce"]
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: Database["public"]['Enums']["audience"],"auteur_id"?: string | null,"contenu": string,"created_at"?: string,"id"?: string,"projet_id"?: string | null,"titre": string,"type"?: Database["public"]['Enums']["type_annonce"]
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["audience"],"auteur_id"?: string | null,"contenu"?: string,"created_at"?: string,"id"?: string,"projet_id"?: string | null,"titre"?: string,"type"?: Database["public"]['Enums']["type_annonce"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "annonces_auteur_id_fkey"
      columns: ["auteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "annonces_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"baux": {
                  Row: {
                    "bien_id": string,"caution": number | null,"created_at": string,"date_debut": string,"date_fin": string | null,"id": string,"locataire_id": string,"loyer_mensuel": number,"statut": Database["public"]['Enums']["statut_contrat"]
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id": string,"caution"?: number | null,"created_at"?: string,"date_debut": string,"date_fin"?: string | null,"id"?: string,"locataire_id": string,"loyer_mensuel": number,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Update: {
                    "bien_id"?: string,"caution"?: number | null,"created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"id"?: string,"locataire_id"?: string,"loyer_mensuel"?: number,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "baux_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "baux_locataire_id_fkey"
      columns: ["locataire_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"biens": {
                  Row: {
                    "adresse": string,"chambres": number | null,"created_at": string,"description": string | null,"id": string,"latitude": number | null,"longitude": number | null,"loyer_mensuel": number | null,"mode": Database["public"]['Enums']["mode_transaction"],"photos": (string)[],"prix_vente": number | null,"proprietaire_id": string | null,"publie": boolean,"statut": Database["public"]['Enums']["statut_bien"],"superficie": number | null,"titre": string,"type": Database["public"]['Enums']["type_bien"],"ville": string,"zone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string,"chambres"?: number | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"loyer_mensuel"?: number | null,"mode": Database["public"]['Enums']["mode_transaction"],"photos"?: (string)[],"prix_vente"?: number | null,"proprietaire_id"?: string | null,"publie"?: boolean,"statut"?: Database["public"]['Enums']["statut_bien"],"superficie"?: number | null,"titre": string,"type": Database["public"]['Enums']["type_bien"],"ville": string,"zone"?: string | null
                  }
                  Update: {
                    "adresse"?: string,"chambres"?: number | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"loyer_mensuel"?: number | null,"mode"?: Database["public"]['Enums']["mode_transaction"],"photos"?: (string)[],"prix_vente"?: number | null,"proprietaire_id"?: string | null,"publie"?: boolean,"statut"?: Database["public"]['Enums']["statut_bien"],"superficie"?: number | null,"titre"?: string,"type"?: Database["public"]['Enums']["type_bien"],"ville"?: string,"zone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "biens_proprietaire_id_fkey"
      columns: ["proprietaire_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"clients": {
                  Row: {
                    "adresse": string | null,"created_at": string,"email": string | null,"id": string,"nom": string,"prenom": string,"profil_id": string | null,"telephone": string | null,"types": (Database["public"]['Enums']["type_client"])[]
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"nom": string,"prenom"?: string,"profil_id"?: string | null,"telephone"?: string | null,"types"?: (Database["public"]['Enums']["type_client"])[]
                  }
                  Update: {
                    "adresse"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"nom"?: string,"prenom"?: string,"profil_id"?: string | null,"telephone"?: string | null,"types"?: (Database["public"]['Enums']["type_client"])[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "clients_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: true
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"contacts": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"nom": string,"statut": Database["public"]['Enums']["statut_demande"],"sujet": string,"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"nom": string,"statut"?: Database["public"]['Enums']["statut_demande"],"sujet": string,"telephone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"nom"?: string,"statut"?: Database["public"]['Enums']["statut_demande"],"sujet"?: string,"telephone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"contrats_gestion": {
                  Row: {
                    "bien_id": string,"created_at": string,"date_debut": string,"date_fin": string | null,"id": string,"pourcentage": number,"statut": Database["public"]['Enums']["statut_contrat"]
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id": string,"created_at"?: string,"date_debut": string,"date_fin"?: string | null,"id"?: string,"pourcentage": number,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Update: {
                    "bien_id"?: string,"created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"id"?: string,"pourcentage"?: number,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "contrats_gestion_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    }
                  ]
                },"demandes_immo": {
                  Row: {
                    "bien_id": string,"created_at": string,"id": string,"message": string,"statut": Database["public"]['Enums']["statut_demande"],"utilisateur_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id": string,"created_at"?: string,"id"?: string,"message": string,"statut"?: Database["public"]['Enums']["statut_demande"],"utilisateur_id": string
                  }
                  Update: {
                    "bien_id"?: string,"created_at"?: string,"id"?: string,"message"?: string,"statut"?: Database["public"]['Enums']["statut_demande"],"utilisateur_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "demandes_immo_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "demandes_immo_utilisateur_id_fkey"
      columns: ["utilisateur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"depenses": {
                  Row: {
                    "categorie": string,"created_at": string,"date_depense": string,"fournisseur": string | null,"id": string,"libelle": string,"montant": number,"motif": string | null,"projet_id": string,"reference_facture": string | null,"statut": Database["public"]['Enums']["statut_transaction"]
                  }
                  ComputedFields: never
                  Insert: {
                    "categorie"?: string,"created_at"?: string,"date_depense"?: string,"fournisseur"?: string | null,"id"?: string,"libelle": string,"montant": number,"motif"?: string | null,"projet_id": string,"reference_facture"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"]
                  }
                  Update: {
                    "categorie"?: string,"created_at"?: string,"date_depense"?: string,"fournisseur"?: string | null,"id"?: string,"libelle"?: string,"montant"?: number,"motif"?: string | null,"projet_id"?: string,"reference_facture"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "depenses_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "bien_id": string | null,"chemin": string,"client_id": string | null,"created_at": string,"depose_par": string | null,"dossier": string | null,"id": string,"mime": string,"motif_rejet": string | null,"nom": string,"projet_id": string | null,"statut": Database["public"]['Enums']["statut_document"],"taille": number,"type": Database["public"]['Enums']["type_document"],"verifie": boolean,"visible_client": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id"?: string | null,"chemin": string,"client_id"?: string | null,"created_at"?: string,"depose_par"?: string | null,"dossier"?: never,"id"?: string,"mime"?: string,"motif_rejet"?: string | null,"nom": string,"projet_id"?: string | null,"statut"?: Database["public"]['Enums']["statut_document"],"taille"?: number,"type"?: Database["public"]['Enums']["type_document"],"verifie"?: boolean,"visible_client"?: boolean
                  }
                  Update: {
                    "bien_id"?: string | null,"chemin"?: string,"client_id"?: string | null,"created_at"?: string,"depose_par"?: string | null,"dossier"?: never,"id"?: string,"mime"?: string,"motif_rejet"?: string | null,"nom"?: string,"projet_id"?: string | null,"statut"?: Database["public"]['Enums']["statut_document"],"taille"?: number,"type"?: Database["public"]['Enums']["type_document"],"verifie"?: boolean,"visible_client"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_depose_par_fkey"
      columns: ["depose_par"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"employes": {
                  Row: {
                    "competences": string | null,"created_at": string,"disponibilite": Database["public"]['Enums']["disponibilite"],"email": string | null,"id": string,"nom": string,"prenom": string,"profil_id": string | null,"specialite": string,"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "competences"?: string | null,"created_at"?: string,"disponibilite"?: Database["public"]['Enums']["disponibilite"],"email"?: string | null,"id"?: string,"nom": string,"prenom": string,"profil_id"?: string | null,"specialite": string,"telephone"?: string | null
                  }
                  Update: {
                    "competences"?: string | null,"created_at"?: string,"disponibilite"?: Database["public"]['Enums']["disponibilite"],"email"?: string | null,"id"?: string,"nom"?: string,"prenom"?: string,"profil_id"?: string | null,"specialite"?: string,"telephone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "employes_profil_id_fkey"
      columns: ["profil_id"]
isOneToOne: true
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"factures": {
                  Row: {
                    "created_at": string,"date_echeance": string | null,"date_emission": string,"id": string,"montant_paye": number,"notes": string | null,"numero": string | null,"objet": string,"projet_id": string,"statut": Database["public"]['Enums']["statut_facture"],"total_ht": number,"total_ttc": number,"tva_taux": number,"type": Database["public"]['Enums']["type_facture"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_echeance"?: string | null,"date_emission"?: string,"id"?: string,"montant_paye"?: number,"notes"?: string | null,"numero"?: string | null,"objet": string,"projet_id": string,"statut"?: Database["public"]['Enums']["statut_facture"],"total_ht"?: number,"total_ttc"?: number,"tva_taux"?: number,"type": Database["public"]['Enums']["type_facture"]
                  }
                  Update: {
                    "created_at"?: string,"date_echeance"?: string | null,"date_emission"?: string,"id"?: string,"montant_paye"?: number,"notes"?: string | null,"numero"?: string | null,"objet"?: string,"projet_id"?: string,"statut"?: Database["public"]['Enums']["statut_facture"],"total_ht"?: number,"total_ttc"?: number,"tva_taux"?: number,"type"?: Database["public"]['Enums']["type_facture"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "factures_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"historique_transactions": {
                  Row: {
                    "acteur_id": string | null,"acteur_nom": string,"action": string,"apres": NonNullable<Json>,"avant": NonNullable<Json>,"created_at": string,"id": number,"ligne_id": string,"motif": string,"table_source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acteur_id"?: string | null,"acteur_nom"?: string,"action": string,"apres": NonNullable<Json>,"avant": NonNullable<Json>,"created_at"?: string,"id"?: never,"ligne_id": string,"motif": string,"table_source": string
                  }
                  Update: {
                    "acteur_id"?: string | null,"acteur_nom"?: string,"action"?: string,"apres"?: NonNullable<Json>,"avant"?: NonNullable<Json>,"created_at"?: string,"id"?: never,"ligne_id"?: string,"motif"?: string,"table_source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"invitations": {
                  Row: {
                    "created_at": string,"cree_par": string | null,"departement": Database["public"]['Enums']["departement"] | null,"email": string,"role": Database["public"]['Enums']["role_utilisateur"],"utilisee_le": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cree_par"?: string | null,"departement"?: Database["public"]['Enums']["departement"] | null,"email": string,"role": Database["public"]['Enums']["role_utilisateur"],"utilisee_le"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"cree_par"?: string | null,"departement"?: Database["public"]['Enums']["departement"] | null,"email"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"utilisee_le"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitations_cree_par_fkey"
      columns: ["cree_par"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"jalons": {
                  Row: {
                    "created_at": string,"date_prevue": string | null,"id": string,"nom": string,"ordre": number,"projet_id": string,"statut": Database["public"]['Enums']["statut_jalon"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_prevue"?: string | null,"id"?: string,"nom": string,"ordre"?: number,"projet_id": string,"statut"?: Database["public"]['Enums']["statut_jalon"]
                  }
                  Update: {
                    "created_at"?: string,"date_prevue"?: string | null,"id"?: string,"nom"?: string,"ordre"?: number,"projet_id"?: string,"statut"?: Database["public"]['Enums']["statut_jalon"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "jalons_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"journal": {
                  Row: {
                    "acteur_id": string | null,"acteur_nom": string,"action": string,"champs": (string)[],"created_at": string,"id": number,"objet": string,"objet_id": string | null,"resume": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acteur_id"?: string | null,"acteur_nom"?: string,"action": string,"champs"?: (string)[],"created_at"?: string,"id"?: never,"objet": string,"objet_id"?: string | null,"resume"?: string
                  }
                  Update: {
                    "acteur_id"?: string | null,"acteur_nom"?: string,"action"?: string,"champs"?: (string)[],"created_at"?: string,"id"?: never,"objet"?: string,"objet_id"?: string | null,"resume"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lectures": {
                  Row: {
                    "fil": string,"lu_le": string,"utilisateur_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "fil": string,"lu_le"?: string,"utilisateur_id"?: string
                  }
                  Update: {
                    "fil"?: string,"lu_le"?: string,"utilisateur_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lectures_utilisateur_id_fkey"
      columns: ["utilisateur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"lignes_facture": {
                  Row: {
                    "designation": string,"facture_id": string,"id": string,"ordre": number,"prix_unitaire": number,"quantite": number
                  }
                  ComputedFields: never
                  Insert: {
                    "designation": string,"facture_id": string,"id"?: string,"ordre"?: number,"prix_unitaire": number,"quantite": number
                  }
                  Update: {
                    "designation"?: string,"facture_id"?: string,"id"?: string,"ordre"?: number,"prix_unitaire"?: number,"quantite"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "lignes_facture_facture_id_fkey"
      columns: ["facture_id"]
isOneToOne: false
      referencedRelation: "factures"
      referencedColumns: ["id"]
    }
                  ]
                },"machines": {
                  Row: {
                    "cout_journalier": number | null,"created_at": string,"derniere_maintenance": string | null,"etat": Database["public"]['Enums']["etat_machine"],"id": string,"immatriculation": string | null,"prochaine_maintenance": string | null,"projet_id": string | null,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cout_journalier"?: number | null,"created_at"?: string,"derniere_maintenance"?: string | null,"etat"?: Database["public"]['Enums']["etat_machine"],"id"?: string,"immatriculation"?: string | null,"prochaine_maintenance"?: string | null,"projet_id"?: string | null,"type": string
                  }
                  Update: {
                    "cout_journalier"?: number | null,"created_at"?: string,"derniere_maintenance"?: string | null,"etat"?: Database["public"]['Enums']["etat_machine"],"id"?: string,"immatriculation"?: string | null,"prochaine_maintenance"?: string | null,"projet_id"?: string | null,"type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "machines_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"materiaux": {
                  Row: {
                    "created_at": string,"id": string,"nom": string,"projet_id": string,"quantite": number,"reference_recu": string | null,"statut": Database["public"]['Enums']["statut_materiau"],"unite": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"nom": string,"projet_id": string,"quantite": number,"reference_recu"?: string | null,"statut"?: Database["public"]['Enums']["statut_materiau"],"unite": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nom"?: string,"projet_id"?: string,"quantite"?: number,"reference_recu"?: string | null,"statut"?: Database["public"]['Enums']["statut_materiau"],"unite"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "materiaux_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "auteur_id": string | null,"auteur_nom": string,"contenu": string,"created_at": string,"fil": string | null,"id": string,"interlocuteur_id": string | null,"projet_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu": string,"created_at"?: string,"fil"?: never,"id"?: string,"interlocuteur_id"?: string | null,"projet_id"?: string | null
                  }
                  Update: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu"?: string,"created_at"?: string,"fil"?: never,"id"?: string,"interlocuteur_id"?: string | null,"projet_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_auteur_id_fkey"
      columns: ["auteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_interlocuteur_id_fkey"
      columns: ["interlocuteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "corps": string,"created_at": string,"id": string,"lien": string,"lu": boolean,"titre": string,"utilisateur_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "corps"?: string,"created_at"?: string,"id"?: string,"lien"?: string,"lu"?: boolean,"titre": string,"utilisateur_id": string
                  }
                  Update: {
                    "corps"?: string,"created_at"?: string,"id"?: string,"lien"?: string,"lu"?: boolean,"titre"?: string,"utilisateur_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_utilisateur_id_fkey"
      columns: ["utilisateur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"paiements": {
                  Row: {
                    "bail_id": string | null,"client_id": string | null,"commission": number,"created_at": string,"date_paiement": string,"facture_id": string | null,"id": string,"libelle": string,"mode": Database["public"]['Enums']["mode_paiement"],"montant": number,"motif": string | null,"nature": Database["public"]['Enums']["nature_paiement"],"numero": string | null,"periode": string | null,"projet_id": string | null,"reference": string | null,"statut": Database["public"]['Enums']["statut_transaction"],"vente_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bail_id"?: string | null,"client_id"?: string | null,"commission"?: number,"created_at"?: string,"date_paiement"?: string,"facture_id"?: string | null,"id"?: string,"libelle"?: string,"mode": Database["public"]['Enums']["mode_paiement"],"montant": number,"motif"?: string | null,"nature": Database["public"]['Enums']["nature_paiement"],"numero"?: string | null,"periode"?: string | null,"projet_id"?: string | null,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"],"vente_id"?: string | null
                  }
                  Update: {
                    "bail_id"?: string | null,"client_id"?: string | null,"commission"?: number,"created_at"?: string,"date_paiement"?: string,"facture_id"?: string | null,"id"?: string,"libelle"?: string,"mode"?: Database["public"]['Enums']["mode_paiement"],"montant"?: number,"motif"?: string | null,"nature"?: Database["public"]['Enums']["nature_paiement"],"numero"?: string | null,"periode"?: string | null,"projet_id"?: string | null,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"],"vente_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "paiements_bail_id_fkey"
      columns: ["bail_id"]
isOneToOne: false
      referencedRelation: "baux"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paiements_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paiements_facture_id_fkey"
      columns: ["facture_id"]
isOneToOne: false
      referencedRelation: "factures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paiements_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paiements_vente_id_fkey"
      columns: ["vente_id"]
isOneToOne: false
      referencedRelation: "ventes"
      referencedColumns: ["id"]
    }
                  ]
                },"paies": {
                  Row: {
                    "created_at": string,"date_paiement": string,"employe_id": string,"id": string,"mode": Database["public"]['Enums']["mode_paiement"],"montant": number,"motif": string | null,"periode": string,"projet_id": string | null,"reference": string | null,"statut": Database["public"]['Enums']["statut_transaction"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_paiement"?: string,"employe_id": string,"id"?: string,"mode": Database["public"]['Enums']["mode_paiement"],"montant": number,"motif"?: string | null,"periode": string,"projet_id"?: string | null,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"]
                  }
                  Update: {
                    "created_at"?: string,"date_paiement"?: string,"employe_id"?: string,"id"?: string,"mode"?: Database["public"]['Enums']["mode_paiement"],"montant"?: number,"motif"?: string | null,"periode"?: string,"projet_id"?: string | null,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_transaction"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "paies_employe_id_fkey"
      columns: ["employe_id"]
isOneToOne: false
      referencedRelation: "employes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "paies_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"parametres": {
                  Row: {
                    "adresse": string | null,"capital": string | null,"coordonnees_bancaires": string | null,"delegue_donnees": string | null,"directeur_publication": string | null,"email": string | null,"forme_juridique": string | null,"horaires": string | null,"id": boolean,"latitude": number | null,"longitude": number | null,"nif": string | null,"raison_sociale": string | null,"rccm": string | null,"telephone": string | null,"tva_taux": number | null,"updated_at": string,"whatsapp": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"capital"?: string | null,"coordonnees_bancaires"?: string | null,"delegue_donnees"?: string | null,"directeur_publication"?: string | null,"email"?: string | null,"forme_juridique"?: string | null,"horaires"?: string | null,"id"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"nif"?: string | null,"raison_sociale"?: string | null,"rccm"?: string | null,"telephone"?: string | null,"tva_taux"?: number | null,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Update: {
                    "adresse"?: string | null,"capital"?: string | null,"coordonnees_bancaires"?: string | null,"delegue_donnees"?: string | null,"directeur_publication"?: string | null,"email"?: string | null,"forme_juridique"?: string | null,"horaires"?: string | null,"id"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"nif"?: string | null,"raison_sociale"?: string | null,"rccm"?: string | null,"telephone"?: string | null,"tva_taux"?: number | null,"updated_at"?: string,"whatsapp"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profils": {
                  Row: {
                    "actif": boolean,"created_at": string,"departement": Database["public"]['Enums']["departement"] | null,"email": string,"id": string,"nom": string,"prenom": string,"role": Database["public"]['Enums']["role_utilisateur"],"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"created_at"?: string,"departement"?: Database["public"]['Enums']["departement"] | null,"email": string,"id": string,"nom"?: string,"prenom"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"telephone"?: string | null
                  }
                  Update: {
                    "actif"?: boolean,"created_at"?: string,"departement"?: Database["public"]['Enums']["departement"] | null,"email"?: string,"id"?: string,"nom"?: string,"prenom"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"telephone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"projets": {
                  Row: {
                    "avancement": number,"avancement_auto": boolean,"budget_depense": number,"budget_total": number,"client_id": string | null,"conducteur_id": string | null,"created_at": string,"date_debut": string | null,"date_livraison": string | null,"description": string | null,"id": string,"latitude": number | null,"localisation": string,"longitude": number | null,"nom": string,"reference": string | null,"statut": Database["public"]['Enums']["statut_projet"],"type_projet": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avancement"?: number,"avancement_auto"?: boolean,"budget_depense"?: number,"budget_total"?: number,"client_id"?: string | null,"conducteur_id"?: string | null,"created_at"?: string,"date_debut"?: string | null,"date_livraison"?: string | null,"description"?: string | null,"id"?: string,"latitude"?: number | null,"localisation"?: string,"longitude"?: number | null,"nom": string,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_projet"],"type_projet"?: string | null
                  }
                  Update: {
                    "avancement"?: number,"avancement_auto"?: boolean,"budget_depense"?: number,"budget_total"?: number,"client_id"?: string | null,"conducteur_id"?: string | null,"created_at"?: string,"date_debut"?: string | null,"date_livraison"?: string | null,"description"?: string | null,"id"?: string,"latitude"?: number | null,"localisation"?: string,"longitude"?: number | null,"nom"?: string,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_projet"],"type_projet"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "projets_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projets_conducteur_id_fkey"
      columns: ["conducteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"rapports": {
                  Row: {
                    "auteur_id": string | null,"auteur_nom": string,"contenu": string,"created_at": string,"date_visite": string,"id": string,"photos": (string)[],"projet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu": string,"created_at"?: string,"date_visite": string,"id"?: string,"photos"?: (string)[],"projet_id": string
                  }
                  Update: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu"?: string,"created_at"?: string,"date_visite"?: string,"id"?: string,"photos"?: (string)[],"projet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rapports_auteur_id_fkey"
      columns: ["auteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "rapports_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"realisations": {
                  Row: {
                    "annee": number | null,"categorie": string,"created_at": string,"description": string | null,"id": string,"lieu": string | null,"photos": (string)[],"publie": boolean,"titre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "annee"?: number | null,"categorie": string,"created_at"?: string,"description"?: string | null,"id"?: string,"lieu"?: string | null,"photos"?: (string)[],"publie"?: boolean,"titre": string
                  }
                  Update: {
                    "annee"?: number | null,"categorie"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"lieu"?: string | null,"photos"?: (string)[],"publie"?: boolean,"titre"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reponses_devis": {
                  Row: {
                    "client_id": string,"commentaire": string | null,"created_at": string,"facture_id": string,"reponse": Database["public"]['Enums']["statut_facture"]
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id"?: string,"commentaire"?: string | null,"created_at"?: string,"facture_id": string,"reponse": Database["public"]['Enums']["statut_facture"]
                  }
                  Update: {
                    "client_id"?: string,"commentaire"?: string | null,"created_at"?: string,"facture_id"?: string,"reponse"?: Database["public"]['Enums']["statut_facture"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reponses_devis_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reponses_devis_facture_id_fkey"
      columns: ["facture_id"]
isOneToOne: true
      referencedRelation: "factures"
      referencedColumns: ["id"]
    }
                  ]
                },"solvabilites": {
                  Row: {
                    "client_id": string,"commentaire": string | null,"garant": string | null,"niveau": Database["public"]['Enums']["solvabilite"],"profession": string | null,"revenu_mensuel": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client_id": string,"commentaire"?: string | null,"garant"?: string | null,"niveau"?: Database["public"]['Enums']["solvabilite"],"profession"?: string | null,"revenu_mensuel"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "client_id"?: string,"commentaire"?: string | null,"garant"?: string | null,"niveau"?: Database["public"]['Enums']["solvabilite"],"profession"?: string | null,"revenu_mensuel"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "solvabilites_client_id_fkey"
      columns: ["client_id"]
isOneToOne: true
      referencedRelation: "clients"
      referencedColumns: ["id"]
    }
                  ]
                },"stock": {
                  Row: {
                    "created_at": string,"date_appro": string | null,"fournisseur": string | null,"id": string,"nom": string,"prix_unitaire": number,"quantite": number,"seuil_alerte": number,"unite": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_appro"?: string | null,"fournisseur"?: string | null,"id"?: string,"nom": string,"prix_unitaire"?: number,"quantite"?: number,"seuil_alerte"?: number,"unite"?: string
                  }
                  Update: {
                    "created_at"?: string,"date_appro"?: string | null,"fournisseur"?: string | null,"id"?: string,"nom"?: string,"prix_unitaire"?: number,"quantite"?: number,"seuil_alerte"?: number,"unite"?: string
                  }
                  Relationships: [
                    
                  ]
                },"taches": {
                  Row: {
                    "created_at": string,"departement": Database["public"]['Enums']["departement"],"description": string | null,"echeance": string | null,"employe_id": string | null,"id": string,"priorite": Database["public"]['Enums']["priorite"],"projet_id": string | null,"projet_nom": string,"statut": Database["public"]['Enums']["statut_tache"],"titre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"departement"?: Database["public"]['Enums']["departement"],"description"?: string | null,"echeance"?: string | null,"employe_id"?: string | null,"id"?: string,"priorite"?: Database["public"]['Enums']["priorite"],"projet_id"?: string | null,"projet_nom"?: string,"statut"?: Database["public"]['Enums']["statut_tache"],"titre": string
                  }
                  Update: {
                    "created_at"?: string,"departement"?: Database["public"]['Enums']["departement"],"description"?: string | null,"echeance"?: string | null,"employe_id"?: string | null,"id"?: string,"priorite"?: Database["public"]['Enums']["priorite"],"projet_id"?: string | null,"projet_nom"?: string,"statut"?: Database["public"]['Enums']["statut_tache"],"titre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "taches_employe_id_fkey"
      columns: ["employe_id"]
isOneToOne: false
      referencedRelation: "employes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "taches_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    }
                  ]
                },"ventes": {
                  Row: {
                    "acheteur_id": string,"bien_id": string,"created_at": string,"date_compromis": string,"date_vente": string | null,"id": string,"prix": number,"statut": Database["public"]['Enums']["statut_vente"]
                  }
                  ComputedFields: never
                  Insert: {
                    "acheteur_id": string,"bien_id": string,"created_at"?: string,"date_compromis"?: string,"date_vente"?: string | null,"id"?: string,"prix": number,"statut"?: Database["public"]['Enums']["statut_vente"]
                  }
                  Update: {
                    "acheteur_id"?: string,"bien_id"?: string,"created_at"?: string,"date_compromis"?: string,"date_vente"?: string | null,"id"?: string,"prix"?: number,"statut"?: Database["public"]['Enums']["statut_vente"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ventes_acheteur_id_fkey"
      columns: ["acheteur_id"]
isOneToOne: false
      referencedRelation: "clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ventes_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "indicateurs_immobilier":
{ Args: Record<PropertyKey, never>; Returns: Json
                           }
          }
          Enums: {
            "audience": "TOUS"|"CLIENTS"|"PERSONNEL","departement": "BTP"|"IMMOBILIER","disponibilite": "DISPONIBLE"|"EN_MISSION"|"CONGE","etat_machine": "FONCTIONNEL"|"EN_PANNE"|"MAINTENANCE","mode_paiement": "VIREMENT"|"ESPECES"|"MOBILE_MONEY"|"CHEQUE","mode_transaction": "LOCATION"|"VENTE","nature_paiement": "LOYER"|"ACHAT"|"ACOMPTE_CHANTIER"|"FACTURE"|"COMMISSION"|"AUTRE","priorite": "BASSE"|"NORMALE"|"HAUTE","role_utilisateur": "ADMIN"|"CHEF_DEPARTEMENT"|"CHEF_CHANTIER"|"EMPLOYE"|"CLIENT","solvabilite": "NON_EVALUEE"|"BONNE"|"MOYENNE"|"FAIBLE","statut_bien": "DISPONIBLE"|"RESERVE"|"LOUE"|"VENDU","statut_contrat": "ACTIF"|"RESILIE","statut_demande": "NOUVELLE"|"TRAITEE","statut_document": "EN_ATTENTE"|"APPROUVE"|"REJETE","statut_facture": "BROUILLON"|"EN_ATTENTE"|"ACCEPTE"|"REFUSE"|"PAYE"|"ANNULE","statut_jalon": "A_VENIR"|"EN_COURS"|"TERMINE","statut_materiau": "COMMANDE"|"RECU"|"MANQUANT","statut_projet": "NOUVELLE_DEMANDE"|"EN_ETUDE"|"EN_COURS"|"EN_PAUSE"|"TERMINE"|"ANNULE","statut_tache": "A_FAIRE"|"EN_COURS"|"TERMINEE"|"ANNULEE","statut_transaction": "VALIDE"|"ANNULE","statut_vente": "EN_COURS"|"CONCLUE"|"ANNULEE","type_annonce": "GENERALE"|"AFFECTATION","type_bien": "MAISON"|"APPARTEMENT"|"TERRAIN"|"LOCAL_COMMERCIAL","type_client": "MAITRE_OUVRAGE"|"PROPRIETAIRE"|"LOCATAIRE"|"ACHETEUR","type_document": "PLAN"|"CONTRAT"|"BAIL"|"DEVIS"|"FACTURE"|"COMPTE_RENDU"|"RECU"|"PIECE_IDENTITE"|"PHOTO"|"AUTRE","type_facture": "DEVIS"|"FACTURE"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "audience": ["TOUS", "CLIENTS", "PERSONNEL"],"departement": ["BTP", "IMMOBILIER"],"disponibilite": ["DISPONIBLE", "EN_MISSION", "CONGE"],"etat_machine": ["FONCTIONNEL", "EN_PANNE", "MAINTENANCE"],"mode_paiement": ["VIREMENT", "ESPECES", "MOBILE_MONEY", "CHEQUE"],"mode_transaction": ["LOCATION", "VENTE"],"nature_paiement": ["LOYER", "ACHAT", "ACOMPTE_CHANTIER", "FACTURE", "COMMISSION", "AUTRE"],"priorite": ["BASSE", "NORMALE", "HAUTE"],"role_utilisateur": ["ADMIN", "CHEF_DEPARTEMENT", "CHEF_CHANTIER", "EMPLOYE", "CLIENT"],"solvabilite": ["NON_EVALUEE", "BONNE", "MOYENNE", "FAIBLE"],"statut_bien": ["DISPONIBLE", "RESERVE", "LOUE", "VENDU"],"statut_contrat": ["ACTIF", "RESILIE"],"statut_demande": ["NOUVELLE", "TRAITEE"],"statut_document": ["EN_ATTENTE", "APPROUVE", "REJETE"],"statut_facture": ["BROUILLON", "EN_ATTENTE", "ACCEPTE", "REFUSE", "PAYE", "ANNULE"],"statut_jalon": ["A_VENIR", "EN_COURS", "TERMINE"],"statut_materiau": ["COMMANDE", "RECU", "MANQUANT"],"statut_projet": ["NOUVELLE_DEMANDE", "EN_ETUDE", "EN_COURS", "EN_PAUSE", "TERMINE", "ANNULE"],"statut_tache": ["A_FAIRE", "EN_COURS", "TERMINEE", "ANNULEE"],"statut_transaction": ["VALIDE", "ANNULE"],"statut_vente": ["EN_COURS", "CONCLUE", "ANNULEE"],"type_annonce": ["GENERALE", "AFFECTATION"],"type_bien": ["MAISON", "APPARTEMENT", "TERRAIN", "LOCAL_COMMERCIAL"],"type_client": ["MAITRE_OUVRAGE", "PROPRIETAIRE", "LOCATAIRE", "ACHETEUR"],"type_document": ["PLAN", "CONTRAT", "BAIL", "DEVIS", "FACTURE", "COMPTE_RENDU", "RECU", "PIECE_IDENTITE", "PHOTO", "AUTRE"],"type_facture": ["DEVIS", "FACTURE"]
          }
        }
} as const
