---
id: "fr/lumen/overview"
slug: "/fr/docs/lumen/overview"
title: "Présentation de Lumen"
description: "Créez un site de documentation statique avec Lumen et choisissez les paquets dont votre publication a besoin."
locale: "fr"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen est le compilateur de documents et le système de publication d'Omnitron. Il transforme un corpus de documents Markdown et PDX en HTML statique, en un index de recherche local, en miroirs Markdown et en exports exploitables par des agents. Un arbre de documents typé et un graphe de corpus relient ces sorties aux routes, aux titres, aux références et aux métadonnées d'accès.

Utilisez-le pour un site de documentation produit, une base de connaissances d'ingénierie ou une publication technique nécessitant à la fois des pages lisibles et une réutilisation structurée. Des îlots React ajoutent des exemples interactifs là où ils sont utiles. Ce site Web suit cette approche avec des composants Prism ; un document ordinaire reste lisible avant même le chargement de ses contrôles interactifs.

## Commencez par la question à laquelle vous devez répondre {#start-with-the-question-you-need-to-answer}

| Question | À lire ensuite |
| --- | --- |
| Que se passe-t-il entre un fichier source et le navigateur ? | [Architecture](./architecture.md) suit l'analyse syntaxique, les vérifications, la projection, le rendu et l'activation |
| Quelles parties sont prêtes et lesquelles nécessitent un travail applicatif ? | [Cas d'usage](./use-cases.md) distingue la publication statique des services authentifiés |
| Comment se compare-t-il aux autres outils de documentation ? | [Comparaison technique](./comparison.md) examine le rendu, la rédaction, la recherche et les coûts d'exploitation |
| Avec quoi puis-je réellement interagir ? | [Démonstration](./showcase.md) contient des exemples fonctionnels et explique leurs limites d'exécution |
| Comment rédiger une page ? | [Rédaction](./authoring.md) couvre les directives, les exemples typés, les mathématiques et les bacs à sable |

## Choisir la frontière {#choose-the-boundary}

| Paquet | Responsabilité |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Analyse syntaxique Markdown/PDX, nœuds typés, transformations HTML/Markdown/Typst, coloration syntaxique, prise en charge des mathématiques et des diagrammes |
| `@omnitron-dev/lumen` | Graphe de corpus, portes de vérification, génération statique et CLI |
| `@omnitron-dev/lumen-ui` | Mises en page de documentation, interface de recherche locale et contexte React partagé pour les îlots activés sélectivement |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services de documents exposés via Netron dans une application Titan, projection d'accès, édition tenant compte des révisions et adaptateur MCP HTTP |
| `@omnitron-dev/lumen-migrate` | Conversion de contenu Docusaurus et comparaison des routes/ancres |

Prism fournit le système de composants React, les jetons de design et les contrôles de recherche/document ; Lumen fournit le cycle de vie des documents et de la publication. Leurs rôles sont complémentaires.

Un build statique ne nécessite aucun serveur Titan. Ajoutez Titan-Lumen uniquement lorsque l'application a besoin de services de documents authentifiés. Un artefact statique public est lisible par quiconque reçoit ses fichiers ; les builds privilégiés exigent une frontière d'hébergement correspondante.

## Créer un site de documentation {#build-a-document-site}

Commencez avec un document et un fichier de configuration. Le répertoire source détermine les routes des documents. Avec les règles de routage par défaut, `docs/intro.md` devient `/docs/intro`.

:::filetree{title="Manuel d'ingénierie"}
- `docs/` — sources des documents publics
  - `intro.md` — première page
- `lumen.config.ts` — configuration du build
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

Principales options de `lumen.config.ts` (`LumenUserConfigSchema`) : `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` avec `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` et `pdf: { paperSections }`.

`build` rejette les routes invalides et les liens internes cassés avant de publier sa sortie. `serve` prévisualise le build existant ; il ne démarre pas de backend et ne déploie pas le site. `dev` recompile le contenu surveillé et recharge l'aperçu local. Redémarrez-le après avoir modifié la configuration du build.

## Lire et réutiliser le corpus {#read-and-reuse-the-corpus}

Chaque document public dispose d'un miroir Markdown. [Cette page au format Markdown](/fr/docs/lumen/overview.md), l'[index pour agents](https://omnitron.dev/llms.txt) et le [corpus public complet](https://omnitron.dev/llms-full.txt) sont produits à partir de la même projection publique que le site.

Ouvrez le miroir Markdown à côté de la page HTML et comparez les titres. L'index pour agents renvoie vers les documents individuels. Le corpus complet les rassemble pour les clients ayant besoin d'un seul téléchargement.

L'audience statique par défaut est anonyme. Les documents et sections restreints sont écartés lors de la projection avant que le HTML, la recherche ou les exports pour agents ne soient produits. Ne placez pas de secrets dans le contenu public ou les props client.

## Accès MCP local {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Le SDK MCP officiel sert `search_corpus`, `get_document` et `lumen_inspect_ast`. Les chemins de ressources sont relatifs au corpus, par exemple `lumen://corpus/docs/intro.md`. Le point de terminaison local expose uniquement la projection anonyme : les documents et sections restreints sont absents de la recherche, des ressources et de la sortie AST. Il rejette les corpus manquants ou invalides au démarrage.

Le processus lanceur détient cette frontière de confiance locale. Les rôles fournis par l'appelant n'accordent aucun accès. Utilisez l'adaptateur de Titan-Lumen pour des appels en direct authentifiés via Netron. Les deux adaptateurs partagent le point d'entrée isolé réservé à Node `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`) ; la racine AST et l'entrée navigateur n'importent pas le SDK serveur. Les diagnostics sont envoyés vers stderr, et le transport ferme une entrée dépassant sa limite de tampon de 1 MiB avant même l'arrivée d'un saut de ligne.

`createLumenMcpServer(corpus, identity)` construit un `McpServer` autonome avec une limite globale au serveur `maxToolInputElements: 128`. Lorsqu'une application possède déjà un `McpServer` (avec ses propres outils, ressources et `maxToolInputElements` hôte), appelez `registerLumenMcp(server, corpus)` **avant** `server.connect(transport)` (l'appeler après la connexion lève une exception) :

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Chaque outil Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) applique son propre plafond récursif de 128 éléments en argument avant la validation Zod stricte tout en préservant le schéma JSON exact de `tools/list` (une limite `maxToolInputElements` hôte inférieure s'applique toujours en premier ; les limites d'octets du transport sont configurées séparément). `registerLumenMcp` réserve les noms d'outils `search_corpus`, `get_document` et `lumen_inspect_ast`, le modèle de ressource `'corpus'` et le préfixe d'URI `lumen://corpus/`. En cas de conflit de nom (y compris lors de l'enregistrement d'un second corpus sur le même serveur), il annule chaque entrée ajoutée pendant cet appel et laisse intactes les capacités et les gestionnaires préalables du serveur. L'application hôte reste responsable de l'authentification, de la configuration du transport, de l'arrêt et de la fourniture d'une projection de corpus autorisée par serveur.

## API programmatique de corpus et de build {#programmatic-corpus-and-build-api}

Les sites et les outillages qui intègrent directement Lumen peuvent appeler par programme son graphe de corpus, ses portes de vérification, son générateur statique et son lanceur CLI :

| Point d'entrée | Exports clés |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Publications mathématiques et alternatives de preuves {#mathematical-publications}

`CorpusGraph` peut suivre les affirmations mathématiques publiées (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) à travers les éditions et les locales, et recalculer la prise en charge chaque fois qu'un document source est remplacé ou supprimé :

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

Interrogez `projectCorpus(graph, { roles })` avant de vérifier `getMathSupport` pour une audience restreinte afin que les sources exclues ne puissent pas fournir de support de preuve ; utilisez `resolveMathRef(anchor, docId)` lorsque plusieurs éditions partagent la même ancre.

## Limites actuelles {#current-boundaries}

La CLI dispose de la génération statique fonctionnelle, des vérifications de corpus, des exports publics, du MCP local, de l'export PDF et des types d'identifiants générés. Les services plus riches sont des intégrations distinctes : Titan-Lumen doit être configuré à l'intérieur d'une application, et un composant éditeur ne crée pas de service de persistance à lui seul.

Les métadonnées de locale, les vérifications d'obsolescence des traductions et l'indexation Pagefind par locale sont intégrées (y compris des index de titres par locale et une table de segmentation japonaise vérifiée lorsque la segmentation japonaise ICU est présente), tandis que les flux de travail de rédaction des traductions, l'habillage du sélecteur de locale et le versionnement de la documentation restent des intégrations au niveau du site. Validez explicitement la recherche multilingue. De même, un bloc de code n'est pas un programme testé : `codeExamplesGate` vérifie les exemples de premier niveau vides, tandis que Twoslash n'analyse que les blocs explicitement marqués. Consultez les [limites de vérification](./architecture.md#what-checks-prove).

## Voir aussi {#continue}

- [Architecture et vérification](./architecture.md)
- [Choix de déploiement et cas d'usage](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Démonstration fonctionnelle](./showcase.md)
- [Référence de rédaction](./authoring.md)
- [Build de ce site](./this-site.md)
- [Exports publics exacts des paquets](../reference/api-index.mdx)
