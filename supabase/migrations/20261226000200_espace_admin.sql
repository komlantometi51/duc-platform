-- Espace administrateur : secrétariat, conversations privées, transferts, accusés de lecture, versions, stock et pannes.

create function private.est_secretaire() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profils p where p.id = auth.uid() and p.actif and p.role = 'SECRETAIRE') $$;
create function private.role_de(u uuid) returns public.role_utilisateur language sql stable security definer set search_path = '' as $$
  select p.role from public.profils p where p.id = u and p.actif $$;
-- Équipe d'un chantier : les personnes affectées, tant que leur mission n'est pas terminée.
create function private.est_affecte(p uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.affectations a where a.projet_id = p and a.employe_id = private.mon_employe()
    and (a.date_fin is null or a.date_fin >= current_date)) $$;

-- Conversations ----------------------------------------------------------------------------------------
-- EQUIPE : le groupe d'un chantier (personnel). SUIVI : l'échange avec le client du chantier. PRIVEE : deux personnes, et elles seules.
create type public.genre_conversation as enum ('EQUIPE','SUIVI','PRIVEE');
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  genre public.genre_conversation not null,
  projet_id uuid references public.projets(id) on delete cascade,
  personne_a uuid references public.profils(id) on delete cascade,
  personne_b uuid references public.profils(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (case when genre = 'PRIVEE' then projet_id is null and num_nonnulls(personne_a, personne_b) = 2 and personne_a < personne_b
    else projet_id is not null and num_nonnulls(personne_a, personne_b) = 0 end),
  unique (projet_id, genre), unique (personne_a, personne_b)
);
create index on public.conversations (personne_b);
insert into public.conversations (genre, projet_id) select g, p.id from public.projets p cross join unnest(array['EQUIPE','SUIVI']::public.genre_conversation[]) g;
create function private.creer_conversations_chantier() returns trigger language plpgsql security definer set search_path = '' as $$
begin insert into public.conversations (genre, projet_id) values ('EQUIPE', new.id), ('SUIVI', new.id); return null; end $$;
create trigger conversations after insert on public.projets for each row execute function private.creer_conversations_chantier();

create function private.acces_conversation(c uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations x where x.id = c and case x.genre
    when 'PRIVEE' then private.moi() in (x.personne_a, x.personne_b)
    when 'EQUIPE' then private.gere_projet(x.projet_id) or private.est_affecte(x.projet_id)
    else private.acces_projet(x.projet_id) end) $$;
-- Un groupe de chantier peut être modéré par son responsable ; une conversation privée, par personne d'autre.
create function private.modere_conversation(c uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.est_admin() and exists (select 1 from public.conversations x where x.id = c and x.genre <> 'PRIVEE') $$;

-- Pièces jointes : envoyées et contrôlées avant le message qui les porte.
create table public.pieces_jointes (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  depose_par uuid default auth.uid() references public.profils(id) on delete set null,
  nom text not null check (char_length(nom) between 1 and 200),
  chemin text not null unique, taille bigint not null default 0, mime text not null,
  verifie boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.pieces_jointes (conversation_id);
create index on public.pieces_jointes (depose_par);
create function private.proteger_piece() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then new.depose_par := auth.uid(); new.verifie := false; new.created_at := now(); end if;
  return new;
end $$;
create trigger proteger before insert on public.pieces_jointes for each row execute function private.proteger_piece();
create trigger limite before insert on public.pieces_jointes for each row execute function private.limite_utilisateur('40', '1 hour');

drop policy lire on public.messages; drop policy ecrire on public.messages; drop policy supprimer on public.messages;
drop trigger avertir on public.messages;
alter table public.messages add conversation_id uuid references public.conversations(id) on delete cascade,
  add piece_id uuid unique references public.pieces_jointes(id) on delete set null, add piece_nom text, add piece_mime text;
-- Reprise des messages existants : fils de chantier, puis fils privés (avec l'administrateur qui a écrit, sinon le plus ancien).
update public.messages m set conversation_id = c.id from public.conversations c where c.projet_id = m.projet_id and c.genre = 'SUIVI';
create temp table fils_prives on commit drop as
  select m.id, m.interlocuteur_id i, coalesce(case when m.auteur_id <> m.interlocuteur_id then m.auteur_id end,
    (select x.auteur_id from public.messages x where x.interlocuteur_id = m.interlocuteur_id and x.auteur_id <> m.interlocuteur_id order by x.created_at limit 1),
    (select p.id from public.profils p where p.role = 'ADMIN' and p.id <> m.interlocuteur_id order by p.created_at limit 1)) d
  from public.messages m where m.interlocuteur_id is not null;
insert into public.conversations (genre, personne_a, personne_b) select distinct 'PRIVEE'::public.genre_conversation, least(i, d), greatest(i, d) from fils_prives where d is not null;
update public.messages m set conversation_id = c.id from fils_prives f join public.conversations c on c.personne_a = least(f.i, f.d) and c.personne_b = greatest(f.i, f.d) where f.id = m.id;
update public.lectures l set fil = c.id from public.conversations c where c.projet_id = l.fil and c.genre = 'SUIVI';
alter table public.messages drop column fil, drop column projet_id, drop column interlocuteur_id, alter conversation_id set not null,
  drop constraint messages_contenu_check, add constraint messages_contenu_check check (char_length(contenu) <= 2000 and (contenu <> '' or piece_nom is not null));
create index on public.messages (conversation_id, created_at desc);

create function private.joindre_piece() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.contenu := trim(new.contenu); new.piece_nom := null; new.piece_mime := null;
  if new.piece_id is not null then
    select nom, mime into new.piece_nom, new.piece_mime from public.pieces_jointes
      where id = new.piece_id and conversation_id = new.conversation_id and verifie and depose_par = auth.uid();
    if not found then raise exception 'Cette pièce jointe ne peut pas être envoyée ici.' using errcode = '42501'; end if;
  end if;
  return new;
end $$;
create trigger joindre before insert on public.messages for each row execute function private.joindre_piece();

-- Qui peut écrire à qui, en privé.
create function private.peut_ecrire(autre uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select autre is distinct from auth.uid() and private.role_de(autre) is not null and case private.mon_role()
    when 'ADMIN' then true when 'SECRETAIRE' then true
    when 'CLIENT' then private.role_de(autre) in ('ADMIN','SECRETAIRE','CHEF_DEPARTEMENT') or private.partage_projet(autre)
    when 'EMPLOYE' then private.role_de(autre) not in ('CLIENT','EMPLOYE')
    when 'CHEF_CHANTIER' then private.role_de(autre) <> 'CLIENT' or private.partage_projet(autre)
    when 'CHEF_DEPARTEMENT' then private.role_de(autre) <> 'CLIENT' or exists (select 1 from public.clients c where c.profil_id = autre
      and (private.gere_immo() or (private.gere_btp() and (c.types = '{}' or 'MAITRE_OUVRAGE' = any(c.types)))))
    else false end $$;
create function private.conversation_privee(x uuid, y uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  insert into public.conversations (genre, personne_a, personne_b) values ('PRIVEE', least(x, y), greatest(x, y)) on conflict (personne_a, personne_b) do nothing;
  select id into r from public.conversations where personne_a = least(x, y) and personne_b = greatest(x, y);
  return r;
end $$;
create function private.ouvrir_conversation(autre uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare r uuid;
begin
  select id into r from public.conversations where personne_a = least(autre, private.moi()) and personne_b = greatest(autre, private.moi());
  if r is not null then return r; end if;
  if not coalesce(private.peut_ecrire(autre), false) then raise exception 'Vous ne pouvez pas écrire à cette personne.' using errcode = '42501'; end if;
  return private.conversation_privee(auth.uid(), autre);
end $$;
create function public.ouvrir_conversation(autre uuid) returns uuid language sql security invoker set search_path = '' as $$ select private.ouvrir_conversation(autre) $$;

-- Rubrique d'une personne dans la messagerie.
create function private.categorie_personne(u uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when p.role = 'EMPLOYE' then 'OUVRIERS' when p.role <> 'CLIENT' then 'RESPONSABLES'
    when 'LOCATAIRE' = any(c.types) and not c.types && array['PROPRIETAIRE','MAITRE_OUVRAGE']::public.type_client[] then 'LOCATAIRES' else 'CLIENTS' end
  from public.profils p left join public.clients c on c.profil_id = p.id where p.id = u $$;
create function private.contacts() returns table (id uuid, nom text, role public.role_utilisateur, categorie text) language sql stable security definer set search_path = '' as $$
  select p.id, coalesce(nullif(trim(p.prenom || ' ' || p.nom), ''), 'Personne sans nom'), p.role, private.categorie_personne(p.id)
  from public.profils p where p.actif and private.peut_ecrire(p.id) order by 2 limit 2000 $$;
create function public.contacts_messagerie() returns table (id uuid, nom text, role public.role_utilisateur, categorie text)
  language sql stable security invoker set search_path = '' as $$ select * from private.contacts() $$;

create function private.mes_conversations() returns table (id uuid, genre public.genre_conversation, projet_id uuid, personne_id uuid, titre text, detail text, categorie text, dernier text, le timestamptz, non_lus int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.genre, c.projet_id, a.id, coalesce(p.nom, nullif(trim(a.prenom || ' ' || a.nom), ''), 'Personne sans nom'),
    case c.genre when 'EQUIPE' then 'Équipe du chantier' when 'SUIVI' then 'Suivi du chantier avec le client' else 'Conversation privée' end,
    case c.genre when 'EQUIPE' then 'EQUIPES' when 'SUIVI' then 'CLIENTS' else private.categorie_personne(a.id) end,
    coalesce(nullif(d.contenu, ''), d.piece_nom), d.created_at,
    (select count(*)::int from public.messages m where m.conversation_id = c.id and m.auteur_id is distinct from auth.uid()
      and m.created_at > coalesce((select l.lu_le from public.lectures l where l.fil = c.id and l.utilisateur_id = auth.uid()), '-infinity'))
  from public.conversations c left join public.projets p on p.id = c.projet_id
    left join public.profils a on a.id = case when c.personne_a = auth.uid() then c.personne_b else c.personne_a end
    left join lateral (select m.contenu, m.piece_nom, m.created_at from public.messages m where m.conversation_id = c.id order by m.created_at desc limit 1) d on true
  where private.acces_conversation(c.id) and (d.created_at is not null
    or (c.genre = 'EQUIPE' and p.statut in ('EN_ETUDE','EN_COURS','EN_PAUSE')) or (c.genre = 'SUIVI' and p.client_id is not null and p.statut <> 'ANNULE'))
  order by d.created_at desc nulls last, p.created_at desc limit 500 $$;
create function public.mes_conversations() returns table (id uuid, genre public.genre_conversation, projet_id uuid, personne_id uuid, titre text, detail text, categorie text, dernier text, le timestamptz, non_lus int)
  language sql stable security invoker set search_path = '' as $$ select * from private.mes_conversations() $$;

create policy lire on public.conversations for select to authenticated using (private.acces_conversation(id));
create policy lire on public.messages for select to authenticated using (private.acces_conversation(conversation_id));
create policy ecrire on public.messages for insert to authenticated with check (private.acces_conversation(conversation_id));
create policy supprimer on public.messages for delete to authenticated using ((auteur_id = (select private.moi()) and private.acces_conversation(conversation_id)) or private.modere_conversation(conversation_id));
create policy lire on public.pieces_jointes for select to authenticated using (private.acces_conversation(conversation_id) and (verifie or depose_par = (select private.moi())));
create policy deposer on public.pieces_jointes for insert to authenticated with check (private.acces_conversation(conversation_id) and private.dossier_fichier(chemin) = conversation_id);
create policy supprimer on public.pieces_jointes for delete to authenticated using ((depose_par = (select private.moi()) and private.acces_conversation(conversation_id)) or private.modere_conversation(conversation_id));

create function private.avertir_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.conversations; p public.projets; u uuid; texte text := coalesce(nullif(new.contenu, ''), 'Pièce jointe : ' || new.piece_nom); adresse text := '/espace/messages?fil=' || new.conversation_id;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if c.genre = 'PRIVEE' then
    perform private.notifier(case when c.personne_a = new.auteur_id then c.personne_b else c.personne_a end, 'Nouveau message de ' || new.auteur_nom, texte, adresse);
    return null;
  end if;
  select * into p from public.projets where id = c.projet_id;
  if p.conducteur_id is not null then perform private.notifier(p.conducteur_id, 'Nouveau message de ' || new.auteur_nom || ' (' || p.nom || ')', texte, adresse);
  else perform private.notifier_departement('BTP', 'Nouveau message de ' || new.auteur_nom || ' (' || p.nom || ')', texte, adresse); end if;
  if c.genre = 'SUIVI' then perform private.notifier(private.profil_client(p.client_id), 'Nouveau message de ' || new.auteur_nom, texte, adresse);
  else
    for u in select distinct e.profil_id from public.affectations a join public.employes e on e.id = a.employe_id
      where a.projet_id = p.id and e.profil_id is not null and (a.date_fin is null or a.date_fin >= current_date) loop
      perform private.notifier(u, 'Équipe ' || p.nom || ' : ' || new.auteur_nom, texte, adresse);
    end loop;
  end if;
  return null;
end $$;
create trigger avertir after insert on public.messages for each row execute function private.avertir_message();

-- Affectations et transferts ---------------------------------------------------------------------------
alter table public.affectations add projet_latitude double precision, add projet_longitude double precision, add conflit_accepte boolean not null default false;
update public.affectations a set projet_latitude = p.latitude, projet_longitude = p.longitude from public.projets p where p.id = a.projet_id;

create or replace function private.preparer_affectation() returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.affectations; e public.employes;
begin
  select nom, localisation, latitude, longitude into new.projet_nom, new.projet_lieu, new.projet_latitude, new.projet_longitude from public.projets where id = new.projet_id;
  if not new.conflit_accepte and (tg_op = 'INSERT' or (new.employe_id, new.date_debut) is distinct from (old.employe_id, old.date_debut) or new.date_fin is distinct from old.date_fin) then
    perform pg_advisory_xact_lock(hashtext('affectation:' || new.employe_id));
    select * into e from public.employes where id = new.employe_id;
    select * into c from public.affectations a where a.employe_id = new.employe_id and a.id <> new.id
      and daterange(a.date_debut, a.date_fin, '[]') && daterange(new.date_debut, new.date_fin, '[]') order by a.date_debut limit 1;
    if found then
      raise exception 'Conflit : % % est déjà sur le chantier « % » du % %. Transférez cette personne, changez les dates, ou cochez « Affecter malgré le conflit ».',
        e.prenom, e.nom, c.projet_nom, to_char(c.date_debut, 'DD/MM/YYYY'), coalesce('au ' || to_char(c.date_fin, 'DD/MM/YYYY'), '(sans date de fin)') using errcode = 'P0001', hint = 'CONFLIT';
    end if;
    if e.disponibilite = 'CONGE' and new.date_debut <= current_date then
      raise exception 'Conflit : % % est en congé. Changez les dates, ou cochez « Affecter malgré le conflit ».', e.prenom, e.nom using errcode = 'P0001', hint = 'CONFLIT';
    end if;
  end if;
  return new;
end $$;

-- Une affectation prévient l'ouvrier en privé et l'annonce à tout le personnel.
create or replace function private.apres_affectation() returns trigger language plpgsql security definer set search_path = '' as $$
declare e public.employes; ancien text := nullif(current_setting('duc.transfert', true), ''); periode text; texte text;
begin
  if tg_op <> 'DELETE' then perform private.maj_disponibilite(new.employe_id); end if;
  if tg_op <> 'INSERT' then perform private.maj_disponibilite(old.employe_id); end if;
  if tg_op = 'DELETE' then return null; end if;
  select * into e from public.employes where id = new.employe_id;
  periode := 'à partir du ' || to_char(new.date_debut, 'DD/MM/YYYY') || coalesce(', jusqu''au ' || to_char(new.date_fin, 'DD/MM/YYYY'), '');
  if tg_op = 'INSERT' then
    insert into public.annonces (type, audience, titre, contenu, projet_id, auteur_id) values ('AFFECTATION', 'PERSONNEL',
      left(case when ancien is null then 'Affectation : ' else 'Transfert : ' end || e.prenom || ' ' || e.nom, 150),
      e.prenom || ' ' || e.nom || ' (' || e.specialite || ') ' || coalesce('quitte le chantier « ' || ancien || ' » et ', '') || 'rejoint le chantier « ' || new.projet_nom || ' » '
        || periode || '. Fonction : ' || new.fonction || '.', new.projet_id, auth.uid());
    texte := 'Bonjour ' || e.prenom || '. ' || case when ancien is null then 'Vous êtes affecté au chantier « ' else 'Vous quittez le chantier « ' || ancien || ' » pour rejoindre le chantier « ' end || new.projet_nom || ' »'
      || coalesce(', ' || nullif(new.projet_lieu, ''), '') || ', ' || periode || '. Fonction : ' || new.fonction || '. L''itinéraire est dans « Mon travail ».';
  elsif ancien is null and pg_trigger_depth() = 1 and ((new.date_debut, new.fonction) is distinct from (old.date_debut, old.fonction) or new.date_fin is distinct from old.date_fin) then
    texte := 'Bonjour ' || e.prenom || '. Votre affectation au chantier « ' || new.projet_nom || ' » a changé : ' || periode || '. Fonction : ' || new.fonction || '.';
  end if;
  if texte is not null and auth.uid() is not null and e.profil_id <> auth.uid() and private.role_de(e.profil_id) is not null then
    insert into public.messages (conversation_id, auteur_id, contenu) values (private.conversation_privee(auth.uid(), e.profil_id), auth.uid(), left(texte, 2000));
  end if;
  return null;
end $$;

create function public.transferer_ouvrier(affectation uuid, vers uuid, le date, fonction_ text, fin date default null) returns uuid language plpgsql security invoker set search_path = '' as $$
declare a public.affectations; r uuid;
begin
  select * into a from public.affectations where id = affectation;
  if not found then raise exception 'Vous n''avez pas le droit de faire cette action.' using errcode = '42501'; end if;
  if a.projet_id = vers then raise exception 'Choisissez un autre chantier.' using errcode = '23514'; end if;
  if le < a.date_debut then raise exception 'Le transfert ne peut pas précéder le début de l''affectation actuelle (%).', to_char(a.date_debut, 'DD/MM/YYYY') using errcode = '23514'; end if;
  if a.date_fin < le then raise exception 'Cette affectation se termine avant la date du transfert. Créez une nouvelle affectation.' using errcode = '23514'; end if;
  perform set_config('duc.transfert', a.projet_nom, true);
  update public.affectations set date_fin = greatest(le - 1, date_debut) where id = a.id;
  if not found then raise exception 'Vous n''avez pas le droit de faire cette action.' using errcode = '42501'; end if;
  insert into public.affectations (employe_id, projet_id, fonction, date_debut, date_fin, conflit_accepte) values (a.employe_id, vers, fonction_, le, fin, le = a.date_debut) returning id into r;
  perform set_config('duc.transfert', '', true);
  return r;
end $$;

drop trigger renommer on public.projets;
create or replace function private.renommer_chantier() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.affectations set projet_nom = new.nom where projet_id = new.id;
  update public.taches set projet_nom = new.nom where projet_id = new.id;
  return null;
end $$;
create trigger renommer after update of nom, localisation, latitude, longitude on public.projets for each row
  when ((old.nom, old.localisation) is distinct from (new.nom, new.localisation) or old.latitude is distinct from new.latitude or old.longitude is distinct from new.longitude) execute function private.renommer_chantier();

-- Annonces et accusés de lecture --------------------------------------------------------------------------
alter table public.annonces alter audience set default 'TOUS';
create table public.lectures_annonces (
  annonce_id uuid not null references public.annonces(id) on delete cascade,
  utilisateur_id uuid not null default auth.uid() references public.profils(id) on delete cascade,
  lu_le timestamptz not null default now(),
  primary key (annonce_id, utilisateur_id)
);
create index on public.lectures_annonces (utilisateur_id);
create function private.destinataires(a public.annonces) returns setof uuid language sql stable security definer set search_path = '' as $$
  select u.id from public.profils u where u.actif and u.id is distinct from a.auteur_id
    and (a.audience = 'TOUS' or (a.audience = 'CLIENTS' and u.role = 'CLIENT') or (a.audience = 'PERSONNEL' and u.role <> 'CLIENT'))
    and (a.projet_id is null or a.audience = 'PERSONNEL' or exists (select 1 from public.projets x where x.id = a.projet_id and u.id in (private.profil_client(x.client_id), x.conducteur_id))) $$;
create function private.suit_annonce(a public.annonces) returns boolean language sql stable security definer set search_path = '' as $$
  select private.est_admin() or private.est_secretaire() or (a.auteur_id = auth.uid() and private.est_personnel()) $$;
create function private.bilan_annonces() returns table (annonce_id uuid, lus int, total int) language sql stable security definer set search_path = '' as $$
  select a.id, (select count(*)::int from public.lectures_annonces l where l.annonce_id = a.id and l.utilisateur_id is distinct from a.auteur_id), (select count(*)::int from private.destinataires(a))
  from (select * from public.annonces order by created_at desc limit 200) a where private.suit_annonce(a) $$;
create function private.lecteurs_annonce(a_ uuid) returns table (nom text, role public.role_utilisateur, lu_le timestamptz) language sql stable security definer set search_path = '' as $$
  select private.nom_de(d.u), p.role, l.lu_le from public.annonces a cross join lateral private.destinataires(a) d(u) join public.profils p on p.id = d.u
    left join public.lectures_annonces l on l.annonce_id = a.id and l.utilisateur_id = d.u
  where a.id = a_ and private.suit_annonce(a) order by l.lu_le nulls last, 1 limit 2000 $$;
create function public.bilan_annonces() returns table (annonce_id uuid, lus int, total int) language sql stable security invoker set search_path = '' as $$ select * from private.bilan_annonces() $$;
create function public.lecteurs_annonce(annonce uuid) returns table (nom text, role public.role_utilisateur, lu_le timestamptz) language sql stable security invoker set search_path = '' as $$ select * from private.lecteurs_annonce(annonce) $$;
create policy lire on public.lectures_annonces for select to authenticated using (utilisateur_id = (select private.moi()));
create policy creer on public.lectures_annonces for insert to authenticated with check (utilisateur_id = (select private.moi()) and exists (select 1 from public.annonces a where a.id = annonce_id));

drop policy lire on public.annonces; drop policy publier on public.annonces; drop policy supprimer on public.annonces;
create policy lire on public.annonces for select to authenticated using ((select private.est_admin()) or (select private.est_secretaire()) or auteur_id = (select private.moi())
  or (audience = 'PERSONNEL' and (select private.est_personnel()))
  or (audience = 'TOUS' and (select private.moi()) is not null and (projet_id is null or private.acces_projet(projet_id)))
  or (audience = 'CLIENTS' and (select private.mon_role()) = 'CLIENT' and (projet_id is null or private.acces_projet(projet_id))));
create policy publier on public.annonces for insert to authenticated with check (type = 'GENERALE' and ((select private.est_admin()) or (select private.est_secretaire())
  or ((select private.mon_role()) = 'CHEF_DEPARTEMENT' and audience = 'PERSONNEL') or (projet_id is not null and private.gere_projet(projet_id))));
create policy supprimer on public.annonces for delete to authenticated using ((select private.est_admin()) or (auteur_id = (select private.moi()) and type = 'GENERALE' and (select private.est_personnel())));
drop trigger avertir on public.annonces;
create function private.avertir_annonce() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (utilisateur_id, titre, corps, lien) select d, new.titre, left(new.contenu, 200), '/espace/annonces' from private.destinataires(new) d where d is distinct from auth.uid();
  return null;
end $$;
create trigger avertir after insert on public.annonces for each row execute function private.avertir_annonce();

-- Documents : dossier d'un bien, choix des lecteurs, versions -------------------------------------------------
create type public.lecteur_document as enum ('CLIENT','EQUIPE','PROPRIETAIRE','LOCATAIRE');
drop policy lire on public.documents; drop policy deposer on public.documents; drop policy supprimer on public.documents;
drop trigger avertir on public.documents;
alter table public.documents add lecteurs public.lecteur_document[] not null default '{}', add serie uuid, add version int not null default 1, add derniere boolean not null default true;
update public.documents set lecteurs = case when visible_client then array['CLIENT']::public.lecteur_document[] else '{}' end, serie = id;
alter table public.documents drop column visible_client, alter serie set not null, drop constraint documents_check,
  add constraint documents_check check (num_nonnulls(projet_id, client_id) = 1 or (num_nonnulls(projet_id, client_id) = 0 and bien_id is not null)),
  drop constraint documents_bien_id_fkey, add constraint documents_bien_id_fkey foreign key (bien_id) references public.biens(id) on delete restrict;
alter table public.documents alter dossier set expression as (coalesce(projet_id, client_id, bien_id));
create unique index documents_versions on public.documents (serie, version);
create index on public.documents (dossier);

create or replace function private.gere_dossier(d uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case when d is null then false when private.est_secretaire() then true
    when exists (select 1 from public.projets where id = d) then private.gere_projet(d)
    when exists (select 1 from public.clients where id = d) or exists (select 1 from public.biens where id = d) then private.gere_immo() else false end $$;
-- Locataire actuel ou acheteur d'un bien.
create function private.occupe_bien(b uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.baux x where x.bien_id = b and x.locataire_id = private.mon_client() and x.statut = 'ACTIF' and (x.date_fin is null or x.date_fin >= current_date))
    or exists (select 1 from public.ventes x where x.bien_id = b and x.acheteur_id = private.mon_client() and x.statut <> 'ANNULEE') $$;
create function private.lit_document(p uuid, c uuid, b uuid, l public.lecteur_document[]) returns boolean language sql stable security definer set search_path = '' as $$
  select case when p is not null then ('CLIENT' = any(l) and exists (select 1 from public.projets x where x.id = p and x.client_id = private.mon_client())) or ('EQUIPE' = any(l) and private.est_affecte(p))
    when c is not null then 'CLIENT' = any(l) and c = private.mon_client()
    else ('PROPRIETAIRE' = any(l) and private.possede_bien(b)) or ('LOCATAIRE' = any(l) and private.occupe_bien(b)) end $$;
create policy lire on public.documents for select to authenticated using (private.gere_dossier(dossier) or private.lit_document(projet_id, client_id, bien_id, lecteurs)
  or (depose_par = (select private.moi()) and private.acces_dossier(dossier)));
create policy deposer on public.documents for insert to authenticated with check (private.acces_dossier(coalesce(projet_id, client_id, bien_id)) and private.dossier_fichier(chemin) = coalesce(projet_id, client_id, bien_id));
drop policy modifier on public.documents;
create policy modifier on public.documents for update to authenticated using (private.gere_dossier(dossier)) with check (private.gere_dossier(coalesce(projet_id, client_id, bien_id)));
-- La secrétaire classe et valide, mais n'efface pas les documents des autres.
create policy supprimer on public.documents for delete to authenticated using ((private.gere_dossier(dossier) and not (select private.est_secretaire()))
  or (depose_par = (select private.moi()) and (statut = 'EN_ATTENTE' or (select private.est_secretaire()))));

create or replace function private.proteger_document() returns trigger language plpgsql security definer set search_path = '' as $$
declare d public.documents;
begin
  if tg_op = 'INSERT' then
    new.version := 1; new.derniere := true;
    if new.serie is not null and new.serie <> new.id then
      perform pg_advisory_xact_lock(hashtext('document:' || new.serie));
      select * into d from public.documents where serie = new.serie order by version desc limit 1;
      if not found or d.dossier <> coalesce(new.projet_id, new.client_id, new.bien_id) or (auth.uid() is not null and not private.gere_dossier(d.dossier)) then
        raise exception 'Cette version ne correspond à aucun document du dossier.' using errcode = '42501';
      end if;
      new.version := d.version + 1;
    else new.serie := new.id; end if;
  end if;
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.depose_par := auth.uid(); new.verifie := false; new.created_at := now();
    if not private.gere_dossier(coalesce(new.projet_id, new.client_id, new.bien_id)) then
      new.statut := 'EN_ATTENTE'; new.lecteurs := '{CLIENT}'; new.motif_rejet := null; if num_nonnulls(new.projet_id, new.client_id) = 1 then new.bien_id := null; end if;
    end if;
  elsif pg_trigger_depth() = 1 then
    new.depose_par := old.depose_par; new.verifie := old.verifie; new.chemin := old.chemin; new.client_id := old.client_id; new.bien_id := old.bien_id;
    new.projet_id := old.projet_id; new.mime := old.mime; new.taille := old.taille; new.created_at := old.created_at;
    new.serie := old.serie; new.version := old.version; new.derniere := old.derniere;
  end if;
  return new;
end $$;
-- Seule la dernière version est mise en avant ; les personnes autorisées sont les mêmes pour toutes les versions.
create function private.ranger_versions() returns trigger language plpgsql security definer set search_path = '' as $$
declare s uuid := coalesce(new.serie, old.serie); m int;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  select max(version) into m from public.documents where serie = s;
  update public.documents set derniere = (version = m) where serie = s and derniere <> (version = m);
  if tg_op <> 'DELETE' then update public.documents set lecteurs = new.lecteurs where serie = s and id <> new.id and lecteurs <> new.lecteurs; end if;
  return null;
end $$;
create trigger ranger after insert or delete or update of lecteurs on public.documents for each row execute function private.ranger_versions();

create function private.avertir_document() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets; u uuid; adresse text := '/espace/documents'; titre text := case when new.version > 1 then 'Nouvelle version d''un document' else 'Nouveau document' end;
begin
  if tg_op = 'UPDATE' then
    if new.statut <> old.statut then
      perform private.notifier(new.depose_par, case new.statut when 'APPROUVE' then 'Document approuvé' when 'REJETE' then 'Document rejeté' else 'Document à revoir' end, new.nom || coalesce(' : ' || new.motif_rejet, ''), adresse);
    end if;
    return null;
  end if;
  if new.projet_id is not null then
    select * into p from public.projets where id = new.projet_id;
    if new.depose_par = private.profil_client(p.client_id) then
      adresse := '/espace/chantiers/' || p.id || '?onglet=documents';
      if p.conducteur_id is null then perform private.notifier_departement('BTP', 'Document à valider', new.nom, adresse); else perform private.notifier(p.conducteur_id, 'Document à valider', new.nom, adresse); end if;
      return null;
    end if;
    if 'CLIENT' = any(new.lecteurs) then perform private.notifier(private.profil_client(p.client_id), titre, new.nom, adresse); end if;
    if 'EQUIPE' = any(new.lecteurs) then
      for u in select distinct e.profil_id from public.affectations a join public.employes e on e.id = a.employe_id where a.projet_id = p.id and e.profil_id is not null and (a.date_fin is null or a.date_fin >= current_date) loop
        perform private.notifier(u, titre, new.nom || ' (' || p.nom || ')', adresse);
      end loop;
    end if;
  elsif new.client_id is not null then
    if new.depose_par = private.profil_client(new.client_id) then perform private.notifier_departement('IMMOBILIER', 'Document à valider', new.nom, adresse);
    elsif 'CLIENT' = any(new.lecteurs) then perform private.notifier(private.profil_client(new.client_id), titre, new.nom, adresse); end if;
  else
    if 'PROPRIETAIRE' = any(new.lecteurs) then perform private.notifier((select private.profil_client(proprietaire_id) from public.biens where id = new.bien_id), titre, new.nom, adresse); end if;
    if 'LOCATAIRE' = any(new.lecteurs) then
      for u in select private.profil_client(x.locataire_id) from public.baux x where x.bien_id = new.bien_id and x.statut = 'ACTIF' and (x.date_fin is null or x.date_fin >= current_date)
        union select private.profil_client(v.acheteur_id) from public.ventes v where v.bien_id = new.bien_id and v.statut <> 'ANNULEE' loop
        perform private.notifier(u, titre, new.nom, adresse);
      end loop;
    end if;
  end if;
  return null;
end $$;
create trigger avertir after insert or update on public.documents for each row execute function private.avertir_document();

-- Stock : chaque entrée et chaque sortie laisse une trace ------------------------------------------------------
create type public.sens_mouvement as enum ('ENTREE','SORTIE','INVENTAIRE');
create table public.mouvements_stock (
  id uuid primary key default gen_random_uuid(),
  stock_id uuid not null references public.stock(id) on delete cascade,
  sens public.sens_mouvement not null,
  quantite numeric(12,2) not null check (quantite >= 0 and (quantite > 0 or sens = 'INVENTAIRE')),
  solde numeric(12,2) not null default 0,
  projet_id uuid references public.projets(id) on delete set null,
  date_mouvement date not null default current_date,
  note text check (char_length(note) <= 300),
  auteur_id uuid default auth.uid() references public.profils(id) on delete set null, auteur_nom text not null default '',
  created_at timestamptz not null default now()
);
create index on public.mouvements_stock (stock_id, created_at desc);
create index on public.mouvements_stock (projet_id);
create index on public.mouvements_stock (auteur_id);
create trigger signer before insert on public.mouvements_stock for each row execute function private.signer();
create function private.appliquer_mouvement() returns trigger language plpgsql security definer set search_path = '' as $$
declare s public.stock; n numeric;
begin
  select * into s from public.stock where id = new.stock_id for update;
  n := case new.sens when 'ENTREE' then s.quantite + new.quantite when 'SORTIE' then s.quantite - new.quantite else new.quantite end;
  if n < 0 then raise exception 'Il ne reste que % % de « % » en stock.', trim(to_char(s.quantite, 'FM999999990.##'), '.'), s.unite, s.nom using errcode = '23514'; end if;
  new.solde := n;
  if new.sens <> 'SORTIE' then new.projet_id := null; end if;
  update public.stock set quantite = n, date_appro = case when new.sens = 'ENTREE' then greatest(coalesce(date_appro, new.date_mouvement), new.date_mouvement) else date_appro end where id = s.id;
  return new;
end $$;
create trigger z_appliquer before insert on public.mouvements_stock for each row execute function private.appliquer_mouvement();
create function private.suivre_stock() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.quantite > 0 then insert into public.mouvements_stock (stock_id, sens, quantite, note) values (new.id, 'INVENTAIRE', new.quantite, 'Quantité de départ'); end if;
  elsif new.quantite <= new.seuil_alerte and old.quantite > old.seuil_alerte then
    perform private.notifier_departement('BTP', 'Stock bas : ' || new.nom, 'Il reste ' || trim(to_char(new.quantite, 'FM999999990.##'), '.') || ' ' || new.unite || '.', '/espace/moyens');
  end if;
  return null;
end $$;
create trigger suivre after insert or update of quantite on public.stock for each row execute function private.suivre_stock();
create function private.proteger_stock() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and pg_trigger_depth() = 1 then new.quantite := old.quantite; end if;
  return new;
end $$;
create trigger proteger before update on public.stock for each row execute function private.proteger_stock();
create policy lire on public.mouvements_stock for select to authenticated using ((select private.encadre_btp()));
create policy creer on public.mouvements_stock for insert to authenticated with check ((select private.gere_btp()) or (sens = 'SORTIE' and projet_id is not null and private.gere_projet(projet_id)));

-- Machines : pannes et entretiens -----------------------------------------------------------------------------
create type public.genre_intervention as enum ('PANNE','ENTRETIEN');
create table public.interventions_machine (
  id uuid primary key default gen_random_uuid(),
  machine_id uuid not null references public.machines(id) on delete cascade,
  genre public.genre_intervention not null,
  description text not null check (char_length(description) between 3 and 1000),
  date_debut date not null default current_date, date_fin date,
  cout numeric(14,0) check (cout >= 0),
  auteur_id uuid default auth.uid() references public.profils(id) on delete set null, auteur_nom text not null default '',
  created_at timestamptz not null default now(),
  check (date_fin is null or date_fin >= date_debut)
);
create index on public.interventions_machine (machine_id, date_debut desc);
create index on public.interventions_machine (auteur_id);
create unique index interventions_une_ouverte on public.interventions_machine (machine_id, genre) where (date_fin is null);
create trigger signer before insert or update on public.interventions_machine for each row execute function private.signer();
create function private.gere_machine(m uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.gere_btp() or exists (select 1 from public.machines x where x.id = m and x.projet_id is not null and private.gere_projet(x.projet_id)) $$;
create function private.apres_intervention() returns trigger language plpgsql security definer set search_path = '' as $$
declare m uuid := coalesce(new.machine_id, old.machine_id); nom text;
begin
  update public.machines x set etat = case when exists (select 1 from public.interventions_machine i where i.machine_id = m and i.genre = 'PANNE' and i.date_fin is null) then 'EN_PANNE'
      when exists (select 1 from public.interventions_machine i where i.machine_id = m and i.genre = 'ENTRETIEN' and i.date_fin is null) then 'MAINTENANCE' else 'FONCTIONNEL' end::public.etat_machine,
    derniere_maintenance = coalesce((select max(i.date_fin) from public.interventions_machine i where i.machine_id = m and i.genre = 'ENTRETIEN'), x.derniere_maintenance)
  where x.id = m returning x.type into nom;
  if tg_op = 'INSERT' and new.genre = 'PANNE' and new.date_fin is null then perform private.notifier_departement('BTP', 'Machine en panne : ' || nom, new.description, '/espace/moyens?onglet=pannes'); end if;
  return null;
end $$;
create trigger etat after insert or update or delete on public.interventions_machine for each row execute function private.apres_intervention();
create policy lire on public.interventions_machine for select to authenticated using ((select private.encadre_btp()));
create policy creer on public.interventions_machine for insert to authenticated with check (private.gere_machine(machine_id));
create policy modifier on public.interventions_machine for update to authenticated using (private.gere_machine(machine_id)) with check (private.gere_machine(machine_id));
create policy supprimer on public.interventions_machine for delete to authenticated using ((select private.gere_btp()));

-- Secrétariat : lecture des dossiers utiles et saisie des paiements ----------------------------------------------
create policy lire_secretariat on public.clients for select to authenticated using ((select private.est_secretaire()));
create policy lire_secretariat on public.biens for select to authenticated using ((select private.est_secretaire()));
create policy lire_secretariat on public.baux for select to authenticated using ((select private.est_secretaire()));
create policy lire_secretariat on public.ventes for select to authenticated using ((select private.est_secretaire()));
create policy lire_secretariat on public.factures for select to authenticated using ((select private.est_secretaire()) and statut <> 'BROUILLON');
create policy lire_secretariat on public.paiements for select to authenticated using ((select private.est_secretaire()));
create policy saisir_secretariat on public.paiements for insert to authenticated with check ((select private.est_secretaire()));
-- Nom et référence des chantiers seulement : la secrétaire ne voit ni les budgets ni les dépenses.
create function private.dossiers_chantiers() returns table (id uuid, nom text, reference text) language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, p.reference from public.projets p where (private.est_secretaire() or private.acces_projet(p.id) or private.est_affecte(p.id)) order by p.created_at desc limit 1000 $$;
create function public.dossiers_chantiers() returns table (id uuid, nom text, reference text) language sql stable security invoker set search_path = '' as $$ select * from private.dossiers_chantiers() $$;

-- Loyers sans paiement complet depuis 12 mois au plus, avec les droits de la personne connectée.
create function public.loyers_impayes() returns table (bail_id uuid, periode date, reste numeric) language sql stable security invoker set search_path = '' as $$
  select b.id, m::date, b.loyer_mensuel - coalesce(p.paye, 0) from public.baux b
    cross join lateral generate_series(greatest(date_trunc('month', b.date_debut), date_trunc('month', current_date) - interval '11 months'), least(date_trunc('month', current_date), date_trunc('month', coalesce(b.date_fin, current_date))), interval '1 month') m
    left join lateral (select sum(x.montant) as paye from public.paiements x where x.bail_id = b.id and x.nature = 'LOYER' and x.statut = 'VALIDE' and x.periode = m::date) p on true
  where b.statut = 'ACTIF' and b.date_debut <= current_date and b.loyer_mensuel > coalesce(p.paye, 0) order by 2, 1 $$;

-- Fichiers de la messagerie
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  select 'messages', 'messages', false, file_size_limit, allowed_mime_types from storage.buckets where id = 'documents' on conflict (id) do nothing;
create policy messages_lire on storage.objects for select to authenticated using (bucket_id = 'messages' and exists (select 1 from public.pieces_jointes p where p.chemin = objects.name));
create policy messages_deposer on storage.objects for insert to authenticated with check (bucket_id = 'messages' and private.acces_conversation(private.dossier_fichier(name)));
create policy messages_supprimer on storage.objects for delete to authenticated using (bucket_id = 'messages' and exists (select 1 from public.pieces_jointes p where p.chemin = objects.name
  and (p.depose_par = (select auth.uid()) or private.modere_conversation(p.conversation_id))));

-- Avertissements : messages, annonces et documents ont maintenant leur propre fonction.
create or replace function private.avertir() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.projets; f public.factures; lien text;
begin
  if tg_table_name = 'contacts' then
    perform private.notifier_admins('Nouveau message du site', new.sujet, '/espace/demandes'); return null;
  elsif tg_table_name = 'demandes_immo' then
    perform private.notifier_departement('IMMOBILIER', 'Nouvelle demande immobilière', new.message, '/espace/demandes'); return null;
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
  if tg_table_name = 'rapports' then
    perform private.notifier(private.profil_client(p.client_id), 'Nouveau rapport de chantier', p.nom, lien || '?onglet=rapports');
  elsif tg_table_name = 'factures' then
    if tg_op = 'UPDATE' and old.statut = 'BROUILLON' and new.statut = 'EN_ATTENTE' then
      perform private.notifier(private.profil_client(p.client_id), case new.type when 'DEVIS' then 'Nouveau devis ' else 'Nouvelle facture ' end || new.numero, new.objet, '/espace/factures/' || new.id);
    end if;
  end if;
  return null;
end $$;

-- La secrétaire ne peut pas non plus effacer directement le fichier d'un autre dans le stockage.
drop policy duc_supprimer on storage.objects;
create policy duc_supprimer on storage.objects for delete to authenticated using (
  (bucket_id = 'vitrine' and (select private.gere_immo()))
  or (bucket_id = 'photos-chantier' and private.gere_projet(private.dossier_fichier(name)))
  or (bucket_id = 'documents' and exists (select 1 from public.documents d where d.chemin = objects.name
    and ((private.gere_dossier(d.dossier) and not (select private.est_secretaire()))
      or (d.depose_par = (select auth.uid()) and (d.statut = 'EN_ATTENTE' or (select private.est_secretaire())))))));

-- Journal, droits de table et d'exécution
do $$ declare t text[]; begin
  foreach t slice 1 in array array[['mouvements_stock','Mouvement de stock'],['interventions_machine','Panne ou entretien']] loop
    execute format('create trigger journal after insert or update or delete on public.%I for each row execute function private.journaliser(%L)', t[1], t[2]);
  end loop;
end $$;
do $$ declare t text; begin
  foreach t in array array['conversations','pieces_jointes','lectures_annonces','mouvements_stock','interventions_machine'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
grant insert on public.pieces_jointes, public.lectures_annonces, public.mouvements_stock, public.interventions_machine to authenticated;
grant update on public.interventions_machine to authenticated;
grant delete on public.pieces_jointes, public.interventions_machine to authenticated;

revoke execute on all functions in schema private from public;
grant execute on function private.est_secretaire(), private.est_affecte(uuid), private.acces_conversation(uuid), private.modere_conversation(uuid), private.ouvrir_conversation(uuid), private.contacts(), private.mes_conversations(),
  private.bilan_annonces(), private.lecteurs_annonce(uuid), private.lit_document(uuid, uuid, uuid, public.lecteur_document[]), private.gere_machine(uuid), private.dossiers_chantiers() to authenticated, service_role;
revoke execute on function public.ouvrir_conversation(uuid), public.contacts_messagerie(), public.mes_conversations(), public.transferer_ouvrier(uuid, uuid, date, text, date), public.bilan_annonces(),
  public.lecteurs_annonce(uuid), public.dossiers_chantiers(), public.loyers_impayes() from public, anon;
grant execute on function public.ouvrir_conversation(uuid), public.contacts_messagerie(), public.mes_conversations(), public.transferer_ouvrier(uuid, uuid, date, text, date), public.bilan_annonces(),
  public.lecteurs_annonce(uuid), public.dossiers_chantiers(), public.loyers_impayes() to authenticated, service_role;
