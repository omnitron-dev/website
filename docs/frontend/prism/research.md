---
id: "frontend/prism/research"
slug: "/docs/frontend/prism/research"
sidebar_position: 12
title: Research workspaces
description: Scientific documents, block editing and typed knowledge graphs with a shared MUI theme.
---

# Research workspaces

Prism supplies independently composable components for research applications:

| Component | Import | Responsibility |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Render Markdown, equations, standalone Mermaid diagrams (`embeddedMedia="text"` strict text-flowchart allowlist), indexed multi-page articles, paged comparisons (with controlled/uncontrolled change navigation and `renderChangeActions`) and exact source-mapped quotes (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Edit scientific blocks, tables and visual LaTeX equations with live Netron collaboration (`ResearchCollaboration`, `createNetronResearchTransport`), durable offline drafts (`openResearchDraft`, `listResearchDrafts`), revision history, anchored discussions and suggestions |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Design conditional multi-stage review routes (`createResearchRoute`, `researchRouteError`), inspect review analytics and trends (`exportReviewOverview`, `researchReviewMetrics`), and render personal inbox notifications driven by the non-UI `ResearchInbox` controller (`new ResearchInbox(transport)`) |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Inspect entities, typed relations and nested neighbourhoods with focus-preserving navigation and bounded ports |

Import the corresponding `styles.css` subpath for each component. Render them
under the application's Prism theme. Buttons, search fields, insertion dialogs
and block menus use MUI, so application component overrides and locale settings
apply inside the workspace too.

`parseResearchMarkdown` recognizes inline and block equations without loading an
equation renderer. Pass `sourceProfile="docusaurus"` to `ResearchDocument` or
`parseResearchMarkdown` when rendering documents that declare explicit `{#id}`
heading anchors, namespaced `#fragment` links, and Docusaurus-style callouts
(`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, nested callouts via
extra colons on the outer pair, literal unmatched openers with depth limits
applied before flattening, intact fences inside code/math/raw HTML, and callouts
immediately after a complete HTML comment or simple paired `<div>`; complex HTML
blocks require a blank line; the default `'research'` profile treats headings
literally). The reader and editor render through Prism's declared KaTeX
dependency; the Markdown tokenizer ships with Prism. Consumers do not need to
override a second renderer version. Diagrams center up to their natural width
and shrink to 75% on narrow screens before scrolling horizontally; custom
renderers can share the same sizing via `diagramMediaStyle(viewBox, fit)` and
`useDiagramFontRevision(fontFamily)` from `@omnitron-dev/prism/components/doc-layout`.

## One visual system {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" />

Colours come from `theme.palette`; editor and graph radii come from
`theme.shape.borderRadius`. Override these through the
[Prism theme](./theme.md), rather than adding global `button` or `input` CSS.
The scientific components also expose two inherited CSS variables:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

The first controls structural boundaries. The second controls keyboard focus
and the editor's insertion indicator. Selection changes colour without moving
the layout. React Flow nodes, controls, edges and the searchable index inherit
the same palette. Native canvas controls remain scoped to the graph.

`className` and `sx` allow per-instance composition. Graph and editor labels are
configurable; pass a `labels` object to localize their controls. A graph's
`renderDetails` slot can contain application-specific revision and verification
information without coupling Prism to that application's backend.

## Keep document and knowledge semantics separate {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" />

`ResearchEditor` accepts `initialSource`. Its `onChange` callback delivers a
`ResearchSnapshot`; call `getSource()` to obtain the exact current source.
The imperative `ResearchEditorHandle.getSnapshot()` reads the same state,
including the last delivered transaction. If a ProseMirror filter rejects a
document, block-source or link edit transaction, the editor raises
`source_rejected` and keeps the editing dialog open with the user's input
intact. Replace the React key when loading
a different edition, or explicitly reconcile an existing draft before replacing
it. `readOnly` disables editing on the contenteditable surface itself.

Registered scientific widgets use explicit type/version entries. A document
cannot authorize new executable widgets. Unsupported source blocks remain
preserved, and changing the host's widget registry does not discard the draft.

`KnowledgeGraph` takes `KnowledgeGraphData` with stable entity and relation
identities. Relations have ordered input/output ports: they are not flattened
into arbitrary pairwise edges. The component validates references before
projection and bounds the displayed neighbourhood with `visibleBudget`.
Omitted relations are counted explicitly. Dragging changes visual coordinates
through `onLayoutChange`; it does not change the knowledge relation.

Edge roles are measured and placed together, with nonoverlapping label boxes
that also avoid node bounds. Dotted leaders retain the association with displaced
labels; repeated roles are never merged. `edgeLabelGap` and `edgeLabelMaxWidth`
configure spacing and wrapping. Fit-to-view includes the label extent. Clicking
a line selects the relation; dragging continues to change only coordinates.
Expanding the graph opens a full-screen dialog whose accessible name comes from
the visible graph title (`labels.title`), and pressing Escape or Collapse
restores keyboard focus to the inline Expand button (`labels.expand` /
`labels.collapse`).

The host owns persistence, permissions, revision selection and proof checking.
A visual selection or rendered equation is not a proof certificate. Supply
verified status and diagnostics from the host through `renderDetails` and
ordinary Prism components.

## Equations in place {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" />

Inline and display equations open inside the document. Click an equation, or
enter an adjacent inline equation with an arrow key. `Ctrl/Command + Shift + M`
inserts an inline equation. `Escape` or `Enter` returns to the document;
`Shift + Enter` remains available to MathLive. Boundary arrows navigate out of
the formula. A display equation with no reachable text neighbour creates one
editable paragraph on exit. Formula edits participate in the document's
undo/redo history, including edits from the LaTeX source field.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` localizes the host controls; `math.locale` selects MathLive's
locale. MathLive uses a document-wide locale and virtual keyboard. Editors on
one page should share the application's locale. The host may configure macros,
inline shortcuts and keybindings through `math.options`. These are initial,
trusted settings: remount the input to replace them. Imported document text
never supplies executable configuration.

`MathInput` can also be used independently. Supply controlled `value` and
`onChange`; returning `false` rejects the edit synchronously. `onExit` hands
focus back to the host, and `onHistory` delegates undo/redo to its transaction
history. `readOnly`, labels and value remain reactive. The host owns draft
storage and conflict resolution.

The visual engine is [MathLive](https://mathlive.io/mathfield/guides/integration/),
loaded on first edit. Fonts are bundled locally; the component does not load
CDN assets, sound files or a compute engine. MUI controls and keyboard colours
inherit the Prism theme. A sanitizer preserves mathematical layout, the editable
input sink and local SVG icons while removing active markup and external resource
references. If visual loading fails, the LaTeX source field remains usable.

An untouched block retains its exact source, including line endings. An edited
block is serialized as Markdown/LaTeX; neighbouring untouched blocks remain
byte-identical. Unsupported math metadata stays in the source-preserving block
editor. An empty visual slot is stored explicitly as `\placeholder{}`. Syntax
errors remain visible with their source. Input and document limits reject a
change atomically rather than saving a truncated expression.

This is notation editing. It does not establish mathematical equivalence,
validate a proof or grant a certificate; those operations belong to the host's
verification service. Length limits do not establish a time bound for arbitrary
LaTeX or trusted user-defined macros.

### Observation badges in knowledge graphs {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` and `KnowledgeRelation` accept optional `badges: readonly KnowledgeBadge[]`.
Each badge has a `label` and an optional MUI `tone` (`default`, `info`, `success`, `warning`, `error`).
The canvas and index render the same wrapping MUI chips; badge text participates in index search.
Updating observations preserves object identity, selection and the incidence structure.

Badges are host-supplied observations. Prism does not infer proof validity or dependency currency
from a colour, a relation or a successful layout. Keep independent dimensions separate, for example
`Judgment verified` and `Review dependencies`, and retain the exact observation identity in the inspector.

Use `useKnowledgeNavigation` from `@omnitron-dev/prism/components/knowledge-graph`
when navigating nested neighbourhoods (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) so focus and repeated-port
bounds stay predictable across graph transitions. The same subpath exports
graph-model utilities `validateKnowledgeGraph`, `projectKnowledgeGraph`,
`incidenceGraph` and `defaultKnowledgeGraphLabels` for validating and projecting
bounded views outside React.

## Collaborative editing, drafts and review workflows {#collaborative-editing-and-reviews}

When paired with [`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx),
`@omnitron-dev/prism/components/research-editor` provides end-to-end
collaborative editing and publication review primitives:

- **Live collaboration & offline drafts:** `CollaborativeResearchEditor` wraps
  `ResearchEditor` with `ResearchCollaboration` and
  `createNetronResearchTransport`, streaming range edits, peer selections
  (`ResearchPeerSelection`), revision history (`ResearchHistoryTransport`) and
  region-level conflict resolution (`ResearchMergePlan`), while persisting
  durable offline drafts via `openResearchDraft` and `listResearchDrafts`
  (raising `ResearchDraftConflictError` or `ResearchDraftRevokedError` on
  concurrent or revoked sessions).
- **Large articles, diagrams, comparisons & visual math:** `createResearchArticle` /
  `createResearchArticleAsync` index large scientific manuscripts into
  source-positioned pages (`ResearchArticle`, `ResearchComparison` — supporting
  `initialChangeIndex`, controlled `changeIndex` / `onChangeIndexChange(index, change)`
  and `renderChangeActions(change, index)` — standalone `ResearchDiagram` with
  `embeddedMedia?: 'inline' | 'text'` allowing strict text-only flowcharts before
  loading Mermaid while keeping non-Mermaid engines as source blocks,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`; when a
  `signal` is supplied to `createResearchArticleAsync`, it yields a microtask
  before the first synchronous parse so superseded same-turn edits skip work and
  clears its timer immediately on abort), while `ResearchEditor` supports editing
  across article pages, restructuring tables in TipTap and retaining equation
  drafts across reindexing.
- **Discussions, suggestions & workflows (config/transport types):** the
  TypeScript interfaces `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` and `ResearchNotifications` (type-only exports passed as
  props to `CollaborativeResearchEditor`) connect anchored passage threads,
  `@`-mentions, proposed changes and multi-stage approval states to Titan-Lumen
  RPC transports.
- **Review routes, analytics & inbox:** `ResearchRouteBuilder` edits conditional
  nested approval routes and reviewer stages (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` and `ResearchReviewInsights`
  filter live review windows (bounding concurrent page loads to at most 2 per
  visit and coalescing trailing refreshes), navigate from trend bars to matching
  documents and export authorized CSV/JSON reports (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />` renders
  personal inbox items driven by the non-UI `ResearchInbox` controller class
  (`new ResearchInbox(transport)`), which synchronizes read receipts over Netron.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
