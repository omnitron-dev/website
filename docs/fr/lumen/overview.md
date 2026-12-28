---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Créez un site de documentation statique avec Lumen et choisissez les paquets adaptés à votre publication."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports lisibles par des agents. Un arbre de documents typé et un graphe de corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Les îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site web utilise cette approche avec des composants Prism ; un document ordinaire reste lisible avant même le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | À lire ensuite |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) détaille l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent un travail d'application ? | [Cas d'usage](./use-cases.md) sépare la publication statique des services authentifiés |
| Comment se situe-t-il par rapport aux autres outils de documentation ? | [Comparatif technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Démonstration](./showcase.md) contient des exemples fonctionnels et explique leurs frontières d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les bacs à sable |

## Choisir la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe de corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés sélectivement |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires exposés via Netron dans une application Titan, projection d'accès, édition tenant compte des révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes et des ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche et de document ; Lumen assure le cycle de vie des documents et de la publication. Leurs rôles sont complémentaires.

Un build statique ne nécessite aucun serveur Titan. N'ajoutez Titan-Lumen que lorsque l'application a besoin de services documentaires authentifiés. Un artefact statique public est lisible par toute personne qui en reçoit les fichiers ; les builds privilégiés exigent une frontière d'hébergement correspondante.

## Construire un site de documentation {#build-a-document-site}

Commencez avec un document et un fichier de configuration. Le répertoire source détermine les routes des documents. Avec les règles de routage par défaut, `docs/intro.md` devient `/docs/intro`.

:::filetree{title="Manuel d'ingénierie"}
- `docs/` — sources documentaires publiques
  - `intro.md` — première page
- `lumen.config.ts` — configuration du build
:::

Définissez explicitement les répertoires d'entrée et de sortie (`defineLumenConfig` utilise par défaut `'dist'` pour `outDir`, `'http://localhost:3000'` pour `url`, `'/'` pour `baseUrl`, `false` pour `trailingSlash` et `'dark'` pour `theme.defaultMode`) :

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Principales options de `lumen.config.ts` (`LumenUserConfigSchema`) : `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` avec `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` et `pdf: { paperSections }`.

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise le build existant ; il ne démarre pas de backend et ne déploie pas le site. `dev` recompile le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration du build.

## Lire et réutiliser le corpus {#read-and-reuse-the-corpus}

Chaque document public dispose d'un miroir Markdown. [Cette page en Markdown](/fr/docs/lumen/overview.md), l'[index pour agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index pour agents renvoie vers les documents individuels. Le corpus complet les rassemble pour les clients qui ont besoin d'un seul téléchargement.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont exclus par projection avant la génération du HTML, de l'index de recherche ou des exports pour agents. Ne placez pas de secrets dans le contenu public ni dans les props client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel sert `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins de ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local expose uniquement la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus appelant détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent aucun accès. Utilisez l'adaptateur de Titan-Lumen pour des appels en direct authentifiés via Netron. Les deux adaptateurs partagent le point d'entrée isolé réservé à Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) ; la racine AST et le point d'entrée navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés vers stderr et le transport ferme toute entrée dépassant sa limite de tampon de 1 Mio avant même l'arrivée d'un saut de ligne.

## API programmatique de corpus et de build {#programmatic-corpus-and-build-api}

Les sites et outils qui intègrent directement Lumen peuvent invoquer son graphe de corpus, ses portes de vérification, son constructeur statique et son exécuteur CLI de manière programmatique :

| Point d'entrée | Exports principaux |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Publications mathématiques et alternatives de démonstration {#mathematical-publications}

`CorpusGraph` peut suivre les affirmations mathématiques publiées (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) à travers les éditions et les langues, et recalculer la prise en charge chaque fois qu'un document source est remplacé ou supprimé :

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Interrogez `projectCorpus(graph, { roles })` avant de vérifier `getMathSupport` pour une audience restreinte afin que les sources exclues ne puissent pas fournir d'appui de démonstration ; utilisez `resolveMathRef(anchor, docId)` lorsque plusieurs éditions partagent la même ancre.

## Limites actuelles {#current-boundaries}

La CLI dispose d'une génération statique fonctionnelle, de vérifications de corpus, d'exports publics, d'un MCP local, d'un export PDF et de types d'identifiants générés. Les services plus riches sont des intégrations distinctes : Titan-Lumen doit être configuré dans une application, et un composant éditeur ne crée pas à lui seul un service de persistance.

Les métadonnées de langue, les vérifications d'obsolescence des traductions et l'indexation Pagefind par langue sont intégrées (y compris des index de titres par langue et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de rédaction de traductions, l'interface de changement de langue et le versionnement de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de haut niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [limites de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparatif technique](./comparison.md)
- [Démonstration fonctionnelle](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Le build de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
