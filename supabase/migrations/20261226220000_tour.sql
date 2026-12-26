-- Tour conceptuelle : le nombre d'étages, les textes et les tranches d'étages appartiennent à
-- l'administrateur. Tant que « tour_reelle » n'est pas cochée, la page affiche « Projet conceptuel ».
-- Aucun prix n'est stocké ici : la tour n'existe pas encore.

alter table public.parametres
  add tour_visible boolean not null default true,
  add tour_reelle boolean not null default false,
  add tour_etages int not null default 40 check (tour_etages between 1 and 150),
  add tour_hauteur_etage numeric(4,2) not null default 3.50 check (tour_hauteur_etage between 2 and 10),
  add tour_nom text check (char_length(tour_nom) <= 120),
  add tour_intro text check (char_length(tour_intro) <= 2000);
comment on column public.parametres.tour_etages is 'Nombre d''étages de la tour : la page s''y adapte, sélecteur compris.';
comment on column public.parametres.tour_hauteur_etage is 'Hauteur d''un étage en mètres, celle de la maquette, qui sert à calculer l''altitude affichée.';
comment on column public.parametres.tour_reelle is 'Faux tant que la tour n''est pas construite : la page porte alors la mention « Projet conceptuel ».';

-- Une tranche d'étages : son titre, son texte et l'appartement montré. Rien n'est écrit d'avance :
-- sans tranche, la page se contente de la hauteur et de l'appartement par défaut.
create table public.tour_tranches (
  id uuid primary key default gen_random_uuid(),
  du_etage int not null check (du_etage between 1 and 150),
  au_etage int not null check (au_etage between 1 and 150),
  titre text not null check (char_length(titre) between 2 and 120),
  texte text check (char_length(texte) <= 2000),
  modele text not null default 'standard' check (modele in ('standard')),
  created_at timestamptz not null default now(),
  check (au_etage >= du_etage)
);
create index on public.tour_tranches (du_etage);
alter table public.tour_tranches enable row level security;

grant select on public.tour_tranches to anon;
grant select, insert, update, delete on public.tour_tranches to authenticated;
create policy lire on public.tour_tranches for select to anon, authenticated using (true);
create policy creer on public.tour_tranches for insert to authenticated with check ((select private.est_admin()));
create policy modifier on public.tour_tranches for update to authenticated using ((select private.est_admin())) with check ((select private.est_admin()));
create policy supprimer on public.tour_tranches for delete to authenticated using ((select private.est_admin()));

create trigger journal after insert or update or delete on public.tour_tranches
  for each row execute function private.journaliser('Tranche d''étages');
