---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Übersicht"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen ist der Dokumentcompiler und das Publishing-System von Omnitron. Es wandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und für Agenten lesbare Exporte um. Ein typisierter Dokumentbaum und ein Korpusgraph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Verwenden Sie es für eine Produktdokumentations-Website, eine technische Wissensdatenbank oder eine Fachpublikation, die sowohl gut lesbare Seiten als auch eine strukturierte Wiederverwendung erfordert. React-Islands ergänzen interaktive Beispiele dort, wo sie sinnvoll sind. Diese Website nutzt diesen Ansatz mit Prism-Komponenten; ein reguläres Dokument bleibt bereits lesbar, bevor seine interaktiven Steuerelemente geladen sind.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsentwicklung? | [Anwendungsfälle](./use-cases.md) trennt statisches Publishing von authentifizierten Services |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit lässt sich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Die Abgrenzung wählen {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX-Parsing, typisierte Knoten, HTML-/Markdown-/Typst-Transformationen, Syntax-Highlighting sowie Unterstützung für Mathematik und Diagramme |
| `@omnitron-dev/lumen` | Korpusgraph, Verifikations-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Such-UI und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumentservices in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusstes Bearbeiten und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Konvertierung von Docusaurus-Inhalten sowie Routen- und Ankervergleich |

Prism stellt das React-Komponentensystem, die Design-Tokens sowie Steuerelemente für Recherche und Dokumente bereit; Lumen übernimmt den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen sich.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur dann hinzu, wenn die Anwendung authentifizierte Dokumentservices benötigt. Ein öffentliches statisches Artefakt ist für jeden lesbar, der seine Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird aus `docs/intro.md` die Route `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie das Eingabe- und Ausgabeverzeichnis explizit fest (`defineLumenConfig` setzt standardmäßig `outDir` auf `'dist'`, `url` auf `'http://localhost:3000'`, `baseUrl` auf `'/'`, `trailingSlash` auf `false` und `theme.defaultMode` auf `'dark'`):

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

Wichtige Optionen in `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate` (Browser-Tab-Format mit genau einem `{title}` und höchstens einem `{site}`, z. B. `'{title} · {site}'`, ohne Änderung von `<h1>`, `og:title` oder Markdown-Spiegelungen), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` mit `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (standardmäßig `{ mode: 'single' }` oder `{ mode: 'split', maxBytes }` zur Ausgabe eines sprachspezifischen `llms-full.txt`-Katalogs mit begrenzten `llms-full/<locale>/NNNN.txt`-Teilen), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` sowie `pdf: { paperSections }`.

`build` lehnt ungültige Routen und defekte interne Links ab, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds an; es startet kein Backend und führt kein Deployment der Website durch. `dev` baut überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es neu, nachdem Sie die Build-Konfiguration geändert haben.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über eine Markdown-Spiegelung. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion erzeugt wie die Website.

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente (sowie auf den `llms-full.txt`-Katalog, wenn der Split-Modus aktiviert ist). Standardmäßig fasst `llms-full.txt` alle sichtbaren Dokumente in einer einzigen Datei zusammen; mit `llmsFull: { mode: 'split', maxBytes }` wird `llms-full.txt` zu einem sprachspezifischen Markdown-Katalog, der auf größenbegrenzte `llms-full/<locale>/0001.txt`-Teile verweist, wobei jedes Dokument als Ganzes erhalten bleibt.

Die statische Standardzielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agentenexporte erzeugt werden. Legen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props ab.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und `lumen_inspect_ast` bereit. Ressourcenpfade sind relativ zum Korpus, beispielsweise `lumen://corpus/docs/intro.md`. Der lokale Endpunkt legt ausschließlich die anonyme Projektion offen: Eingeschränkte Dokumente und Abschnitte fehlen in der Suche, in den Ressourcen und in der AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start abgelehnt.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene Rollen gewähren keinen Zugriff. Verwenden Sie für authentifizierte Live-Aufrufe über Netron den Adapter von Titan-Lumen. Beide Adapter teilen sich den isolierten, ausschließlich für Node bestimmten Einstiegspunkt `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); der AST-Root- und der Browser-Einstiegspunkt importieren das Server-SDK nicht. Diagnoseausgaben gehen nach stderr, und der Transport schließt eine Eingabe, die sein Pufferlimit von 1 MiB überschreitet, noch bevor ein Zeilenumbruch eintrifft.

`createLumenMcpServer(corpus, identity)` erstellt einen eigenständigen `McpServer` mit einem serverweiten Limit von `maxToolInputElements: 128`. Wenn eine Anwendung bereits einen eigenen `McpServer` besitzt (mit eigenen Tools, Ressourcen und Host-`maxToolInputElements`), rufen Sie `registerLumenMcp(server, corpus)` **vor** `server.connect(transport)` auf (ein Aufruf nach dem Verbinden löst eine Exception aus):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Jedes Lumen-Tool (`search_corpus`, `get_document`, `lumen_inspect_ast`) setzt vor der strikten Zod-Validierung seine eigene rekursive Obergrenze von 128 Argumentelementen durch und behält dabei exakt das `tools/list`-JSON-Schema bei (ein niedrigeres `maxToolInputElements` des Hosts greift dennoch zuerst; Byte-Limits des Transports werden separat konfiguriert). `registerLumenMcp` reserviert die Toolnamen `search_corpus`, `get_document` und `lumen_inspect_ast`, das Ressourcentemplate `'corpus'` sowie das URI-Präfix `lumen://corpus/`. Bei jedem Namenskonflikt (einschließlich der Registrierung eines zweiten Korpus auf demselben Server) macht es jeden während dieses Aufrufs hinzugefügten Eintrag rückgängig und lässt vorherige Server-Capabilities und Handler unberührt. Die Host-Anwendung bleibt für Authentifizierung, Transporteinrichtung, Shutdown und die Bereitstellung einer autorisierten Korpusprojektion pro Server verantwortlich.

## Programmatische Korpus- und Build-API {#programmatic-corpus-and-build-api}

Websites und Tooling, die Lumen direkt einbetten, können dessen Korpusgraph, Verifikations-Gates, statischen Builder und CLI-Runner programmatisch aufrufen:

| Einstiegspunkt | Wichtige Exporte |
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

### Mathematische Publikationen und Beweisalternativen {#mathematical-publications}

`CorpusGraph` kann veröffentlichte mathematische Aussagen (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) über verschiedene Ausgaben und Locales hinweg verfolgen und die Beweisstützung neu berechnen, sobald ein Quelldokument ersetzt oder entfernt wird:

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

Fragen Sie `projectCorpus(graph, { roles })` ab, bevor Sie `getMathSupport` für eine eingeschränkte Zielgruppe prüfen, damit ausgeschlossene Quellen keine Beweisstützung liefern können; verwenden Sie `resolveMathRef(anchor, docId)`, wenn mehrere Ausgaben denselben Anker teilen.

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichnertypen. Weitergehende Services sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt von sich aus keinen Persistenzdienst.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und Pagefind-Indexierung pro Locale sind integriert (einschließlich Titelindizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern eine japanische ICU-Segmentierung vorhanden ist), während Workflows für das Erstellen von Übersetzungen, die UI-Leiste für den Sprachwechsel und die Dokumentationsversionierung Integrationen auf Website-Ebene bleiben. Validieren Sie das mehrsprachige Retrieval explizit. Ebenso ist ein Codeblock noch kein getestetes Programm: `codeExamplesGate` prüft leere Top-Level-Beispiele, während Twoslash nur ausdrücklich markierte Codeblöcke analysiert. Siehe die [Verifikationsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifikation](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Build dieser Website](./this-site.md)
- [Exakte öffentliche Paketexporte](../reference/api-index.mdx)
