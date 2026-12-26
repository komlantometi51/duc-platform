-- Renforcements de sécurité : adresse du visiteur plus fiable, taille des rapports du soir,
-- et tableau de surveillance pour l'administrateur.

-- 1. L'adresse du visiteur ------------------------------------------------------------------
-- Avant : la première valeur de « x-forwarded-for », que le visiteur écrit lui-même ; un robot
-- en changeait à chaque envoi et échappait aux limites. Maintenant : la valeur posée par
-- l'hébergeur, c'est-à-dire « cf-connecting-ip » (réécrite par le serveur de façade en ligne),
-- sinon la DERNIÈRE valeur de « x-forwarded-for », celle qu'ajoute le serveur le plus proche.
create or replace function private.ip_client() returns text language sql stable set search_path = '' as $$
  select coalesce(
    nullif(trim(h->>'cf-connecting-ip'), ''),
    nullif(trim((string_to_array(coalesce(h->>'x-forwarded-for', ''), ','))[array_length(string_to_array(coalesce(h->>'x-forwarded-for', ''), ','), 1)]), ''),
    'inconnue')
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json as h) t $$;

-- 2. Taille du rapport du soir --------------------------------------------------------------
-- Un rapport de plusieurs méga-octets faisait gonfler la base et ralentissait les pages.
-- Le contrôle est posé sur la table : il s'applique quel que soit le chemin emprunté.
create or replace function private.limiter_rapport_soir() returns trigger
language plpgsql set search_path = '' as $$
begin
  if char_length(coalesce(new.travaux, '')) > 5000 then raise exception 'Les travaux réalisés : 5000 caractères au maximum.' using errcode = '23514'; end if;
  if char_length(coalesce(new.pannes, '')) > 2000 then raise exception 'Les pannes : 2000 caractères au maximum.' using errcode = '23514'; end if;
  if char_length(coalesce(new.problemes, '')) > 2000 then raise exception 'Les problèmes : 2000 caractères au maximum.' using errcode = '23514'; end if;
  if char_length(coalesce(new.note_interne, '')) > 2000 then raise exception 'La note interne : 2000 caractères au maximum.' using errcode = '23514'; end if;
  if jsonb_typeof(new.manquants) = 'array' and jsonb_array_length(new.manquants) > 40 then raise exception 'Quarante matériaux manquants au maximum.' using errcode = '23514'; end if;
  if coalesce(array_length(new.photos, 1), 0) > 20 then raise exception 'Vingt photos au maximum.' using errcode = '23514'; end if;
  if coalesce(array_length(new.presents, 1), 0) > 300 then raise exception 'Trois cents personnes au maximum.' using errcode = '23514'; end if;
  if pg_column_size(new) > 150000 then raise exception 'Ce rapport est trop long. Raccourcissez les textes et enlevez quelques lignes.' using errcode = '23514'; end if;
  return new;
end $$;
drop trigger if exists limiter_taille on public.rapports_soir;
create trigger limiter_taille before insert or update on public.rapports_soir for each row execute function private.limiter_rapport_soir();

-- 3. Surveillance pour l'administrateur -----------------------------------------------------
-- Deux sources : les envois comptés pour les limites (messages, demandes, documents, contacts)
-- et le registre des connexions de Supabase. Aucune donnée d'une conversation n'y apparaît.
create or replace function private.surveillance() returns table (source text, sujet text, nombre bigint, dernier timestamptz)
language sql stable security definer set search_path = '' as $$
  with droit as (select private.est_admin() as ok)
  select 'Envois comptés'::text, split_part(t.cle, ':', 1), count(*), max(t.le)
    from private.tentatives t, droit where droit.ok and t.le > now() - interval '24 hours'
    group by 2
  union all
  select 'Comptes'::text, a.payload->>'action', count(*), max(a.created_at)
    from auth.audit_log_entries a, droit
    where droit.ok and a.created_at > now() - interval '24 hours'
      and a.payload->>'action' in ('login', 'logout', 'user_signedup', 'user_updated_password', 'user_recovery_requested',
        'user_invited', 'user_modified', 'user_deleted', 'factor_unenrolled', 'factor_in_progress', 'verification_attempted')
    group by 2
  order by 3 desc limit 40 $$;
create or replace function public.surveillance() returns table (source text, sujet text, nombre bigint, dernier timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.surveillance() $$;
revoke execute on function private.surveillance(), public.surveillance() from public, anon;
-- La fonction est ouverte aux personnes connectées, mais elle ne renvoie rien à qui n'est pas administrateur.
grant execute on function private.surveillance(), public.surveillance() to authenticated, service_role;
