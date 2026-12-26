-- Deux profils possibles pour une même personne : l'espace client (construction, achat, propriété)
-- et l'espace location (logement loué). Le rôle, lui, ne change jamais : ces comptes restent CLIENT.
-- Le choix fait sur le bouton de l'inscription n'est qu'une demande : la base décide seule.

alter table public.profils
  add column espace_client boolean not null default true,
  add column espace_location boolean not null default false;
comment on column public.profils.espace_client is 'Accès à l''espace client : chantiers, achats, biens possédés.';
comment on column public.profils.espace_location is 'Accès à l''espace location : logements, visites, bail, loyers.';

-- Seul l'administrateur ouvre ou ferme un espace, et jamais le sien.
grant update (espace_client, espace_location) on public.profils to authenticated;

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
  -- Les accès aux espaces : l'administrateur les ouvre, l'ouverture automatique aussi, personne d'autre.
  if (new.espace_client <> old.espace_client or new.espace_location <> old.espace_location)
      and coalesce(current_setting('duc.espace_auto', true), '') <> '1' then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas modifier vos propres accès.' using errcode = '42501'; end if;
    if not private.est_admin() then raise exception 'Action réservée à un administrateur.' using errcode = '42501'; end if;
  end if;
  return new;
end $$;

-- À l'inscription, le navigateur dit seulement quel espace la personne demande.
-- Un choix inconnu, ou pas de choix du tout, donne l'espace client.
create or replace function private.nouveau_compte() returns trigger language plpgsql security definer set search_path = '' as $$
declare demande text := lower(coalesce(new.raw_user_meta_data->>'profil', ''));
begin
  -- Le rôle demandé par le navigateur est ignoré : tout nouveau compte est CLIENT.
  insert into public.profils (id, email, prenom, nom, telephone, espace_client, espace_location) values (
    new.id, coalesce(new.email, ''),
    left(trim(coalesce(new.raw_user_meta_data->>'prenom', '')), 80),
    left(trim(coalesce(new.raw_user_meta_data->>'nom', '')), 80),
    nullif(left(trim(coalesce(new.raw_user_meta_data->>'telephone', '')), 30), ''),
    demande <> 'location', demande = 'location');
  if new.email_confirmed_at is not null then perform private.adresse_confirmee(new.id, new.email); end if;
  return new;
end $$;

-- Un bail ouvre l'espace location ; un chantier, une vente ou un bien possédé ouvrent l'espace client.
create function private.ouvrir_espace() returns trigger language plpgsql security definer set search_path = '' as $$
-- tg_argv[0] : l'espace à ouvrir. tg_argv[1] : la colonne qui désigne la fiche client.
declare cible uuid := nullif(to_jsonb(new) ->> tg_argv[1], '')::uuid;
begin
  if cible is null then return new; end if;
  -- Ouverture automatique : elle ne passe pas par le contrôle « réservé à l'administrateur ».
  perform set_config('duc.espace_auto', '1', true);
  if tg_argv[0] = 'location' then
    update public.profils p set espace_location = true
      from public.clients c where c.id = cible and p.id = c.profil_id and not p.espace_location and p.role = 'CLIENT';
  else
    update public.profils p set espace_client = true
      from public.clients c where c.id = cible and p.id = c.profil_id and not p.espace_client and p.role = 'CLIENT';
  end if;
  perform set_config('duc.espace_auto', '0', true);
  return new;
end $$;
revoke execute on function private.ouvrir_espace() from public, anon;

create trigger ouvrir_espace after insert or update of locataire_id on public.baux
  for each row execute function private.ouvrir_espace('location', 'locataire_id');
create trigger ouvrir_espace after insert or update of acheteur_id on public.ventes
  for each row execute function private.ouvrir_espace('client', 'acheteur_id');
create trigger ouvrir_espace after insert or update of proprietaire_id on public.biens
  for each row execute function private.ouvrir_espace('client', 'proprietaire_id');
create trigger ouvrir_espace after insert or update of client_id on public.projets
  for each row execute function private.ouvrir_espace('client', 'client_id');

-- Les comptes déjà créés gardent l'espace client et reçoivent l'espace location s'ils ont un bail.
update public.profils p set espace_location = true
  where p.role = 'CLIENT' and exists (
    select 1 from public.clients c join public.baux b on b.locataire_id = c.id where c.profil_id = p.id);
