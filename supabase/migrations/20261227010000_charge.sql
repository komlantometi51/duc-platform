-- Tenir la charge : moins de requêtes par page, listes courtes, index pour les listes triées.
-- Aucun droit n'est élargi : les mêmes règles sont écrites pour utiliser les index.

-- 1. Conversations ------------------------------------------------------------------------
-- La date du dernier message est gardée sur la conversation : trier et compter les non lus ne relit plus tous les messages.
alter table public.conversations add column dernier_message timestamptz;
update public.conversations c set dernier_message = (select max(m.created_at) from public.messages m where m.conversation_id = c.id);
create index conversations_dernier on public.conversations (dernier_message desc nulls last);

create function private.dater_conversation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.conversations set dernier_message = new.created_at where id = new.conversation_id and (dernier_message is null or dernier_message < new.created_at);
  else
    update public.conversations c set dernier_message = (select max(m.created_at) from public.messages m where m.conversation_id = c.id) where c.id = old.conversation_id and c.dernier_message = old.created_at;
  end if;
  return null;
end $$;
revoke execute on function private.dater_conversation() from public, anon, authenticated;
create trigger dater after insert or delete on public.messages for each row execute function private.dater_conversation();

-- Avant : lecture de toute la table à chaque page et à chaque message. Maintenant : trois lectures par index.
create or replace function private.mes_conversations_ouvertes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array(
    select x.id from public.conversations x where x.genre = 'PRIVEE' and (x.personne_a = (select private.moi()) or x.personne_b = (select private.moi()))
    union all
    select x.id from public.conversations x where x.projet_id = any (array(
      select unnest(private.projets_diriges()) union select unnest(private.projets_affectes()))) and x.genre = 'EQUIPE' and not (select private.gere_btp())
    union all
    select x.id from public.conversations x where x.projet_id = any (array(
      select unnest(private.projets_diriges()) union select unnest(private.projets_client()))) and x.genre = 'SUIVI' and not (select private.gere_btp())
    union all
    select x.id from public.conversations x where x.genre <> 'PRIVEE' and (select private.gere_btp())), '{}') $$;

-- Les conversations les plus récentes d'abord, 60 au maximum, avec une recherche. « seule » : une conversation précise, même vide.
drop function public.mes_conversations();
drop function private.mes_conversations();
create function private.mes_conversations(cherche text default null, limite int default 60, seule uuid default null)
returns table (id uuid, genre public.genre_conversation, projet_id uuid, personne_id uuid, titre text, detail text, categorie text, dernier text, le timestamptz, non_lus int)
language sql stable security definer set search_path = '' as $$
  with ici as materialized (
    select c.id, c.genre, c.projet_id, a.id as personne, coalesce(p.nom, nullif(trim(a.prenom || ' ' || a.nom), ''), 'Personne sans nom') as titre, c.dernier_message, p.created_at
    from public.conversations c left join public.projets p on p.id = c.projet_id
      left join public.profils a on c.genre = 'PRIVEE' and a.id = case when c.personne_a = auth.uid() then c.personne_b else c.personne_a end
    where c.id = any ((select private.mes_conversations_ouvertes())::uuid[]) and (seule is null or c.id = seule)
      and (seule is not null or c.dernier_message is not null
        or (c.genre = 'EQUIPE' and p.statut in ('EN_ETUDE','EN_COURS','EN_PAUSE')) or (c.genre = 'SUIVI' and p.client_id is not null and p.statut <> 'ANNULE'))
      and (cherche is null or strpos(lower(coalesce(p.nom, a.prenom || ' ' || a.nom, '')), lower(cherche)) > 0)
    order by c.dernier_message desc nulls last, p.created_at desc limit least(greatest(limite, 1), 200))
  select i.id, i.genre, i.projet_id, i.personne, i.titre,
    case i.genre when 'EQUIPE' then 'Équipe du chantier' when 'SUIVI' then 'Suivi du chantier avec le client' else 'Conversation privée' end,
    case i.genre when 'EQUIPE' then 'EQUIPES' when 'SUIVI' then 'CLIENTS' else private.categorie_personne(i.personne) end,
    left(coalesce(nullif(d.contenu, ''), d.piece_nom), 160), d.created_at,
    (select count(*)::int from (select 1 from public.messages m where m.conversation_id = i.id and m.auteur_id is distinct from auth.uid()
      and m.created_at > coalesce(l.lu_le, '-infinity') limit 100) n)
  from ici i left join public.lectures l on l.fil = i.id and l.utilisateur_id = auth.uid()
    left join lateral (select m.contenu, m.piece_nom, m.created_at from public.messages m where m.conversation_id = i.id order by m.created_at desc limit 1) d on true
  order by i.dernier_message desc nulls last, i.created_at desc $$;
create function public.mes_conversations(cherche text default null, limite int default 60, seule uuid default null)
returns table (id uuid, genre public.genre_conversation, projet_id uuid, personne_id uuid, titre text, detail text, categorie text, dernier text, le timestamptz, non_lus int)
language sql stable security invoker set search_path = '' as $$ select * from private.mes_conversations(cherche, limite, seule) $$;

-- Messages non lus, pour le menu. Seules les conversations qui ont bougé depuis la dernière lecture sont regardées.
create function private.messages_non_lus() returns int language sql stable security definer set search_path = '' as $$
  select coalesce(sum(n.nombre), 0)::int from (
    select c.id, l.lu_le from public.conversations c left join public.lectures l on l.fil = c.id and l.utilisateur_id = auth.uid()
    where c.id = any ((select private.mes_conversations_ouvertes())::uuid[]) and c.dernier_message > coalesce(l.lu_le, '-infinity')
    order by c.dernier_message desc limit 100) c
  cross join lateral (select count(*) as nombre from (select 1 from public.messages m where m.conversation_id = c.id and m.auteur_id is distinct from auth.uid()
    and m.created_at > coalesce(c.lu_le, '-infinity') limit 100) x) n $$;

-- 2. Les nombres du menu, en une seule demande au lieu de six ------------------------------
-- « security invoker » : chaque table est lue avec les règles de la personne connectée.
create function public.compteurs() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'notifications', (select count(*) from (select 1 from public.notifications n where n.utilisateur_id = (select private.moi()) and not n.lu limit 100) x),
    'messages', private.messages_non_lus(),
    'annonces', (select count(*) from (select 1 from public.annonces a where a.created_at >= p.created_at and a.auteur_id is distinct from p.id
      and not exists (select 1 from public.lectures_annonces l where l.annonce_id = a.id and l.utilisateur_id = p.id) limit 50) x),
    'relire', case when p.role = 'ADMIN' then (select count(*) from public.rapports_soir r where r.statut = 'A_RELIRE') else 0 end,
    'visites', case when p.espace_location then (select count(*) from public.demandes_immo d where d.utilisateur_id = p.id and d.statut = 'NOUVELLE') else 0 end,
    'redige', coalesce(r.redige, 0), 'rapports', coalesce(r.a_faire, 0),
    'types', case when p.role = 'CLIENT' then (select to_jsonb(c.types) from public.clients c where c.profil_id = p.id) end)
  from public.profils p left join lateral (
    select count(*) filter (where m.redige) as redige, count(*) filter (where m.redige and m.statut = 'EN_COURS' and m.rapport is null) + count(*) filter (where m.redige and m.correction) as a_faire
    from private.mes_chantiers() m where p.role in ('EMPLOYE', 'CHEF_CHANTIER')) r on true
  where p.id = (select private.moi()) $$;

-- 3. Suivi de lecture des annonces : seulement celles de la page affichée -------------------
drop function public.bilan_annonces();
drop function private.bilan_annonces();
create function private.bilan_annonces(seulement uuid[] default null) returns table (annonce_id uuid, lus int, total int) language sql stable security definer set search_path = '' as $$
  select a.id, (select count(*)::int from public.lectures_annonces l where l.annonce_id = a.id and l.utilisateur_id is distinct from a.auteur_id), (select count(*)::int from private.destinataires(a))
  from (select * from public.annonces x where seulement is null or x.id = any (seulement) order by x.created_at desc limit 50) a where private.suit_annonce(a) $$;
create function public.bilan_annonces(seulement uuid[] default null) returns table (annonce_id uuid, lus int, total int) language sql stable security invoker set search_path = '' as $$
  select * from private.bilan_annonces(seulement) $$;

-- 4. Totaux d'un mois calculés par la base ---------------------------------------------------
-- L'interface additionnait les lignes reçues, 1 000 au maximum : au-delà, le total affiché aurait été faux.
create function public.totaux_mois(source text, debut date, fin date) returns table (montant numeric, commission numeric, commissions_directes numeric, nombre bigint)
language sql stable security invoker set search_path = '' as $$
  select coalesce(sum(p.montant) filter (where p.statut = 'VALIDE'), 0), coalesce(sum(p.commission) filter (where p.statut = 'VALIDE' and p.nature <> 'COMMISSION'), 0),
    coalesce(sum(p.montant) filter (where p.statut = 'VALIDE' and p.nature = 'COMMISSION'), 0), count(*) from public.paiements p where source = 'paiements' and p.date_paiement >= debut and p.date_paiement < fin having source = 'paiements'
  union all select coalesce(sum(x.montant) filter (where x.statut = 'VALIDE'), 0), 0, 0, count(*) from public.paies x where source = 'paies' and x.date_paiement >= debut and x.date_paiement < fin having source = 'paies'
  union all select coalesce(sum(x.montant) filter (where x.statut = 'VALIDE'), 0), 0, 0, count(*) from public.depenses x where source = 'depenses' and x.date_depense >= debut and x.date_depense < fin having source = 'depenses' $$;

-- 5. Index des listes affichées page par page -------------------------------------------------
create index notifications_recentes on public.notifications (utilisateur_id, created_at desc);
create index projets_recents on public.projets (created_at desc);
create index clients_nom on public.clients (nom, id);
create index employes_nom on public.employes (nom, id);
create index documents_recents on public.documents (created_at desc) where derniere;
create index factures_recentes on public.factures (type, created_at desc);
create index biens_recents on public.biens (created_at desc);
create index biens_publies on public.biens (statut, created_at desc) where publie;
create index affectations_recentes on public.affectations (date_debut desc);
create index depenses_date on public.depenses (date_depense desc);
create index paies_date on public.paies (date_paiement desc);
create index profils_recents on public.profils (created_at desc);
create index paiements_client_date on public.paiements (client_id, date_paiement desc);
create index demandes_immo_recentes on public.demandes_immo (statut, created_at desc);
create index limites_anciennes on private.tentatives (le);

revoke execute on function private.mes_conversations(text, int, uuid), public.mes_conversations(text, int, uuid), private.messages_non_lus(), public.compteurs(), private.bilan_annonces(uuid[]), public.bilan_annonces(uuid[]), public.totaux_mois(text, date, date) from public, anon;
grant execute on function private.mes_conversations(text, int, uuid), public.mes_conversations(text, int, uuid), private.messages_non_lus(), public.compteurs(), private.bilan_annonces(uuid[]), public.bilan_annonces(uuid[]), public.totaux_mois(text, date, date) to authenticated, service_role;

-- 6. Contacts de la messagerie : recherche par nom, et catégorie calculée seulement pour les lignes renvoyées -----
drop function public.contacts_messagerie();
drop function private.contacts();
create function private.contacts(cherche text default null, limite int default 2000) returns table (id uuid, nom text, role public.role_utilisateur, categorie text)
language sql stable security definer set search_path = '' as $$
  with l as materialized (
    select p.id, coalesce(nullif(trim(p.prenom || ' ' || p.nom), ''), 'Personne sans nom') as nom, p.role from public.profils p
    where p.id in (select private.interlocuteurs()) and (cherche is null or strpos(lower(p.prenom || ' ' || p.nom), lower(cherche)) > 0)
    order by 2 limit least(greatest(limite, 1), 2000))
  select l.id, l.nom, l.role, private.categorie_personne(l.id) from l order by l.nom $$;
create function public.contacts_messagerie(cherche text default null, limite int default 2000) returns table (id uuid, nom text, role public.role_utilisateur, categorie text)
language sql stable security invoker set search_path = '' as $$ select * from private.contacts(cherche, limite) $$;
revoke execute on function private.contacts(text, int), public.contacts_messagerie(text, int) from public, anon;
grant execute on function private.contacts(text, int), public.contacts_messagerie(text, int) to authenticated, service_role;

-- 7. Signalé par le contrôle de performance de Supabase : une valeur recalculée à chaque ligne --------------------
drop policy lire on public.transferts_admin;
create policy lire on public.transferts_admin for select to authenticated using ((select private.est_admin())
  or (statut = 'EN_ATTENTE' and expire_le > (select now()) and vers_email = (select lower(coalesce(auth.jwt()->>'email', '')))));

-- 8. Plans gardés en mémoire -----------------------------------------------------------------------------------------
-- Une fonction écrite en « sql » est analysée à chaque appel ; en « plpgsql », la base garde son plan. Ces fonctions de droits
-- sont appelées à chaque lecture : c'était la première dépense du serveur. Leur texte est repris tel quel, aucune règle ne change.
do $$
declare f record; corps text; tete text;
begin
  for f in select p.oid, p.proretset, p.prosrc from pg_proc p join pg_language l on l.oid = p.prolang
    where l.lanname = 'sql' and p.oid = any (array[
      'private.moi()', 'private.mon_role()', 'private.mon_client()', 'private.mon_employe()', 'private.est_admin()', 'private.est_personnel()', 'private.est_secretaire()',
      'private.gere_btp()', 'private.gere_immo()', 'private.encadre_btp()', 'private.projets_diriges()', 'private.projets_affectes()', 'private.projets_client()', 'private.projets_rediges()',
      'private.biens_possedes()', 'private.biens_occupes()', 'private.biens_lies()', 'private.profils_partages()', 'private.clients_diriges()',
      'private.mes_conversations_ouvertes()', 'private.messages_non_lus()', 'private.mes_chantiers()', 'private.mes_conversations(text, integer, uuid)', 'private.acces_conversation(uuid)', 'public.compteurs()']::regprocedure[]::oid[])
  loop
    corps := rtrim(f.prosrc, E' \n;');
    tete := split_part(pg_get_functiondef(f.oid), 'AS $function$', 1);
    if strpos(tete, 'LANGUAGE sql') = 0 then raise exception 'Fonction inattendue : %', f.oid::regprocedure; end if;
    execute replace(tete, 'LANGUAGE sql', 'LANGUAGE plpgsql') || format('AS $corps$
#variable_conflict use_column
begin
  %s;
end $corps$', case when f.proretset then 'return query ' || corps else 'return (' || corps || ')' end);
  end loop;
end $$;
