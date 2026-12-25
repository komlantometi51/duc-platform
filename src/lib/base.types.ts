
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
                    "created_at": string,"date_debut": string,"date_fin": string | null,"fonction": string,"id": string,"personnel_id": string,"projet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"fonction": string,"id"?: string,"personnel_id": string,"projet_id": string
                  }
                  Update: {
                    "created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"fonction"?: string,"id"?: string,"personnel_id"?: string,"projet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "affectations_personnel_id_fkey"
      columns: ["personnel_id"]
isOneToOne: false
      referencedRelation: "personnel"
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
                    "audience": Database["public"]['Enums']["audience"],"auteur_id": string | null,"contenu": string,"created_at": string,"id": string,"projet_id": string | null,"titre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: Database["public"]['Enums']["audience"],"auteur_id"?: string | null,"contenu": string,"created_at"?: string,"id"?: string,"projet_id"?: string | null,"titre": string
                  }
                  Update: {
                    "audience"?: Database["public"]['Enums']["audience"],"auteur_id"?: string | null,"contenu"?: string,"created_at"?: string,"id"?: string,"projet_id"?: string | null,"titre"?: string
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
                    "bien_id": string,"created_at": string,"date_debut": string,"date_fin": string | null,"id": string,"locataire_id": string,"loyer_mensuel": number,"statut": Database["public"]['Enums']["statut_contrat"]
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id": string,"created_at"?: string,"date_debut": string,"date_fin"?: string | null,"id"?: string,"locataire_id": string,"loyer_mensuel": number,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Update: {
                    "bien_id"?: string,"created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"id"?: string,"locataire_id"?: string,"loyer_mensuel"?: number,"statut"?: Database["public"]['Enums']["statut_contrat"]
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
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"biens": {
                  Row: {
                    "adresse": string,"chambres": number | null,"created_at": string,"description": string | null,"id": string,"latitude": number | null,"longitude": number | null,"mode": Database["public"]['Enums']["mode_transaction"],"photos": (string)[],"prix": number,"publie": boolean,"statut": Database["public"]['Enums']["statut_bien"],"superficie": number | null,"titre": string,"type": Database["public"]['Enums']["type_bien"],"ville": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string,"chambres"?: number | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"mode": Database["public"]['Enums']["mode_transaction"],"photos"?: (string)[],"prix": number,"publie"?: boolean,"statut"?: Database["public"]['Enums']["statut_bien"],"superficie"?: number | null,"titre": string,"type": Database["public"]['Enums']["type_bien"],"ville": string
                  }
                  Update: {
                    "adresse"?: string,"chambres"?: number | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"mode"?: Database["public"]['Enums']["mode_transaction"],"photos"?: (string)[],"prix"?: number,"publie"?: boolean,"statut"?: Database["public"]['Enums']["statut_bien"],"superficie"?: number | null,"titre"?: string,"type"?: Database["public"]['Enums']["type_bien"],"ville"?: string
                  }
                  Relationships: [
                    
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
                    "bien_id": string,"created_at": string,"date_debut": string,"date_fin": string | null,"id": string,"pourcentage": number,"proprietaire_id": string,"statut": Database["public"]['Enums']["statut_contrat"]
                  }
                  ComputedFields: never
                  Insert: {
                    "bien_id": string,"created_at"?: string,"date_debut": string,"date_fin"?: string | null,"id"?: string,"pourcentage": number,"proprietaire_id": string,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Update: {
                    "bien_id"?: string,"created_at"?: string,"date_debut"?: string,"date_fin"?: string | null,"id"?: string,"pourcentage"?: number,"proprietaire_id"?: string,"statut"?: Database["public"]['Enums']["statut_contrat"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "contrats_gestion_bien_id_fkey"
      columns: ["bien_id"]
isOneToOne: false
      referencedRelation: "biens"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contrats_gestion_proprietaire_id_fkey"
      columns: ["proprietaire_id"]
isOneToOne: false
      referencedRelation: "proprietaires"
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
                    "categorie": string,"created_at": string,"date_depense": string,"id": string,"libelle": string,"montant": number,"projet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categorie"?: string,"created_at"?: string,"date_depense"?: string,"id"?: string,"libelle": string,"montant": number,"projet_id": string
                  }
                  Update: {
                    "categorie"?: string,"created_at"?: string,"date_depense"?: string,"id"?: string,"libelle"?: string,"montant"?: number,"projet_id"?: string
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
                    "chemin": string,"created_at": string,"depose_par": string | null,"id": string,"mime": string,"motif_rejet": string | null,"nom": string,"projet_id": string,"statut": Database["public"]['Enums']["statut_document"],"taille": number,"type": Database["public"]['Enums']["type_document"],"verifie": boolean,"visible_client": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "chemin": string,"created_at"?: string,"depose_par"?: string | null,"id"?: string,"mime"?: string,"motif_rejet"?: string | null,"nom": string,"projet_id": string,"statut"?: Database["public"]['Enums']["statut_document"],"taille"?: number,"type"?: Database["public"]['Enums']["type_document"],"verifie"?: boolean,"visible_client"?: boolean
                  }
                  Update: {
                    "chemin"?: string,"created_at"?: string,"depose_par"?: string | null,"id"?: string,"mime"?: string,"motif_rejet"?: string | null,"nom"?: string,"projet_id"?: string,"statut"?: Database["public"]['Enums']["statut_document"],"taille"?: number,"type"?: Database["public"]['Enums']["type_document"],"verifie"?: boolean,"visible_client"?: boolean
                  }
                  Relationships: [
                    {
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
                },"factures": {
                  Row: {
                    "created_at": string,"date_echeance": string | null,"date_emission": string,"date_paiement": string | null,"id": string,"mode_paiement": Database["public"]['Enums']["mode_paiement"] | null,"notes": string | null,"numero": string | null,"objet": string,"projet_id": string,"statut": Database["public"]['Enums']["statut_facture"],"total_ht": number,"total_ttc": number,"tva_taux": number,"type": Database["public"]['Enums']["type_facture"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_echeance"?: string | null,"date_emission"?: string,"date_paiement"?: string | null,"id"?: string,"mode_paiement"?: Database["public"]['Enums']["mode_paiement"] | null,"notes"?: string | null,"numero"?: string | null,"objet": string,"projet_id": string,"statut"?: Database["public"]['Enums']["statut_facture"],"total_ht"?: number,"total_ttc"?: number,"tva_taux"?: number,"type": Database["public"]['Enums']["type_facture"]
                  }
                  Update: {
                    "created_at"?: string,"date_echeance"?: string | null,"date_emission"?: string,"date_paiement"?: string | null,"id"?: string,"mode_paiement"?: Database["public"]['Enums']["mode_paiement"] | null,"notes"?: string | null,"numero"?: string | null,"objet"?: string,"projet_id"?: string,"statut"?: Database["public"]['Enums']["statut_facture"],"total_ht"?: number,"total_ttc"?: number,"tva_taux"?: number,"type"?: Database["public"]['Enums']["type_facture"]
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
                },"invitations": {
                  Row: {
                    "created_at": string,"cree_par": string | null,"email": string,"role": Database["public"]['Enums']["role_utilisateur"],"utilisee_le": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"cree_par"?: string | null,"email": string,"role": Database["public"]['Enums']["role_utilisateur"],"utilisee_le"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"cree_par"?: string | null,"email"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"utilisee_le"?: string | null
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
                    "lu_le": string,"projet_id": string,"utilisateur_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "lu_le"?: string,"projet_id": string,"utilisateur_id"?: string
                  }
                  Update: {
                    "lu_le"?: string,"projet_id"?: string,"utilisateur_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lectures_projet_id_fkey"
      columns: ["projet_id"]
isOneToOne: false
      referencedRelation: "projets"
      referencedColumns: ["id"]
    },{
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
                    "auteur_id": string | null,"auteur_nom": string,"contenu": string,"created_at": string,"id": string,"projet_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu": string,"created_at"?: string,"id"?: string,"projet_id": string
                  }
                  Update: {
                    "auteur_id"?: string | null,"auteur_nom"?: string,"contenu"?: string,"created_at"?: string,"id"?: string,"projet_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_auteur_id_fkey"
      columns: ["auteur_id"]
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
                },"personnel": {
                  Row: {
                    "created_at": string,"disponibilite": Database["public"]['Enums']["disponibilite"],"email": string | null,"id": string,"nom": string,"prenom": string,"specialite": string,"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"disponibilite"?: Database["public"]['Enums']["disponibilite"],"email"?: string | null,"id"?: string,"nom": string,"prenom": string,"specialite": string,"telephone"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"disponibilite"?: Database["public"]['Enums']["disponibilite"],"email"?: string | null,"id"?: string,"nom"?: string,"prenom"?: string,"specialite"?: string,"telephone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"profils": {
                  Row: {
                    "actif": boolean,"created_at": string,"email": string,"id": string,"nom": string,"prenom": string,"role": Database["public"]['Enums']["role_utilisateur"],"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actif"?: boolean,"created_at"?: string,"email": string,"id": string,"nom"?: string,"prenom"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"telephone"?: string | null
                  }
                  Update: {
                    "actif"?: boolean,"created_at"?: string,"email"?: string,"id"?: string,"nom"?: string,"prenom"?: string,"role"?: Database["public"]['Enums']["role_utilisateur"],"telephone"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"projets": {
                  Row: {
                    "avancement": number,"avancement_auto": boolean,"budget_depense": number,"budget_total": number,"client_id": string | null,"client_libre": string | null,"conducteur_id": string | null,"created_at": string,"date_debut": string | null,"date_livraison": string | null,"description": string | null,"id": string,"latitude": number | null,"localisation": string,"longitude": number | null,"nom": string,"reference": string | null,"statut": Database["public"]['Enums']["statut_projet"],"type_projet": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avancement"?: number,"avancement_auto"?: boolean,"budget_depense"?: number,"budget_total"?: number,"client_id"?: string | null,"client_libre"?: string | null,"conducteur_id"?: string | null,"created_at"?: string,"date_debut"?: string | null,"date_livraison"?: string | null,"description"?: string | null,"id"?: string,"latitude"?: number | null,"localisation"?: string,"longitude"?: number | null,"nom": string,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_projet"],"type_projet"?: string | null
                  }
                  Update: {
                    "avancement"?: number,"avancement_auto"?: boolean,"budget_depense"?: number,"budget_total"?: number,"client_id"?: string | null,"client_libre"?: string | null,"conducteur_id"?: string | null,"created_at"?: string,"date_debut"?: string | null,"date_livraison"?: string | null,"description"?: string | null,"id"?: string,"latitude"?: number | null,"localisation"?: string,"longitude"?: number | null,"nom"?: string,"reference"?: string | null,"statut"?: Database["public"]['Enums']["statut_projet"],"type_projet"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "projets_client_id_fkey"
      columns: ["client_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projets_conducteur_id_fkey"
      columns: ["conducteur_id"]
isOneToOne: false
      referencedRelation: "profils"
      referencedColumns: ["id"]
    }
                  ]
                },"proprietaires": {
                  Row: {
                    "adresse": string | null,"created_at": string,"email": string | null,"id": string,"nom": string,"prenom": string,"telephone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "adresse"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"nom": string,"prenom"?: string,"telephone"?: string | null
                  }
                  Update: {
                    "adresse"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"nom"?: string,"prenom"?: string,"telephone"?: string | null
                  }
                  Relationships: [
                    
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
      referencedRelation: "profils"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reponses_devis_facture_id_fkey"
      columns: ["facture_id"]
isOneToOne: true
      referencedRelation: "factures"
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            "audience": "TOUS"|"CLIENTS"|"EQUIPE","disponibilite": "DISPONIBLE"|"EN_MISSION"|"CONGE","etat_machine": "FONCTIONNEL"|"EN_PANNE"|"MAINTENANCE","mode_paiement": "VIREMENT"|"ESPECES"|"MOBILE_MONEY"|"CHEQUE","mode_transaction": "LOCATION"|"VENTE","role_utilisateur": "ADMIN"|"CONDUCTEUR"|"CLIENT","statut_bien": "DISPONIBLE"|"RESERVE"|"LOUE"|"VENDU","statut_contrat": "ACTIF"|"TERMINE","statut_demande": "NOUVELLE"|"TRAITEE","statut_document": "EN_ATTENTE"|"APPROUVE"|"REJETE","statut_facture": "BROUILLON"|"EN_ATTENTE"|"ACCEPTE"|"REFUSE"|"PAYE"|"ANNULE","statut_jalon": "A_VENIR"|"EN_COURS"|"TERMINE","statut_materiau": "COMMANDE"|"RECU"|"MANQUANT","statut_projet": "NOUVELLE_DEMANDE"|"EN_ETUDE"|"EN_COURS"|"EN_PAUSE"|"TERMINE"|"ANNULE","type_bien": "MAISON"|"APPARTEMENT"|"TERRAIN"|"LOCAL_COMMERCIAL","type_document": "PLAN"|"CONTRAT"|"RECU"|"PHOTO"|"AUTRE","type_facture": "DEVIS"|"FACTURE"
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
            "audience": ["TOUS", "CLIENTS", "EQUIPE"],"disponibilite": ["DISPONIBLE", "EN_MISSION", "CONGE"],"etat_machine": ["FONCTIONNEL", "EN_PANNE", "MAINTENANCE"],"mode_paiement": ["VIREMENT", "ESPECES", "MOBILE_MONEY", "CHEQUE"],"mode_transaction": ["LOCATION", "VENTE"],"role_utilisateur": ["ADMIN", "CONDUCTEUR", "CLIENT"],"statut_bien": ["DISPONIBLE", "RESERVE", "LOUE", "VENDU"],"statut_contrat": ["ACTIF", "TERMINE"],"statut_demande": ["NOUVELLE", "TRAITEE"],"statut_document": ["EN_ATTENTE", "APPROUVE", "REJETE"],"statut_facture": ["BROUILLON", "EN_ATTENTE", "ACCEPTE", "REFUSE", "PAYE", "ANNULE"],"statut_jalon": ["A_VENIR", "EN_COURS", "TERMINE"],"statut_materiau": ["COMMANDE", "RECU", "MANQUANT"],"statut_projet": ["NOUVELLE_DEMANDE", "EN_ETUDE", "EN_COURS", "EN_PAUSE", "TERMINE", "ANNULE"],"type_bien": ["MAISON", "APPARTEMENT", "TERRAIN", "LOCAL_COMMERCIAL"],"type_document": ["PLAN", "CONTRAT", "RECU", "PHOTO", "AUTRE"],"type_facture": ["DEVIS", "FACTURE"]
          }
        }
} as const
