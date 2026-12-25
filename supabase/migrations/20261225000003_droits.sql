-- Droits : tout est fermé, puis ouvert table par table.
revoke all on all tables in schema public from anon, authenticated;
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

grant select on public.parametres, public.realisations, public.biens to anon;
grant insert on public.contacts to anon;
grant select on all tables in schema public to authenticated;
grant insert, delete on public.realisations, public.biens, public.proprietaires, public.contrats_gestion, public.baux, public.projets, public.jalons,
  public.depenses, public.materiaux, public.stock, public.rapports, public.documents, public.machines, public.personnel, public.affectations,
  public.factures, public.lignes_facture, public.messages, public.annonces, public.invitations to authenticated;
grant insert on public.contacts, public.demandes_immo, public.reponses_devis, public.lectures to authenticated;
grant delete on public.contacts, public.demandes_immo, public.notifications to authenticated;
grant update on public.parametres, public.realisations, public.biens, public.proprietaires, public.contrats_gestion, public.baux, public.projets,
  public.jalons, public.depenses, public.materiaux, public.stock, public.rapports, public.documents, public.machines, public.personnel,
  public.affectations, public.factures, public.lignes_facture, public.lectures, public.contacts, public.demandes_immo to authenticated;
grant update (prenom, nom, telephone, role, actif) on public.profils to authenticated;
grant update (lu) on public.notifications to authenticated;

-- Comptes
create policy lire on public.profils for select to authenticated using (id = (select auth.uid()) or (select private.est_admin()) or private.partage_projet(id));
create policy modifier on public.profils for update to authenticated
  using (id = (select private.moi()) or (select private.est_admin())) with check (id = (select private.moi()) or (select private.est_admin()));
create policy lire on public.invitations for select to authenticated using ((select private.est_admin()));
create policy creer on public.invitations for insert to authenticated with check ((select private.est_admin()));
create policy supprimer on public.invitations for delete to authenticated using ((select private.est_admin()));

-- Public
create policy lire on public.parametres for select to anon, authenticated using (true);
create policy modifier on public.parametres for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy lire on public.realisations for select to anon, authenticated using (publie or (select private.est_admin()));
create policy lire on public.biens for select to anon, authenticated using (publie or (select private.est_admin())
  or exists (select 1 from public.baux b where b.bien_id = biens.id and b.locataire_id = (select private.moi())));
grant select on public.baux to anon; -- nécessaire à la règle ci-dessus ; aucune ligne ne lui est visible
create policy envoyer on public.contacts for insert to anon, authenticated with check (statut = 'NOUVELLE');
create policy lire on public.contacts for select to authenticated using ((select private.est_admin()));
create policy modifier on public.contacts for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy supprimer on public.contacts for delete to authenticated using ((select private.est_admin()));

-- Tables gérées par l'administrateur seul (écriture)
do $$ declare t text; begin
  foreach t in array array['realisations','biens','proprietaires','contrats_gestion','baux','stock','machines','personnel','affectations','factures','lignes_facture'] loop
    execute format('create policy creer on public.%I for insert to authenticated with check ((select private.est_admin()))', t);
    execute format('create policy modifier on public.%I for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()))', t);
    execute format('create policy supprimer on public.%I for delete to authenticated using ((select private.est_admin()))', t);
  end loop;
  foreach t in array array['proprietaires','contrats_gestion'] loop
    execute format('create policy lire on public.%I for select to authenticated using ((select private.est_admin()))', t);
  end loop;
  foreach t in array array['stock','machines','personnel'] loop
    execute format('create policy lire on public.%I for select to authenticated using ((select private.est_equipe()))', t);
  end loop;
  -- Tables gérées par le responsable du chantier
  foreach t in array array['jalons','depenses','materiaux','rapports'] loop
    execute format('create policy lire on public.%I for select to authenticated using (private.acces_projet(projet_id))', t);
    execute format('create policy creer on public.%I for insert to authenticated with check (private.gere_projet(projet_id))', t);
    execute format('create policy modifier on public.%I for update to authenticated using (private.gere_projet(projet_id)) with check (private.gere_projet(projet_id))', t);
    execute format('create policy supprimer on public.%I for delete to authenticated using (private.gere_projet(projet_id))', t);
  end loop;
end $$;
create policy lire on public.affectations for select to authenticated using (private.gere_projet(projet_id));
create policy lire on public.baux for select to anon, authenticated using (locataire_id = (select private.moi()) or (select private.est_admin()));

-- Demandes immobilières
create policy lire on public.demandes_immo for select to authenticated using (utilisateur_id = (select private.moi()) or (select private.est_admin()));
create policy envoyer on public.demandes_immo for insert to authenticated with check (utilisateur_id = (select private.moi()) and statut = 'NOUVELLE'
  and exists (select 1 from public.biens b where b.id = bien_id and b.publie));
create policy modifier on public.demandes_immo for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy supprimer on public.demandes_immo for delete to authenticated using ((select private.est_admin()));

-- Chantiers
create policy lire on public.projets for select to authenticated using ((select private.est_admin())
  or client_id = (select private.moi()) or (conducteur_id = (select private.moi()) and (select private.mon_role()) = 'CONDUCTEUR'));
create policy creer on public.projets for insert to authenticated with check ((select private.est_admin())
  or (client_id = (select private.moi()) and statut = 'NOUVELLE_DEMANDE' and conducteur_id is null and avancement = 0 and avancement_auto));
create policy modifier on public.projets for update to authenticated using (private.gere_projet(id)) with check (private.gere_projet(id));
create policy supprimer on public.projets for delete to authenticated using ((select private.est_admin()));

-- Documents
create policy lire on public.documents for select to authenticated using (private.gere_projet(projet_id)
  or (private.acces_projet(projet_id) and (visible_client or depose_par = (select auth.uid()))));
create policy deposer on public.documents for insert to authenticated with check (private.acces_projet(projet_id) and private.dossier_projet(chemin) = projet_id);
create policy modifier on public.documents for update to authenticated using (private.gere_projet(projet_id)) with check (private.gere_projet(projet_id));
create policy supprimer on public.documents for delete to authenticated using (private.gere_projet(projet_id)
  or (depose_par = (select private.moi()) and statut = 'EN_ATTENTE'));

-- Devis et factures
create policy lire on public.factures for select to authenticated using ((select private.est_admin()) or (statut <> 'BROUILLON' and private.acces_projet(projet_id)));
create policy lire on public.lignes_facture for select to authenticated using (exists (select 1 from public.factures f where f.id = facture_id));
create policy lire on public.reponses_devis for select to authenticated using (exists (select 1 from public.factures f where f.id = facture_id));
create policy repondre on public.reponses_devis for insert to authenticated with check (client_id = (select private.moi())
  and exists (select 1 from public.factures f join public.projets p on p.id = f.projet_id where f.id = facture_id and p.client_id = (select auth.uid())));

-- Échanges
create policy lire on public.messages for select to authenticated using (private.acces_projet(projet_id));
create policy ecrire on public.messages for insert to authenticated with check (private.acces_projet(projet_id));
create policy supprimer on public.messages for delete to authenticated using (auteur_id = (select private.moi()) or (select private.est_admin()));
create policy lire on public.lectures for select to authenticated using (utilisateur_id = (select private.moi()));
create policy creer on public.lectures for insert to authenticated with check (utilisateur_id = (select private.moi()) and private.acces_projet(projet_id));
create policy modifier on public.lectures for update to authenticated using (utilisateur_id = (select private.moi())) with check (utilisateur_id = (select private.moi()));
create policy lire on public.annonces for select to authenticated using ((select private.est_admin()) or auteur_id = (select private.moi()) or (
  (projet_id is null or private.acces_projet(projet_id)) and (select private.moi()) is not null
  and (audience = 'TOUS' or (audience = 'CLIENTS' and (select private.mon_role()) = 'CLIENT') or (audience = 'EQUIPE' and (select private.mon_role()) = 'CONDUCTEUR'))));
create policy publier on public.annonces for insert to authenticated with check ((select private.est_admin()) or (projet_id is not null and private.gere_projet(projet_id)));
create policy supprimer on public.annonces for delete to authenticated using ((select private.est_admin())
  or (auteur_id = (select private.moi()) and projet_id is not null and private.gere_projet(projet_id)));
create policy lire on public.notifications for select to authenticated using (utilisateur_id = (select private.moi()));
create policy modifier on public.notifications for update to authenticated using (utilisateur_id = (select private.moi())) with check (utilisateur_id = (select private.moi()));
create policy supprimer on public.notifications for delete to authenticated using (utilisateur_id = (select private.moi()));
create policy lire on public.journal for select to authenticated using ((select private.est_admin()));

-- Temps réel
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
alter publication supabase_realtime add table public.messages, public.notifications;

-- Stockage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('vitrine', 'vitrine', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('photos-chantier', 'photos-chantier', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('documents', 'documents', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy duc_lire on storage.objects for select to authenticated using (
  (bucket_id = 'vitrine' and (select private.est_admin()))
  or (bucket_id = 'photos-chantier' and private.acces_projet(private.dossier_projet(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name and (d.verifie or d.depose_par = (select auth.uid())))));
create policy duc_deposer on storage.objects for insert to authenticated with check (
  (bucket_id = 'vitrine' and (select private.est_admin()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_projet(name)))
  or (bucket_id = 'documents' and private.acces_projet(private.dossier_projet(name))));
create policy duc_supprimer on storage.objects for delete to authenticated using (
  (bucket_id = 'vitrine' and (select private.est_admin()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_projet(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name
    and (private.gere_projet(d.projet_id) or (d.depose_par = (select auth.uid()) and d.statut = 'EN_ATTENTE')))));
