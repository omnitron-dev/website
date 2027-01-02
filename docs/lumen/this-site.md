---
id: "lumen/this-site"
slug: "/docs/lumen/this-site"
title: How this manual is built
description: "See how omnitron.dev builds, verifies and publishes its pages, local search and Markdown exports."
---
# How this manual is built

This repository consumes Lumen's ordinary CLI. Its layout uses Lumen navigation components and the shared Prism identity used by Omnitron Console.

## The build path

1. The native Xec `build` task runs Lumen, then verifies emitted routes. `lumen.config.ts` declares document and page directories, `titleTemplate: '{title} · {site}'` for consistent browser tab titles, `llmsFull: { mode: 'split', maxBytes: 1_048_576 }` for a per-language `llms-full.txt` catalog with 1 MiB parts across all 16 locales, the SSR layout, shared island registry and client entry.
2. Lumen parses the corpus, resolves public routes and checks internal links and anchors.
3. The public audience projection supplies HTML, search and Markdown exports.
4. Registered React examples render with the page context during the build, including lazy modules. Vite bundles the declared client entry; `LumenShell` keeps the static preview visible until its interactive replacement commits.
5. The completed generation replaces the previous output after its full inventory is written. A failed content check retains the previous generation.

There is no application RPC required to read or search this static manual.

Build, check, preview, development and corpus-export commands load the same executable project graph, including `import.meta.glob` and raw source imports. Programmatic integrations use `withLumenProject(root, async ({ config, build }) => { ... })` and finish their work before that callback returns.

Vite compiles the trusted configuration, layout and renderer together. Local
components and imported packages share the project's React peers. Lumen keeps
compiled server modules in memory during builds and preview startup, including
lazy imports. This saves a write per JavaScript chunk. Published files, the
inventory and the preview snapshot still need disk space.

Browser resources enter through `clientEntry`, `stylesheets` or `publicDir`. CSS imported by the server layout or registered examples, including its relative fonts and images, enters the same verified output generation. The compiler preserves lazy module boundaries, so a deferred browser component is not evaluated while building an unrelated static preview. Server-side JavaScript imports of resource URLs require inline assets or explicit public URLs; conflicting emitted files fail the build.

### Preload the font the browser will use {#client-asset-url}

Suppose a client stylesheet refers to `./book.woff2` and that file sits
beside your layout module. The client build may rename it with a content
hash. In the server layout, ask `clientAssetUrl` for the emitted URL so
the preload and the stylesheet request the same file.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

This lookup emits no new files. The URL already includes the deployment
prefix. Omit the preload if the binary was inlined, the source maps to
multiple outputs, the file is missing or the client has no build metadata.
In the browser's network panel, filter by `woff2` and verify that the
preload and the CSS share a request on a cold visit.

For identical server and client stylesheets in the same asset directory,
Lumen can reuse one URL in both positions. Keeping both links preserves
the cascade. Different directories may resolve relative URLs differently,
so those resources stay separate.

Lumen also collects Prism's [theme initializer](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)
and [sidebar positioning](../frontend/prism/components.md#sidebar-position)
while rendering a page. Neither needs a second site script.

### Replace a complete generation {#replace-generation}

Publication persists a small recovery journal before moving the previous output.
After interruption, the next build or serve verifies ownership and file hashes
before retaining the complete new generation or restoring the complete previous
one. `lumen serve` holds a verified snapshot until shutdown; restart it to preview
a later build. Do not point another development server at the mutable output
while rebuilding. This is recoverable directory replacement on a local macOS or
Linux filesystem, with a brief rename gap; Windows publication is not supported.

## What is interactive

- The header opens Lumen's local search dialog.
- Ordinary Prism examples include their initial preview and source in static HTML. Their controls enable when handlers are ready. Immediate examples let asynchronous loading reach Lumen’s outer boundary, which retains the complete static preview; they do not replace it with a loading placeholder. Examples requiring browser-only libraries explicitly offer **Load example**, instead of silently failing during the build.
- The [Lumen architecture explorer](./architecture.md#explore-the-pipeline) displays reproducible compiler/corpus outputs and a real local React interaction, using the same Prism example registry.
- The API index filters the generated public symbols by package, import path and kind.
- The authoring guide runs editable JavaScript inside a bounded QuickJS worker and renders a Mermaid diagram with the actual browser engine.
- Type annotations and mathematical typesetting are generated during the build and remain readable without JavaScript.
- The theme menu offers Light, Dark and System. It remembers the selected mode;
  System follows changes to the operating-system preference. Shared color tokens
  apply before the client mounts, and PrismProvider owns live theme updates.
- The header mark unfolds on hover or keyboard focus and returns afterward.
  It remains still when reduced motion is requested.
- The API inventory is fetched only when its island is present on the page.
- The active section follows the document on desktop and mobile. Breadcrumbs link to published parent pages. On a narrow screen, **On this page** opens the section links and the Markdown export. Pages with no sections offer **Page options**.
- Previous and Next follow the left menu in reading order. When a link crosses a category boundary, the direction line names the destination category.
- Navigation and page contents remain ordinary links and static HTML. Theme and
  search controls enable after their client handlers are ready; the document and
  navigation remain usable without JavaScript.

The API inventory is generated from public package manifests and TypeScript re-exports. It checks that each entry point has a guide; it does not prove that every behavior has a complete example.

## A page for people and tools

The interactive reading-format tabs and direct Markdown mirror links in this section require Lumen 0.4.8 or later.

Choose a format for the authoring guide. All three links are part of the static document. Use the arrow keys to change tabs, or Home and End to jump to either end.

:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::

The Markdown below produces this group. Add a shared `syncKey` to several groups on one page when the same choice should follow the reader. Give matching choices the same `value`.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Preserving public links

The migration records the previous built site's route and anchor inventory in `migration/url-contract.json`. Validation compares the new output against that contract and checks internal links in the emitted HTML, including fragment targets. Content changes must retain externally useful anchors or provide an explicit reviewed redirect.

### Layout, search and migration packages {#layout-search-and-migration-packages}

This site composes its page shell and local search from `@omnitron-dev/lumen-ui`
and preserves Docusaurus route parity with `@omnitron-dev/lumen-migrate`:

| Entry point | Key exports |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (includes `translationMissing` and `sectionMissing` across all 8 built-in catalogs), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Run `@omnitron-dev/lumen-migrate` from the command line to convert an existing
Docusaurus corpus and verify exact route and anchor parity:

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Migration contract and safety boundaries (`@omnitron-dev/lumen-migrate`):**

- **Staging and target ownership:** `docusaurus` converts files into a private
  `.lumen-migrate-stage-*` directory first and verifies route/anchor parity
  before claiming a **non-existent** `targetDir` exclusively (`mkdir` mode
  `0700`; existing directories — even empty ones — and symlinks are refused, and
  the parent directory must already exist). Copying into `targetDir` is **not**
  an atomic directory swap: a failed copy retains both the staging path and any
  claimed incomplete target for operator inspection. Source and target must be
  separate, non-overlapping physical paths; the source stays read-only.
- **Conversion scope & limits:** Selects `<sourceDir>/docs` when present (else
  `<sourceDir>`), converts `.md`/`.mdx`/`.pdx` files to `.pdx`, and copies other
  assets byte-for-byte. Config and sidebar parsing is strictly static — dynamic
  JS/TS expressions fail explicitly, and custom React components, plugins,
  themes and `package.json` are not converted. Admission bounds
  (`DOCUMENTATION_LIMITS`) cap inputs at `10,000` entries, `64` directory
  levels, `16 MiB` per file and `128 MiB` total. `verify` exits with code `1` on
  any missing route or anchor parity mismatch. Key exported types include
  `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`,
  `DocusaurusConfigInput`, `CrawledProjectUrls` and the `SidebarItem` union
  (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`,
  `SidebarAutogeneratedItem`).

## How the interactive guides work {#interactive-guides}

The [HTTP walkthrough](../getting-started/quickstart.md#inside-the-call)
uses two captured calls from the published SDK. Both go to the same local
Titan service. Only the version requested by the client changes. The page
can show the request, reply and matching identifiers without a live API.

The [stack command builder](../omnitron/cli.md#inspect-one-stack) formats
names and read-only options in the browser. Lumen renders an example on the
server, then activates the controls when you reach them. The layout uses
the shared Prism palette, heading navigation and copy controls. Common SSR
styles are fingerprinted once per build. Ordinary code listings omit extra
line wrappers, while annotated examples keep them.

## Source and distribution

The website and framework are separate repositories. Readers can use the HTML,
Markdown and agent index without an account. The Pages build downloads
packages anonymously from the [Omnitron registry](../getting-started/package-registry.md).
It verifies the package manager archives against their lockfiles and checks
locked package versions with OSV. Only the accepted static output goes to Pages.

CI installs the released
Lumen and Prism versions from the website lockfile, then verifies documentation
against the exact Omni commit recorded in `src/data/api-index.json`. That commit
can include newer platform APIs, but must already be available on GitHub before
the website is pushed. The API index uses the same revision for declaration
links. A successful local source check does not establish that CI can fetch it.

Use the normal Omnitron SDK workflow for a development checkout and released
package versions for distribution. An unpublished SDK candidate must be
qualified explicitly; a local dependency link is not evidence of a reproducible
registry installation. Live examples must work with the locked renderer.

See [contributing](../community/contributing.md) for the project workflow and [compatibility](../reference/compatibility.md) for supported versions.


## See also

- [Lumen architecture](./architecture.md)
- [Working showcase](./showcase.md)
- [Engineering comparison](./comparison.md)
- [Authoring](./authoring.md)
