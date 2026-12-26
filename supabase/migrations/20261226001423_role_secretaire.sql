-- Les valeurs d'une liste doivent être ajoutées avant d'être utilisées : migration séparée.
alter type public.role_utilisateur add value if not exists 'SECRETAIRE' before 'EMPLOYE';
alter type public.type_document add value if not exists 'ARCHITECTURE' after 'PLAN';
