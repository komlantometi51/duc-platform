# Appartement en 3D pour les rendus réalistes

Travail en cours, pas encore utilisé par le site.

- `base.py`, `appartement.py`, `textiles.py`, `oeuvres.py`, `rendu.py` : créés pour DUC Ingénierie, à lancer avec Blender (module Python `bpy` 5.2).
- Meubles, matières et ciels : Poly Haven, https://polyhaven.com, domaine public (CC0). Ils ne sont pas copiés dans ce dépôt ; `DUC_ACTIFS` indique leur dossier.
- Tableaux aux murs : dessinés par `oeuvres.py`.

## Tour de 40 étages (projet conceptuel)

- `communes.py` : les parties communes (hall, ascenseur panoramique, piscine sur le toit, salle de sport, salon des résidents, parking), de jour et de nuit.
- `tour.py` : la tour (Blender). `fond.py` : la vraie mer et la vraie ville autour, puis l'assemblage. `vue.py` : la vue depuis les étages, de jour et de nuit. `penthouse.py` : l'appartement et la vue à 360°.
- Photos à 360° de Poly Haven (CC0) : `durban_pier_dawn` (front de mer de Durban), `signal_hill_sunrise` et `signal_hill_dawn` (baie du Cap), `the_sky_is_on_fire` (ciel du couchant). Ce sont des décors d'Afrique du Sud, pas Lomé : toujours écrire « Projet conceptuel » et « Image d'illustration ».

## Visites 3D du site : la tour et l'immeuble

Le visiteur marche dans de vrais volumes 3D (`src/components/parcours`). La lumière est calculée d'avance dans Blender, de jour et de nuit, puis collée sur les volumes.

- `cuire.py` (volumes, lumière et carte du sol d'un lieu) et `zones.py` (liste des lieux). Exemple : `python cuire.py -- hall 2048 16 dossier`. Lieux de la tour : parvis, hall, cabine, penthouse, toit. Lieux de l'immeuble : facade, entree, logement.
- `immeuble.py` : l'immeuble de quatre étages, son jardin, son hall et son escalier. L'appartement est celui de `appartement.py`.
- `bonhomme.py` : le visiteur. Corps et vêtements MakeHuman (CC0), casque et gilet dessinés ici. Ce n'est le portrait de personne.
- `lointain.py`, `tour_horizon.py`, `quartier.py` : les paysages. Photos Poly Haven (CC0) : `durban_pier_dawn`, `signal_hill_sunrise`, `signal_hill_dawn`, `suburban_garden`. `arbres.py` : les arbres du parc.
- Résultat dans `public/3d/v1`. Les navigateurs le gardent une semaine : après une mise en ligne, un fichier changé va dans un nouveau dossier (`v2`), à indiquer dans `parcours.tsx`.
