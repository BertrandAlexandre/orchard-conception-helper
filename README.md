# Orchard Conception Helper

Application web pour concevoir un verger : délimitez votre terrain sur une carte, placez les arbres existants, puis testez l'emplacement des futurs arbres. Les couleurs indiquent si chaque arbre a assez de place et de lumière.

Tout fonctionne dans le navigateur, sans compte ni serveur. Les fonds de carte, le cadastre et la recherche d'adresse viennent de l'IGN : ils couvrent la France et demandent une connexion internet.

## Démarrer

Il faut [Node.js](https://nodejs.org/) 22.12 ou plus récent.

```sh
npm install
npm run dev
```

Ouvrez ensuite l'adresse affichée (en général <http://localhost:5173>).

| Commande            | Rôle                                                  |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Lance l'application en développement                  |
| `npm test`          | Lance les tests                                       |
| `npm run typecheck` | Vérifie les types                                     |
| `npm run build`     | Crée la version à publier dans `dist/`                |
| `npm run preview`   | Sert localement le contenu de `dist/`                 |

Le dossier `dist/` ne contient que des fichiers statiques : il peut être publié chez n'importe quel hébergeur, même dans un sous-dossier.

> Sous Windows, si tous les tests échouent avec `Cannot read properties of undefined (reading 'config')`, le terminal est ouvert dans `c:\…` avec une minuscule. Relancez-les après un `cd C:\…` avec une majuscule.

## Utilisation

1. **Zone** : cherchez votre commune, zoomez et cliquez sur vos parcelles cadastrales, ou dessinez le contour. L'outil « Modifier » permet de déplacer, d'ajouter ou de supprimer (clic droit) des points. L'outil « Déplacer » fait glisser toute la zone, utile quand le cadastre est décalé par rapport à la photo ; les arbres restent en place. En passant à l'étape suivante, les contours adjacents sont fusionnés.
2. **État actuel** : placez les arbres déjà en place, « À conserver » ou « Supprimable ». Ils sont en bleu et ne sont pas évalués ; les supprimables ont un contour en pointillés.
3. **Conception** : placez les arbres à planter. Leur couleur dépend de l'espacement avec tous les autres.

Le bouton « Désactiver des arbres », sur la carte, permet de tester le verger sans certains arbres supprimables : cliquez sur un arbre pour l'ignorer dans le calcul des distances, et à nouveau pour le réactiver.

Dans la liste, les arbres sont rangés par catégorie. Un arbre placé est aussitôt sélectionné et peut être déplacé ; pour en placer un autre, choisissez-le à nouveau dans la liste.

Pour chaque espèce, vous pouvez choisir un porte-greffe, une variété ou les deux. Les 5 plus populaires du catalogue sont proposés ; la recherche donne accès aux autres. Si le nom cherché n'existe pas, « Ajouter » l'enregistre dans le catalogue, sans dimensions, et le sélectionne. Cliquer sur une espèce sans variété la sélectionne directement. L'arbre placé prend les dimensions :

- du porte-greffe, s'il est au catalogue, quelle que soit la variété ;
- de l'espèce, si le porte-greffe a été saisi à la main ;
- sans porte-greffe, de la variété, ou de l'espèce si la variété est absente ou saisie à la main.

Sur la carte, chaque arbre affiche son espèce et, dès que le zoom le permet, sa variété, son porte-greffe, sa provenance et son année de plantation si elles sont renseignées. Le PNG affiche toujours toutes ces informations.

Cliquez sur un arbre pour modifier son espèce, sa variété, son porte-greffe, ses dimensions, sa provenance ou son année de plantation, pour le verrouiller ou pour le supprimer. Faites-le glisser pour le déplacer.

Le thème clair ou sombre suit le réglage de votre ordinateur.

| Raccourci                  | Action                                                                   |
| -------------------------- | ------------------------------------------------------------------------ |
| `Ctrl+Z` / `Ctrl+Y`        | Annuler / rétablir                                                       |
| `Ctrl+C` / `Ctrl+V`        | Copier l'arbre sélectionné / le coller sous la souris                    |
| `Suppr`                    | Supprimer l'arbre sélectionné                                            |
| `D`                        | Activer ou quitter la désactivation d'arbres                             |
| `R`                        | Recentrer la carte sur la zone                                           |
| `Échap` ou clic droit      | Abandonner le placement, la désactivation ou la copie                    |
| `Alt+N`                    | Nouveau                                                                  |
| `Alt+C`                    | Catalogue                                                                |
| `Alt+L`                    | Copier le lien                                                           |
| `Alt+P`                    | Enregistrer en PNG                                                       |
| `?`                        | Ouvrir l'aide                                                            |

Après `Ctrl+C`, le curseur devient une croix et les arbres ne bougent plus, pour viser précisément. `Ctrl+V` colle l'arbre une seule fois et rend la main ; refaites `Ctrl+C` pour un autre.

Un arbre collé suit l'étape affichée : à l'étape 3, il est toujours à planter.

## Langues

L'interface est en français si la locale du navigateur est francophone (`fr`, `fr-BE`, `fr-CA`…), et en anglais dans tous les autres cas.

Les textes sont dans `src/i18n/fr.json` et `src/i18n/en.json`. Les deux fichiers doivent avoir les mêmes clés et les mêmes repères, comme `{name}` : la compilation et les tests signalent les oublis. Dans le code, `t('section.cle')` renvoie le texte dans la bonne langue.

`src/i18n/catalog.en.json` traduit les noms du catalogue par défaut ; un nom absent reste en français. Les noms enregistrés dans un lien ou dans un catalogue modifié ne sont pas traduits.

Pour ajouter une langue, créez son fichier, puis déclarez-la dans `src/i18n/index.ts` et dans `src/data/defaultCatalog.ts`.

## Règle d'espacement

On mesure l'espace entre les deux ramures. **M** est la moyenne des rayons des deux arbres (un quart de la somme de leurs diamètres).

Sans ombre, l'espace conseillé va de M / 2 à M. Quand un arbre est au nord d'un plus grand, il est dans son ombre : plus l'écart de hauteur est important, plus il faut d'espace. L'écart est calculé par rapport au plus grand des deux.

| Écart de hauteur   | Min     | Max     |
| ------------------ | ------- | ------- |
| Moins de 20 %      | 0,5 × M | 1 × M   |
| 20 % à 30 %        | 0,6 × M | 1,1 × M |
| 30 % à 40 %        | 0,7 × M | 1,2 × M |
| 40 % à 50 %        | 0,8 × M | 1,3 × M |
| 50 % à 60 %        | 0,9 × M | 1,4 × M |
| 60 % et plus       | 1 × M   | 1,5 × M |

- **Rouge** : sous le min.
- **Vert clair** : entre le min et le max.
- **Vert foncé** : au-dessus du max.

Un arbre prend la couleur de son voisin le plus gênant. Le « nord » est le quart de cercle allant du nord-ouest au nord-est. La règle est codée dans `src/domain/spacing.ts`.

## Sauvegarde

- **Le verger est dans l'URL**, mise à jour à chaque modification. Copiez le lien pour le garder ou le partager : toute personne qui l'a peut voir le verger et son emplacement. Les positions sont arrondies à 11 cm près.
- **Le dernier verger ouvert est mémorisé dans le navigateur** (`localStorage`) : revenir à la racine du site le rouvre. « Nouveau » l'efface.
- **Le catalogue est dans des cookies**, dès qu'il est modifié ou importé. Il n'est pas inclus dans le lien, mais les arbres déjà placés s'affichent correctement sans lui. Sa taille est limitée à environ 7 Ko compressés, soit plusieurs centaines de variétés ; au-delà, l'application prévient et il faut l'exporter.

## Format du catalogue

Le catalogue par défaut est `src/data/default-catalog.json`. L'import et l'export utilisent le même format :

```json
{
  "version": 1,
  "name": "Mon catalogue",
  "species": [
    {
      "name": "Noyer",
      "category": "Arbres à fruits à coque",
      "height": 16,
      "diameter": 13,
      "varieties": [{ "name": "Franquette" }, { "name": "Lara", "height": 10, "diameter": 8 }],
      "rootstocks": [{ "name": "Juglans regia", "height": 14, "diameter": 12 }]
    }
  ]
}
```

Les variétés et les porte-greffes sont rangés du plus au moins populaire ; cet ordre se modifie dans la fenêtre du catalogue, avec les flèches ou en faisant glisser les lignes.

La catégorie est un texte libre et facultatif : une nouvelle catégorie apparaît dans la liste dès qu'une espèce l'utilise. La hauteur et le diamètre de ramure sont en mètres, à l'âge adulte. Celles d'une variété (`varieties`) ou d'un porte-greffe (`rootstocks`) sont facultatives et remplacent celles de l'espèce ; ces deux listes le sont aussi. Les anciens fichiers qui indiquent un rayon (`radius`) sont convertis à l'import. Les valeurs du catalogue par défaut sont indicatives : adaptez-les à votre sol, à votre climat et à vos porte-greffes.

## Organisation du code

Vite, TypeScript et [Leaflet](https://leafletjs.com/) et les icônes [Lucide](https://lucide.dev/), sans framework d'interface.

```
src/
├── main.ts         Point d'entrée, relie tous les éléments
├── domain/         Règles métier sans interface : espacement, géométrie, catalogue
├── data/           Catalogue par défaut (JSON)
├── i18n/           Traductions en français et en anglais
├── state/          État du verger (avec annulation), du catalogue et de l'interface
├── persistence/    Encodage du verger dans l'URL et du catalogue dans les cookies
├── services/       Appels aux API de l'IGN
├── map/            Carte, zone, arbres et gestion des clics
├── export/         Création de l'image PNG
├── ui/             Panneaux, barre d'outils et fenêtre du catalogue
└── styles/         Feuille de style
tests/              Tests des règles métier et de l'encodage
```

Le format de l'URL est décrit dans `src/persistence/orchardCodec.ts`. Pour que les liens déjà partagés restent lisibles, ne modifiez ni ce format ni `compressionDictionary.ts` sans créer une nouvelle version.
