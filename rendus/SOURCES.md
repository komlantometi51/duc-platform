# Appartement en 3D pour les rendus réalistes

Travail en cours, pas encore utilisé par le site.

- `base.py`, `appartement.py`, `textiles.py`, `oeuvres.py`, `rendu.py` : créés pour DUC Ingénierie, à lancer avec Blender (module Python `bpy` 5.2).
- Meubles, matières et ciels : Poly Haven, https://polyhaven.com, domaine public (CC0). Ils ne sont pas copiés dans ce dépôt ; `DUC_ACTIFS` indique leur dossier.
- Tableaux aux murs : dessinés par `oeuvres.py`.

## Tour de 40 étages (projet conceptuel)

- `communes.py` : les parties communes (hall, ascenseur panoramique, piscine sur le toit, salle de sport, salon des résidents, parking), de jour et de nuit.
- `tour.py` : la tour (Blender). `fond.py` : la vraie mer et la vraie ville autour, puis l'assemblage. `vue.py` : la vue depuis les étages, de jour et de nuit. `penthouse.py` : l'appartement et la vue à 360°.
- Photos à 360° de Poly Haven (CC0) : `durban_pier_dawn` (front de mer de Durban), `signal_hill_sunrise` et `signal_hill_dawn` (baie du Cap), `the_sky_is_on_fire` (ciel du couchant). Ce sont des décors d'Afrique du Sud, pas Lomé : toujours écrire « Projet conceptuel » et « Image d'illustration ».
