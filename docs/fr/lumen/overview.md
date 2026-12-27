---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Créez un site de documentation statique avec Lumen et choisissez les paquets dont votre publication a besoin."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports lisibles par les agents. Un arbre de documents typé et un graphe de corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Des îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site web suit cette approche avec des composants Prism ; un document ordinaire reste lisible avant le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | À lire ensuite |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) suit l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent un travail applicatif ? | [Cas d'usage](./use-cases.md) sépare la publication statique des services authentifiés |
| Comment se compare-t-il aux autres outils de documentation ? | [Comparatif technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Vitrine](./showcase.md) contient des exemples fonctionnels et explique leurs frontières d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les bacs à sable |

## Choisir la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe de corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés sélectivement |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires exposés via Netron dans une application Titan, projection d'accès, édition sensible aux révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes et des ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche/document ; Lumen fournit le cycle de vie des documents et des publications. Leurs rôles sont complémentaires.

Un build statique ne nécessite aucun serveur Titan. N'ajoutez Titan-Lumen que lorsque l'application a besoin de services documentaires authentifiés. Un artefact statique public est lisible par quiconque reçoit ses fichiers ; les builds privilégiés exigent une frontière d'hébergement correspondante.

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

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise le build existant ; il ne démarre pas de backend et ne déploie pas le site. `dev` reconstruit le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration du build.

## Lire et réutiliser le corpus {#read-and-reuse-the-corpus}

Chaque document public dispose d'un miroir Markdown. [Cette page en Markdown](/fr/docs/lumen/overview.md), l'[index pour agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index pour agents pointe vers les documents individuels. Le corpus complet les regroupe pour les clients qui ont besoin d'un seul téléchargement.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont exclus par projection avant la production du HTML, de la recherche ou des exports pour agents. Ne placez pas de secrets dans le contenu public ni dans les props client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel expose `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins des ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local expose uniquement la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus lanceur détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent pas d'accès. Utilisez l'adaptateur de Titan-Lumen pour les appels en direct authentifiés via Netron. Les deux adaptateurs partagent le point d'entrée isolé réservé à Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) ; la racine AST et le point d'entrée navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés sur stderr, et le transport ferme toute entrée dépassant sa limite de tampon de 1 Mio avant même l'arrivée d'un saut de ligne.

## API programmatique de corpus et de build {#programmatic-corpus-and-build-api}

Les sites et les outils qui intègrent directement Lumen peuvent appeler par programme son graphe de corpus, ses portes de vérification, son générateur statique et son lanceur CLI :

| Point d'entrée | Exports clés |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

## Limites actuelles {#current-boundaries}

La CLI dispose d'une génération statique fonctionnelle, de vérifications de corpus, d'exports publics, d'un serveur MCP local, d'un export PDF et de types d'identifiants générés. Les services plus riches relèvent d'intégrations distinctes : Titan-Lumen doit être configuré au sein d'une application, et un composant d'éditeur ne crée pas de service de persistance à lui seul.

Les métadonnées de locale, les vérifications d'obsolescence des traductions et l'indexation Pagefind par locale sont intégrées (y compris des index de titres par locale et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de rédaction de traductions, l'interface de changement de locale et le versionnement de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code délimité n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de premier niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [frontières de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparatif technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Le build de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
