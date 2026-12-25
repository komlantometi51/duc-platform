-- Personnel, affectations et tâches ---------------------------------------------------------------
create function private.maj_disponibilite(e uuid) returns void language sql security definer set search_path = '' as $$
  update public.employes x set disponibilite = case when exists (select 1 from public.affectations a where a.employe_id = e
      and current_date >= a.date_debut and (a.date_fin is null or a.date_fin >= current_date)) then 'EN_MISSION' else 'DISPONIBLE' end::public.disponibilite
  where x.id = e and x.disponibilite <> 'CONGE' $$;

create function private.preparer_affectation() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select nom, localisation into new.projet_nom, new.projet_lieu from public.projets where id = new.projet_id;
  return new;
end $$;
create trigger preparer before insert or update on public.affectations for each row execute function private.preparer_affectation();

-- Chaque nouvelle affectation est annoncée automatiquement au personnel (et à lui seul).
create function private.apres_affectation() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.employes;
begin
  if tg_op <> 'DELETE' then perform private.maj_disponibilite(new.employe_id); end if;
  if tg_op <> 'INSERT' then perform private.maj_disponibilite(old.employe_id); end if;
  if tg_op = 'INSERT' then
    select * into e from public.employes where id = new.employe_id;
    insert into public.annonces (type, audience, titre, contenu, projet_id, auteur_id) values ('AFFECTATION', 'PERSONNEL',
      left('Affectation : ' || e.prenom || ' ' || e.nom, 150),
      e.prenom || ' ' || e.nom || ' (' || e.specialite || ') rejoint le chantier « ' || new.projet_nom || ' » à partir du '
        || to_char(new.date_debut, 'DD/MM/YYYY') || '. Fonction : ' || new.fonction || '.', new.projet_id, auth.uid());
  end if;
  return null;
end $$;
create trigger annoncer after insert or update or delete on public.affectations for each row execute function private.apres_affectation();

create function private.preparer_tache() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- La personne chargée de la tâche ne change que son avancement.
  if tg_op = 'UPDATE' and auth.uid() is not null and pg_trigger_depth() = 1 and private.mon_role() = 'EMPLOYE' then
    if new.statut = 'ANNULEE' then raise exception 'Seul un responsable annule une tâche.' using errcode = '42501'; end if;
    if (to_jsonb(new) - 'statut') is distinct from (to_jsonb(old) - 'statut') then
      raise exception 'Vous pouvez seulement changer l''état de la tâche.' using errcode = '42501';
    end if;
    return new;
  end if;
  new.projet_nom := coalesce((select nom from public.projets where id = new.projet_id), '');
  if new.projet_id is not null then new.departement := 'BTP'; end if;
  return new;
end $$;
create trigger preparer before insert or update on public.taches for each row execute function private.preparer_tache();

create function private.renommer_chantier() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.affectations set projet_nom = new.nom where projet_id = new.id;
  update public.taches set projet_nom = new.nom where projet_id = new.id;
  return null;
end $$;
create trigger renommer after update of nom, localisation on public.projets for each row
  when (old.nom is distinct from new.nom or old.localisation is distinct from new.localisation) execute function private.renommer_chantier();

-- Statut du bien : une seule liste, tenue à jour par les baux et les ventes ---------------------------
create function private.maj_statut_bien(b uuid) returns void language sql security definer set search_path = '' as $$
  update public.biens x set statut = case
      when exists (select 1 from public.ventes v where v.bien_id = b and v.statut = 'CONCLUE') then 'VENDU'
      when exists (select 1 from public.baux l where l.bien_id = b and l.statut = 'ACTIF' and current_date >= l.date_debut
        and (l.date_fin is null or l.date_fin >= current_date)) then 'LOUE'
      when exists (select 1 from public.ventes v where v.bien_id = b and v.statut = 'EN_COURS')
        or exists (select 1 from public.baux l where l.bien_id = b and l.statut = 'ACTIF' and l.date_debut > current_date) then 'RESERVE'
      else 'DISPONIBLE' end::public.statut_bien
  where x.id = b $$;
create function private.apres_contrat_bien() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'DELETE' then perform private.maj_statut_bien(new.bien_id); end if;
  if tg_op <> 'INSERT' and (tg_op = 'DELETE' or old.bien_id <> new.bien_id) then perform private.maj_statut_bien(old.bien_id); end if;
  if tg_op <> 'DELETE' then
    if tg_table_name = 'baux' then
      update public.clients set types = array_append(types, 'LOCATAIRE') where id = new.locataire_id and not 'LOCATAIRE' = any(types);
    else
      update public.clients set types = array_append(types, 'ACHETEUR') where id = new.acheteur_id and not 'ACHETEUR' = any(types);
    end if;
  end if;
  return null;
end $$;
create trigger statut_bien after insert or update or delete on public.baux for each row execute function private.apres_contrat_bien();
create trigger statut_bien after insert or update or delete on public.ventes for each row execute function private.apres_contrat_bien();

create function private.completer_types_client() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'biens' then
    update public.clients set types = array_append(types, 'PROPRIETAIRE') where id = new.proprietaire_id and not 'PROPRIETAIRE' = any(types);
  else
    update public.clients set types = array_append(types, 'MAITRE_OUVRAGE') where id = new.client_id and not 'MAITRE_OUVRAGE' = any(types);
  end if;
  return null;
end $$;
create trigger types_client after insert or update of proprietaire_id on public.biens for each row execute function private.completer_types_client();
create trigger types_client after insert or update of client_id on public.projets for each row execute function private.completer_types_client();

create function private.proteger_client() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and pg_trigger_depth() = 1 and not private.est_admin() then
    if tg_op = 'INSERT' then new.profil_id := null; else new.profil_id := old.profil_id; end if;
  end if;
  return new;
end $$;
create trigger proteger before insert or update on public.clients for each row execute function private.proteger_client();
create trigger proteger before insert or update on public.employes for each row execute function private.proteger_client();

-- Transactions -----------------------------------------------------------------------------------------
create function private.preparer_paiement() returns trigger language plpgsql security definer set search_path = '' as $$
declare annee text; b public.baux; v public.ventes; f public.factures;
begin
  if tg_op = 'INSERT' then
    new.statut := 'VALIDE'; new.motif := null;
    annee := to_char(now(), 'YYYY');
    new.numero := 'REC-' || annee || '-' || lpad(private.suivant('REC' || annee)::text, 4, '0');
  else
    new.numero := old.numero; new.nature := old.nature; new.bail_id := old.bail_id; new.vente_id := old.vente_id; new.facture_id := old.facture_id;
    if old.nature <> 'AUTRE' then new.projet_id := old.projet_id; end if;
  end if;
  new.commission := 0;
  -- Le payeur est déduit du contrat : impossible d'attribuer un loyer à une autre personne.
  if new.nature = 'LOYER' then
    select * into b from public.baux where id = new.bail_id;
    new.client_id := b.locataire_id; new.periode := date_trunc('month', new.periode)::date; new.projet_id := null; new.vente_id := null; new.facture_id := null;
    new.commission := coalesce((select round(new.montant * c.pourcentage / 100) from public.contrats_gestion c
      where c.bien_id = b.bien_id and c.statut = 'ACTIF' and new.periode >= date_trunc('month', c.date_debut) and (c.date_fin is null or new.periode <= c.date_fin)
      order by c.date_debut desc limit 1), 0);
  elsif new.nature = 'ACHAT' then
    select * into v from public.ventes where id = new.vente_id;
    new.client_id := v.acheteur_id; new.projet_id := null; new.bail_id := null; new.facture_id := null;
  elsif new.nature = 'FACTURE' then
    select * into f from public.factures where id = new.facture_id for update;
    if f.type <> 'FACTURE' or f.statut not in ('EN_ATTENTE','PAYE') then raise exception 'Cette facture ne peut pas recevoir de paiement.' using errcode = '23514'; end if;
    if new.statut = 'VALIDE' and new.montant > (f.total_ttc - f.montant_paye + (case when tg_op = 'UPDATE' and old.statut = 'VALIDE' then old.montant else 0 end)) then
      raise exception 'Le montant dépasse le reste à payer de la facture.' using errcode = '23514';
    end if;
    new.projet_id := f.projet_id; new.bail_id := null; new.vente_id := null;
    new.client_id := (select client_id from public.projets where id = f.projet_id);
  elsif new.nature = 'ACOMPTE_CHANTIER' then
    new.client_id := (select client_id from public.projets where id = new.projet_id); new.bail_id := null; new.vente_id := null; new.facture_id := null;
  end if;
  return new;
end $$;
create trigger preparer before insert or update on public.paiements for each row execute function private.preparer_paiement();

create function private.solder_facture() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.facture_id is not null then
    update public.factures f set montant_paye = t.total, statut = case when t.total >= f.total_ttc then 'PAYE' else 'EN_ATTENTE' end::public.statut_facture
    from (select coalesce(sum(montant), 0) as total from public.paiements where facture_id = new.facture_id and statut = 'VALIDE') t
    where f.id = new.facture_id;
  end if;
  return null;
end $$;
create trigger solder after insert or update on public.paiements for each row execute function private.solder_facture();

create function private.historiser() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if to_jsonb(new) = to_jsonb(old) then return new; end if;
  if auth.uid() is not null then
    if old.statut = 'ANNULE' then raise exception 'Une transaction annulée ne se modifie plus.' using errcode = '23514'; end if;
    if char_length(trim(coalesce(new.motif, ''))) < 5 then raise exception 'Indiquez le motif de cette modification.' using errcode = '23514'; end if;
    new.created_at := old.created_at;
  end if;
  insert into public.historique_transactions (table_source, ligne_id, action, motif, avant, apres, acteur_id, acteur_nom)
  values (tg_table_name, old.id, case when new.statut = 'ANNULE' then 'Annulation' else 'Modification' end, coalesce(new.motif, 'Automatique'),
    to_jsonb(old), to_jsonb(new), auth.uid(), case when auth.uid() is null then 'Système' else private.nom_de(auth.uid()) end);
  return new;
end $$;
create trigger z_historiser before update on public.paiements for each row execute function private.historiser();
create trigger z_historiser before update on public.paies for each row execute function private.historiser();
create trigger z_historiser before update on public.depenses for each row execute function private.historiser();

create function private.maj_parametres() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger maj before update on public.parametres for each row execute function private.maj_parametres();
create trigger maj before update on public.solvabilites for each row execute function private.maj_parametres();

-- Notifications -----------------------------------------------------------------------------------------
create function private.notifier(u uuid, t text, c text, l text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (utilisateur_id, titre, corps, lien)
  select p.id, t, left(c, 200), l from public.profils p where p.id = u and p.actif and p.id is distinct from auth.uid() $$;
create function private.notifier_admins(t text, c text, l text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (utilisateur_id, titre, corps, lien)
  select p.id, t, left(c, 200), l from public.profils p where p.role = 'ADMIN' and p.actif and p.id is distinct from auth.uid() $$;

create function private.notifier_departement(d public.departement, t text, c text, l text) returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (utilisateur_id, titre, corps, lien)
  select p.id, t, left(c, 200), l from public.profils p where p.actif and p.id is distinct from auth.uid()
    and (p.role = 'ADMIN' or (p.role = 'CHEF_DEPARTEMENT' and p.departement = d)) $$;

create function private.avertir() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets; f public.factures; lien text;
begin
  if tg_table_name = 'contacts' then
    perform private.notifier_admins('Nouveau message du site', new.sujet, '/espace/demandes'); return null;
  elsif tg_table_name = 'demandes_immo' then
    perform private.notifier_departement('IMMOBILIER', 'Nouvelle demande immobilière', new.message, '/espace/demandes'); return null;
  elsif tg_table_name = 'annonces' then
    insert into public.notifications (utilisateur_id, titre, corps, lien)
    select u.id, new.titre, left(new.contenu, 200), '/espace/annonces' from public.profils u
    where u.actif and u.id is distinct from auth.uid()
      and (new.audience = 'TOUS' or (new.audience = 'CLIENTS' and u.role = 'CLIENT') or (new.audience = 'PERSONNEL' and u.role <> 'CLIENT'))
      and (new.projet_id is null or new.audience = 'PERSONNEL' or u.role = 'ADMIN'
        or exists (select 1 from public.projets x where x.id = new.projet_id and u.id in (private.profil_client(x.client_id), x.conducteur_id)));
    return null;
  elsif tg_table_name = 'reponses_devis' then
    select * into f from public.factures where id = new.facture_id;
    perform private.notifier_admins('Devis ' || f.numero || case new.reponse when 'ACCEPTE' then ' accepté' else ' refusé' end, coalesce(new.commentaire, f.objet), '/espace/factures/' || f.id);
    return null;
  elsif tg_table_name = 'taches' then
    if new.employe_id is not null and (tg_op = 'INSERT' or new.employe_id is distinct from old.employe_id) then
      perform private.notifier((select profil_id from public.employes where id = new.employe_id), 'Nouvelle tâche', new.titre, '/espace/taches');
    end if;
    if tg_op = 'UPDATE' and new.statut = 'TERMINEE' and old.statut <> 'TERMINEE' then
      if new.projet_id is not null then perform private.notifier((select conducteur_id from public.projets where id = new.projet_id), 'Tâche terminée', new.titre, '/espace/taches');
      else perform private.notifier_departement(new.departement, 'Tâche terminée', new.titre, '/espace/taches'); end if;
    end if;
    return null;
  elsif tg_table_name = 'paiements' then
    if tg_op = 'INSERT' then perform private.notifier(private.profil_client(new.client_id), 'Paiement reçu ' || new.numero, to_char(new.montant, 'FM999G999G999G999') || ' FCFA', '/espace/paiements');
    elsif new.statut <> old.statut then perform private.notifier(private.profil_client(new.client_id), 'Paiement annulé ' || new.numero, coalesce(new.motif, ''), '/espace/paiements'); end if;
    return null;
  elsif tg_table_name = 'messages' and to_jsonb(new)->>'interlocuteur_id' is not null then
    if new.auteur_id = new.interlocuteur_id then perform private.notifier_admins('Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?fil=' || new.interlocuteur_id);
    else perform private.notifier(new.interlocuteur_id, 'Nouveau message de la direction', new.contenu, '/espace/messages?fil=' || new.interlocuteur_id); end if;
    return null;
  elsif tg_table_name = 'documents' and to_jsonb(new)->>'client_id' is not null then
    if tg_op = 'INSERT' then
      if new.depose_par = private.profil_client(new.client_id) then perform private.notifier_departement('IMMOBILIER', 'Document à valider', new.nom, '/espace/documents');
      elsif new.visible_client then perform private.notifier(private.profil_client(new.client_id), 'Nouveau document', new.nom, '/espace/documents'); end if;
    elsif new.statut <> old.statut then
      perform private.notifier(new.depose_par, case new.statut when 'APPROUVE' then 'Document approuvé' when 'REJETE' then 'Document rejeté' else 'Document à revoir' end,
        new.nom || coalesce(' : ' || new.motif_rejet, ''), '/espace/documents');
    end if;
    return null;
  elsif tg_table_name = 'projets' then
    lien := '/espace/chantiers/' || new.id;
    if tg_op = 'INSERT' and new.statut = 'NOUVELLE_DEMANDE' then perform private.notifier_departement('BTP', 'Nouvelle demande de projet', new.nom, lien); end if;
    if new.conducteur_id is not null and (tg_op = 'INSERT' or new.conducteur_id is distinct from old.conducteur_id) then
      perform private.notifier(new.conducteur_id, 'Un chantier vous est confié', new.nom, lien);
    end if;
    if tg_op = 'UPDATE' and new.statut <> old.statut and new.client_id is not null then
      perform private.notifier(private.profil_client(new.client_id), 'Le statut de votre chantier a changé', new.nom, lien);
    end if;
    return null;
  end if;

  select * into p from public.projets where id = new.projet_id;
  lien := '/espace/chantiers/' || p.id;
  if tg_table_name = 'messages' then
    perform private.notifier(private.profil_client(p.client_id), 'Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?fil=' || p.id);
    if p.conducteur_id is not null then
      perform private.notifier(p.conducteur_id, 'Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?fil=' || p.id);
    end if;
    if p.conducteur_id is null then perform private.notifier_departement('BTP', 'Nouveau message de ' || new.auteur_nom, new.contenu, '/espace/messages?fil=' || p.id); end if;
  elsif tg_table_name = 'rapports' then
    perform private.notifier(private.profil_client(p.client_id), 'Nouveau rapport de chantier', p.nom, lien || '?onglet=rapports');
  elsif tg_table_name = 'documents' then
    if tg_op = 'INSERT' then
      if new.depose_par = private.profil_client(p.client_id) then
        perform private.notifier(p.conducteur_id, 'Document à valider', new.nom, lien || '?onglet=documents');
        if p.conducteur_id is null then perform private.notifier_departement('BTP', 'Document à valider', new.nom, lien || '?onglet=documents'); end if;
      elsif new.visible_client then perform private.notifier(private.profil_client(p.client_id), 'Nouveau document', new.nom, lien || '?onglet=documents'); end if;
    elsif new.statut <> old.statut then
      perform private.notifier(new.depose_par, case new.statut when 'APPROUVE' then 'Document approuvé' when 'REJETE' then 'Document rejeté' else 'Document à revoir' end,
        new.nom || coalesce(' : ' || new.motif_rejet, ''), lien || '?onglet=documents');
    end if;
  elsif tg_table_name = 'factures' then
    if tg_op = 'UPDATE' and old.statut = 'BROUILLON' and new.statut = 'EN_ATTENTE' then
      perform private.notifier(private.profil_client(p.client_id), case new.type when 'DEVIS' then 'Nouveau devis ' else 'Nouvelle facture ' end || new.numero, new.objet, '/espace/factures/' || new.id);
    end if;
  end if;
  return null;
end $$;
create trigger avertir after insert on public.contacts for each row execute function private.avertir();
create trigger avertir after insert on public.demandes_immo for each row execute function private.avertir();
create trigger avertir after insert on public.annonces for each row execute function private.avertir();
create trigger avertir after insert on public.reponses_devis for each row execute function private.avertir();
create trigger avertir after insert or update on public.projets for each row execute function private.avertir();
create trigger avertir after insert or update on public.taches for each row execute function private.avertir();
create trigger avertir after insert or update on public.paiements for each row execute function private.avertir();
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
    tg_argv[0], coalesce(l->>'id', l->>'client_id', l->>'facture_id'),
    left(coalesce(l->>'numero', l->>'reference', l->>'titre', l->>'libelle', l->>'objet', l->>'email', l->>'type', '') ||
      case when l ? 'nom' then ' ' || (l->>'nom') else '' end, 200), modifies);
  return null;
end $$;
do $$ declare t text[]; begin
  foreach t slice 1 in array array[
    ['profils','Compte'],['invitations','Invitation'],['parametres','Paramètres'],['realisations','Réalisation'],['biens','Bien'],
    ['clients','Client'],['solvabilites','Fiche de solvabilité'],['ventes','Vente'],['taches','Tâche'],['paiements','Paiement'],['paies','Paie'],['contrats_gestion','Contrat de gestion'],['baux','Bail'],['projets','Chantier'],['jalons','Jalon'],
    ['depenses','Dépense'],['materiaux','Matériau'],['stock','Stock'],['rapports','Rapport'],['documents','Document'],['machines','Machine'],
    ['employes','Employé'],['affectations','Affectation'],['factures','Devis ou facture'],['reponses_devis','Réponse à un devis'],['annonces','Annonce']] loop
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
    if r.conducteur_id is null then perform private.notifier_departement('BTP', 'Jalon en retard', r.nom || ' (' || r.projet || ')', '/espace/chantiers/' || r.id); end if;
  end loop;
  for r in select f.id, f.numero, f.objet, p.client_id from public.factures f join public.projets p on p.id = f.projet_id
    where f.type = 'FACTURE' and f.statut = 'EN_ATTENTE' and f.date_echeance = current_date - 1 loop
    perform private.notifier_admins('Facture ' || r.numero || ' échue', r.objet, '/espace/factures/' || r.id);
    perform private.notifier(private.profil_client(r.client_id), 'Facture ' || r.numero || ' échue', r.objet, '/espace/factures/' || r.id);
  end loop;
  for r in select type from public.machines where prochaine_maintenance = current_date + 7 loop
    perform private.notifier_departement('BTP', 'Entretien dans 7 jours', r.type, '/espace/moyens');
  end loop;
  for r in select distinct b.id, b.titre, x.quoi from public.biens b join (
      select bien_id, 'Contrat de gestion' as quoi from public.contrats_gestion where statut = 'ACTIF' and date_fin = current_date + 30
      union all select bien_id, 'Bail' from public.baux where statut = 'ACTIF' and date_fin = current_date + 30) x on x.bien_id = b.id loop
    perform private.notifier_departement('IMMOBILIER', r.quoi || ' : fin dans 30 jours', r.titre, '/espace/contrats');
  end loop;
  -- Les statuts qui dépendent de la date du jour sont remis à jour chaque matin.
  perform private.maj_statut_bien(id) from public.biens where statut <> 'VENDU';
  perform private.maj_disponibilite(id) from public.employes;
  delete from private.tentatives where le < now() - interval '2 days';
  delete from public.notifications where lu and created_at < now() - interval '90 days';
end $$;
create extension if not exists pg_cron;
select cron.schedule('rappels-quotidiens', '0 6 * * *', 'select private.rappels_quotidiens()');

alter table public.reponses_devis alter client_id set default private.mon_client();

-- Seules les fonctions utiles aux règles d'accès sont exécutables par les visiteurs.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.moi(), private.mon_role(), private.est_admin(), private.gere_btp(), private.gere_immo(),
  private.est_personnel(), private.encadre_btp(), private.mon_client(), private.mon_employe(), private.gere_projet(uuid), private.acces_projet(uuid),
  private.partage_projet(uuid), private.client_de_mes_chantiers(uuid), private.possede_bien(uuid), private.lie_au_bien(uuid), private.gere_dossier(uuid),
  private.acces_dossier(uuid), private.dossier_fichier(text) to anon, authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;
