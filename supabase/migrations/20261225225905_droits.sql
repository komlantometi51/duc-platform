-- Droits : tout est fermé, puis ouvert table par table.
revoke all on all tables in schema public from anon, authenticated;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.parametres, public.realisations to anon;
-- Un visiteur ne reçoit jamais l'identifiant du propriétaire.
grant select (id, titre, type, mode, statut, adresse, ville, zone, latitude, longitude, loyer_mensuel, prix_vente, superficie, chambres, description, photos, publie, created_at)
  on public.biens to anon;
grant insert on public.contacts to anon;

grant select on all tables in schema public to authenticated;
grant insert on public.invitations, public.clients, public.solvabilites, public.realisations, public.contacts, public.biens, public.demandes_immo,
  public.contrats_gestion, public.baux, public.ventes, public.projets, public.jalons, public.depenses, public.materiaux, public.stock, public.rapports,
  public.documents, public.machines, public.employes, public.affectations, public.taches, public.factures, public.lignes_facture, public.reponses_devis,
  public.paiements, public.paies, public.messages, public.lectures, public.annonces to authenticated;
-- Ni paiement, ni paie, ni dépense, ni historique, ni journal ne se supprime.
grant delete on public.invitations, public.clients, public.realisations, public.contacts, public.biens, public.demandes_immo, public.contrats_gestion,
  public.baux, public.ventes, public.projets, public.jalons, public.materiaux, public.stock, public.rapports, public.documents, public.machines,
  public.employes, public.affectations, public.taches, public.factures, public.lignes_facture, public.messages, public.annonces, public.notifications to authenticated;
grant update on public.parametres, public.clients, public.solvabilites, public.realisations, public.contacts, public.biens, public.demandes_immo,
  public.contrats_gestion, public.baux, public.ventes, public.projets, public.jalons, public.depenses, public.materiaux, public.stock, public.rapports,
  public.documents, public.machines, public.employes, public.affectations, public.taches, public.factures, public.lignes_facture, public.paiements,
  public.paies, public.lectures to authenticated;
grant update (prenom, nom, telephone, role, departement, actif) on public.profils to authenticated;
grant update (lu) on public.notifications to authenticated;

-- Comptes et registres
create policy lire on public.profils for select to authenticated using (id = (select auth.uid()) or (select private.est_admin())
  or ((select private.gere_btp()) and role = 'CHEF_CHANTIER') or private.partage_projet(id));
create policy modifier on public.profils for update to authenticated
  using (id = (select private.moi()) or (select private.est_admin())) with check (id = (select private.moi()) or (select private.est_admin()));
create policy lire on public.clients for select to authenticated using (profil_id = (select private.moi()) or (select private.gere_immo())
  or ((select private.gere_btp()) and (types = '{}' or 'MAITRE_OUVRAGE' = any(types))) or private.client_de_mes_chantiers(id));
create policy creer on public.clients for insert to authenticated with check ((select private.gere_immo()) or ((select private.gere_btp()) and types = array['MAITRE_OUVRAGE']::public.type_client[]));
create policy modifier on public.clients for update to authenticated
  using ((select private.gere_immo()) or ((select private.gere_btp()) and 'MAITRE_OUVRAGE' = any(types)))
  with check ((select private.gere_immo()) or ((select private.gere_btp()) and 'MAITRE_OUVRAGE' = any(types)));
create policy supprimer on public.clients for delete to authenticated using ((select private.est_admin()));

-- Public
create policy lire on public.parametres for select to anon, authenticated using (true);
create policy modifier on public.parametres for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy lire on public.realisations for select to anon, authenticated using (publie or (select private.est_admin()));
create policy lire_public on public.biens for select to anon using (publie);
create policy lire on public.biens for select to authenticated using (publie or (select private.gere_immo()) or private.lie_au_bien(id));
create policy envoyer on public.contacts for insert to anon, authenticated with check (statut = 'NOUVELLE');

do $$ declare t text; begin
  -- Réservé à l'administrateur
  foreach t in array array['invitations','paies','factures','lignes_facture','realisations'] loop
    execute format('create policy creer on public.%I for insert to authenticated with check ((select private.est_admin()))', t);
  end loop;
  foreach t in array array['contacts','paies','factures','lignes_facture','realisations'] loop
    execute format('create policy modifier on public.%I for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()))', t);
  end loop;
  foreach t in array array['invitations','contacts','factures','lignes_facture','realisations'] loop
    execute format('create policy supprimer on public.%I for delete to authenticated using ((select private.est_admin()))', t);
  end loop;
  foreach t in array array['invitations','contacts','journal'] loop
    execute format('create policy lire on public.%I for select to authenticated using ((select private.est_admin()))', t);
  end loop;
  -- Agence immobilière : administrateur et chef du département immobilier
  foreach t in array array['biens','contrats_gestion','baux','ventes','solvabilites'] loop
    execute format('create policy creer on public.%I for insert to authenticated with check ((select private.gere_immo()))', t);
    execute format('create policy modifier on public.%I for update to authenticated using ((select private.gere_immo())) with check ((select private.gere_immo()))', t);
    if t <> 'solvabilites' then execute format('create policy supprimer on public.%I for delete to authenticated using ((select private.gere_immo()))', t); end if;
  end loop;
  -- Moyens du BTP : administrateur et chef du département BTP
  foreach t in array array['stock','machines','employes','affectations'] loop
    execute format('create policy creer on public.%I for insert to authenticated with check ((select private.gere_btp()))', t);
    execute format('create policy modifier on public.%I for update to authenticated using ((select private.gere_btp())) with check ((select private.gere_btp()))', t);
    execute format('create policy supprimer on public.%I for delete to authenticated using ((select private.gere_btp()))', t);
  end loop;
  foreach t in array array['stock','machines'] loop
    execute format('create policy lire on public.%I for select to authenticated using ((select private.encadre_btp()))', t);
  end loop;
  -- Contenu d'un chantier : son responsable
  foreach t in array array['jalons','depenses','materiaux','rapports'] loop
    execute format('create policy lire on public.%I for select to authenticated using (private.acces_projet(projet_id))', t);
    execute format('create policy creer on public.%I for insert to authenticated with check (private.gere_projet(projet_id))', t);
    execute format('create policy modifier on public.%I for update to authenticated using (private.gere_projet(projet_id)) with check (private.gere_projet(projet_id))', t);
    if t <> 'depenses' then execute format('create policy supprimer on public.%I for delete to authenticated using (private.gere_projet(projet_id))', t); end if;
  end loop;
end $$;

create policy lire on public.solvabilites for select to authenticated using ((select private.gere_immo()));
create policy lire on public.employes for select to authenticated using (profil_id = (select private.moi()) or (select private.encadre_btp()));
create policy lire on public.affectations for select to authenticated using (employe_id = (select private.mon_employe()) or private.gere_projet(projet_id));
create policy lire on public.contrats_gestion for select to authenticated using ((select private.gere_immo()) or private.possede_bien(bien_id));
create policy lire on public.baux for select to authenticated using (locataire_id = (select private.mon_client()) or (select private.gere_immo()) or private.possede_bien(bien_id));
create policy lire on public.ventes for select to authenticated using (acheteur_id = (select private.mon_client()) or (select private.gere_immo()) or private.possede_bien(bien_id));

create policy lire on public.demandes_immo for select to authenticated using (utilisateur_id = (select private.moi()) or (select private.gere_immo()));
create policy envoyer on public.demandes_immo for insert to authenticated with check (utilisateur_id = (select private.moi()) and statut = 'NOUVELLE'
  and exists (select 1 from public.biens b where b.id = bien_id and b.publie));
create policy modifier on public.demandes_immo for update to authenticated using ((select private.gere_immo())) with check ((select private.gere_immo()));
create policy supprimer on public.demandes_immo for delete to authenticated using ((select private.gere_immo()));

-- Chantiers
create policy lire on public.projets for select to authenticated using ((select private.gere_btp())
  or client_id = (select private.mon_client()) or (conducteur_id = (select private.moi()) and (select private.mon_role()) = 'CHEF_CHANTIER'));
create policy creer on public.projets for insert to authenticated with check ((select private.gere_btp())
  or (client_id = (select private.mon_client()) and statut = 'NOUVELLE_DEMANDE' and conducteur_id is null and avancement = 0 and avancement_auto));
create policy modifier on public.projets for update to authenticated using (private.gere_projet(id)) with check (private.gere_projet(id));
create policy supprimer on public.projets for delete to authenticated using ((select private.est_admin()));

-- Tâches
create policy lire on public.taches for select to authenticated using (employe_id = (select private.mon_employe())
  or (departement = 'BTP' and (select private.gere_btp())) or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and private.gere_projet(projet_id)));
create policy creer on public.taches for insert to authenticated with check ((departement = 'BTP' and (select private.gere_btp()))
  or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and private.gere_projet(projet_id)));
create policy modifier on public.taches for update to authenticated
  using (employe_id = (select private.mon_employe()) or (departement = 'BTP' and (select private.gere_btp()))
    or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and private.gere_projet(projet_id)))
  with check (employe_id = (select private.mon_employe()) or (departement = 'BTP' and (select private.gere_btp()))
    or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and private.gere_projet(projet_id)));
create policy supprimer on public.taches for delete to authenticated using ((departement = 'BTP' and (select private.gere_btp()))
  or (departement = 'IMMOBILIER' and (select private.gere_immo())) or (projet_id is not null and private.gere_projet(projet_id)));

-- Documents
create policy lire on public.documents for select to authenticated using (private.gere_dossier(dossier)
  or (private.acces_dossier(dossier) and (visible_client or depose_par = (select auth.uid()))));
create policy deposer on public.documents for insert to authenticated with check (private.acces_dossier(coalesce(projet_id, client_id)) and private.dossier_fichier(chemin) = coalesce(projet_id, client_id));
create policy modifier on public.documents for update to authenticated using (private.gere_dossier(dossier)) with check (private.gere_dossier(coalesce(projet_id, client_id)));
create policy supprimer on public.documents for delete to authenticated using (private.gere_dossier(dossier)
  or (depose_par = (select private.moi()) and statut = 'EN_ATTENTE'));

-- Devis, factures, paiements, paies
create policy lire on public.factures for select to authenticated using ((select private.est_admin()) or (statut <> 'BROUILLON' and private.acces_projet(projet_id)));
create policy lire on public.lignes_facture for select to authenticated using (exists (select 1 from public.factures f where f.id = facture_id));
create policy lire on public.reponses_devis for select to authenticated using (exists (select 1 from public.factures f where f.id = facture_id));
create policy repondre on public.reponses_devis for insert to authenticated with check (client_id = (select private.mon_client())
  and exists (select 1 from public.factures f join public.projets p on p.id = f.projet_id where f.id = facture_id and p.client_id = (select private.mon_client())));
create policy lire on public.paiements for select to authenticated using ((select private.est_admin()) or client_id = (select private.mon_client())
  or (nature in ('LOYER','ACHAT','COMMISSION') and (select private.gere_immo()))
  or (bail_id is not null and exists (select 1 from public.baux b where b.id = bail_id and private.possede_bien(b.bien_id))));
create policy creer on public.paiements for insert to authenticated with check ((select private.est_admin()) or (nature in ('LOYER','ACHAT','COMMISSION') and (select private.gere_immo())));
create policy modifier on public.paiements for update to authenticated using ((select private.est_admin()) or (nature in ('LOYER','ACHAT','COMMISSION') and (select private.gere_immo())))
  with check ((select private.est_admin()) or (nature in ('LOYER','ACHAT','COMMISSION') and (select private.gere_immo())));
create policy lire on public.paies for select to authenticated using ((select private.est_admin()) or employe_id = (select private.mon_employe()));
create policy lire on public.historique_transactions for select to authenticated using ((select private.est_admin())
  or (table_source = 'paiements' and (select private.gere_immo()) and exists (select 1 from public.paiements p where p.id = ligne_id))
  or (table_source = 'depenses' and (select private.encadre_btp()) and exists (select 1 from public.depenses d where d.id = ligne_id)));

-- Messagerie : fil de chantier, ou fil privé entre la direction et un chef ou un client
create policy lire on public.messages for select to authenticated using (interlocuteur_id = (select private.moi())
  or (interlocuteur_id is not null and (select private.est_admin())) or (projet_id is not null and private.acces_projet(projet_id)));
create policy ecrire on public.messages for insert to authenticated with check ((projet_id is not null and private.acces_projet(projet_id))
  or (interlocuteur_id is not null and (select private.est_admin()))
  or (interlocuteur_id = (select private.moi()) and (select private.mon_role()) in ('CHEF_DEPARTEMENT','CHEF_CHANTIER','CLIENT')));
create policy supprimer on public.messages for delete to authenticated using (auteur_id = (select private.moi()) or (select private.est_admin()));
create policy lire on public.lectures for select to authenticated using (utilisateur_id = (select private.moi()));
create policy creer on public.lectures for insert to authenticated with check (utilisateur_id = (select private.moi()));
create policy modifier on public.lectures for update to authenticated using (utilisateur_id = (select private.moi())) with check (utilisateur_id = (select private.moi()));

-- Annonces : celles du personnel (dont les affectations) ne sont jamais visibles par un client
create policy lire on public.annonces for select to authenticated using ((select private.est_admin())
  or (audience = 'PERSONNEL' and (select private.est_personnel()))
  or (audience = 'TOUS' and (select private.moi()) is not null and (projet_id is null or private.acces_projet(projet_id)))
  or (audience = 'CLIENTS' and (select private.moi()) is not null and (projet_id is null or private.acces_projet(projet_id))));
create policy publier on public.annonces for insert to authenticated with check (type = 'GENERALE' and ((select private.est_admin())
  or ((select private.mon_role()) = 'CHEF_DEPARTEMENT' and audience = 'PERSONNEL') or (projet_id is not null and private.gere_projet(projet_id))));
create policy supprimer on public.annonces for delete to authenticated using ((select private.est_admin()) or (auteur_id = (select private.moi()) and type = 'GENERALE' and (select private.est_personnel())));

create policy lire on public.notifications for select to authenticated using (utilisateur_id = (select private.moi()));
create policy modifier on public.notifications for update to authenticated using (utilisateur_id = (select private.moi())) with check (utilisateur_id = (select private.moi()));
create policy supprimer on public.notifications for delete to authenticated using (utilisateur_id = (select private.moi()));

-- Chiffres de l'agence. La fonction s'exécute avec les droits de la personne connectée.
-- Un bail actif et un contrat valide au plus par bien (contraintes d'exclusion) : aucun double compte.
create function public.indicateurs_immobilier() returns json language sql stable security invoker set search_path = '' as $$
  with actifs as (select b.bien_id, b.loyer_mensuel from public.baux b where b.statut = 'ACTIF' and current_date >= b.date_debut and (b.date_fin is null or b.date_fin >= current_date)),
       valides as (select c.bien_id, c.pourcentage from public.contrats_gestion c where c.statut = 'ACTIF' and current_date >= c.date_debut and (c.date_fin is null or c.date_fin >= current_date))
  select json_build_object(
    'baux_actifs', (select count(*) from actifs),
    'loyers_mensuels', (select coalesce(sum(loyer_mensuel), 0) from actifs),
    'contrats_valides', (select count(*) from valides),
    'commission_mensuelle', (select coalesce(round(sum(a.loyer_mensuel * v.pourcentage / 100)), 0) from actifs a join valides v using (bien_id)),
    'biens_a_louer', (select count(*) from public.biens where statut = 'DISPONIBLE' and mode = 'LOCATION'),
    'biens_a_vendre', (select count(*) from public.biens where statut = 'DISPONIBLE' and mode = 'VENTE'),
    'biens_total', (select count(*) from public.biens)) $$;
revoke execute on function public.indicateurs_immobilier() from public, anon;
grant execute on function public.indicateurs_immobilier() to authenticated, service_role;

-- Temps réel
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
alter publication supabase_realtime add table public.messages, public.notifications, public.annonces;

-- Stockage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('vitrine', 'vitrine', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('photos-chantier', 'photos-chantier', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('documents', 'documents', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy duc_lire on storage.objects for select to authenticated using (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.acces_projet(private.dossier_fichier(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name and (d.verifie or d.depose_par = (select auth.uid())))));
create policy duc_deposer on storage.objects for insert to authenticated with check (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_fichier(name)))
  or (bucket_id = 'documents' and private.acces_dossier(private.dossier_fichier(name))));
create policy duc_supprimer on storage.objects for delete to authenticated using (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_fichier(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name
    and (private.gere_dossier(d.dossier) or (d.depose_par = (select auth.uid()) and d.statut = 'EN_ATTENTE')))));
