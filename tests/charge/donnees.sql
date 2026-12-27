-- Données FICTIVES pour les essais de charge. Base LOCALE seulement (voir donnees.mjs).
-- 1 000 comptes qui se connectent, 1 000 comptes dormants, et plusieurs années d'activité inventée.
begin;
set local session_replication_role = replica;
set local statement_timeout = '120s';
create temp table gens on commit drop as
select gen_random_uuid() id, gen_random_uuid() fiche, genre, n, genre || n || '@charge.test' email from (
  select 'client' genre, generate_series(1, 600) n union all select 'location', generate_series(1, 250) union all select 'employe', generate_series(1, 120)
  union all select 'chef', generate_series(1, 20) union all select 'btp', generate_series(1, 2) union all select 'immo', generate_series(1, 2) union all select 'secretaire', generate_series(1, 6)
  union all select 'dormant', generate_series(1, 1000)) g;
create index on gens (genre, n);
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email, m.h, now(), '{"provider":"email","providers":["email"]}', '{}', now() - interval '1 year', now(), '', '', '', ''
from gens, (select extensions.crypt(:'secret', extensions.gen_salt('bf', 10)) h) m;
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now(), now() from gens;
insert into public.profils (id, email, prenom, nom, role, departement, created_at, espace_client, espace_location)
select id, email, initcap(genre), 'Fictif ' || n, (case genre when 'employe' then 'EMPLOYE' when 'chef' then 'CHEF_CHANTIER' when 'btp' then 'CHEF_DEPARTEMENT' when 'immo' then 'CHEF_DEPARTEMENT' when 'secretaire' then 'SECRETAIRE' else 'CLIENT' end)::role_utilisateur,
  (case genre when 'btp' then 'BTP' when 'immo' then 'IMMOBILIER' end)::departement, now() - interval '1 year', genre <> 'location', genre = 'location' from gens;
insert into public.clients (id, profil_id, types, prenom, nom, email, created_at)
select fiche, id, (case when genre = 'location' then '{LOCATAIRE}' else '{MAITRE_OUVRAGE}' end)::type_client[], initcap(genre), 'Fictif ' || n, email, now() - interval '1 year' from gens where genre in ('client', 'location', 'dormant');
insert into public.employes (id, profil_id, prenom, nom, specialite, disponibilite) select fiche, id, 'Employe', 'Fictif ' || n, (array['Maçon','Ferrailleur','Coffreur','Plombier','Électricien'])[1 + n % 5], 'EN_MISSION' from gens where genre = 'employe';

create temp table chantiers on commit drop as
select gen_random_uuid() id, c.n, c.id profil, c.fiche, g.id chef, c.n <= 240 actif from gens c join gens g on g.genre = 'chef' and g.n = 1 + c.n % 20 where c.genre = 'client';
insert into public.projets (id, reference, nom, type_projet, localisation, latitude, longitude, client_id, conducteur_id, statut, date_debut, date_livraison, avancement, budget_total, created_at)
select id, 'CHG-' || n, 'Chantier fictif ' || n, 'Villa', 'Lomé', 6.1 + n * 0.0003, 1.1 + n * 0.0003, fiche, chef, (case when actif then 'EN_COURS' else 'TERMINE' end)::statut_projet, current_date - 200, current_date + 100, n % 100, 20000000 + n * 1000, now() - n * interval '8 hours' from chantiers;
insert into public.main_oeuvre (projet_id, montant) select id, 1000000 from chantiers;
insert into public.jalons (projet_id, nom, statut, ordre, date_prevue) select id, 'Étape ' || k, (case when k < 4 then 'TERMINE' when k = 4 then 'EN_COURS' else 'A_VENIR' end)::statut_jalon, k, current_date - 120 + k * 30 from chantiers, generate_series(1, 6) k;
insert into public.depenses (projet_id, libelle, categorie, montant, date_depense) select id, 'Achat fictif ' || k, 'Matériaux', 10000 * k, current_date - k * 5 from chantiers, generate_series(1, 20) k;
insert into public.materiaux (projet_id, nom, quantite, unite, statut) select id, 'Matériau ' || k, k * 10, 'sacs', 'RECU' from chantiers, generate_series(1, 5) k;
insert into public.factures (numero, type, projet_id, objet, statut, date_emission, date_echeance, total_ht, total_ttc) select 'CHG-' || t || '-' || n || '-' || k, t::type_facture, id, 'Tranche ' || k, 'EN_ATTENTE', current_date - k * 20, current_date + 20, 1000000, 1180000 from chantiers, generate_series(1, 2) k, unnest(array['DEVIS', 'FACTURE']) t;
insert into public.affectations (employe_id, projet_id, projet_nom, projet_lieu, fonction, date_debut, date_fin)
select e.fiche, c.id, 'Chantier fictif ' || c.n, 'Lomé', 'Maçonnerie', current_date - 30 * k, case when k > 1 then current_date - 30 * k + 29 end from gens e, generate_series(1, 6) k, lateral (select * from chantiers c where c.n = 1 + ((e.n * 2 + k * 40) % 240)) c where e.genre = 'employe';
insert into public.taches (titre, projet_id, projet_nom, employe_id, statut, priorite, echeance, departement) select 'Tâche fictive ' || k, c.id, 'Chantier fictif ' || c.n, e.fiche, (case when k % 4 = 0 then 'A_FAIRE' else 'TERMINEE' end)::statut_tache, 'NORMALE', current_date - 30 + k, 'BTP'
from gens e, generate_series(1, 20) k, lateral (select * from chantiers c where c.n = 1 + ((e.n * 2 + 40) % 240)) c where e.genre = 'employe';
insert into public.stock_chantier (id, projet_id, nom, unite, quantite, seuil_alerte) select gen_random_uuid(), id, 'Matériau ' || k, 'sacs', 50, 20 from chantiers, generate_series(1, 5) k where actif;
insert into public.rapports_soir (id, projet_id, jour, statut, travaille, travaux, auteur_id, auteur_nom, created_at) select gen_random_uuid(), id, current_date - k, 'ENVOYE', true, 'Travaux fictifs du jour ' || k, chef, 'Chef Fictif', now() - k * interval '1 day' from chantiers, generate_series(1, 40) k where actif;
insert into public.rapports_client (rapport_id, projet_id, jour, travaux, envoye_le) select id, projet_id, jour, travaux, created_at from public.rapports_soir where auteur_nom = 'Chef Fictif';
insert into public.releves_stock (stock_id, projet_id, rapport_id, jour, avant, recu, utilise, auteur_id, auteur_nom) select s.id, s.projet_id, r.id, r.jour, 50, 5, 5, r.auteur_id, r.auteur_nom from public.stock_chantier s join public.rapports_soir r on r.projet_id = s.projet_id where r.auteur_nom = 'Chef Fictif';

insert into public.conversations (genre, projet_id) select t::genre_conversation, id from chantiers, unnest(array['EQUIPE', 'SUIVI']) t;
insert into public.messages (conversation_id, auteur_id, auteur_nom, contenu, created_at) select v.id, case when k % 2 = 0 or v.genre = 'EQUIPE' then c.chef else c.profil end, 'Personne fictive', 'Message fictif numéro ' || k, now() - k * interval '7 hours' from chantiers c join public.conversations v on v.projet_id = c.id, generate_series(1, 40) k;
insert into public.conversations (genre, personne_a, personne_b) select 'PRIVEE', least(g.id, d.id), greatest(g.id, d.id) from gens g join gens d on d.genre = case when g.genre = 'location' then 'immo' else 'btp' end and d.n = 1 + g.n % 2 where g.genre in ('client', 'location', 'employe');
insert into public.messages (conversation_id, auteur_id, auteur_nom, contenu, created_at) select v.id, case when k % 2 = 0 then v.personne_a else v.personne_b end, 'Personne fictive', 'Message privé fictif ' || k, now() - k * interval '9 hours' from public.conversations v, generate_series(1, 10) k where v.genre = 'PRIVEE' and v.personne_a in (select id from gens);
insert into public.lectures (fil, utilisateur_id, lu_le) select v.id, p, now() - interval '2 days' from public.conversations v, lateral unnest(array[v.personne_a, v.personne_b]) p where v.genre = 'PRIVEE' and v.personne_a in (select id from gens);

create temp table logements on commit drop as select gen_random_uuid() id, gen_random_uuid() bail, l.n, l.fiche from (select generate_series(1, 500) n) x left join gens l on l.genre = 'location' and l.n = x.n join lateral (select x.n) y(n) on true;
update logements set n = s.n from (select id, row_number() over () n from logements where fiche is null) s where logements.id = s.id;
insert into public.biens (id, titre, type, mode, statut, ville, zone, proprietaire_id, loyer_mensuel, superficie, chambres, publie, created_at)
select l.id, 'Logement fictif ' || row_number() over (), 'APPARTEMENT', 'LOCATION', (case when l.fiche is null then 'DISPONIBLE' else 'LOUE' end)::statut_bien, 'Lomé', (array['Bè','Agoè','Adidogomé','Baguida'])[1 + (row_number() over ())::int % 4], (select fiche from gens where genre = 'client' and n = l.n), 100000, 80, 2, l.fiche is null, now() - interval '100 days' from logements l;
insert into public.baux (id, bien_id, locataire_id, loyer_mensuel, caution, date_debut) select bail, id, fiche, 100000, 200000, current_date - 400 from logements where fiche is not null;
insert into public.paiements (numero, nature, client_id, bail_id, montant, date_paiement, periode, mode) select 'CHG-L-' || n || '-' || k, 'LOYER', fiche, bail, 100000, (date_trunc('month', current_date) - k * interval '1 month')::date + 4, (date_trunc('month', current_date) - k * interval '1 month')::date, 'MOBILE_MONEY' from logements, generate_series(1, 12) k where fiche is not null;
insert into public.paiements (numero, nature, client_id, projet_id, montant, date_paiement, mode) select 'CHG-A-' || n || '-' || k, 'ACOMPTE_CHANTIER', fiche, id, 500000, current_date - k * 20, 'VIREMENT' from chantiers, generate_series(1, 4) k;
insert into public.documents (id, projet_id, depose_par, nom, type, chemin, taille, mime, statut, verifie, lecteurs, serie, version, derniere, created_at) select gen_random_uuid(), id, chef, 'Document fictif ' || k || '.pdf', 'PLAN', id || '/' || gen_random_uuid() || '.pdf', 100000, 'application/pdf', 'APPROUVE', true, '{CLIENT,EQUIPE}', gen_random_uuid(), 1, true, now() - k * interval '3 days' from chantiers, generate_series(1, 6) k;
insert into public.annonces (titre, contenu, audience, auteur_id, created_at) select 'Annonce fictive ' || k, 'Texte fictif', (array['TOUS', 'CLIENTS', 'PERSONNEL'])[1 + k % 3]::audience, (select id from gens where genre = 'btp' and n = 1), now() - k * interval '2 days' from generate_series(1, 90) k;
insert into public.notifications (utilisateur_id, titre, corps, lien, lu, created_at) select id, 'Notification fictive ' || k, 'Texte fictif', '/espace/messages', k > 3, now() - k * interval '20 hours' from gens, generate_series(1, 40) k where genre <> 'dormant';
insert into public.journal (acteur_nom, action, objet, resume, created_at) select 'Personne fictive', 'Modification', 'projets', 'Ligne fictive', now() - k * interval '10 minutes' from generate_series(1, 50000) k;
commit;
vacuum analyze;
