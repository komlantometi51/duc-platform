-- Fonctions d'accès -------------------------------------------------------------
create function private.moi() returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profils p where p.id = auth.uid() and p.actif $$;
create function private.mon_role() returns public.role_utilisateur language sql stable security definer set search_path = '' as $$
  select p.role from public.profils p where p.id = auth.uid() and p.actif $$;
create function private.est_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif and p.role = 'ADMIN') $$;
create function private.est_equipe() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif and p.role in ('ADMIN','CONDUCTEUR')) $$;

-- Un conducteur ne garde l'accès que tant que son rôle est CONDUCTEUR.
create function private.gere_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case private.mon_role()
    when 'ADMIN' then true
    when 'CONDUCTEUR' then exists (select 1 from public.projets x where x.id = p and x.conducteur_id = auth.uid())
    else false end $$;
create function private.acces_projet(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.moi() is not null and (private.gere_projet(p)
    or exists (select 1 from public.projets x where x.id = p and x.client_id = auth.uid())) $$;
create function private.partage_projet(autre uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.moi() is not null and exists (
    select 1 from public.projets x
    where (x.client_id = auth.uid() and x.conducteur_id = autre)
       or (x.conducteur_id = auth.uid() and x.client_id = autre and private.mon_role() = 'CONDUCTEUR')) $$;
create function private.dossier_projet(chemin text) returns uuid language plpgsql immutable set search_path = '' as $$
begin return split_part(chemin, '/', 1)::uuid; exception when others then return null; end $$;
create function private.nom_de(u uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(trim(p.prenom || ' ' || p.nom), '') from public.profils p where p.id = u), 'Équipe DUC') $$;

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
create function private.appliquer_invitation(u uuid, adresse text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.role_utilisateur;
begin
  update public.invitations i set utilisee_le = now()
  where lower(i.email::text) = lower(adresse) and i.utilisee_le is null returning i.role into r;
  if r is not null then update public.profils set role = r where id = u; end if;
end $$;

create function private.nouveau_compte() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Le rôle demandé par le navigateur est ignoré : tout nouveau compte est CLIENT.
  insert into public.profils (id, email, prenom, nom, telephone) values (
    new.id, coalesce(new.email, ''),
    left(trim(coalesce(new.raw_user_meta_data->>'prenom', '')), 80),
    left(trim(coalesce(new.raw_user_meta_data->>'nom', '')), 80),
    nullif(left(trim(coalesce(new.raw_user_meta_data->>'telephone', '')), 30), ''));
  if new.email_confirmed_at is not null then perform private.appliquer_invitation(new.id, new.email); end if;
  return new;
end $$;
create trigger nouveau_compte after insert on auth.users for each row execute function private.nouveau_compte();

create function private.compte_modifie() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then update public.profils set email = new.email where id = new.id; end if;
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    perform private.appliquer_invitation(new.id, new.email);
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
  if new.role <> old.role or new.actif <> old.actif then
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
    if not private.est_admin() and (new.client_id is distinct from old.client_id or new.client_libre is distinct from old.client_libre
      or new.conducteur_id is distinct from old.conducteur_id or new.budget_total <> old.budget_total) then
      raise exception 'Seul un administrateur modifie le client, le conducteur ou le budget.' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger preparer before insert or update on public.projets for each row execute function private.preparer_projet();

create function private.verifier_roles_projet() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.conducteur_id is not null and not exists (select 1 from public.profils where id = new.conducteur_id and role in ('CONDUCTEUR','ADMIN')) then
    raise exception 'La personne choisie n''est pas conducteur de travaux.' using errcode = '23514';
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
    update public.projets set budget_depense = coalesce((select sum(montant) from public.depenses where projet_id = p), 0) where id = p;
  end loop;
  return null;
end $$;
create trigger total after insert or update or delete on public.depenses for each row execute function private.calculer_depenses();

-- Devis et factures ----------------------------------------------------------------------------
create function private.preparer_facture() returns trigger language plpgsql security definer set search_path = '' as $$
declare prefixe text;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.statut := 'BROUILLON'; new.total_ht := 0; end if;
    new.numero := null;
  else
    if auth.uid() is not null and pg_trigger_depth() = 1 then
      new.total_ht := old.total_ht; new.numero := old.numero;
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
  if new.statut = 'PAYE' then new.date_paiement := coalesce(new.date_paiement, current_date); end if;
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
    if not private.gere_projet(new.projet_id) then new.statut := 'EN_ATTENTE'; new.visible_client := true; new.motif_rejet := null; end if;
  else
    new.depose_par := old.depose_par; new.verifie := old.verifie; new.chemin := old.chemin;
    new.projet_id := old.projet_id; new.mime := old.mime; new.taille := old.taille; new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger proteger before insert or update on public.documents for each row execute function private.proteger_document();

create function private.maj_parametres() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger maj before update on public.parametres for each row execute function private.maj_parametres();

-- Notifications -----------------------------------------------------------------------------------------
create function private.notifier(u uuid, t text, c text, l text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (utilisateur_id, titre, corps, lien)
  select p.id, t, left(c, 200), l from public.profils p where p.id = u and p.actif and p.id is distinct from auth.uid() $$;
create function private.notifier_admins(t text, c text, l text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (utilisateur_id, titre, corps, lien)
  select p.id, t, left(c, 200), l from public.profils p where p.role = 'ADMIN' and p.actif and p.id is distinct from auth.uid() $$;

create function private.avertir() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets; f public.factures; lien text;
begin
  if tg_table_name = 'contacts' then
    perform private.notifier_admins('Nouveau message du site', new.sujet, '/espace/demandes'); return null;
  elsif tg_table_name = 'demandes_immo' then
    perform private.notifier_admins('Nouvelle demande immobilière', new.message, '/espace/demandes'); return null;
  elsif tg_table_name = 'annonces' then
    insert into public.notifications (utilisateur_id, titre, corps, lien)
    select u.id, new.titre, left(new.contenu, 200), '/espace/annonces' from public.profils u
    where u.actif and u.id is distinct from auth.uid()
      and (new.audience = 'TOUS' or (new.audience = 'CLIENTS' and u.role = 'CLIENT') or (new.audience = 'EQUIPE' and u.role <> 'CLIENT'))
      and (new.projet_id is null or u.role = 'ADMIN' or exists (select 1 from public.projets x where x.id = new.projet_id and u.id in (x.client_id, x.conducteur_id)));
    return null;
  elsif tg_table_name = 'reponses_devis' then
    select * into f from public.factures where id = new.facture_id;
    perform private.notifier_admins('Devis ' || f.numero || case new.reponse when 'ACCEPTE' then ' accepté' else ' refusé' end, coalesce(new.commentaire, f.objet), '/espace/factures/' || f.id);
    return null;
  elsif tg_table_name = 'projets' then
    lien := '/espace/chantiers/' || new.id;
    if tg_op = 'INSERT' and new.statut = 'NOUVELLE_DEMANDE' then perform private.notifier_admins('Nouvelle demande de projet', new.nom, lien); end if;
    if new.conducteur_id is not null and (tg_op = 'INSERT' or new.conducteur_id is distinct from old.conducteur_id) then
      perform private.notifier(new.conducteur_id, 'Un chantier vous est confié', new.nom, lien);
    end if;
    if tg_op = 'UPDATE' and new.statut <> old.statut and new.client_id is not null then
      perform private.notifier(new.client_id, 'Le statut de votre chantier a changé', new.nom, lien);
    end if;
    return null;
  end if;

  select * into p from public.projets where id = new.projet_id;
  lien := '/espace/chantiers/' || p.id;
  if tg_table_name = 'messages' then
    perform private.notifier(p.client_id, 'Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?chantier=' || p.id);
    if p.conducteur_id is distinct from p.client_id then
      perform private.notifier(p.conducteur_id, 'Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?chantier=' || p.id);
    end if;
    if p.conducteur_id is null then perform private.notifier_admins('Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?chantier=' || p.id); end if;
  elsif tg_table_name = 'rapports' then
    perform private.notifier(p.client_id, 'Nouveau rapport de chantier', p.nom, lien || '?onglet=rapports');
  elsif tg_table_name = 'documents' then
    if tg_op = 'INSERT' then
      if new.depose_par = p.client_id then
        perform private.notifier(p.conducteur_id, 'Document à valider', new.nom, lien || '?onglet=documents');
        if p.conducteur_id is null then perform private.notifier_admins('Document à valider', new.nom, lien || '?onglet=documents'); end if;
      elsif new.visible_client then perform private.notifier(p.client_id, 'Nouveau document', new.nom, lien || '?onglet=documents'); end if;
    elsif new.statut <> old.statut then
      perform private.notifier(new.depose_par, case new.statut when 'APPROUVE' then 'Document approuvé' when 'REJETE' then 'Document rejeté' else 'Document à revoir' end,
        new.nom || coalesce(' : ' || new.motif_rejet, ''), lien || '?onglet=documents');
    end if;
  elsif tg_table_name = 'factures' then
    if tg_op = 'UPDATE' and old.statut = 'BROUILLON' and new.statut = 'EN_ATTENTE' then
      perform private.notifier(p.client_id, case new.type when 'DEVIS' then 'Nouveau devis ' else 'Nouvelle facture ' end || new.numero, new.objet, '/espace/factures/' || new.id);
    end if;
  end if;
  return null;
end $$;
create trigger avertir after insert on public.contacts for each row execute function private.avertir();
create trigger avertir after insert on public.demandes_immo for each row execute function private.avertir();
create trigger avertir after insert on public.annonces for each row execute function private.avertir();
create trigger avertir after insert on public.reponses_devis for each row execute function private.avertir();
create trigger avertir after insert or update on public.projets for each row execute function private.avertir();
create trigger avertir after insert on public.messages for each row execute function private.avertir();
create trigger avertir after insert on public.rapports for each row execute function private.avertir();
create trigger avertir after insert or update on public.documents for each row execute function private.avertir();
create trigger avertir after update on public.factures for each row execute function private.avertir();

-- Journal des actions ---------------------------------------------------------------------------------------
create function private.journaliser() returns trigger language plpgsql security definer set search_path = '' as $$
declare n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
        o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
        l jsonb := coalesce(n, o); modifies text[] := '{}';
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into modifies from jsonb_object_keys(n) k where n->k is distinct from o->k;
    modifies := array_remove(modifies, 'updated_at');
    if modifies = '{}' then return null; end if;
  end if;
  insert into public.journal (acteur_id, acteur_nom, action, objet, objet_id, resume, champs) values (
    auth.uid(), case when auth.uid() is null then 'Système' else private.nom_de(auth.uid()) end,
    case tg_op when 'INSERT' then 'Création' when 'UPDATE' then 'Modification' else 'Suppression' end,
    tg_argv[0], l->>'id',
    left(coalesce(l->>'numero', l->>'reference', l->>'titre', l->>'libelle', l->>'objet', l->>'email', l->>'type', '') ||
      case when l ? 'nom' then ' ' || (l->>'nom') else '' end, 200), modifies);
  return null;
end $$;
do $$ declare t text[]; begin
  foreach t slice 1 in array array[
    ['profils','Compte'],['invitations','Invitation'],['parametres','Paramètres'],['realisations','Réalisation'],['biens','Bien'],
    ['proprietaires','Propriétaire'],['contrats_gestion','Contrat de gestion'],['baux','Bail'],['projets','Chantier'],['jalons','Jalon'],
    ['depenses','Dépense'],['materiaux','Matériau'],['stock','Stock'],['rapports','Rapport'],['documents','Document'],['machines','Machine'],
    ['personnel','Personnel'],['affectations','Affectation'],['factures','Devis ou facture'],['reponses_devis','Réponse à un devis'],['annonces','Annonce']] loop
    execute format('create trigger journal after insert or update or delete on public.%I for each row execute function private.journaliser(%L)', t[1], t[2]);
  end loop;
end $$;

-- Rappels quotidiens ------------------------------------------------------------------------------------------
create function private.rappels_quotidiens() returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select j.nom, p.id, p.nom as projet, p.conducteur_id from public.jalons j join public.projets p on p.id = j.projet_id
    where j.statut <> 'TERMINE' and j.date_prevue = current_date - 1 and p.statut = 'EN_COURS' loop
    perform private.notifier(r.conducteur_id, 'Jalon en retard', r.nom || ' (' || r.projet || ')', '/espace/chantiers/' || r.id);
    if r.conducteur_id is null then perform private.notifier_admins('Jalon en retard', r.nom || ' (' || r.projet || ')', '/espace/chantiers/' || r.id); end if;
  end loop;
  for r in select f.id, f.numero, f.objet, p.client_id from public.factures f join public.projets p on p.id = f.projet_id
    where f.type = 'FACTURE' and f.statut = 'EN_ATTENTE' and f.date_echeance = current_date - 1 loop
    perform private.notifier_admins('Facture ' || r.numero || ' échue', r.objet, '/espace/factures/' || r.id);
    perform private.notifier(r.client_id, 'Facture ' || r.numero || ' échue', r.objet, '/espace/factures/' || r.id);
  end loop;
  for r in select type from public.machines where prochaine_maintenance = current_date + 7 loop
    perform private.notifier_admins('Entretien dans 7 jours', r.type, '/espace/machines');
  end loop;
  delete from private.tentatives where le < now() - interval '2 days';
  delete from public.notifications where lu and created_at < now() - interval '90 days';
end $$;
create extension if not exists pg_cron;
select cron.schedule('rappels-quotidiens', '0 6 * * *', 'select private.rappels_quotidiens()');

-- Seules les fonctions utiles aux règles d'accès sont exécutables par les visiteurs.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.moi(), private.mon_role(), private.est_admin(), private.est_equipe(), private.gere_projet(uuid),
  private.acces_projet(uuid), private.partage_projet(uuid), private.dossier_projet(text) to anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;
