# Voyage Désertique

![Voyage Désertique](docs/cover.jpg)

Un jeu 3D de survie et de road trip. Maman t'appelle à l'aide depuis son oasis : assemble ton pick-up pièce par pièce, fais le plein et traverse un désert rempli de zombies.

## Dans le jeu

- Pick-up à assembler : moteur, radiateur, portes, roues et capot
- Bâtiments à fouiller pour trouver bandages, nourriture, armes et pièces de rechange
- Moto, buggy, camion et voitures de sport à conduire
- Atelier : peinture, jantes, turbo, blindage, lames et tourelle
- Pillards en buggy qui te poursuivent sur la route
- Deux fins, et une maman qui rappelle toujours

## Jouer sur Windows

Télécharge `Voyage Desertique.exe` dans la section **Releases** et lance-le. Il n'y a rien à installer. Il faut Windows 10 ou 11 en 64 bits.

Le fichier n'est pas signé, donc Windows peut afficher une alerte : « Informations complémentaires », puis « Exécuter quand même ». Les sauvegardes sont créées dans un dossier à côté du .exe.

## Commandes

| Touche | Action |
| --- | --- |
| ZQSD ou flèches | Marcher, conduire |
| Maj | Courir |
| Espace | Sauter, frein à main |
| E | Prendre, monter, conduire, sortir |
| E maintenu | Démonter, fouiller, verser |
| Clic | Attaquer, tirer |
| H, C, B, K | Bandage, conserve, boire, kit de réparation |
| V | Changer de caméra |
| P | Pause |
| F11 | Plein écran (version Windows) |

Sur téléphone, le jeu affiche ses commandes tactiles.

## Construire le jeu

- `jeu/` : le code source
- `docs/` : le jeu assemblé, prêt pour GitHub Pages
- `windows/` : la version Windows

```
python3 outils/construire.py
cd windows
npm install
npm run exe
```

Le multijoueur n'est pas disponible dans cette version.

## Crédits

[three.js](https://threejs.org) (licence MIT) et la police Overpass (licence OFL). Leurs licences sont dans `docs/three/` et `docs/fonts/`.
