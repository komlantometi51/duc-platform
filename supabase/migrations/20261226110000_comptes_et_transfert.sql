-- Trois espaces : un seul administrateur avec double authentification, comptes du personnel sans e-mail, transfert de l'administration.
alter table public.profils
  add identifiant text unique check (identifiant ~ '^[a-z0-9]+([.-][a-z0-9]+)*$' and char_length(identifiant) between 3 and 40),
  add mot_de_passe_temporaire boolean not null default false;
alter table public.parametres add mise_en_service timestamptz;

-- Règles d'accès : tout part de mon_role(). Un compte désactivé, un mot de passe temporaire ou un administrateur
-- sans double authentification n'a aucun droit, même en s'adressant directement à la base.
create or replace function private.mon_role() returns public.role_utilisateur language sql stable security definer set search_path = '' as $$
  select p.role from public.profils p where p.id = auth.uid() and p.actif and not p.mot_de_passe_temporaire
    and (p.role <> 'ADMIN' or coalesce(auth.jwt()->>'aal', '') = 'aal2') $$;
create or replace function private.moi() returns uuid language sql stable security definer set search_path = '' as $$
  select case when private.mon_role() is not null then auth.uid() end $$;
create or replace function private.est_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.mon_role() = 'ADMIN', false) $$;
create or replace function private.gere_btp() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(r = 'ADMIN' or (r = 'CHEF_DEPARTEMENT' and exists (select 1 from public.profils p where p.id = auth.uid() and p.departement = 'BTP')), false) from (select private.mon_role() as r) x $$;
create or replace function private.gere_immo() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(r = 'ADMIN' or (r = 'CHEF_DEPARTEMENT' and exists (select 1 from public.profils p where p.id = auth.uid() and p.departement = 'IMMOBILIER')), false) from (select private.mon_role() as r) x $$;
create or replace function private.est_personnel() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.mon_role() <> 'CLIENT', false) $$;
create or replace function private.est_secretaire() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.mon_role() = 'SECRETAIRE', false) $$;
create or replace function private.mon_client() returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.clients c where c.profil_id = private.moi() $$;
create or replace function private.mon_employe() returns uuid language sql stable security definer set search_path = '' as $$
  select e.id from public.employes e where e.profil_id = private.moi() $$;

-- Un seul administrateur -------------------------------------------------------------------------------------
create unique index un_seul_admin on public.profils (role) where role = 'ADMIN';
create function private.proteger_invitation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'ADMIN' and exists (select 1 from public.profils where role = 'ADMIN') then
    raise exception 'Il n''y a qu''un seul administrateur. Utilisez « Transférer l''administration ».' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger proteger before insert or update of role on public.invitations for each row execute function private.proteger_invitation();

create or replace function private.proteger_profil() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or coalesce(current_setting('duc.transfert', true), '') = 'oui' then return new; end if;
  if new.id <> old.id or new.email is distinct from old.email or new.created_at <> old.created_at then
    raise exception 'Cette information ne se modifie pas ici.' using errcode = '42501';
  end if;
  if new.role <> old.role or new.actif <> old.actif or new.departement is distinct from old.departement then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre rôle.' using errcode = '42501'; end if;
    if not private.est_admin() then raise exception 'Action réservée à un administrateur.' using errcode = '42501'; end if;
    if new.role = 'ADMIN' then raise exception 'Il n''y a qu''un seul administrateur. Utilisez « Transférer l''administration ».' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

-- Un compte désactivé est déconnecté partout.
create function private.fermer_sessions() returns trigger language plpgsql security definer set search_path = '' as $$
begin delete from auth.sessions where user_id = new.id; return null; end $$;
create trigger fermer_sessions after update of actif on public.profils for each row when (old.actif and not new.actif) execute function private.fermer_sessions();

-- Mots de passe temporaires -----------------------------------------------------------------------------------
create function private.mot_de_passe_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.profils set mot_de_passe_temporaire = false where id = new.id and mot_de_passe_temporaire; return null; end $$;
create trigger mot_de_passe_change after update of encrypted_password on auth.users for each row
  when (old.encrypted_password is distinct from new.encrypted_password) execute function private.mot_de_passe_change();

create function private.noter(action_ text, objet_ text, id_ text, resume_ text) returns void language sql security definer set search_path = '' as $$
  insert into public.journal (acteur_id, acteur_nom, action, objet, objet_id, resume)
  values (auth.uid(), case when auth.uid() is null then 'Système' else private.nom_de(auth.uid()) end, action_, objet_, id_, left(resume_, 200)) $$;

-- Appelée par la fonction « creer-compte » avec la session de l'administrateur, juste après le changement de mot de passe.
create function private.marquer_temporaire(compte uuid, identifiant_ text, employe uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p public.profils;
begin
  if not private.est_admin() then raise exception 'Action réservée à l''administrateur.' using errcode = '42501'; end if;
  select * into p from public.profils where id = compte for update;
  if p.id is null or p.role in ('ADMIN', 'CLIENT') then raise exception 'Seuls les comptes du personnel ont un mot de passe temporaire.' using errcode = '42501'; end if;
  update public.profils set mot_de_passe_temporaire = true, identifiant = coalesce(identifiant_, identifiant) where id = compte;
  if employe is not null then
    update public.employes set profil_id = compte where id = employe and profil_id is null;
    if not found then raise exception 'Cette fiche a déjà un compte.' using errcode = '23514'; end if;
  end if;
  delete from auth.sessions where user_id = compte;
  perform private.noter('Mot de passe temporaire', 'Compte', compte::text, private.nom_de(compte));
end $$;
create function public.marquer_temporaire(compte uuid, identifiant text default null, employe uuid default null) returns void language sql security invoker set search_path = '' as $$
  select private.marquer_temporaire(compte, identifiant, employe) $$;

-- Transfert de l'administration ----------------------------------------------------------------------------------
create type public.statut_transfert as enum ('EN_ATTENTE', 'TERMINE', 'ANNULE');
create table public.transferts_admin (
  id uuid primary key default gen_random_uuid(),
  de uuid references public.profils(id) on delete set null, de_nom text not null default '',
  vers_email text not null check (char_length(vers_email) between 5 and 200 and vers_email = lower(vers_email)),
  vers uuid references public.profils(id) on delete set null,
  statut public.statut_transfert not null default 'EN_ATTENTE',
  created_at timestamptz not null default now(), expire_le timestamptz not null default now() + interval '3 days', termine_le timestamptz
);
create unique index un_transfert_en_cours on public.transferts_admin (statut) where statut = 'EN_ATTENTE';
create index on public.transferts_admin (de);
create index on public.transferts_admin (vers);
alter table public.transferts_admin enable row level security;
revoke all on public.transferts_admin from anon, authenticated;
grant select on public.transferts_admin to authenticated; grant all on public.transferts_admin to service_role;
create policy lire on public.transferts_admin for select to authenticated using ((select private.est_admin())
  or (statut = 'EN_ATTENTE' and expire_le > now() and vers_email = lower(coalesce((select auth.jwt()->>'email'), ''))));

-- Code de l'application d'authentification saisi depuis moins de dix minutes.
create function private.code_recent() returns boolean language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2' and exists (select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr', '[]')) x
    where x->>'method' like '%totp%' and (x->>'timestamp')::bigint > extract(epoch from now()) - 600) $$;

create function private.demarrer_transfert(courriel text) returns uuid language plpgsql security definer set search_path = '' as $$
declare e text := lower(trim(courriel)); t uuid;
begin
  if not private.est_admin() then raise exception 'Action réservée à l''administrateur.' using errcode = '42501'; end if;
  if not private.code_recent() then raise exception 'Saisissez à nouveau le code de votre application.' using errcode = '42501', hint = 'CODE'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or e like '%.invalid' then raise exception 'Adresse e-mail invalide.' using errcode = '23514'; end if;
  if exists (select 1 from public.profils where id = auth.uid() and lower(email) = e) then raise exception 'C''est déjà votre adresse.' using errcode = '23514'; end if;
  if exists (select 1 from public.profils where lower(email) = e and not actif) then raise exception 'Ce compte est désactivé. Réactivez-le d''abord.' using errcode = '23514'; end if;
  update public.transferts_admin set statut = 'ANNULE', termine_le = now() where statut = 'EN_ATTENTE';
  insert into public.transferts_admin (de, de_nom, vers_email) values (auth.uid(), private.nom_de(auth.uid()), e) returning id into t;
  perform private.noter('Transfert préparé', 'Administration', t::text, 'Vers ' || e);
  return t;
end $$;
create function private.annuler_transfert() returns void language plpgsql security definer set search_path = '' as $$
declare t public.transferts_admin;
begin
  if not private.est_admin() then raise exception 'Action réservée à l''administrateur.' using errcode = '42501'; end if;
  update public.transferts_admin set statut = 'ANNULE', termine_le = now() where statut = 'EN_ATTENTE' returning * into t;
  if t.id is not null then perform private.noter('Transfert annulé', 'Administration', t.id::text, 'Vers ' || t.vers_email); end if;
end $$;
-- Le nouveau propriétaire accepte lui-même : adresse confirmée, mot de passe choisi, double authentification active.
create function private.accepter_transfert() returns void language plpgsql security definer set search_path = '' as $$
declare t public.transferts_admin; ancien public.profils; nouveau public.profils; u record; f uuid;
begin
  select email, email_confirmed_at, encrypted_password into u from auth.users where id = auth.uid();
  select * into t from public.transferts_admin where statut = 'EN_ATTENTE' for update;
  if t.id is null or u.email is null or lower(u.email) <> t.vers_email then raise exception 'Aucun transfert ne vous attend.' using errcode = '42501'; end if;
  if t.expire_le <= now() then raise exception 'Ce transfert a expiré. Demandez à l''administrateur d''en préparer un nouveau.' using errcode = '23514'; end if;
  if u.email_confirmed_at is null then raise exception 'Confirmez d''abord votre adresse e-mail.' using errcode = '42501'; end if;
  if coalesce(u.encrypted_password, '') = '' then raise exception 'Choisissez d''abord votre mot de passe.' using errcode = '42501'; end if;
  if not private.code_recent() then raise exception 'Activez la double authentification, puis saisissez le code de votre application.' using errcode = '42501', hint = 'CODE'; end if;
  select * into nouveau from public.profils where id = auth.uid() for update;
  if not nouveau.actif or nouveau.mot_de_passe_temporaire then raise exception 'Votre compte n''est pas prêt.' using errcode = '42501'; end if;
  select * into ancien from public.profils where role = 'ADMIN' for update;
  if ancien.id is distinct from t.de then raise exception 'L''administrateur a changé depuis la préparation de ce transfert.' using errcode = '23514'; end if;
  perform set_config('duc.transfert', 'oui', true);
  update public.profils set role = 'CLIENT', departement = null where id = ancien.id;
  update public.profils set role = 'ADMIN', departement = null where id = nouveau.id;
  perform set_config('duc.transfert', '', true);
  update public.transferts_admin set statut = 'TERMINE', vers = nouveau.id, termine_le = now() where id = t.id;
  update public.parametres set mise_en_service = coalesce(mise_en_service, now()) where id;
  -- La fiche client créée avec le compte du propriétaire n'a plus de sens si elle est vide.
  begin delete from public.clients where profil_id = nouveau.id; exception when foreign_key_violation then null; end;
  delete from auth.sessions where user_id = ancien.id;
  perform private.noter('Transfert terminé', 'Administration', t.id::text, 'De ' || t.de_nom || ' vers ' || t.vers_email);
  insert into public.notifications (utilisateur_id, titre, corps) values
    (nouveau.id, 'Vous êtes administrateur', 'Toutes les données ont été conservées.'), (ancien.id, 'Administration transférée', 'Votre accès administrateur est terminé.');
end $$;
create function public.demarrer_transfert(courriel text) returns uuid language sql security invoker set search_path = '' as $$ select private.demarrer_transfert(courriel) $$;
create function public.annuler_transfert() returns void language sql security invoker set search_path = '' as $$ select private.annuler_transfert() $$;
create function public.accepter_transfert() returns void language sql security invoker set search_path = '' as $$ select private.accepter_transfert() $$;

revoke execute on function private.marquer_temporaire(uuid, text, uuid), private.code_recent(), private.demarrer_transfert(text), private.annuler_transfert(), private.accepter_transfert(),
  private.noter(text, text, text, text), private.fermer_sessions(), private.mot_de_passe_change(), private.proteger_invitation() from public, anon;
grant execute on function private.marquer_temporaire(uuid, text, uuid), private.demarrer_transfert(text), private.annuler_transfert(), private.accepter_transfert() to authenticated, service_role;
revoke execute on function public.marquer_temporaire(uuid, text, uuid), public.demarrer_transfert(text), public.annuler_transfert(), public.accepter_transfert() from public, anon;
grant execute on function public.marquer_temporaire(uuid, text, uuid), public.demarrer_transfert(text), public.annuler_transfert(), public.accepter_transfert() to authenticated, service_role;
