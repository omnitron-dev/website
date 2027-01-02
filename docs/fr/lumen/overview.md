---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Créez un site de documentation statique avec Lumen et choisissez les paquets adaptés à votre publication."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports lisibles par des agents. Un arbre de documents typé et un graphe de corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Les îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site Web suit cette approche avec les composants Prism ; un document ordinaire reste lisible avant même le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | À lire ensuite |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) suit l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent du travail applicatif ? | [Cas d'usage](./use-cases.md) sépare la publication statique des services authentifiés |
| Comment se compare-t-il aux autres outils de documentation ? | [Comparaison technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Vitrine](./showcase.md) contient des exemples fonctionnels et explique leurs limites d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les bacs à sable |

## Choisissez la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe de corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés de manière sélective |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires exposés via Netron dans une application Titan, projection d'accès, édition sensible aux révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes et des ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche et de document ; Lumen fournit le cycle de vie des documents et de la publication. Leurs rôles sont complémentaires.

Un build statique n'a pas besoin de serveur Titan. N'ajoutez Titan-Lumen que lorsque l'application nécessite des services documentaires authentifiés. Un artefact statique public est lisible par toute personne qui en reçoit les fichiers ; les builds privilégiés nécessitent une frontière d'hébergement correspondante.

## Construisez un site documentaire {#build-a-document-site}

Commencez avec un document et un fichier de configuration. Le répertoire source détermine les routes des documents. Avec les règles de routage par défaut, `docs/intro.md` devient `/docs/intro`.

:::filetree{title="Manuel d'ingénierie"}
- `docs/` — sources documentaires publiques
  - `intro.md` — première page
- `lumen.config.ts` — configuration de build
:::

Définissez explicitement les répertoires d'entrée et de sortie (`defineLumenConfig` définit par défaut `outDir` à `'dist'`, `url` à `'http://localhost:3000'`, `baseUrl` à `'/'`, `trailingSlash` à `false` et `theme.defaultMode` à `'dark'`) :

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

Principales options de `lumen.config.ts` (`LumenUserConfigSchema`) : `title`, `titleTemplate` (format d'onglet de navigateur contenant un `{title}` et au plus un `{site}`, par ex. `'{title} · {site}'`, sans modifier `<h1>`, `og:title` ni les miroirs Markdown), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` avec `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (`{ mode: 'single' }` par défaut, ou `{ mode: 'split', maxBytes }` pour émettre un catalogue `llms-full.txt` par langue avec des parties bornées `llms-full/<locale>/NNNN.txt`), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` et `pdf: { paperSections }`.

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise le build existant ; il ne démarre pas de backend et ne déploie pas le site. `dev` recompile le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration de build.

## Lisez et réutilisez le corpus {#read-and-reuse-the-corpus}

Chaque document public possède un miroir Markdown. [Cette page en Markdown](/fr/docs/lumen/overview.md), l'[index des agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index des agents pointe vers les documents individuels (et vers le catalogue `llms-full.txt` lorsque le mode fractionné est activé). Par défaut, `llms-full.txt` regroupe tous les documents visibles en un seul fichier ; avec `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` devient un catalogue Markdown par langue renvoyant vers des parties de taille bornée `llms-full/<locale>/0001.txt` tout en conservant chaque document entier.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont exclus par projection avant la production du HTML, de l'index de recherche ou des exports pour agents. Ne placez pas de secrets dans le contenu public ni dans les props client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel expose `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins des ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local n'expose que la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus lanceur détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent aucun accès. Utilisez l'adaptateur de Titan-Lumen pour les appels en direct authentifiés via Netron. Les deux adaptateurs partagent le point d'entrée isolé réservé à Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) ; la racine AST et le point d'entrée navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés sur stderr, et le transport ferme toute entrée dépassant sa limite de tampon de 1 Mio avant même l'arrivée d'un saut de ligne.

`createLumenMcpServer(corpus, identity)` construit un `McpServer` autonome avec une limite globale de serveur `maxToolInputElements: 128`. Lorsqu'une application possède déjà un `McpServer` (avec ses propres outils, ressources et son propre `maxToolInputElements` hôte), appelez `registerLumenMcp(server, corpus)` **avant** `server.connect(transport)` (l'appeler après la connexion lève une erreur) :

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Chaque outil Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) applique son propre plafond récursif de 128 éléments sur les arguments avant la validation Zod stricte, tout en préservant exactement le schéma JSON de `tools/list` (une valeur `maxToolInputElements` hôte inférieure s'applique toujours en premier ; les limites d'octets du transport sont configurées séparément). `registerLumenMcp` réserve les noms d'outils `search_corpus`, `get_document` et `lumen_inspect_ast`, le modèle de ressource `'corpus'` et le préfixe d'URI `lumen://corpus/`. En cas de conflit de nom (y compris lors de l'enregistrement d'un second corpus sur le même serveur), il annule toutes les entrées ajoutées pendant cet appel et laisse intactes les capacités et les gestionnaires précédents du serveur. L'application hôte reste responsable de l'authentification, de la configuration du transport, de l'arrêt et de la fourniture d'une projection de corpus autorisée par serveur.

## API programmatique de corpus et de build {#programmatic-corpus-and-build-api}

Les sites et les outils qui embarquent directement Lumen peuvent invoquer par programme son graphe de corpus, ses portes de vérification, son générateur statique et son exécuteur CLI :

| Point d'entrée | Exports principaux |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

### Publications mathématiques et preuves alternatives {#mathematical-publications}

`CorpusGraph` peut suivre les énoncés mathématiques publiés (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) à travers les éditions et les langues, et recalculer les justifications dès qu'un document source est remplacé ou supprimé :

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

Interrogez `projectCorpus(graph, { roles })` avant de vérifier `getMathSupport` pour une audience restreinte afin que les sources exclues ne puissent pas fournir de justification de preuve ; utilisez `resolveMathRef(anchor, docId)` lorsque plusieurs éditions partagent la même ancre.

## Limites actuelles {#current-boundaries}

La CLI dispose d'une génération statique opérationnelle, de vérifications de corpus, d'exports publics, d'un serveur MCP local, d'un export PDF et de types d'identifiants générés. Les services plus riches relèvent d'intégrations distinctes : Titan-Lumen doit être configuré au sein d'une application, et un composant d'éditeur ne crée pas à lui seul un service de persistance.

Les métadonnées de langue, les vérifications d'obsolescence des traductions et l'indexation Pagefind par langue sont intégrées (y compris les index de titres par langue et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de rédaction des traductions, l'interface du sélecteur de langue et le versionnage de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code délimité n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de premier niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [limites de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Le build de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
