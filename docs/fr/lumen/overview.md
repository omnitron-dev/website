---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Construisez un site de documentation statique avec Lumen et choisissez les paquets dont votre publication a besoin."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports exploitables par des agents. Un arbre documentaire typé et un graphe du corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Les îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site web suit cette approche avec des composants Prism ; un document ordinaire reste lisible avant même le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | À lire ensuite |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) détaille l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent un travail applicatif ? | [Cas d'usage](./use-cases.md) distingue la publication statique des services authentifiés |
| Comment se compare-t-il aux autres outils de documentation ? | [Comparaison technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Vitrine](./showcase.md) contient des exemples fonctionnels et explique leurs limites d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les environnements interactifs |

## Choisir la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse syntaxique Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe du corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés sélectivement |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires exposés via Netron dans une application Titan, projection d'accès, édition sensible aux révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes et des ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche et de document ; Lumen fournit le cycle de vie des documents et de la publication. Leurs rôles sont complémentaires.

Un build statique ne nécessite aucun serveur Titan. N'ajoutez Titan-Lumen que lorsque l'application a besoin de services documentaires authentifiés. Un artefact statique public est lisible par toute personne qui en reçoit les fichiers ; les builds privilégiés exigent une frontière d'hébergement correspondante.

## Construire un site de documentation {#build-a-document-site}

Commencez avec un document et un fichier de configuration. Le répertoire source détermine les routes des documents. Avec les règles de routage par défaut, `docs/intro.md` devient `/docs/intro`.

:::filetree{title="Manuel d'ingénierie"}
- `docs/` — sources des documents publics
  - `intro.md` — première page
- `lumen.config.ts` — configuration du build
:::

Définissez explicitement les répertoires d'entrée et de sortie :

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise le build existant ; il ne démarre pas de backend et ne déploie pas le site. `dev` recompile le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration du build.

## Lire et réutiliser le corpus {#read-and-reuse-the-corpus}

Chaque document public dispose d'un miroir Markdown. [Cette page en Markdown](/fr/docs/lumen/overview.md), l'[index pour agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index pour agents renvoie vers chaque document individuellement. Le corpus complet les regroupe pour les clients qui ont besoin d'un seul téléchargement.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont écartés lors de la projection avant que le HTML, l'index de recherche ou les exports pour agents ne soient produits. Ne placez pas de secrets dans le contenu public ni dans les props côté client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel sert `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins de ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local expose uniquement la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus lanceur détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent aucun accès. Utilisez l'adaptateur de Titan-Lumen pour des appels authentifiés en direct via Netron. Les deux adaptateurs partagent le contrat isolé `lumen-ast/mcp` réservé à Node ; la racine de l'AST et le point d'entrée navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés sur stderr, et le transport ferme toute entrée dépassant sa limite de tampon de 1 MiB avant même qu'un saut de ligne n'arrive.

## Limites actuelles {#current-boundaries}

La CLI prend déjà en charge la génération statique, les vérifications du corpus, les exports publics, le MCP local, l'export PDF et les types d'identifiants générés. Les services plus riches sont des intégrations distinctes : Titan-Lumen doit être configuré au sein d'une application, et un composant d'éditeur ne crée pas à lui seul un service de persistance.

Les métadonnées de langue, les vérifications d'obsolescence des traductions et l'indexation Pagefind par langue sont intégrés (y compris les index de titres par langue et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de rédaction de traduction, le sélecteur de langue dans l'interface et le versionnage de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de premier niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [limites de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Vitrine interactive](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Le build de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
