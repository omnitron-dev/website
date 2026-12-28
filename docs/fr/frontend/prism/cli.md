---
id: "fr/frontend/prism/cli"
slug: "/fr/docs/frontend/prism/cli"
title: "CLI des composants"
description: "Initialisez, inspectez, copiez et maintenez les composants Prism grâce à la CLI fournie."
locale: "fr"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI des composants {#component-cli}

Le binaire `prism` est fourni avec `@omnitron-dev/prism`. Utilisez les
imports du paquet pour les composants que vous souhaitez mettre à jour en
même temps que la bibliothèque. Utilisez la CLI lorsque vous voulez une
copie locale dont votre application possède le code source.

Depuis un projet où Prism est installé :

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Les commandes disponibles sont `init`, `add`, `remove`, `list`, `diff`,
`update` et `doctor`. Les noms de composants sont passés en arguments à
`add` ; `component` n'est pas une sous-commande intermédiaire.

## Référence des commandes {#command-reference}

| Commande | Rôle | Options utiles |
| --- | --- | --- |
| `init` | Initialiser la configuration du projet | `--defaults`, `--yes`, `--cwd` |
| `list` | Inspecter les éléments disponibles | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Copier les éléments sélectionnés | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Comparer les éléments locaux avec le registre | `--cwd` |
| `update [components...]` | Mettre à jour les éléments copiés | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Supprimer les éléments installés | `--force`, `--yes`, `--cwd` |
| `doctor` | Diagnostiquer la configuration du projet | `--cwd` |

Exécutez `pnpm exec prism <command> --help` pour connaître les options
exactes de la version installée dans votre fichier de verrouillage.

## Travailler avec des modifications locales {#work-with-local-changes}

Enregistrez par commit ou préservez autrement vos modifications locales
avant de mettre à jour des composants copiés. Inspectez d'abord `diff`.
`--overwrite` autorise le remplacement des fichiers modifiés ;
`remove --force` autorise la suppression même lorsqu'un élément installé
a été modifié. Ces options représentent des décisions explicites
concernant votre code source.

`add --install` installe également les dépendances npm de l'élément
sélectionné. Passez en revue le diff du paquet et du fichier de
verrouillage en même temps que le code source copié.

## Utilisation programmatique {#programmatic-use}

`@omnitron-dev/prism/cli` exporte `createCli`, `cli`, les fabriques de
commandes, `PRISM_VERSION`, `DEFAULT_CONFIG` et les types de
configuration. Il s'agit d'un point d'entrée Node.js : gardez-le en dehors
du graphe d'importation d'une application navigateur.

Pour les API des composants elles-mêmes, consultez le
[catalogue de composants](./components.md), les [blocs](./blocks.md) et
les [mises en page](./layouts.md). L'[index des API](../../reference/api-index.mdx)
répertorie les points d'entrée déclarés du paquet.
