-- Rapidité : les droits se calculaient en cascade pour chaque ligne lue. La liste des chefs de chantier dépassait 8 secondes avec 50 comptes.
-- Chaque demande calcule maintenant une seule fois « mes chantiers, mes biens, mes contacts ». Les droits eux-mêmes ne changent pas.

create or replace function private.projets_diriges() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.id from public.projets x where x.conducteur_id = (select auth.uid()) and (select private.mon_role()) = 'CHEF_CHANTIER'), '{}') $$;

create or replace function private.projets_client() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.id from public.projets x where x.client_id = (select private.mon_client())), '{}') $$;

create or replace function private.projets_affectes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select distinct a.projet_id from public.affectations a where a.employe_id = (select private.mon_employe()) and (a.date_fin is null or a.date_fin >= current_date)), '{}') $$;

create or replace function private.projets_rediges() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.id from public.projets x where coalesce(x.responsable_rapport_id, x.conducteur_id) = (select auth.uid()) and (select private.mon_role()) in ('CHEF_CHANTIER', 'EMPLOYE')), '{}') $$;

create or replace function private.clients_diriges() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select distinct x.client_id from public.projets x where x.client_id is not null and x.id = any ((select private.projets_diriges())::uuid[])), '{}') $$;

create or replace function private.biens_possedes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.id from public.biens x where x.proprietaire_id = (select private.mon_client())), '{}') $$;

create or replace function private.biens_occupes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.bien_id from public.baux x where x.locataire_id = (select private.mon_client()) and x.statut = 'ACTIF' and (x.date_fin is null or x.date_fin >= current_date)
    union select x.bien_id from public.ventes x where x.acheteur_id = (select private.mon_client()) and x.statut <> 'ANNULEE'), '{}') $$;

create or replace function private.biens_lies() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select unnest(private.biens_possedes())
    union select x.bien_id from public.baux x where x.locataire_id = (select private.mon_client())
    union select x.bien_id from public.ventes x where x.acheteur_id = (select private.mon_client())), '{}') $$;

create or replace function private.profils_partages() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.conducteur_id from public.projets x where x.conducteur_id is not null and x.client_id = (select private.mon_client())
    union select c.profil_id from public.clients c where c.profil_id is not null and c.id = any ((select private.clients_diriges())::uuid[])), '{}') $$;

-- Les questions posées pour une seule ligne donnent la même réponse que les listes.

create or replace function private.gere_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_btp() or coalesce(p = any (private.projets_diriges()), false) $$;

create or replace function private.acces_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_projet(p) or coalesce(p = any (private.projets_client()), false) $$;

create or replace function private.est_affecte(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p = any (private.projets_affectes()), false) $$;

create or replace function private.redige_rapport(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p = any (private.projets_rediges()), false) $$;

create or replace function private.client_de_mes_chantiers(c uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(c = any (private.clients_diriges()), false) $$;

create or replace function private.possede_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(b = any (private.biens_possedes()), false) $$;

create or replace function private.occupe_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(b = any (private.biens_occupes()), false) $$;

create or replace function private.lie_au_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(b = any (private.biens_lies()), false) $$;

create or replace function private.partage_projet(autre uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(autre = any (private.profils_partages()), false) $$;

create or replace function private.interlocuteurs() returns setof uuid language sql stable security definer set search_path = '' as $$
  with m as materialized (select auth.uid() as u, private.mon_role() as r, private.gere_immo() as immo, private.gere_btp() as btp, private.profils_partages() as partages)
  select p.id from m, public.profils p where p.actif and p.id is distinct from m.u and case m.r
    when 'ADMIN' then true when 'SECRETAIRE' then true
    when 'CLIENT' then p.role in ('ADMIN','SECRETAIRE','CHEF_DEPARTEMENT') or p.id = any (m.partages)
    when 'EMPLOYE' then p.role not in ('CLIENT','EMPLOYE')
    when 'CHEF_CHANTIER' then p.role <> 'CLIENT' or p.id = any (m.partages)
    when 'CHEF_DEPARTEMENT' then p.role <> 'CLIENT' or exists (select 1 from public.clients c where c.profil_id = p.id
      and (m.immo or (m.btp and (c.types = '{}' or 'MAITRE_OUVRAGE' = any (c.types)))))
    else false end $$;

create or replace function private.peut_ecrire(autre uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.interlocuteurs() i where i = autre) $$;

create or replace function private.mes_conversations_ouvertes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(select x.id from public.conversations x where case x.genre
    when 'PRIVEE' then (select private.moi()) in (x.personne_a, x.personne_b)
    when 'EQUIPE' then (select private.gere_btp()) or x.projet_id = any ((select private.projets_diriges())::uuid[]) or x.projet_id = any ((select private.projets_affectes())::uuid[])
    else (select private.gere_btp()) or x.projet_id = any ((select private.projets_diriges())::uuid[]) or x.projet_id = any ((select private.projets_client())::uuid[]) end), '{}') $$;

create or replace function private.acces_conversation(c uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(c = any (private.mes_conversations_ouvertes()), false) $$;

-- Listes de l'interface

CREATE OR REPLACE FUNCTION private.contacts()
 RETURNS TABLE(id uuid, nom text, role role_utilisateur, categorie text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, coalesce(nullif(trim(p.prenom || ' ' || p.nom), ''), 'Personne sans nom'), p.role, private.categorie_personne(p.id)
  from public.profils p where p.id in (select private.interlocuteurs()) order by 2 limit 2000 $function$;

CREATE OR REPLACE FUNCTION private.mes_conversations()
 RETURNS TABLE(id uuid, genre genre_conversation, projet_id uuid, personne_id uuid, titre text, detail text, categorie text, dernier text, le timestamp with time zone, non_lus integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select c.id, c.genre, c.projet_id, a.id, coalesce(p.nom, nullif(trim(a.prenom || ' ' || a.nom), ''), 'Personne sans nom'),
    case c.genre when 'EQUIPE' then 'Équipe du chantier' when 'SUIVI' then 'Suivi du chantier avec le client' else 'Conversation privée' end,
    case c.genre when 'EQUIPE' then 'EQUIPES' when 'SUIVI' then 'CLIENTS' else private.categorie_personne(a.id) end,
    coalesce(nullif(d.contenu, ''), d.piece_nom), d.created_at,
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.auteur_id is distinct from auth.uid()
      and m.created_at > coalesce((select l.lu_le from public.lectures l where l.fil = c.id and l.utilisateur_id = auth.uid()), '-infinity'))
  from public.conversations c left join public.projets p on p.id = c.projet_id
    left join public.profils a on a.id = case when c.personne_a = auth.uid() then c.personne_b else c.personne_a end
    left join lateral (select m.contenu, m.piece_nom, m.created_at from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1) d on true
  where c.id = any ((select private.mes_conversations_ouvertes())::uuid[]) and (d.created_at is not null
    or (c.genre = 'EQUIPE' and p.statut in ('EN_ETUDE','EN_COURS','EN_PAUSE')) or (c.genre = 'SUIVI' and p.client_id is not null and p.statut <> 'ANNULE'))
  order by d.created_at desc nulls last, p.created_at desc limit 500 $function$;

CREATE OR REPLACE FUNCTION private.dossiers_chantiers()
 RETURNS TABLE(id uuid, nom text, reference text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.nom, p.reference from public.projets p where ((select private.est_secretaire() or private.gere_btp()) or p.id = any ((select private.projets_diriges() || private.projets_client() || private.projets_affectes())::uuid[])) order by p.created_at desc limit 1000 $function$;

CREATE OR REPLACE FUNCTION private.mes_chantiers()
 RETURNS TABLE(id uuid, nom text, reference text, localisation text, latitude double precision, longitude double precision, statut statut_projet, avancement integer, redige boolean, chef text, responsable text, rapport statut_rapport, correction boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, p.nom, p.reference, p.localisation, p.latitude, p.longitude, p.statut, p.avancement, p.id = any ((select private.projets_rediges())::uuid[]), case when p.conducteur_id is not null then private.nom_de(p.conducteur_id) end,
    case when coalesce(p.responsable_rapport_id, p.conducteur_id) is not null then private.nom_de(coalesce(p.responsable_rapport_id, p.conducteur_id)) end,
    (select r.statut from public.rapports_soir r where r.projet_id = p.id and r.jour = current_date), p.id = any ((select private.projets_rediges())::uuid[]) and exists (select 1 from public.rapports_soir r where r.projet_id = p.id and r.statut = 'A_CORRIGER')
  from public.projets p where p.statut in ('EN_ETUDE', 'EN_COURS', 'EN_PAUSE') and (select private.mon_role()) in ('EMPLOYE', 'CHEF_CHANTIER')
    and (p.id = any ((select private.projets_affectes())::uuid[]) or p.id = any ((select private.projets_rediges())::uuid[]) or p.conducteur_id = auth.uid()) order by p.statut = 'EN_COURS' desc, p.nom $function$;

-- Lecture des tables : une liste calculée une fois, puis une simple comparaison par ligne

alter policy lire on public.affectations using (employe_id = (select private.mon_employe()) or ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])));

alter policy lire on public.annonces using ((select private.est_admin()) or (select private.est_secretaire()) or auteur_id = (select private.moi()) or (audience = 'PERSONNEL' and (select private.est_personnel()))
  or (audience = 'TOUS' and (select private.moi()) is not null and (projet_id is null or ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[]))))
  or (audience = 'CLIENTS' and (select private.mon_role()) = 'CLIENT' and (projet_id is null or ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])))));

alter policy lire on public.baux using (locataire_id = (select private.mon_client()) or (select private.gere_immo()) or bien_id = any ((select private.biens_possedes())::uuid[]));

alter policy lire on public.biens using (publie or (select private.gere_immo()) or id = any ((select private.biens_lies())::uuid[]));

alter policy lire on public.clients using (profil_id = (select private.moi()) or (select private.gere_immo()) or ((select private.gere_btp()) and (types = '{}' or 'MAITRE_OUVRAGE' = any (types))) or id = any ((select private.clients_diriges())::uuid[]));

alter policy lire on public.contrats_gestion using ((select private.gere_immo()) or bien_id = any ((select private.biens_possedes())::uuid[]));

alter policy lire on public.conversations using (id = any ((select private.mes_conversations_ouvertes())::uuid[]));

alter policy lire on public.messages using (conversation_id = any ((select private.mes_conversations_ouvertes())::uuid[]));

alter policy lire on public.pieces_jointes using (conversation_id = any ((select private.mes_conversations_ouvertes())::uuid[]) and (verifie or depose_par = (select private.moi())));

alter policy lire on public.demandes_materiaux using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) or projet_id = any ((select private.projets_affectes())::uuid[]) or projet_id = any ((select private.projets_rediges())::uuid[]));

alter policy lire on public.stock_chantier using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) or projet_id = any ((select private.projets_affectes())::uuid[]) or projet_id = any ((select private.projets_rediges())::uuid[]));

alter policy lire on public.depenses using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])));

alter policy lire on public.jalons using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])));

alter policy lire on public.materiaux using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])));

alter policy lire on public.rapports_client using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])));

alter policy lire on public.factures using ((select private.est_admin()) or (statut <> 'BROUILLON' and ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[]))));

alter policy lire on public.main_oeuvre using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])));

alter policy lire on public.rapports using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) or (envoye_le is not null and ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[]))));

alter policy lire on public.rapports_soir using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) or projet_id = any ((select private.projets_rediges())::uuid[]) or auteur_id = (select private.moi()));

alter policy lire on public.releves_stock using (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) or projet_id = any ((select private.projets_rediges())::uuid[]));

alter policy lire on public.taches using (employe_id = (select private.mon_employe()) or (departement = 'BTP' and (select private.gere_btp())) or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]))));

alter policy lire on public.ventes using (acheteur_id = (select private.mon_client()) or (select private.gere_immo()) or bien_id = any ((select private.biens_possedes())::uuid[]));

alter policy lire on public.paiements using ((select private.est_admin()) or client_id = (select private.mon_client()) or (nature in ('LOYER', 'ACHAT', 'COMMISSION') and (select private.gere_immo()))
  or (bail_id is not null and exists (select 1 from public.baux b where b.id = bail_id and b.bien_id = any ((select private.biens_possedes())::uuid[]))));

alter policy lire on public.profils using (id = (select auth.uid()) or (select private.est_admin()) or ((select private.gere_btp()) and role = 'CHEF_CHANTIER') or id = any ((select private.profils_partages())::uuid[]));

alter policy lire on public.visites using ((select private.est_admin()) or (publie and ((bien_id is not null and exists (select 1 from public.biens b where b.id = visites.bien_id))
  or (realisation_id is not null and exists (select 1 from public.realisations r where r.id = visites.realisation_id))
  or (projet_id is not null and (((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[]) or projet_id = any ((select private.projets_client())::uuid[])) or projet_id = any ((select private.projets_affectes())::uuid[]))))));

alter policy lire on public.documents using ((select private.est_secretaire()) or case when projet_id is not null then ((select private.gere_btp()) or projet_id = any ((select private.projets_diriges())::uuid[])) else (select private.gere_immo()) end
  or case when projet_id is not null then ('CLIENT' = any (lecteurs) and projet_id = any ((select private.projets_client())::uuid[])) or ('EQUIPE' = any (lecteurs) and projet_id = any ((select private.projets_affectes())::uuid[]))
    when client_id is not null then 'CLIENT' = any (lecteurs) and client_id = (select private.mon_client())
    else ('PROPRIETAIRE' = any (lecteurs) and bien_id = any ((select private.biens_possedes())::uuid[])) or ('LOCATAIRE' = any (lecteurs) and bien_id = any ((select private.biens_occupes())::uuid[])) end
  or (depose_par = (select private.moi()) and private.acces_dossier(dossier)));

-- Chaque liste ne parle que de la personne connectée.
revoke all on function private.interlocuteurs(), private.projets_diriges(), private.projets_client(), private.projets_affectes(), private.projets_rediges(), private.clients_diriges(), private.biens_possedes(), private.biens_occupes(), private.biens_lies(), private.profils_partages(), private.mes_conversations_ouvertes() from public, anon, authenticated;
grant execute on function private.projets_diriges(), private.projets_client(), private.projets_affectes(), private.projets_rediges(), private.clients_diriges(), private.biens_possedes(), private.biens_occupes(), private.biens_lies(), private.profils_partages(), private.mes_conversations_ouvertes() to authenticated, service_role;

create index if not exists projets_redacteur_idx on public.projets (coalesce(responsable_rapport_id, conducteur_id));
