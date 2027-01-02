---
id: "fr/frontend/prism/cli"
slug: "/fr/docs/frontend/prism/cli"
title: "CLI des composants"
description: "Initialisez, inspectez, copiez et maintenez les composants Prism avec la CLI fournie."
locale: "fr"
canonicalId: "frontend/prism/cli"
canonicalSha256: "deda310676a3b8d8"
---

# CLI des composants {#component-cli}

Le binaire `prism` est fourni avec `@omnitron-dev/prism`. Utilisez les importations de paquets
pour les composants que vous souhaitez mettre à jour avec la bibliothèque. Utilisez la CLI lorsque vous
souhaitez obtenir une copie locale dont votre application possède le code source.

Depuis un projet dans lequel Prism est installé :

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Les commandes disponibles sont `init`, `add`, `remove`, `list`, `diff`, `update` et
`doctor` (`-v, --version` affiche `PRISM_VERSION`). Les noms d'éléments sont des
arguments positionnels de `add` ; `component` n'est pas une sous-commande intermédiaire. Préfixez les noms
de blocs avec `block:` (par exemple `block:auth-forms`) dans `add`, `diff`, `update`
et `remove`. `init` écrit `prism.config.json` et `add` / `update` / `remove`
suivent les versions installées dans `prism.lock.json`.

## Référence des commandes {#command-reference}

| Commande | Objectif | Options utiles |
| --- | --- | --- |
| `init` | Initialiser `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Inspecter les éléments disponibles | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Générer les fichiers locaux de composants/blocs | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Comparer les versions du fichier de verrouillage et les fichiers manquants/supplémentaires | `--cwd` |
| `update [items...]` | Régénérer les éléments installés dont la version a changé | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Supprimer les éléments installés | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnostiquer la configuration du projet | `--cwd` |

Exécutez `pnpm exec prism <command> --help` pour connaître les options exactes de la version
installée dans votre fichier de verrouillage.

## Travailler avec des modifications locales {#work-with-local-changes}

Validez ou conservez autrement vos modifications locales avant d'exécuter `update` ou
`remove` :

- **`add`** génère des fichiers de composants/blocs de démarrage dans votre projet et refuse
  de remplacer un répertoire existant à moins que `-o, --overwrite` ne soit passé. Passer
  `-i, --install` ou `-y, --yes` installe automatiquement les dépendances npm des
  éléments sélectionnés — examinez le diff du paquet et du fichier de verrouillage
  en même temps que le code source généré.
- **`diff`** vérifie les versions enregistrées dans `prism.lock.json` ainsi que les fichiers manquants ou
  supplémentaires dans chaque répertoire d'élément (il ne s'agit pas d'un diff de correctif ligne par ligne).
- **`update`** régénère les éléments dont la version du fichier de verrouillage diffère du registre
  de la CLI. Sans `--overwrite`, les fichiers existants sont d'abord copiés dans
  `.prism-backup/` ; passer `--overwrite` ignore la création de cette sauvegarde.
- **`remove`** supprime le répertoire de l'élément cible sans condition — même sans
  `--force` ni `--yes`, il ne demande **pas** de confirmation et ne vérifie pas les modifications locales dans
  la version `v0.4.51`.

## Utilisation programmatique {#programmatic-use}

`@omnitron-dev/prism/cli` exporte `createCli`, `cli`, les différentes fabriques
de commandes (`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema` et les types `PrismConfig`. Il s'agit d'un
point d'entrée Node.js. Gardez-le hors du graphe d'importation d'une application navigateur.

Pour les API des composants elles-mêmes, consultez le
[catalogue des composants](./components.md), les [blocs](./blocks.md) et les
[mises en page](./layouts.md). L'[index des API](../../reference/api-index.mdx)
liste les points d'entrée de paquets déclarés.
