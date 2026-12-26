-- Visites virtuelles : modèles 3D et photos à 360° associés à un bien, un chantier ou une réalisation.
create type public.genre_visite as enum ('MODELE_3D','PHOTOS_360');
create table public.visites (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (char_length(titre) between 2 and 150),
  genre public.genre_visite not null,
  bien_id uuid references public.biens(id) on delete cascade,
  projet_id uuid references public.projets(id) on delete cascade,
  realisation_id uuid references public.realisations(id) on delete cascade,
  -- Liste ordonnée : [{"chemin": "<visite>/<fichier>", "titre": "Salon"}]
  scenes jsonb not null default '[]' check (jsonb_typeof(scenes) = 'array' and jsonb_array_length(scenes) between 1 and 12),
  -- Tant que cette case n'est pas cochée, la visite porte la mention « Modèle de démonstration ».
  reel boolean not null default false,
  publie boolean not null default false,
  created_at timestamptz not null default now(),
  check (num_nonnulls(bien_id, projet_id, realisation_id) = 1),
  check (genre <> 'MODELE_3D' or jsonb_array_length(scenes) = 1)
);
create index on public.visites (bien_id);
create index on public.visites (projet_id);
create index on public.visites (realisation_id);
alter table public.visites enable row level security;
revoke all on public.visites from anon, authenticated;
grant select on public.visites to anon;
grant select, insert, update, delete on public.visites to authenticated, service_role;
create policy lire_public on public.visites for select to anon using (publie
  and (exists (select 1 from public.biens b where b.id = bien_id and b.publie) or exists (select 1 from public.realisations r where r.id = realisation_id and r.publie)));
create policy lire on public.visites for select to authenticated using ((select private.est_admin()) or (publie
  and ((bien_id is not null and exists (select 1 from public.biens b where b.id = bien_id)) or (realisation_id is not null and exists (select 1 from public.realisations r where r.id = realisation_id))
    or (projet_id is not null and (private.acces_projet(projet_id) or private.est_affecte(projet_id))))));
create policy creer on public.visites for insert to authenticated with check ((select private.est_admin()));
create policy modifier on public.visites for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy supprimer on public.visites for delete to authenticated using ((select private.est_admin()));
create trigger journal after insert or update or delete on public.visites for each row execute function private.journaliser('Visite virtuelle');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('visites', 'visites', false, 26214400, array['model/gltf-binary','image/webp','image/jpeg']) on conflict (id) do nothing;
-- Le fichier suit les droits de sa visite.
create policy visites_lire on storage.objects for select to anon, authenticated using (bucket_id = 'visites' and exists (select 1 from public.visites v where v.id = private.dossier_fichier(objects.name)));
create policy visites_admin_lire on storage.objects for select to authenticated using (bucket_id = 'visites' and (select private.est_admin()));
create policy visites_deposer on storage.objects for insert to authenticated with check (bucket_id = 'visites' and (select private.est_admin()));
create policy visites_supprimer on storage.objects for delete to authenticated using (bucket_id = 'visites' and (select private.est_admin()));
grant execute on function private.dossier_fichier(text) to anon;

-- Maison témoin du site : l'administrateur peut la retirer. Ses finitions choisies accompagnent la demande de devis.
alter table public.parametres add maison_temoin boolean not null default true;
alter table public.contacts add choix_maison text check (choix_maison ~ '^1-[a-z0-9_-]+$' and char_length(choix_maison) <= 1500);
