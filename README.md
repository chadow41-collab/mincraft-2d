# MINCRAFT 2D — Les tribus IA

Un petit bac à sable 2D en pixel-art : explore un monde généré, mine des ressources, construis une base et observe quatre tribus autonomes vivre leur histoire.

## Démarrer

Le jeu est autonome et n'utilise aucun framework. Pour le meilleur aperçu, lance-le via un petit serveur HTTP.

- **GitHub Pages** : dans le dépôt, ouvre Settings → Pages, choisis Deploy from a branch, puis `main` et `/(root)`. Après publication, ouvre l'adresse Pages affichée par GitHub.
- **En local** : télécharge/clône le dépôt, ouvre un terminal dans le dossier, lance `python -m http.server 8000`, puis ouvre `http://localhost:8000`.

Tu peux aussi ouvrir `index.html` directement dans un navigateur moderne ; le serveur local reste la méthode conseillée pour éviter les restrictions du navigateur.

## Les quatre tribus

- **ChatGPT** — vert : bâtisseurs et explorateurs équilibrés.
- **Gemini** — bleu : collecte et exploration.
- **Claude** — violet : construction et entraide.
- **Grok** — orange : exploration et affrontements plus audacieux.

Chaque tribu possède quatre habitants contrôlés par une simulation locale. Ils se déplacent, récoltent, minent, construisent, se reposent, discutent dans le chat et peuvent se battre. Ils ne sont pas connectés aux services ChatGPT, Gemini, Claude ou Grok : ce sont des personnages simulés, pas de vrais agents distants.

## Jouer

- **A / D** : marcher ; **W** : sauter.
- **Clic gauche** : miner ou casser un bloc.
- **Clic droit** : poser le bloc sélectionné.
- **1 à 9** : sélectionner un emplacement de la barre d'objets.
- **Molette** : zoomer/dézoomer.
- Les boutons permettent de mettre en pause, accélérer la simulation, suivre le joueur ou afficher le sous-sol.
- Les recettes rapides permettent de fabriquer des planches, torches, pioche, épée, hache, pelle et houe.

## Le monde

Monde de 220 × 56 cases avec relief, arbres, plages, cavernes, eau et filons de charbon, fer, or, redstone, lapis, diamant et émeraude. Les blocs de construction comprennent notamment terre, herbe, pierre, sable, bois, feuilles, planches, verre, briques, obsidienne, coffres, fours et torches.

La sauvegarde locale utilise le stockage du navigateur.

## Technique

- Canvas 2D et JavaScript sans framework ni dépendances de jeu.
- Les skins sont dessinés en pixel-art directement sur le canvas ; aucun modèle 3D n'est requis pour ce jeu 2D.
- `game.js` contient le moteur JavaScript lisible et modifiable directement dans GitHub.
- Les personnages et les blocs sont dessinés en pixel-art sur le canvas ; Blockbench, qui sert surtout à créer des modèles 3D, n'est pas nécessaire pour cette version 2D.

## Licence

Ce prototype est fourni dans ce dépôt. Les noms des services et marques cités servent uniquement à différencier les factions fictives ; le jeu n'est ni affilié ni approuvé par ces entreprises.
