-- Corrections de l'audit du 26 décembre 2026 (voir AUDIT-SECURITE.md).
-- 1) Le chemin d'un fichier ne peut plus sortir de son dossier (C1).
-- 2) Un fichier déjà contrôlé ne s'efface plus (E1).
-- 3) L'accès « équipe » d'un chantier demande d'être membre du personnel (E2).

-- 1. Chemin de fichier : un seul dossier (un identifiant), un nom simple, une extension connue.
-- Interdit « .. », les barres obliques en trop, les caractères d'adresse (%, ?, &, :).
create function private.chemin_valide(chemin text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(lower(chemin) ~
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[a-z0-9][a-z0-9._-]{0,120}\.(pdf|jpg|jpeg|png|webp|docx|xlsx)$'
    and chemin not like '%..%', false) $$;
revoke execute on function private.chemin_valide(text) from public, anon;
grant execute on function private.chemin_valide(text) to authenticated, service_role;

alter policy deposer on public.documents with check (private.acces_dossier(coalesce(projet_id, client_id, bien_id))
  and private.chemin_valide(chemin) and private.dossier_fichier(chemin) = coalesce(projet_id, client_id, bien_id));
alter policy deposer on public.pieces_jointes with check (private.acces_conversation(conversation_id)
  and private.chemin_valide(chemin) and private.dossier_fichier(chemin) = conversation_id);

-- Le même contrôle à l'entrée du stockage. La vitrine garde ses dossiers par nom (« biens/… »).
drop policy duc_deposer on storage.objects;
create policy duc_deposer on storage.objects for insert to authenticated with check (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.chemin_valide(name)
    and (private.gere_projet(private.dossier_fichier(name)) or private.redige_rapport(private.dossier_fichier(name))))
  or (bucket_id = 'documents' and private.chemin_valide(name) and private.acces_dossier(private.dossier_fichier(name))));
alter policy messages_deposer on storage.objects
  with check (bucket_id = 'messages' and private.chemin_valide(name) and private.acces_conversation(private.dossier_fichier(name)));

-- 2. Un fichier déjà contrôlé ne s'efface plus du stockage : impossible de le remplacer après coup.
drop policy duc_supprimer on storage.objects;
create policy duc_supprimer on storage.objects for delete to authenticated using (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_fichier(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name
    and (private.gere_dossier(d.dossier) or (d.depose_par = (select auth.uid()) and d.statut = 'EN_ATTENTE' and not d.verifie)))));
alter policy messages_supprimer on storage.objects using (bucket_id = 'messages'
  and exists (select 1 from public.pieces_jointes p where p.chemin = objects.name
    and ((p.depose_par = (select auth.uid()) and not p.verifie) or private.modere_conversation(p.conversation_id))));
-- Les fiches, elles, se suppriment comme avant (le fichier contrôlé, lui, reste) : la secrétaire
-- garde la main sur ses propres dépôts, et un responsable sur ceux de son dossier.

-- 3. Une affectation ne donne plus rien à qui n'est plus du personnel (ancien employé devenu client).
create or replace function private.projets_affectes() returns uuid[] language sql stable security definer set search_path = '' as $$
  select case when private.est_personnel() then coalesce(array(select distinct a.projet_id from public.affectations a
    where a.employe_id = (select private.mon_employe()) and (a.date_fin is null or a.date_fin >= current_date)), '{}') else '{}' end $$;
