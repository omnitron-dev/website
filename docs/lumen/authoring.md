---
id: "lumen/authoring"
slug: "/docs/lumen/authoring"
title: Authoring with Lumen
description: "Write a Lumen page with links, tabs, runnable examples, mathematics and diagrams."
---
# Authoring with Lumen

Keep the document useful as static HTML. Add an island where interaction helps the reader inspect a result.

## Stable routes and headings

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

A leading slash makes `slug` an absolute site route. A relative slug is resolved from the document directory. An `index.md` uses its parent route. `id` names the document in the corpus and sidebar; it is separate from the public route.

Use explicit heading IDs when other pages or external readers depend on a link. Repeated automatic headings receive unique numeric suffixes. Duplicate explicit IDs are errors.

### Frontmatter schema and access projection {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, with hard bounds
`MAX_DOCUMENT_BYTES` = `10 MiB` and `MAX_FRONTMATTER_BYTES` = `64 KiB`)
validates `id`, `title`, `titleTemplate` (`false` to opt a page out of the
site's `titleTemplate`), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, and `custom_edit_url` (with `.passthrough()`,
through which additional keys such as `locale` pass to the corpus loader).
`toHtmlSsr` and `toHtmlTree` emit `data-status` / `properties.dataStatus` on
`<article class="lumen-doc">` **only** when a nonblank `status` is declared in
frontmatter (omitting the attribute otherwise; declare `status: draft` and
target `article[data-status="draft"]` to style drafts). When a page omits
frontmatter `title`, Lumen derives its public title from the first **visible**
heading after access projection (falling back to the document ID so restricted
headings never leak).

Access projection uses `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) and `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), failing closed
with `FRONTMATTER_INVALID_ACCESS` on unrecognized values. You can also restrict
an individual heading or block with an `access` / `data-access` attribute —
restricting a heading strips its entire section and nested subsections before
HTML, search or Markdown export.

## One source, multiple readers

Lumen supports six built-in admonition kinds (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) using `:::<kind>{title="..."}` syntax:

:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Open **Diagram source** below the drawing to see its Mermaid input. It is the same input the browser renders.

Mermaid diagrams use the real browser engine, including its ELK layouts. Static
HTML retains readable diagram source. The client registers `MermaidDiagram` and
loads the engine when the island becomes visible; invalid diagrams show an error
and retain their source. The shared helper is available from
`@omnitron-dev/lumen-ast/diagrams`. It requires a browser DOM for SVG rendering;
PDF and Markdown exports currently retain diagram source. Put labels with punctuation in quotes, for example `A["Infrastructure (Docker / bare-metal)"]`. Mermaid escape codes use `#quot;` or `#40;`, without an HTML `&` prefix. On narrow screens, scroll the diagram horizontally or expand its source.

## File trees

Use the built-in file tree block for directory layouts. Keep filenames in inline
code and descriptions in ordinary Markdown. From Lumen 0.4.8, folders with
children use native keyboard-accessible disclosure controls and start expanded.

:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::

Copy this Markdown to reproduce the tree:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

The block renders as static HTML. Nested lists, filenames and annotations remain
readable in search, Markdown and PDF exports; files are not pretend links.
This is a Lumen build directive. Prism ResearchEditor preserves it as opaque
source; the standalone ResearchDocument reader reports an unknown directive
rather than rendering a file tree.

## Selective React islands

A PDX widget declares literal props. The site's client entry registers its React component with `LumenShell`; the shared portal runtime activates it at the declared trigger.

```jsx
<ApiExplorer hydrate="load" />
```

This site's [API explorer](../reference/api-index.mdx) is a working island backed by a generated public export inventory. The rest of the document remains server-rendered and readable without JavaScript.

Supported activation triggers are `load`, `idle`, `visible`, `interaction`, and
custom DOM event triggers (`on<event>`, e.g. `onopen-inspector`, backed by
`setupEventTrigger`).
Props cross a strict JSON boundary shared by SSR and the browser through
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, max
`64` levels of nesting). Unsupported values, cycles and oversized props
fail explicitly; they are not silently converted to different values. Arbitrary document expressions are not application code. Import and register application components in the trusted client entry.

## Component source

Use `ComponentExample` from `@omnitron-dev/lumen-ui/blocks` to keep a trusted React preview beside the exact module that implements it:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Version requirements"}
`ComponentExample`, its native Source disclosure and Reset control are available from Lumen 0.4.8. Preview error isolation, progressive syntax highlighting and the `@omnitron-dev/lumen-ast/highlight` entry require Lumen 0.4.9 or later.
:::

Source uses a native disclosure and remains readable before hydration. Reset remounts the preview while keeping the source open; a client render error stays in the preview so Source and Reset remain available. The copy control preserves the original text, comments and newlines. The [Prism catalog](../frontend/prism/components.md) uses this same frame.

`CodeBlock` adds light and dark syntax colors when its source becomes visible. It uses the browser-safe `@omnitron-dev/lumen-ast/highlight` entry, which exports `highlightCode(code, language?, { signal? })` and literal token types and loads the requested language grammar on demand. Passing an `AbortSignal` shares the grammar download across callers while skipping tokenization when navigation or prop changes supersede the block (`CodeBlock` passes an effect-scoped signal automatically). The TypeScript compiler and Twoslash stay outside the client bundle. Unknown languages remain plain text; a failed grammar download shows a status beside the complete source.

From 0.4.12, syntax colors are independent of machine load. Tokenization uses a deterministic input budget: up to 2,500 lines (the first 400 for larger blocks), 2,048 characters per line, and 131,072 characters in total. It stops before the first line that exceeds the budget and keeps that line and all following source as a single plain text node preserving exact UTF-16 code units and `\n`/`\r\n`/`\r` line endings. Copying always retains the full original source and line endings. `LumenShell`'s copy-control controller (`DocumentCode`) tracks host ownership incrementally in a `WeakMap` (unrelated DOM removals do not rescan code blocks), hides copy controls inside `contenteditable="true"` regions and restores them when editable mode ends, and updates copy targets cleanly when a `<pre>` is replaced or moved into `.lumen-doc`.

Code blocks also support magic line comments (`parseCodeDirectives` in
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff added),
`[!code --]` (diff removed), and `[!code focus]` in `//`, `#`, or `/* */`
comments.

## Inspect inferred types

A `typescript twoslash` fence requests analysis from the actual TypeScript language service. The caret points to the symbol on the preceding line:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

The annotation above is generated during this site's build. It is not a handwritten type label. Analysis uses the compiler's packaged standard libraries in a standalone virtual file; it does not execute the code or import this website's workspace dependencies.

## Mathematical documents

Inline mathematics such as $E = mc^2$ and display equations use KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

This site's client entry imports `@omnitron-dev/prism/components/research/styles.css`, so Vite publishes the shared math stylesheet and its fonts with the other local assets. No font CDN is required.

### Formal mathematical environments and smart cross-references {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` supports ten formal mathematical environment types
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) with
attributes `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` and `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` and `QED_SYMBOL` drive automatic numbering and proof
linking across documents.

Inline **smart cross-references** (`@<domain>:<target>`, such as
`@thm:spectral-decomp` or `@api:CorpusGraph#resolveAnchor`) are parsed by
`parseSmartRef` and `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) and resolved
against the corpus graph.

For a paper, set `pdf.paperSections` to the document IDs or source paths you want, then run:

```bash
lumen pdf --outDir papers
```

The command writes one PDF per selected public document using the offline Typst compiler (`compileTypst(ast, options)` from `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configure `paperSize` (default `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, custom `fontData` (up to `16` files / `32 MiB`), `timeoutMs` (default `30_000`, max `120_000`) and `signal`. Bundled offline fonts are `NewCM10-*`, `NewCMMath-Regular.otf` and `DejaVuSansMono.ttf`; hard limits cap Typst source at `2 MiB`, emitted PDF at `64 MiB`, individual equations at `32 KiB` and concurrency at `4` workers. The output directory is required; an empty public selection or an unknown `pdf.paperSections` entry fails before compilation. Document IDs determine PDF filenames within that directory; absolute paths and traversal are rejected. Unsupported mathematical commands fail explicitly. HTML `katexMacros` do not define PDF macros; diagram blocks retain their source in PDF output.

Use `lumen types --outDir generated` to export TypeScript unions of public document IDs, routes and mathematical object IDs. An intentionally empty corpus produces `never` unions. Both export commands reject parsing errors and replace their complete previous generation through Lumen's verified publisher. A failed compilation preserves the previous output. Use a dedicated directory for each export, separate from the static site's output and its ancestors or descendants.

The configured source directory (`docs` by default) must exist. It may be empty, including a site that has only content in `pagesDir`; an explicitly configured pages directory must also exist. A missing directory is an error, not an empty corpus.

## Run an isolated example

This JavaScript snippet runs inside a dedicated browser worker with a capability-free
QuickJS runtime. It has no network, DOM, filesystem or host credentials. Editing the
snippet changes only this local example; it does not call an Omnitron service.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

The editor above starts with the literal `code` value from this PDX widget:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Run the initial expression to produce `[2, 4, 6]`. Change the multiplier and run it again. Reset the expression by reloading the page. A timeout or invalid expression appears in the result area; a subsequent run starts a fresh execution.

Applications embedding their own interactive playground can use `NetronPlayground`
and `executeSandboxedCode` from `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Reading wide content

Code, tables, diagrams and the API symbol list keep their own native scrolling.
Internal scrollbars stay thin and reveal on hover or keyboard focus without
changing the layout. Touch and high-contrast modes retain native visibility.
Use Tab to reach a code block, table or diagram, then arrow keys to scroll; file
trees use their existing disclosure controls. The static HTML remains usable
without client JavaScript.

In a Markdown table, the line of dashes marks the column headers. Add a trailing colon to right-align a numeric column, or colons on both ends to center it. This manual carries the Lumen renderer fix that preserves those choices in HTML and PDF. Its Markdown mirror retains the original alignment. You can inspect the table in [the package list](../reference/packages.md).

## Verify the result

Run `lumen check` while authoring, then build and inspect the actual output. A parser accepting a widget is not evidence that its registered component loaded; exercise it in the production preview. Check keyboard focus, narrow viewports and both color themes.

## Programmatic AST and UI entry points {#programmatic-ast-and-ui}

Custom build tools, editors and interactive islands can consume the underlying
AST compiler and UI primitives directly without shelling out to the CLI:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` maps zero-based
half-open UTF-16 ranges (`LumenTextRange`) in either direction (`'text'` →
`'source'` or `'source'` → `'text'`), admitting only CRLF/CR → LF line-ending
normalization and returning `{ kind: 'unavailable', reason }` whenever positions
are missing, text was transformed, bounds are invalid or a boundary splits a
CRLF/surrogate pair.

| Entry point | Key exports |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, and AST type guards (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (keeps keyboard selection and `aria-activedescendant` clamped to visible rows across scroll), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## See also

- [Architecture and verification boundaries](./architecture.md)
- [Working showcase](./showcase.md)
- [Use cases](./use-cases.md)
- [This site's build](./this-site.md)
