---
id: "lumen/overview"
slug: "/docs/lumen/overview"
title: Lumen
description: "Build a static documentation site with Lumen and choose the packages your publication needs."
---
# Lumen

Lumen is Omnitron's document compiler and publishing system. It turns a corpus of Markdown and PDX documents into static HTML, a local search index, Markdown mirrors and agent-readable exports. A typed document tree and a corpus graph connect those outputs to routes, headings, references and access metadata.

Use it for a product documentation site, an engineering knowledge base, or a technical publication that needs both readable pages and structured reuse. React islands add interactive examples where they are useful. This website uses that path with Prism components; an ordinary document remains readable before its interactive controls load.

## Start with the question you need to answer

| Question | Read next |
| --- | --- |
| What happens between a source file and the browser? | [Architecture](./architecture.md) follows parsing, checks, projection, rendering and activation |
| Which parts are ready, and which need application work? | [Use cases](./use-cases.md) separates static publishing from authenticated services |
| How does it compare with other documentation tools? | [Engineering comparison](./comparison.md) examines rendering, authoring, search and operating costs |
| What can I actually interact with? | [Showcase](./showcase.md) contains working examples and explains their execution boundaries |
| How do I write a page? | [Authoring](./authoring.md) covers directives, typed examples, mathematics and playgrounds |

## Choose the boundary

| Package | Responsibility |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX parsing, typed nodes, HTML/Markdown/Typst transformations, highlighting, math and diagram support |
| `@omnitron-dev/lumen` | Corpus graph, verification gates, static generation and CLI |
| `@omnitron-dev/lumen-ui` | Documentation layouts, local search UI and a shared React context for selectively activated islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Netron-exposed document services in a Titan application, access projection, revision-aware editing and an HTTP MCP adapter |
| `@omnitron-dev/lumen-migrate` | Docusaurus content conversion and route/anchor comparison |

Prism supplies the React component system, design tokens and research/document controls; Lumen supplies the document and publication lifecycle. Their roles are complementary.

A static build needs no Titan server. Add Titan-Lumen only when the application needs authenticated document services. A public static artifact is readable by anyone who receives its files; privileged builds require a corresponding hosting boundary.

## Build a document site

Start with one document and one configuration file. The source directory determines the document routes. With the default route rules, `docs/intro.md` becomes `/docs/intro`.

:::filetree{title="Engineering manual"}
- `docs/` — public document sources
  - `intro.md` — first page
- `lumen.config.ts` — build configuration
:::

Set the input and output directories explicitly (`defineLumenConfig` defaults
`outDir` to `'dist'`, `url` to `'http://localhost:3000'`, `baseUrl` to `'/'`,
`trailingSlash` to `false`, and `theme.defaultMode` to `'dark'`):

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

Key `lumen.config.ts` options (`LumenUserConfigSchema`): `title`, `titleTemplate`
(browser tab format containing one `{title}` and at most one `{site}`, e.g.
`'{title} · {site}'`, without changing `<h1>`, `og:title` or Markdown mirrors),
`tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`,
`publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`,
`islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`,
`sidebars` (`doc`/`link`/`category` with `collapsed`/`href`), `katexMacros`,
`locales`, `defaultLocale`, `llmsFull` (`{ mode: 'single' }` default, or
`{ mode: 'split', maxBytes }` to emit a per-language `llms-full.txt` catalog
with bounded `llms-full/<locale>/NNNN.txt` parts), `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, and
`pdf: { paperSections }`.

`build` rejects invalid routes and broken internal links before publishing its output. `serve` previews the existing build; it does not start a backend or deploy the site. `dev` rebuilds watched content and reloads the local preview. Restart it after changing the build configuration.

## Read and reuse the corpus

Every public document has a Markdown mirror. [This page as Markdown](/docs/lumen/overview.md), the [agent index](https://omnitron.dev/llms.txt) and [complete public corpus](https://omnitron.dev/llms-full.txt) are produced from the same public projection as the site.

Open the Markdown mirror beside the HTML page and compare the headings. The agent index links to individual documents (and to the `llms-full.txt` catalog when split mode is enabled). By default, `llms-full.txt` combines all visible documents into one file; with `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` becomes a per-language Markdown catalog linking to size-bounded `llms-full/<locale>/0001.txt` parts while keeping each document whole.

The default static audience is anonymous. Restricted documents and sections are projected out before HTML, search or agent exports are produced. Do not put secrets in public content or client props.

## Local MCP access {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

The official MCP SDK serves `search_corpus`, `get_document` and
`lumen_inspect_ast`. Resource paths are corpus-relative, for example
`lumen://corpus/docs/intro.md`. The local endpoint exposes the anonymous
projection only: restricted documents and sections are absent from search,
resources and AST output. It rejects missing or invalid corpora at startup.

The spawning process owns this local trust boundary. Caller-supplied roles do
not grant access. Use Titan-Lumen's adapter for authenticated live calls through
Netron. Both adapters share the isolated Node-only `@omnitron-dev/lumen-ast/mcp`
entry point (`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); the AST
root and browser entry do not import the server SDK. Diagnostics go to stderr,
and the transport closes an input exceeding its 1 MiB buffer limit even before
a newline arrives.

`createLumenMcpServer(corpus, identity)` constructs a standalone `McpServer`
with a server-wide `maxToolInputElements: 128` limit. When an application
already owns an `McpServer` (with its own tools, resources and host
`maxToolInputElements`), call `registerLumenMcp(server, corpus)` **before**
`server.connect(transport)` (calling it after connect throws):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Each Lumen tool (`search_corpus`, `get_document`, `lumen_inspect_ast`) enforces
its own recursive 128-element argument cap before strict Zod validation while
preserving the exact `tools/list` JSON Schema (a lower host
`maxToolInputElements` still applies first; transport byte limits are configured
separately). `registerLumenMcp` reserves tool names `search_corpus`,
`get_document` and `lumen_inspect_ast`, resource template `'corpus'`, and the
`lumen://corpus/` URI prefix. On any name conflict (including registering a
second corpus on the same server), it rolls back every entry added during that
call and leaves prior server capabilities and handlers untouched. The host
application remains responsible for authentication, transport setup, shutdown
and supplying one authorized corpus projection per server.

## Programmatic corpus and build API {#programmatic-corpus-and-build-api}

Sites and tooling that embed Lumen directly can invoke its corpus graph,
verification gates, static builder and CLI runner programmatically:

| Entry point | Key exports |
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

### Mathematical publications and proof alternatives {#mathematical-publications}

`CorpusGraph` can track published mathematical claims (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) across editions and locales and recompute support whenever
a source document is replaced or removed:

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

Query `projectCorpus(graph, { roles })` before checking `getMathSupport` for a
restricted audience so excluded sources cannot supply proof support; use
`resolveMathRef(anchor, docId)` when multiple editions share the same anchor.

## Current boundaries

The CLI has working static generation, corpus checks, public exports, local MCP, PDF export and generated identifier types. Richer services are separate integrations: Titan-Lumen must be configured inside an application, and an editor component does not create a persistence service by itself.

Locale metadata, translation-staleness checks and per-locale Pagefind indexing are built in (including per-locale title indexes and a verified Japanese segmentation table when ICU Japanese segmentation is present), while translation-authoring workflows, locale-switcher chrome and documentation versioning remain site-level integrations. Validate multilingual retrieval explicitly. Likewise, a code fence is not a tested program: `codeExamplesGate` checks empty top-level examples, while Twoslash analyzes only explicitly marked fences. See the [verification boundaries](./architecture.md#what-checks-prove).

## See also {#continue}

- [Architecture and verification](./architecture.md)
- [Deployment choices and use cases](./use-cases.md)
- [Engineering comparison](./comparison.md)
- [Working showcase](./showcase.md)
- [Authoring reference](./authoring.md)
- [This site's build](./this-site.md)
- [Exact public package exports](../reference/api-index.mdx)
