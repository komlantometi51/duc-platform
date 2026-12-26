-- Vie du chantier : stock sur place, demandes de matériaux, rapport du soir, relecture et envoi au client.
alter table public.projets add responsable_rapport_id uuid references public.profils(id) on delete set null;
create index on public.projets (responsable_rapport_id);
create function private.verifier_responsable() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.gere_btp() then raise exception 'Seuls l''administrateur et le chef du département désignent le responsable du rapport.' using errcode = '42501'; end if;
  if new.responsable_rapport_id is not null and not exists (select 1 from public.profils where id = new.responsable_rapport_id and role in ('CHEF_CHANTIER', 'EMPLOYE') and actif) then
    raise exception 'Le responsable du rapport doit être un chef de chantier ou un employé actif.' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger verifier_responsable_cree before insert on public.projets for each row when (new.responsable_rapport_id is not null) execute function private.verifier_responsable();
create trigger verifier_responsable before update of responsable_rapport_id on public.projets for each row when (new.responsable_rapport_id is distinct from old.responsable_rapport_id) execute function private.verifier_responsable();

-- Le responsable désigné rédige le rapport ; à défaut, le chef de chantier.
create function private.redige_rapport(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.mon_role() in ('CHEF_CHANTIER', 'EMPLOYE'), false) and exists (select 1 from public.projets x where x.id = p and coalesce(x.responsable_rapport_id, x.conducteur_id) = auth.uid()) $$;
create function private.suit_chantier(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_projet(p) or private.est_affecte(p) or private.redige_rapport(p) $$;

-- Stock du chantier ---------------------------------------------------------------------------------------------
create table public.stock_chantier (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade,
  nom text not null check (char_length(nom) between 2 and 100), unite text not null default 'sacs' check (char_length(unite) between 1 and 30),
  quantite numeric(12,2) not null default 0 check (quantite >= 0), seuil_alerte numeric(12,2) not null default 0 check (seuil_alerte >= 0),
  created_at timestamptz not null default now()
);
create unique index stock_chantier_nom on public.stock_chantier (projet_id, lower(nom));

create type public.statut_rapport as enum ('A_RELIRE', 'A_CORRIGER', 'VALIDE', 'ENVOYE');
create table public.rapports_soir (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade, jour date not null,
  statut public.statut_rapport not null default 'A_RELIRE', travaille boolean not null default true,
  travaux text not null default '' check (char_length(travaux) <= 5000),
  presents uuid[] not null default '{}', presents_noms text[] not null default '{}', autres_presents int not null default 0 check (autres_presents between 0 and 500),
  manquants jsonb not null default '[]' check (jsonb_typeof(manquants) = 'array'),
  pannes text check (char_length(pannes) <= 2000), problemes text check (char_length(problemes) <= 2000),
  note_interne text check (char_length(note_interne) <= 2000),
  photos text[] not null default '{}' check (coalesce(array_length(photos, 1), 0) <= 12),
  demande_correction text, relu_par text, relu_le timestamptz,
  auteur_id uuid references public.profils(id) on delete set null, auteur_nom text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (projet_id, jour)
);
create index on public.rapports_soir (statut, jour desc);
create index on public.rapports_soir (auteur_id);

-- Chaque ligne : restant = avant + reçu - utilisé. « compte » est la quantité réellement comptée ; l'écart est la différence.
create table public.releves_stock (
  id uuid primary key default gen_random_uuid(),
  stock_id uuid not null references public.stock_chantier(id), projet_id uuid not null references public.projets(id) on delete cascade,
  rapport_id uuid references public.rapports_soir(id) on delete cascade, jour date not null default current_date,
  avant numeric(12,2) not null default 0, recu numeric(12,2) not null default 0 check (recu >= 0), utilise numeric(12,2) not null default 0 check (utilise >= 0), compte numeric(12,2) check (compte >= 0),
  reste numeric(12,2) generated always as (avant + recu - utilise) stored, ecart numeric(12,2) generated always as (compte - (avant + recu - utilise)) stored,
  note text check (char_length(note) <= 300),
  auteur_id uuid references public.profils(id) on delete set null, auteur_nom text not null default '', created_at timestamptz not null default now(),
  unique (rapport_id, stock_id)
);
create index on public.releves_stock (stock_id, jour, created_at);
create index on public.releves_stock (projet_id);
create index on public.releves_stock (auteur_id);
create trigger signer before insert on public.releves_stock for each row execute function private.signer();
create function private.preparer_releve() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.projet_id := (select projet_id from public.stock_chantier where id = new.stock_id);
  if auth.uid() is not null and new.rapport_id is null and (new.jour > current_date or new.jour < current_date - 31) then raise exception 'La date doit être dans le dernier mois.' using errcode = '23514'; end if;
  return new;
end $$;
create trigger preparer before insert on public.releves_stock for each row execute function private.preparer_releve();

-- Toute la suite est refaite à chaque ajout ou correction : un rapport corrigé met à jour les jours suivants.
create function private.recalculer_stock(s uuid) returns void language plpgsql security definer set search_path = '' as $$
declare q numeric := 0; l record; m public.stock_chantier;
begin
  select * into m from public.stock_chantier where id = s for update; if m.id is null then return; end if;
  for l in select * from public.releves_stock where stock_id = s order by jour, created_at, id loop
    if l.compte is null and q + l.recu - l.utilise < 0 then
      raise exception '% : il y avait % % le %, plus % reçus. Impossible d''en utiliser %. Vérifiez les quantités.', m.nom, trim(to_char(q, 'FM999999990.##'), '.'), m.unite, to_char(l.jour, 'DD/MM'), trim(to_char(l.recu, 'FM999999990.##'), '.'), trim(to_char(l.utilise, 'FM999999990.##'), '.') using errcode = '23514';
    end if;
    if l.avant <> q then update public.releves_stock set avant = q where id = l.id; end if;
    q := coalesce(l.compte, q + l.recu - l.utilise);
  end loop;
  if m.quantite <> q then update public.stock_chantier set quantite = q where id = s; end if;
end $$;
create function private.apres_releve() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.recalculer_stock(coalesce(new.stock_id, old.stock_id)); return null; end $$;
create trigger recalculer after insert or delete or update of recu, utilise, compte, jour on public.releves_stock for each row execute function private.apres_releve();

create function private.alerte_stock() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets;
begin
  if new.quantite <= new.seuil_alerte and old.quantite > old.seuil_alerte then
    select * into p from public.projets where id = new.projet_id;
    perform private.notifier(p.conducteur_id, 'Stock bas : ' || new.nom, p.nom || ', reste ' || trim(to_char(new.quantite, 'FM999999990.##'), '.') || ' ' || new.unite, '/espace/chantiers/' || p.id || '?onglet=stock');
    perform private.notifier_departement('BTP', 'Stock bas : ' || new.nom, p.nom || ', reste ' || trim(to_char(new.quantite, 'FM999999990.##'), '.') || ' ' || new.unite, '/espace/chantiers/' || p.id || '?onglet=stock');
  end if;
  return null;
end $$;
create trigger alerter after update of quantite on public.stock_chantier for each row execute function private.alerte_stock();

-- Signalements et demandes de matériaux ------------------------------------------------------------------------------
create type public.genre_demande as enum ('MANQUE', 'DEMANDE');
create type public.statut_materiel as enum ('NOUVELLE', 'COMMANDEE', 'LIVREE', 'REFUSEE');
create table public.demandes_materiaux (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projets(id) on delete cascade, rapport_id uuid references public.rapports_soir(id) on delete cascade,
  genre public.genre_demande not null, nom text not null check (char_length(nom) between 2 and 100),
  quantite numeric(12,2) check (quantite > 0), unite text check (char_length(unite) <= 30), urgent boolean not null default false,
  note text check (char_length(note) <= 500), statut public.statut_materiel not null default 'NOUVELLE', reponse text check (char_length(reponse) <= 500),
  auteur_id uuid references public.profils(id) on delete set null, auteur_nom text not null default '', created_at timestamptz not null default now()
);
create index on public.demandes_materiaux (projet_id, created_at desc);
create index on public.demandes_materiaux (rapport_id);
create index on public.demandes_materiaux (auteur_id);
create trigger signer before insert on public.demandes_materiaux for each row execute function private.signer();
create trigger limite before insert on public.demandes_materiaux for each row execute function private.limite_utilisateur('60', '1 day');
create function private.avertir_demande() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets; quoi text := new.nom || coalesce(', ' || trim(to_char(new.quantite, 'FM999999990.##'), '.') || coalesce(' ' || new.unite, ''), '');
begin
  select * into p from public.projets where id = new.projet_id;
  if tg_op = 'INSERT' then
    perform private.notifier(p.conducteur_id, case when new.urgent then 'Urgent : ' else '' end || case new.genre when 'MANQUE' then 'il manque ' else 'demande de ' end || quoi, p.nom || ', par ' || new.auteur_nom, '/espace/chantiers/' || p.id || '?onglet=stock');
    perform private.notifier_departement('BTP', case when new.urgent then 'Urgent : ' else '' end || case new.genre when 'MANQUE' then 'il manque ' else 'demande de ' end || quoi, p.nom || ', par ' || new.auteur_nom, '/espace/chantiers/' || p.id || '?onglet=stock');
  elsif new.statut <> old.statut then
    perform private.notifier(new.auteur_id, quoi || case new.statut when 'COMMANDEE' then ' : commandé' when 'LIVREE' then ' : livré' when 'REFUSEE' then ' : demande refusée' else ' : demande rouverte' end, coalesce(new.reponse, p.nom), '/espace/mon-chantier');
  end if;
  return null;
end $$;
create trigger avertir after insert or update of statut on public.demandes_materiaux for each row execute function private.avertir_demande();

-- Ce que le client reçoit : une copie choisie par l'administrateur. Il n'a aucun accès au rapport d'origine.
create table public.rapports_client (
  id uuid primary key default gen_random_uuid(),
  rapport_id uuid not null unique references public.rapports_soir(id) on delete cascade, projet_id uuid not null references public.projets(id) on delete cascade, jour date not null,
  travaux text not null check (char_length(travaux) between 2 and 5000), points text check (char_length(points) <= 2000), effectif int,
  materiaux jsonb not null default '[]', photos text[] not null default '{}', envoye_le timestamptz not null default now()
);
create index on public.rapports_client (projet_id, jour desc);

-- Les rapports de visite suivent la même règle : le client les voit après l'envoi. Ceux qu'il voyait déjà restent visibles.
alter table public.rapports add envoye_le timestamptz;
update public.rapports set envoye_le = created_at;
drop policy lire on public.rapports;
create policy lire on public.rapports for select to authenticated using (private.gere_projet(projet_id) or (envoye_le is not null and private.acces_projet(projet_id)));
drop trigger avertir on public.rapports;
create function private.suivre_visite() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.envoye_le := null; end if;
    select * into p from public.projets where id = new.projet_id;
    perform private.notifier_admins('Rapport de visite à relire', p.nom, '/espace/chantiers/' || p.id || '?onglet=rapports');
  elsif auth.uid() is not null and not private.est_admin() then
    if new.envoye_le is distinct from old.envoye_le then raise exception 'Seul l''administrateur envoie un rapport au client.' using errcode = '42501'; end if;
    if old.envoye_le is not null then raise exception 'Ce rapport est déjà envoyé au client. Demandez à l''administrateur de le retirer avant de le modifier.' using errcode = '42501'; end if;
  elsif old.envoye_le is null and new.envoye_le is not null then
    select * into p from public.projets where id = new.projet_id;
    perform private.notifier(private.profil_client(p.client_id), 'Nouveau rapport de chantier', p.nom, '/espace/rapports');
  end if;
  return new;
end $$;
create trigger suivre before insert or update on public.rapports for each row execute function private.suivre_visite();

-- Le client voit les dépenses du chantier, jamais les salaires : la main-d'œuvre est comptée à part, pour l'encadrement seulement.
create table public.main_oeuvre (projet_id uuid primary key references public.projets(id) on delete cascade, montant numeric(14,0) not null default 0);
create or replace function private.calculer_depenses() returns trigger language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  foreach p in array array_remove(array[case when tg_op <> 'DELETE' then new.projet_id end, case when tg_op <> 'INSERT' then old.projet_id end], null) loop
    if tg_table_name = 'depenses' then
      update public.projets set budget_depense = coalesce((select sum(montant) from public.depenses where projet_id = p and statut = 'VALIDE'), 0) where id = p;
    else
      insert into public.main_oeuvre (projet_id, montant) select p, coalesce(sum(montant), 0) from public.paies where projet_id = p and statut = 'VALIDE'
      on conflict (projet_id) do update set montant = excluded.montant;
    end if;
  end loop;
  return null;
end $$;
insert into public.main_oeuvre (projet_id, montant) select projet_id, sum(montant) from public.paies where projet_id is not null and statut = 'VALIDE' group by projet_id;
update public.projets x set budget_depense = coalesce((select sum(montant) from public.depenses d where d.projet_id = x.id and d.statut = 'VALIDE'), 0);

-- Envoi du rapport du soir. Un seul rapport par chantier et par jour : renvoyer le même brouillon ne crée jamais de doublon.
create function private.envoyer_rapport_soir(r jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.projets; j date := (r->>'jour')::date; ancien public.rapports_soir; rid uuid; m jsonb; sid uuid; gardes uuid[] := '{}'; ph text[]; pr uuid[]; ecarts int; travail boolean := coalesce((r->>'travaille')::boolean, true);
begin
  select * into p from public.projets where id = (r->>'projet_id')::uuid;
  if p.id is null or not private.redige_rapport(p.id) then raise exception 'Vous n''êtes pas le responsable du rapport de ce chantier.' using errcode = '42501'; end if;
  if travail and char_length(trim(coalesce(r->>'travaux', ''))) < 5 then raise exception 'Décrivez les travaux réalisés.' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(hashtext('rapport:' || p.id));
  select * into ancien from public.rapports_soir where projet_id = p.id and jour = j;
  -- Une correction demandée reste possible même plus tard.
  if j is null or j > current_date or (j < current_date - 7 and ancien.statut is distinct from 'A_CORRIGER') then raise exception 'Le rapport doit être celui d''un des sept derniers jours.' using errcode = '23514'; end if;
  if ancien.statut in ('VALIDE', 'ENVOYE') then raise exception 'Le rapport du % est déjà validé. Il ne se modifie plus.', to_char(j, 'DD/MM/YYYY') using errcode = '23514', hint = 'DEJA_VALIDE'; end if;
  select coalesce(array_agg(x), '{}') into ph from jsonb_array_elements_text(coalesce(r->'photos', '[]')) x where x like p.id || '/%';
  select coalesce(array_agg(distinct e.id), '{}') into pr from public.employes e join public.affectations a on a.employe_id = e.id and a.projet_id = p.id
    where e.id::text in (select jsonb_array_elements_text(coalesce(r->'presents', '[]'))) and a.date_debut <= j and (a.date_fin is null or a.date_fin >= j);
  insert into public.rapports_soir as t (projet_id, jour, travaille, travaux, presents, presents_noms, autres_presents, manquants, pannes, problemes, note_interne, photos, auteur_id, auteur_nom)
  values (p.id, j, travail, trim(coalesce(r->>'travaux', '')), pr, coalesce((select array_agg(trim(e.prenom || ' ' || e.nom) order by e.prenom) from public.employes e where e.id = any(pr)), '{}'),
    coalesce((r->>'autres_presents')::int, 0), coalesce(r->'manquants', '[]'), nullif(trim(r->>'pannes'), ''), nullif(trim(r->>'problemes'), ''), nullif(trim(r->>'note_interne'), ''), ph, auth.uid(), private.nom_de(auth.uid()))
  on conflict (projet_id, jour) do update set statut = 'A_RELIRE', travaille = excluded.travaille, travaux = excluded.travaux, presents = excluded.presents, presents_noms = excluded.presents_noms, autres_presents = excluded.autres_presents,
    manquants = excluded.manquants, pannes = excluded.pannes, problemes = excluded.problemes, note_interne = excluded.note_interne, photos = excluded.photos, auteur_id = excluded.auteur_id, auteur_nom = excluded.auteur_nom, updated_at = now()
  returning id into rid;
  for m in select * from jsonb_array_elements(case when travail then coalesce(r->'materiaux', '[]') else '[]' end) limit 40 loop
    sid := null;
    if m->>'stock_id' is not null then select id into sid from public.stock_chantier where id = (m->>'stock_id')::uuid and projet_id = p.id; end if;
    if sid is null then
      insert into public.stock_chantier as c (projet_id, nom, unite) values (p.id, trim(m->>'nom'), coalesce(nullif(trim(m->>'unite'), ''), 'unités')) on conflict (projet_id, lower(nom)) do update set nom = c.nom returning id into sid;
    end if;
    if sid = any(gardes) then raise exception '« % » est écrit deux fois. Gardez une seule ligne.', m->>'nom' using errcode = '23514'; end if;
    insert into public.releves_stock (stock_id, projet_id, rapport_id, jour, recu, utilise, compte) values (sid, p.id, rid, j, coalesce((m->>'recu')::numeric, 0), coalesce((m->>'utilise')::numeric, 0), (m->>'compte')::numeric)
    on conflict (rapport_id, stock_id) do update set recu = excluded.recu, utilise = excluded.utilise, compte = excluded.compte;
    gardes := gardes || sid;
  end loop;
  delete from public.releves_stock where rapport_id = rid and not stock_id = any(gardes);
  delete from public.demandes_materiaux where rapport_id = rid and statut = 'NOUVELLE';
  insert into public.demandes_materiaux (projet_id, rapport_id, genre, nom, quantite, unite)
    select p.id, rid, 'MANQUE', trim(x->>'nom'), nullif((x->>'quantite')::numeric, 0), nullif(trim(x->>'unite'), '') from jsonb_array_elements(coalesce(r->'manquants', '[]')) x
    where char_length(trim(coalesce(x->>'nom', ''))) >= 2 and not exists (select 1 from public.demandes_materiaux d where d.rapport_id = rid and lower(d.nom) = lower(trim(x->>'nom'))) limit 20;
  select count(*) into ecarts from public.releves_stock where rapport_id = rid and ecart <> 0;
  perform private.notifier_admins(case when ancien.id is null then 'Rapport du soir à relire' else 'Rapport du soir corrigé, à relire' end, p.nom || ', ' || to_char(j, 'DD/MM/YYYY') || case when ecarts > 0 then ', écart de stock à vérifier' else '' end, '/espace/rapports/' || rid);
  if p.conducteur_id is distinct from auth.uid() then perform private.notifier(p.conducteur_id, 'Rapport du soir envoyé', p.nom || ', ' || to_char(j, 'DD/MM/YYYY'), '/espace/chantiers/' || p.id || '?onglet=soir'); end if;
  return rid;
end $$;

create function private.relire_rapport(rapport uuid, valide boolean, motif text) returns void language plpgsql security definer set search_path = '' as $$
declare x public.rapports_soir; n text;
begin
  if not private.est_admin() then raise exception 'Seul l''administrateur relit les rapports.' using errcode = '42501'; end if;
  select * into x from public.rapports_soir where id = rapport for update; if x.id is null then raise exception 'Rapport inconnu.' using errcode = '23514'; end if;
  if x.statut = 'ENVOYE' then raise exception 'Ce rapport est déjà envoyé au client.' using errcode = '23514'; end if;
  if not valide and char_length(trim(coalesce(motif, ''))) < 5 then raise exception 'Expliquez ce qu''il faut corriger.' using errcode = '23514'; end if;
  update public.rapports_soir set statut = case when valide then 'VALIDE' else 'A_CORRIGER' end::public.statut_rapport, demande_correction = case when valide then null else trim(motif) end, relu_par = private.nom_de(auth.uid()), relu_le = now() where id = rapport;
  select nom into n from public.projets where id = x.projet_id;
  perform private.notifier(x.auteur_id, case when valide then 'Rapport validé' else 'Rapport à corriger' end, n || ', ' || to_char(x.jour, 'DD/MM/YYYY') || case when valide then '' else ' : ' || trim(motif) end,
    case when valide then '/espace/mon-chantier' else '/espace/rapport-du-soir/' || x.projet_id || '?jour=' || x.jour end);
end $$;
create function private.envoyer_au_client(rapport uuid, texte text, points_ text, avec_materiaux boolean, avec_effectif boolean, photos_ text[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare x public.rapports_soir; p public.projets; i uuid;
begin
  if not private.est_admin() then raise exception 'Seul l''administrateur envoie un rapport au client.' using errcode = '42501'; end if;
  select * into x from public.rapports_soir where id = rapport for update;
  if x.id is null or x.statut not in ('VALIDE', 'ENVOYE') then raise exception 'Validez le rapport avant de l''envoyer.' using errcode = '23514'; end if;
  select * into p from public.projets where id = x.projet_id; if p.client_id is null then raise exception 'Ce chantier n''a pas de client. Choisissez-le dans la fiche du chantier.' using errcode = '23514'; end if;
  insert into public.rapports_client (rapport_id, projet_id, jour, travaux, points, effectif, materiaux, photos) values (x.id, x.projet_id, x.jour, trim(texte), nullif(trim(points_), ''),
    case when avec_effectif then coalesce(array_length(x.presents, 1), 0) + x.autres_presents end,
    case when avec_materiaux then coalesce((select jsonb_agg(jsonb_build_object('nom', s.nom, 'unite', s.unite, 'recu', r.recu, 'utilise', r.utilise, 'reste', coalesce(r.compte, r.reste)) order by s.nom) from public.releves_stock r join public.stock_chantier s on s.id = r.stock_id where r.rapport_id = x.id), '[]') else '[]' end,
    coalesce((select array_agg(f) from unnest(photos_) f where f = any(x.photos)), '{}'))
  on conflict (rapport_id) do update set travaux = excluded.travaux, points = excluded.points, effectif = excluded.effectif, materiaux = excluded.materiaux, photos = excluded.photos, envoye_le = now() returning id into i;
  update public.rapports_soir set statut = 'ENVOYE' where id = x.id;
  perform private.notifier(private.profil_client(p.client_id), 'Nouveau rapport de chantier', p.nom || ', ' || to_char(x.jour, 'DD/MM/YYYY'), '/espace/rapports');
  return i;
end $$;
create function private.retirer_du_client() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.rapports_soir set statut = 'VALIDE' where id = old.rapport_id and statut = 'ENVOYE'; return null; end $$;
create trigger retirer after delete on public.rapports_client for each row execute function private.retirer_du_client();

-- Ce que l'ouvrier voit de son chantier, sans le budget ni le client.
create function private.mes_chantiers() returns table (id uuid, nom text, reference text, localisation text, latitude double precision, longitude double precision, statut public.statut_projet, avancement int, redige boolean, chef text, responsable text, rapport public.statut_rapport, correction boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.reference, p.localisation, p.latitude, p.longitude, p.statut, p.avancement, private.redige_rapport(p.id), case when p.conducteur_id is not null then private.nom_de(p.conducteur_id) end,
    case when coalesce(p.responsable_rapport_id, p.conducteur_id) is not null then private.nom_de(coalesce(p.responsable_rapport_id, p.conducteur_id)) end,
    (select r.statut from public.rapports_soir r where r.projet_id = p.id and r.jour = current_date), private.redige_rapport(p.id) and exists (select 1 from public.rapports_soir r where r.projet_id = p.id and r.statut = 'A_CORRIGER')
  from public.projets p where p.statut in ('EN_ETUDE', 'EN_COURS', 'EN_PAUSE') and private.mon_role() in ('EMPLOYE', 'CHEF_CHANTIER')
    and (private.est_affecte(p.id) or private.redige_rapport(p.id) or p.conducteur_id = auth.uid()) order by p.statut = 'EN_COURS' desc, p.nom $$;
create function private.equipe_du_jour(chantier uuid) returns table (id uuid, nom text, metier text) language sql stable security definer set search_path = '' as $$
  select distinct e.id, trim(e.prenom || ' ' || e.nom), e.specialite from public.affectations a join public.employes e on e.id = a.employe_id
  where a.projet_id = chantier and (private.redige_rapport(chantier) or private.gere_projet(chantier)) and a.date_debut <= current_date and (a.date_fin is null or a.date_fin >= current_date - 7) order by 2 $$;

create function public.envoyer_rapport_soir(r jsonb) returns uuid language sql security invoker set search_path = '' as $$ select private.envoyer_rapport_soir(r) $$;
create function public.relire_rapport(rapport uuid, valide boolean, motif text default null) returns void language sql security invoker set search_path = '' as $$ select private.relire_rapport(rapport, valide, motif) $$;
create function public.envoyer_au_client(rapport uuid, texte text, points text, avec_materiaux boolean, avec_effectif boolean, photos text[]) returns uuid language sql security invoker set search_path = '' as $$ select private.envoyer_au_client(rapport, texte, points, avec_materiaux, avec_effectif, photos) $$;
create function public.mes_chantiers() returns table (id uuid, nom text, reference text, localisation text, latitude double precision, longitude double precision, statut public.statut_projet, avancement int, redige boolean, chef text, responsable text, rapport public.statut_rapport, correction boolean) language sql stable security invoker set search_path = '' as $$ select * from private.mes_chantiers() $$;
create function public.equipe_du_jour(chantier uuid) returns table (id uuid, nom text, metier text) language sql stable security invoker set search_path = '' as $$ select * from private.equipe_du_jour(chantier) $$;

-- Rappels : le soir au responsable, le lendemain matin à la direction. Lomé est à l'heure universelle.
create function private.rappel_rapport_soir() returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select p.id, p.nom, coalesce(p.responsable_rapport_id, p.conducteur_id) as qui from public.projets p where p.statut = 'EN_COURS' and not exists (select 1 from public.rapports_soir x where x.projet_id = p.id and x.jour = current_date) loop
    if r.qui is not null then perform private.notifier(r.qui, 'Rapport du soir à envoyer', r.nom, '/espace/rapport-du-soir/' || r.id); end if;
  end loop;
end $$;
create function private.rapport_manquant() returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select p.id, p.nom, coalesce(p.responsable_rapport_id, p.conducteur_id) as qui from public.projets p where p.statut = 'EN_COURS' and p.created_at::date < current_date and not exists (select 1 from public.rapports_soir x where x.projet_id = p.id and x.jour = current_date - 1) loop
    perform private.notifier_departement('BTP', 'Rapport d''hier manquant', r.nom || case when r.qui is null then ' : aucun responsable désigné' else ', responsable : ' || private.nom_de(r.qui) end, '/espace/chantiers/' || r.id || '?onglet=soir');
    if r.qui is not null then perform private.notifier(r.qui, 'Rapport d''hier manquant', r.nom, '/espace/rapport-du-soir/' || r.id || '?jour=' || (current_date - 1)); end if;
  end loop;
end $$;
select cron.schedule('rapport-du-soir', '30 18 * * *', 'select private.rappel_rapport_soir()');
select cron.schedule('rapport-manquant', '30 6 * * *', 'select private.rapport_manquant()');

-- Droits -----------------------------------------------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['stock_chantier', 'rapports_soir', 'releves_stock', 'demandes_materiaux', 'rapports_client', 'main_oeuvre'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant insert (projet_id, nom, unite, seuil_alerte), update (nom, unite, seuil_alerte), delete on public.stock_chantier to authenticated;
grant insert (stock_id, projet_id, jour, recu, compte, note) on public.releves_stock to authenticated;
grant insert (projet_id, genre, nom, quantite, unite, urgent, note), update (statut, reponse), delete on public.demandes_materiaux to authenticated;
grant delete on public.rapports_client to authenticated;
create policy lire on public.stock_chantier for select to authenticated using (private.suit_chantier(projet_id));
create policy creer on public.stock_chantier for insert to authenticated with check (private.gere_projet(projet_id));
create policy modifier on public.stock_chantier for update to authenticated using (private.gere_projet(projet_id)) with check (private.gere_projet(projet_id));
create policy supprimer on public.stock_chantier for delete to authenticated using (private.gere_projet(projet_id));
create policy lire on public.releves_stock for select to authenticated using (private.gere_projet(projet_id) or private.redige_rapport(projet_id));
create policy creer on public.releves_stock for insert to authenticated with check (rapport_id is null and private.gere_projet(projet_id));
create policy lire on public.rapports_soir for select to authenticated using (private.gere_projet(projet_id) or private.redige_rapport(projet_id) or auteur_id = (select private.moi()));
create policy lire on public.demandes_materiaux for select to authenticated using (private.suit_chantier(projet_id));
create policy creer on public.demandes_materiaux for insert to authenticated with check (statut = 'NOUVELLE' and private.suit_chantier(projet_id));
create policy modifier on public.demandes_materiaux for update to authenticated using (private.gere_projet(projet_id)) with check (private.gere_projet(projet_id));
create policy supprimer on public.demandes_materiaux for delete to authenticated using ((select private.est_admin()) or (auteur_id = (select private.moi()) and statut = 'NOUVELLE'));
create policy lire on public.rapports_client for select to authenticated using (private.acces_projet(projet_id));
create policy supprimer on public.rapports_client for delete to authenticated using ((select private.est_admin()));
create policy lire on public.main_oeuvre for select to authenticated using (private.gere_projet(projet_id));
do $$ declare t text[]; begin
  foreach t slice 1 in array array[['stock_chantier', 'Stock de chantier'], ['rapports_soir', 'Rapport du soir'], ['demandes_materiaux', 'Demande de matériaux'], ['rapports_client', 'Rapport envoyé au client']] loop
    execute format('create trigger journal after insert or update or delete on public.%I for each row execute function private.journaliser(%L)', t[1], t[2]);
  end loop;
end $$;

-- Photos : le client ne voit que celles d'un rapport qui lui a été envoyé.
drop policy duc_lire on storage.objects;
create policy duc_lire on storage.objects for select to authenticated using (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and (private.gere_projet(private.dossier_fichier(name)) or private.redige_rapport(private.dossier_fichier(name))
    or exists (select 1 from public.rapports r where r.projet_id = private.dossier_fichier(objects.name) and objects.name = any(r.photos))
    or exists (select 1 from public.rapports_client r where r.projet_id = private.dossier_fichier(objects.name) and objects.name = any(r.photos))))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name and (d.verifie or d.depose_par = (select auth.uid())))));
drop policy duc_deposer on storage.objects;
create policy duc_deposer on storage.objects for insert to authenticated with check (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and (private.gere_projet(private.dossier_fichier(name)) or private.redige_rapport(private.dossier_fichier(name))))
  or (bucket_id = 'documents' and private.acces_dossier(private.dossier_fichier(name))));

revoke execute on all functions in schema private from public;
grant execute on function private.redige_rapport(uuid), private.suit_chantier(uuid), private.envoyer_rapport_soir(jsonb), private.relire_rapport(uuid, boolean, text), private.envoyer_au_client(uuid, text, text, boolean, boolean, text[]), private.mes_chantiers(), private.equipe_du_jour(uuid) to authenticated, service_role;
revoke execute on function public.envoyer_rapport_soir(jsonb), public.relire_rapport(uuid, boolean, text), public.envoyer_au_client(uuid, text, text, boolean, boolean, text[]), public.mes_chantiers(), public.equipe_du_jour(uuid) from public, anon;
grant execute on function public.envoyer_rapport_soir(jsonb), public.relire_rapport(uuid, boolean, text), public.envoyer_au_client(uuid, text, text, boolean, boolean, text[]), public.mes_chantiers(), public.equipe_du_jour(uuid) to authenticated, service_role;

-- Remise du site : effacer les données d'essai, seulement avant la mise en service, avec un code récent et une phrase exacte.
create function private.inventaire() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t text; n bigint; r jsonb := '{}';
begin
  if not private.est_admin() then raise exception 'Action réservée à l''administrateur.' using errcode = '42501'; end if;
  foreach t in array array['projets', 'rapports_soir', 'employes', 'clients', 'biens', 'baux', 'ventes', 'paiements', 'paies', 'depenses', 'factures', 'documents', 'messages', 'annonces', 'taches', 'stock', 'machines', 'contacts', 'demandes_immo', 'realisations', 'visites'] loop
    execute format('select count(*) from public.%I', t) into n; r := r || jsonb_build_object(t, n);
  end loop;
  return r || jsonb_build_object('comptes', (select count(*) from public.profils where role <> 'ADMIN'));
end $$;
create function private.effacer_donnees_test(phrase text, garder_vitrine boolean) returns void language plpgsql security definer set search_path = '' as $$
declare avant jsonb;
begin
  avant := private.inventaire();
  if not private.code_recent() then raise exception 'Saisissez à nouveau le code de votre application.' using errcode = '42501', hint = 'CODE'; end if;
  if phrase is distinct from 'EFFACER LES DONNÉES DE TEST' then raise exception 'La phrase de confirmation n''est pas exacte.' using errcode = '23514'; end if;
  if (select mise_en_service from public.parametres) is not null then raise exception 'Le site est en service : cet effacement n''est plus possible.' using errcode = '42501'; end if;
  create temp table visites_gardees on commit drop as select * from public.visites where garder_vitrine and realisation_id is not null;
  truncate public.stock_chantier, public.rapports_soir, public.releves_stock, public.demandes_materiaux, public.rapports_client, public.main_oeuvre, public.rapports, public.jalons, public.depenses, public.materiaux, public.projets,
    public.employes, public.affectations, public.taches, public.stock, public.mouvements_stock, public.machines, public.interventions_machine, public.clients, public.solvabilites, public.biens, public.demandes_immo, public.contrats_gestion, public.baux, public.ventes,
    public.factures, public.lignes_facture, public.reponses_devis, public.paiements, public.paies, public.historique_transactions, public.documents, public.conversations, public.messages, public.pieces_jointes, public.lectures,
    public.annonces, public.lectures_annonces, public.notifications, public.contacts, public.invitations, public.visites, private.compteurs;
  insert into public.visites select * from visites_gardees;
  if not garder_vitrine then delete from public.realisations where true; end if;
  -- Tous les comptes d'essai partent, sauf celui de l'administrateur et celui du propriétaire attendu.
  delete from auth.users where id in (select p.id from public.profils p where p.role <> 'ADMIN' and not exists (select 1 from public.transferts_admin t where t.statut = 'EN_ATTENTE' and t.vers_email = lower(p.email)));
  perform private.noter('Données de test effacées', 'Remise du site', null, (select string_agg(k || ' : ' || v, ', ') from jsonb_each_text(avant) x(k, v) where v <> '0'));
end $$;
create function public.inventaire() returns jsonb language sql stable security invoker set search_path = '' as $$ select private.inventaire() $$;
create function public.effacer_donnees_test(phrase text, garder_vitrine boolean) returns void language sql security invoker set search_path = '' as $$ select private.effacer_donnees_test(phrase, garder_vitrine) $$;
revoke execute on function public.inventaire(), public.effacer_donnees_test(text, boolean), private.inventaire(), private.effacer_donnees_test(text, boolean) from public, anon;
grant execute on function public.inventaire(), public.effacer_donnees_test(text, boolean), private.inventaire(), private.effacer_donnees_test(text, boolean) to authenticated, service_role;
