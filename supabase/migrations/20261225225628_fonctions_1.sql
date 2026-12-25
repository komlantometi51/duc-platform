-- Fonctions d'accès -------------------------------------------------------------
create function private.moi() returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profils p where p.id = auth.uid() and p.actif $$;
create function private.mon_role() returns public.role_utilisateur language sql stable security definer set search_path = '' as $$
  select p.role from public.profils p where p.id = auth.uid() and p.actif $$;
create function private.est_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif and p.role = 'ADMIN') $$;
create function private.gere_btp() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif
    and (p.role = 'ADMIN' or (p.role = 'CHEF_DEPARTEMENT' and p.departement = 'BTP'))) $$;
create function private.gere_immo() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif
    and (p.role = 'ADMIN' or (p.role = 'CHEF_DEPARTEMENT' and p.departement = 'IMMOBILIER'))) $$;
create function private.est_personnel() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif and p.role <> 'CLIENT') $$;
create function private.encadre_btp() returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_btp() or private.mon_role() = 'CHEF_CHANTIER' $$;
create function private.mon_client() returns uuid language sql stable security definer set search_path = '' as $$
  select c.id from public.clients c join public.profils p on p.id = c.profil_id where p.id = auth.uid() and p.actif $$;
create function private.mon_employe() returns uuid language sql stable security definer set search_path = '' as $$
  select e.id from public.employes e join public.profils p on p.id = e.profil_id where p.id = auth.uid() and p.actif $$;

-- Un chef de chantier ne garde l'accès que tant que ce rôle est le sien.
create function private.gere_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_btp() or (private.mon_role() = 'CHEF_CHANTIER'
    and exists (select 1 from public.projets x where x.id = p and x.conducteur_id = auth.uid())) $$;
create function private.acces_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_projet(p) or exists (select 1 from public.projets x where x.id = p and x.client_id = private.mon_client()) $$;
create function private.partage_projet(autre uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projets x left join public.clients c on c.id = x.client_id
    where (x.client_id = private.mon_client() and x.conducteur_id = autre)
       or (x.conducteur_id = auth.uid() and c.profil_id = autre and private.mon_role() = 'CHEF_CHANTIER')) $$;
create function private.client_de_mes_chantiers(c uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.mon_role() = 'CHEF_CHANTIER' and exists (select 1 from public.projets x where x.client_id = c and x.conducteur_id = auth.uid()) $$;

-- Liens d'une personne avec un bien : propriétaire, locataire ou acheteur.
create function private.possede_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.biens x where x.id = b and x.proprietaire_id = private.mon_client()) $$;
create function private.lie_au_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.possede_bien(b)
    or exists (select 1 from public.baux x where x.bien_id = b and x.locataire_id = private.mon_client())
    or exists (select 1 from public.ventes x where x.bien_id = b and x.acheteur_id = private.mon_client()) $$;

-- Dossier d'un document : un chantier ou un client.
create function private.gere_dossier(d uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.projets where id = d) then private.gere_projet(d)
    when exists (select 1 from public.clients where id = d) then private.gere_immo() else false end $$;
create function private.acces_dossier(d uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_dossier(d) or d = private.mon_client()
    or (exists (select 1 from public.projets where id = d) and private.acces_projet(d)) $$;
create function private.dossier_fichier(chemin text) returns uuid language plpgsql immutable set search_path = '' as $$
begin return split_part(chemin, '/', 1)::uuid; exception when others then return null; end $$;
create function private.nom_de(u uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(trim(p.prenom || ' ' || p.nom), '') from public.profils p where p.id = u), 'Équipe DUC') $$;
create function private.profil_client(c uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select profil_id from public.clients where id = c $$;

-- Limites de tentatives -----------------------------------------------------------
create function private.ip_client() returns text language sql stable set search_path = '' as $$
  select coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), 'inconnue')
  from (select coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json as h) t $$;
create function private.limiter(cle_ text, maximum int, duree interval) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(cle_));
  if (select count(*) from private.tentatives t where t.cle = cle_ and t.le > now() - duree) >= maximum then
    raise exception 'Trop de demandes. Réessayez plus tard.' using errcode = 'P0001', hint = 'LIMITE';
  end if;
  insert into private.tentatives (cle) values (cle_);
end $$;

create function private.limite_contacts() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    new.statut := 'NOUVELLE'; new.created_at := now();
    perform private.limiter('contact:' || md5(private.ip_client()), 5, interval '1 hour');
    perform private.limiter('contact:total', 200, interval '1 day');
  end if;
  return new;
end $$;
create trigger limite before insert on public.contacts for each row execute function private.limite_contacts();

create function private.limite_utilisateur() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.est_admin() then
    perform private.limiter(tg_table_name || ':' || auth.uid(), tg_argv[0]::int, tg_argv[1]::interval);
  end if;
  return new;
end $$;
create trigger limite before insert on public.messages for each row execute function private.limite_utilisateur('30', '1 minute');
create trigger limite before insert on public.demandes_immo for each row execute function private.limite_utilisateur('10', '1 day');
create trigger limite before insert on public.documents for each row execute function private.limite_utilisateur('60', '1 hour');
create trigger limite_demandes before insert on public.projets for each row execute function private.limite_utilisateur('10', '1 day');

-- Comptes ---------------------------------------------------------------------------
-- Appelée seulement quand l'adresse e-mail est confirmée.
create function private.adresse_confirmee(u uuid, courriel text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.invitations; e uuid;
begin
  update public.invitations x set utilisee_le = now()
  where lower(x.email::text) = lower(courriel) and x.utilisee_le is null returning * into i;
  if i.role is not null then update public.profils set role = i.role, departement = i.departement where id = u; end if;
  -- Rattachement aux fiches déjà créées par l'équipe avec la même adresse.
  select id into e from public.employes where lower(email) = lower(courriel) and profil_id is null order by created_at limit 1;
  if e is not null then
    update public.employes set profil_id = u where id = e;
    update public.profils set role = 'EMPLOYE' where id = u and role = 'CLIENT';
  end if;
  update public.clients set profil_id = u where id = (
    select id from public.clients where lower(email) = lower(courriel) and profil_id is null order by created_at limit 1);
  if not found and (select role from public.profils where id = u) = 'CLIENT' then
    insert into public.clients (profil_id, prenom, nom, telephone, email)
    select id, prenom, coalesce(nullif(nom, ''), email), telephone, email from public.profils where id = u;
  end if;
end $$;

create function private.nouveau_compte() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Le rôle demandé par le navigateur est ignoré : tout nouveau compte est CLIENT.
  insert into public.profils (id, email, prenom, nom, telephone) values (
    new.id, coalesce(new.email, ''),
    left(trim(coalesce(new.raw_user_meta_data->>'prenom', '')), 80),
    left(trim(coalesce(new.raw_user_meta_data->>'nom', '')), 80),
    nullif(left(trim(coalesce(new.raw_user_meta_data->>'telephone', '')), 30), ''));
  if new.email_confirmed_at is not null then perform private.adresse_confirmee(new.id, new.email); end if;
  return new;
end $$;
create trigger nouveau_compte after insert on auth.users for each row execute function private.nouveau_compte();

create function private.compte_modifie() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then update public.profils set email = new.email where id = new.id; end if;
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform private.adresse_confirmee(new.id, new.email);
  end if;
  return new;
end $$;
create trigger compte_modifie after update of email, email_confirmed_at on auth.users for each row execute function private.compte_modifie();

-- Personne ne change son propre rôle ; seul un administrateur change celui des autres.
create function private.proteger_profil() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.id <> old.id or new.email is distinct from old.email or new.created_at <> old.created_at then
    raise exception 'Cette information ne se modifie pas ici.' using errcode = '42501';
  end if;
  if new.role <> old.role or new.actif <> old.actif or new.departement is distinct from old.departement then
    if old.id = auth.uid() then raise exception 'Vous ne pouvez pas modifier votre propre rôle.' using errcode = '42501'; end if;
    if not private.est_admin() then raise exception 'Action réservée à un administrateur.' using errcode = '42501'; end if;
  end if;
  return new;
end $$;
create trigger proteger before update on public.profils for each row execute function private.proteger_profil();

-- Numérotation -------------------------------------------------------------------------
create function private.suivant(cle_ text) returns int language sql security definer set search_path = '' as $$
  insert into private.compteurs as c (cle, valeur) values (cle_, 1)
  on conflict (cle) do update set valeur = c.valeur + 1 returning valeur $$;

create function private.preparer_projet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.reference := 'CH-' || to_char(now(), 'YYYY') || '-' || lpad(private.suivant('CH' || to_char(now(), 'YYYY'))::text, 3, '0');
    new.budget_depense := 0;
    return new;
  end if;
  new.reference := old.reference;
  if auth.uid() is not null and pg_trigger_depth() = 1 then
    new.budget_depense := old.budget_depense;
    if not private.gere_btp() and (new.client_id is distinct from old.client_id
      or new.conducteur_id is distinct from old.conducteur_id or new.budget_total <> old.budget_total) then
      raise exception 'Seuls la direction et le chef de département modifient le client, le chef de chantier ou le budget.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger preparer before insert or update on public.projets for each row execute function private.preparer_projet();

create function private.verifier_roles_projet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.conducteur_id is not distinct from old.conducteur_id then return new; end if;
  if new.conducteur_id is not null and not exists (select 1 from public.profils where id = new.conducteur_id and role = 'CHEF_CHANTIER' and actif) then
    raise exception 'La personne choisie n''est pas chef de chantier.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_roles before insert or update of conducteur_id on public.projets for each row execute function private.verifier_roles_projet();

-- Avancement et dépenses calculés ----------------------------------------------------------
create function private.calculer_avancement() returns trigger language plpgsql security definer set search_path = '' as $$
declare p uuid := coalesce(new.projet_id, old.projet_id);
begin
  update public.projets x set avancement = coalesce((
    select round(100.0 * sum(case j.statut when 'TERMINE' then 1 when 'EN_COURS' then 0.5 else 0 end) / count(*))
    from public.jalons j where j.projet_id = p having count(*) > 0), 0)
  where x.id = p and x.avancement_auto;
  return null;
end $$;
create trigger avancement after insert or update or delete on public.jalons for each row execute function private.calculer_avancement();

create function private.avancement_auto_reactive() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.avancement_auto and exists (select 1 from public.jalons where projet_id = new.id) then
    new.avancement := (select round(100.0 * sum(case j.statut when 'TERMINE' then 1 when 'EN_COURS' then 0.5 else 0 end) / count(*))
      from public.jalons j where j.projet_id = new.id);
  end if;
  return new;
end $$;
create trigger recalculer before update of avancement_auto, avancement on public.projets for each row execute function private.avancement_auto_reactive();

create function private.calculer_depenses() returns trigger language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  foreach p in array array_remove(array[case when tg_op <> 'DELETE' then new.projet_id end, case when tg_op <> 'INSERT' then old.projet_id end], null) loop
    update public.projets set budget_depense = 
      coalesce((select sum(montant) from public.depenses where projet_id = p and statut = 'VALIDE'), 0)
      + coalesce((select sum(montant) from public.paies where projet_id = p and statut = 'VALIDE'), 0) where id = p;
  end loop;
  return null;
end $$;
create trigger total after insert or update or delete on public.depenses for each row execute function private.calculer_depenses();
create trigger total after insert or update or delete on public.paies for each row execute function private.calculer_depenses();

-- Devis et factures ----------------------------------------------------------------------------
create function private.preparer_facture() returns trigger language plpgsql security definer set search_path = '' as $$
declare prefixe text;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.statut := 'BROUILLON'; new.total_ht := 0; end if;
    new.montant_paye := 0;
    new.numero := null;
  else
    if auth.uid() is not null and pg_trigger_depth() = 1 then
      new.total_ht := old.total_ht; new.numero := old.numero; new.montant_paye := old.montant_paye;
      if new.statut = 'PAYE' and old.statut <> 'PAYE' then raise exception 'Enregistrez le paiement : la facture passera à « Payée » toute seule.' using errcode = '23514'; end if;
      if new.statut = 'ANNULE' and old.montant_paye > 0 then raise exception 'Cette facture a reçu un paiement. Annulez d''abord le paiement.' using errcode = '23514'; end if;
      if old.statut <> 'BROUILLON' then
        if new.type <> old.type or new.projet_id <> old.projet_id or new.objet <> old.objet or new.tva_taux <> old.tva_taux
          or new.date_emission <> old.date_emission then
          raise exception 'Un document émis ne se modifie plus. Annulez-le et créez-en un nouveau.' using errcode = '23514';
        end if;
        if new.statut = 'BROUILLON' then raise exception 'Un document émis ne redevient pas un brouillon.' using errcode = '23514'; end if;
      end if;
    end if;
    -- Le numéro définitif est attribué à l'émission, sans trou dans la numérotation.
    if old.statut = 'BROUILLON' and new.statut not in ('BROUILLON','ANNULE') then
      if new.total_ht <= 0 then raise exception 'Ajoutez au moins une ligne avant d''émettre le document.' using errcode = '23514'; end if;
      prefixe := case new.type when 'DEVIS' then 'DEV-' else 'FAC-' end || to_char(new.date_emission, 'YYYY');
      new.numero := prefixe || '-' || lpad(private.suivant(prefixe)::text, 4, '0');
    end if;
    if new.type = 'DEVIS' and new.statut = 'PAYE' then raise exception 'Un devis ne se paie pas : créez une facture.' using errcode = '23514'; end if;
    if new.type = 'FACTURE' and new.statut in ('ACCEPTE','REFUSE') then raise exception 'Ce statut concerne seulement un devis.' using errcode = '23514'; end if;
  end if;
  new.total_ttc := round(new.total_ht * (1 + new.tva_taux / 100));
  return new;
end $$;
create trigger preparer before insert or update on public.factures for each row execute function private.preparer_facture();

create function private.proteger_facture() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and old.statut <> 'BROUILLON' then
    raise exception 'Un document émis ne se supprime pas. Annulez-le.' using errcode = '23514';
  end if;
  return old;
end $$;
create trigger proteger before delete on public.factures for each row execute function private.proteger_facture();

create function private.proteger_lignes() returns trigger language plpgsql security definer set search_path = '' as $$
declare f uuid := coalesce(new.facture_id, old.facture_id); s public.statut_facture;
begin
  select statut into s from public.factures where id = f for update;
  if auth.uid() is not null and s is not null and s <> 'BROUILLON' then
    raise exception 'Un document émis ne se modifie plus.' using errcode = '23514';
  end if;
  return coalesce(new, old);
end $$;
create trigger proteger before insert or update or delete on public.lignes_facture for each row execute function private.proteger_lignes();

create function private.totaliser_facture() returns trigger language plpgsql security definer set search_path = '' as $$
declare f uuid := coalesce(new.facture_id, old.facture_id);
begin
  update public.factures set total_ht = coalesce((select round(sum(quantite * prix_unitaire)) from public.lignes_facture where facture_id = f), 0) where id = f;
  return null;
end $$;
create trigger total after insert or update or delete on public.lignes_facture for each row execute function private.totaliser_facture();

create function private.appliquer_reponse_devis() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.factures set statut = new.reponse where id = new.facture_id and type = 'DEVIS' and statut = 'EN_ATTENTE';
  if not found then raise exception 'Ce devis n''attend plus de réponse.' using errcode = '23514'; end if;
  return new;
end $$;
create trigger appliquer after insert on public.reponses_devis for each row execute function private.appliquer_reponse_devis();

-- Auteurs et documents ------------------------------------------------------------------------------
create function private.signer() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' then new.auteur_id := old.auteur_id; new.auteur_nom := old.auteur_nom; new.created_at := old.created_at; return new; end if;
  if auth.uid() is not null then new.auteur_id := auth.uid(); new.created_at := now(); end if;
  new.auteur_nom := private.nom_de(new.auteur_id);
  return new;
end $$;
create trigger signer before insert or update on public.messages for each row execute function private.signer();
create trigger signer before insert or update on public.rapports for each row execute function private.signer();

create function private.proteger_document() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.depose_par := auth.uid(); new.verifie := false; new.created_at := now();
    if not private.gere_dossier(coalesce(new.projet_id, new.client_id)) then
      new.statut := 'EN_ATTENTE'; new.visible_client := true; new.motif_rejet := null; new.bien_id := null;
    end if;
  else
    new.depose_par := old.depose_par; new.verifie := old.verifie; new.chemin := old.chemin; new.client_id := old.client_id;
    new.projet_id := old.projet_id; new.mime := old.mime; new.taille := old.taille; new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger proteger before insert or update on public.documents for each row execute function private.proteger_document();

