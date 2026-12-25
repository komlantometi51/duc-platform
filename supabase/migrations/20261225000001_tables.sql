-- DUC Ingénierie : types et tables
create extension if not exists citext with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.role_utilisateur as enum ('ADMIN','CONDUCTEUR','CLIENT');
create type public.type_bien as enum ('MAISON','APPARTEMENT','TERRAIN','LOCAL_COMMERCIAL');
create type public.mode_transaction as enum ('LOCATION','VENTE');
create type public.statut_bien as enum ('DISPONIBLE','RESERVE','LOUE','VENDU');
create type public.statut_projet as enum ('NOUVELLE_DEMANDE','EN_ETUDE','EN_COURS','EN_PAUSE','TERMINE','ANNULE');
create type public.statut_jalon as enum ('A_VENIR','EN_COURS','TERMINE');
create type public.statut_materiau as enum ('COMMANDE','RECU','MANQUANT');
create type public.statut_document as enum ('EN_ATTENTE','APPROUVE','REJETE');
create type public.type_document as enum ('PLAN','CONTRAT','RECU','PHOTO','AUTRE');
create type public.type_facture as enum ('DEVIS','FACTURE');
create type public.statut_facture as enum ('BROUILLON','EN_ATTENTE','ACCEPTE','REFUSE','PAYE','ANNULE');
create type public.mode_paiement as enum ('VIREMENT','ESPECES','MOBILE_MONEY','CHEQUE');
create type public.etat_machine as enum ('FONCTIONNEL','EN_PANNE','MAINTENANCE');
create type public.disponibilite as enum ('DISPONIBLE','EN_MISSION','CONGE');
create type public.statut_demande as enum ('NOUVELLE','TRAITEE');
create type public.audience as enum ('TOUS','CLIENTS','EQUIPE');
create type public.statut_contrat as enum ('ACTIF','TERMINE');

-- Comptes -------------------------------------------------------------------
create table public.profils (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  prenom text not null default '' check (char_length(prenom) <= 80),
  nom text not null default '' check (char_length(nom) <= 80),
  telephone text check (char_length(telephone) <= 30),
  role public.role_utilisateur not null default 'CLIENT',
  actif boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.invitations (
  email extensions.citext primary key check (char_length(email::text) <= 200),
  role public.role_utilisateur not null,
  cree_par uuid references public.profils(id) on delete set null,
  utilisee_le timestamptz,
  created_at timestamptz not null default now()
);

-- Informations de l'entreprise (une seule ligne) ------------------------------
create table public.parametres (
  id boolean primary key default true check (id),
  raison_sociale text, forme_juridique text, capital text, rccm text, nif text,
  adresse text, telephone text, whatsapp text, email text, horaires text,
  directeur_publication text, delegue_donnees text, coordonnees_bancaires text,
  tva_taux numeric(5,2) check (tva_taux between 0 and 100),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  updated_at timestamptz not null default now()
);
insert into public.parametres (id) values (true);

-- Vitrine --------------------------------------------------------------------
create table public.realisations (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (char_length(titre) between 2 and 150),
  categorie text not null check (char_length(categorie) between 2 and 80),
  lieu text, annee int check (annee between 1950 and 2100),
  description text check (char_length(description) <= 5000),
  photos text[] not null default '{}',
  publie boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  telephone text check (char_length(telephone) <= 30),
  sujet text not null check (char_length(sujet) between 2 and 150),
  message text not null check (char_length(message) between 10 and 4000),
  statut public.statut_demande not null default 'NOUVELLE',
  created_at timestamptz not null default now()
);

-- Immobilier ------------------------------------------------------------------
create table public.biens (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (char_length(titre) between 2 and 150),
  type public.type_bien not null,
  mode public.mode_transaction not null,
  statut public.statut_bien not null default 'DISPONIBLE',
  adresse text not null default '',
  ville text not null check (char_length(ville) between 2 and 80),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  prix numeric(14,0) not null check (prix >= 0),
  superficie numeric(10,2) check (superficie > 0),
  chambres int check (chambres between 0 and 200),
  description text check (char_length(description) <= 5000),
  photos text[] not null default '{}',
  publie boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.biens (publie, ville, type);

create table public.demandes_immo (
  id uuid primary key default gen_random_uuid(),
  bien_id uuid not null references public.biens(id) on delete cascade,
  utilisateur_id uuid not null references public.profils(id) on delete cascade,
  message text not null check (char_length(message) between 5 and 2000),
  statut public.statut_demande not null default 'NOUVELLE',
  created_at timestamptz not null default now()
);
create index on public.demandes_immo (bien_id);
create index on public.demandes_immo (utilisateur_id);

create table public.proprietaires (
  id uuid primary key default gen_random_uuid(),
  prenom text not null default '', nom text not null check (char_length(nom) between 1 and 80),
  telephone text, email text, adresse text,
  created_at timestamptz not null default now()
);

create table public.contrats_gestion (
  id uuid primary key default gen_random_uuid(),
  bien_id uuid not null references public.biens(id) on delete restrict,
  proprietaire_id uuid not null references public.proprietaires(id) on delete restrict,
  pourcentage numeric(5,2) not null check (pourcentage between 0 and 100),
  date_debut date not null, date_fin date,
  statut public.statut_contrat not null default 'ACTIF',
  created_at timestamptz not null default now(),
  check (date_fin is null or date_fin >= date_debut)
);
create index on public.contrats_gestion (bien_id);
create index on public.contrats_gestion (proprietaire_id);

create table public.baux (
  id uuid primary key default gen_random_uuid(),
  bien_id uuid not null references public.biens(id) on delete restrict,
  locataire_id uuid not null references public.profils(id) on delete restrict,
  loyer_mensuel numeric(14,0) not null check (loyer_mensuel >= 0),
  date_debut date not null, date_fin date,
  statut public.statut_contrat not null default 'ACTIF',
  created_at timestamptz not null default now(),
  check (date_fin is null or date_fin >= date_debut)
);
create index on public.baux (bien_id);
create index on public.baux (locataire_id);

-- Chantiers -------------------------------------------------------------------
create table public.projets (
  id uuid primary key default gen_random_uuid(),
  reference text unique,
  nom text not null check (char_length(nom) between 2 and 150),
  type_projet text check (char_length(type_projet) <= 80),
  description text check (char_length(description) <= 5000),
  localisation text not null default '' check (char_length(localisation) <= 200),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  client_id uuid references public.profils(id) on delete restrict,
  client_libre text check (char_length(client_libre) <= 150),
  conducteur_id uuid references public.profils(id) on delete set null,
  statut public.statut_projet not null default 'NOUVELLE_DEMANDE',
  date_debut date, date_livraison date,
  avancement int not null default 0 check (avancement between 0 and 100),
  avancement_auto boolean not null default true,
  budget_total numeric(14,0) not null default 0 check (budget_total >= 0),
  budget_depense numeric(14,0) not null default 0,
  created_at timestamptz not null default now(),
  check (date_livraison is null or date_debut is null or date_livraison >= date_debut)
);
create index on public.projets (client_id);
create index on public.projets (conducteur_id);
create index on public.projets (statut);

create table public.jalons (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  nom text not null check (char_length(nom) between 2 and 150),
  statut public.statut_jalon not null default 'A_VENIR',
  ordre int not null default 0,
  date_prevue date,
  created_at timestamptz not null default now()
);
create index on public.jalons (projet_id, ordre);

create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  libelle text not null check (char_length(libelle) between 2 and 200),
  categorie text not null default 'Autre' check (char_length(categorie) <= 60),
  montant numeric(14,0) not null check (montant > 0),
  date_depense date not null default current_date,
  created_at timestamptz not null default now()
);
create index on public.depenses (projet_id);

create table public.materiaux (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  nom text not null check (char_length(nom) between 2 and 150),
  quantite numeric(12,2) not null check (quantite > 0),
  unite text not null check (char_length(unite) between 1 and 30),
  statut public.statut_materiau not null default 'COMMANDE',
  reference_recu text check (char_length(reference_recu) <= 60),
  created_at timestamptz not null default now()
);
create index on public.materiaux (projet_id);

create table public.stock (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (char_length(nom) between 2 and 150),
  unite text not null default 'unité' check (char_length(unite) <= 30),
  prix_unitaire numeric(14,0) not null default 0 check (prix_unitaire >= 0),
  quantite numeric(12,2) not null default 0 check (quantite >= 0),
  seuil_alerte numeric(12,2) not null default 0 check (seuil_alerte >= 0),
  fournisseur text, date_appro date,
  created_at timestamptz not null default now()
);

create table public.rapports (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  auteur_id uuid references public.profils(id) on delete set null default auth.uid(),
  auteur_nom text not null default '',
  date_visite date not null,
  contenu text not null check (char_length(contenu) between 10 and 10000),
  photos text[] not null default '{}' check (coalesce(array_length(photos,1),0) <= 12),
  created_at timestamptz not null default now()
);
create index on public.rapports (projet_id, date_visite desc);
create index on public.rapports (auteur_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  depose_par uuid references public.profils(id) on delete set null default auth.uid(),
  nom text not null check (char_length(nom) between 1 and 200),
  type public.type_document not null default 'AUTRE',
  chemin text not null unique,
  taille bigint not null default 0,
  mime text not null default 'application/octet-stream',
  statut public.statut_document not null default 'EN_ATTENTE',
  motif_rejet text check (char_length(motif_rejet) <= 500),
  visible_client boolean not null default true,
  verifie boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.documents (projet_id);
create index on public.documents (depose_par);

create table public.machines (
  id uuid primary key default gen_random_uuid(),
  type text not null check (char_length(type) between 2 and 100),
  immatriculation text check (char_length(immatriculation) <= 60),
  etat public.etat_machine not null default 'FONCTIONNEL',
  projet_id uuid references public.projets(id) on delete set null,
  cout_journalier numeric(14,0) check (cout_journalier >= 0),
  derniere_maintenance date, prochaine_maintenance date,
  created_at timestamptz not null default now()
);
create index on public.machines (projet_id);

create table public.personnel (
  id uuid primary key default gen_random_uuid(),
  prenom text not null check (char_length(prenom) between 1 and 80),
  nom text not null check (char_length(nom) between 1 and 80),
  specialite text not null check (char_length(specialite) between 2 and 100),
  telephone text, email text,
  disponibilite public.disponibilite not null default 'DISPONIBLE',
  created_at timestamptz not null default now()
);

create table public.affectations (
  id uuid primary key default gen_random_uuid(),
  personnel_id uuid not null references public.personnel(id) on delete cascade,
  projet_id uuid not null references public.projets(id) on delete cascade,
  fonction text not null check (char_length(fonction) between 2 and 100),
  date_debut date not null default current_date, date_fin date,
  created_at timestamptz not null default now(),
  check (date_fin is null or date_fin >= date_debut)
);
create index on public.affectations (personnel_id);
create index on public.affectations (projet_id);

-- Devis et factures -------------------------------------------------------------
create table public.factures (
  id uuid primary key default gen_random_uuid(),
  numero text unique,
  type public.type_facture not null,
  projet_id uuid not null references public.projets(id) on delete restrict,
  objet text not null check (char_length(objet) between 2 and 200),
  statut public.statut_facture not null default 'BROUILLON',
  date_emission date not null default current_date,
  date_echeance date, date_paiement date,
  mode_paiement public.mode_paiement,
  tva_taux numeric(5,2) not null default 0 check (tva_taux between 0 and 100),
  total_ht numeric(16,0) not null default 0,
  total_ttc numeric(16,0) not null default 0,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);
create index on public.factures (projet_id);

create table public.lignes_facture (
  id uuid primary key default gen_random_uuid(),
  facture_id uuid not null references public.factures(id) on delete cascade,
  ordre int not null default 0,
  designation text not null check (char_length(designation) between 1 and 300),
  quantite numeric(12,2) not null check (quantite > 0),
  prix_unitaire numeric(14,0) not null check (prix_unitaire >= 0)
);
create index on public.lignes_facture (facture_id);

create table public.reponses_devis (
  facture_id uuid primary key references public.factures(id) on delete cascade,
  client_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  reponse public.statut_facture not null check (reponse in ('ACCEPTE','REFUSE')),
  commentaire text check (char_length(commentaire) <= 1000),
  created_at timestamptz not null default now()
);
create index on public.reponses_devis (client_id);

-- Échanges ----------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  auteur_id uuid references public.profils(id) on delete set null default auth.uid(),
  auteur_nom text not null default '',
  contenu text not null check (char_length(contenu) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.messages (projet_id, created_at);
create index on public.messages (auteur_id);

create table public.lectures (
  projet_id uuid not null references public.projets(id) on delete cascade,
  utilisateur_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  lu_le timestamptz not null default now(),
  primary key (utilisateur_id, projet_id)
);
create index on public.lectures (projet_id);

create table public.annonces (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (char_length(titre) between 2 and 150),
  contenu text not null check (char_length(contenu) between 2 and 5000),
  audience public.audience not null default 'TOUS',
  projet_id uuid references public.projets(id) on delete cascade,
  auteur_id uuid references public.profils(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.annonces (projet_id);
create index on public.annonces (auteur_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  utilisateur_id uuid not null references public.profils(id) on delete cascade,
  titre text not null, corps text not null default '', lien text not null default '/espace',
  lu boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (utilisateur_id, lu, created_at desc);

create table public.journal (
  id bigint generated always as identity primary key,
  acteur_id uuid, acteur_nom text not null default 'Système',
  action text not null, objet text not null, objet_id text,
  resume text not null default '', champs text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.journal (created_at desc);

-- Tables internes (jamais exposées) ----------------------------------------------
create table private.compteurs (cle text primary key, valeur int not null default 0);
create table private.tentatives (cle text not null, le timestamptz not null default now());
create index on private.tentatives (cle, le);
alter table private.compteurs enable row level security;
alter table private.tentatives enable row level security;
