---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Übersicht"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen ist der Dokumenten-Compiler und das Publikationssystem von Omnitron. Es verwandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und für Agenten lesbare Exporte. Ein typisierter Dokumentbaum und ein Korpus-Graph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Nutzen Sie es für eine Produktdokumentationswebsite, eine technische Wissensdatenbank oder eine Fachpublikation, die sowohl lesbare Seiten als auch eine strukturierte Wiederverwendung benötigt. React-Islands fügen dort interaktive Beispiele hinzu, wo sie sinnvoll sind. Diese Website nutzt diesen Ansatz mit Prism-Komponenten; ein reguläres Dokument bleibt bereits lesbar, bevor seine interaktiven Steuerelemente geladen sind.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsentwicklung? | [Anwendungsfälle](./use-cases.md) trennt statische Publikation von authentifizierten Diensten |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Die Abgrenzung wählen {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown-/PDX-Parsing, typisierte Knoten, HTML-/Markdown-/Typst-Transformationen, Syntaxhervorhebung, Mathematik- und Diagrammunterstützung |
| `@omnitron-dev/lumen` | Korpus-Graph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Such-UI und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumentdienste in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Konvertierung von Docusaurus-Inhalten sowie Routen- und Ankervergleich |

Prism stellt das React-Komponentensystem, Design-Tokens sowie Recherche- und Dokument-Steuerelemente bereit; Lumen liefert den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen sich gegenseitig.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur dann hinzu, wenn die Anwendung authentifizierte Dokumentdienste erfordert. Ein öffentliches statisches Artefakt ist für jeden lesbar, der seine Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie das Eingabe- und Ausgabeverzeichnis explizit fest (`defineLumenConfig` setzt `outDir` standardmäßig auf `'dist'`, `url` auf `'http://localhost:3000'`, `baseUrl` auf `'/'`, `trailingSlash` auf `false` und `theme.defaultMode` auf `'dark'`):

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

Wichtige Optionen für `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` mit `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` und
`pdf: { paperSections }`.

`build` weist ungültige Routen und fehlerhafte interne Links zurück, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds an; es startet weder ein Backend noch führt es ein Deployment der Website durch. `dev` erstellt überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es nach Änderungen an der Build-Konfiguration neu.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über eine Markdown-Spiegelung. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion wie die Website erzeugt.

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus fasst sie für Clients zusammen, die einen einzigen Download benötigen.

Die standardmäßige statische Zielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agenten-Exporte erzeugt werden. Hinterlegen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und
`lumen_inspect_ast` bereit. Ressourcenpfade sind relativ zum Korpus, zum Beispiel
`lumen://corpus/docs/intro.md`. Der lokale Endpunkt gibt ausschließlich die anonyme
Projektion frei: Eingeschränkte Dokumente und Abschnitte fehlen in der Suche, in den
Ressourcen und in der AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start abgewiesen.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene
Rollen gewähren keinen Zugriff. Verwenden Sie den Adapter von Titan-Lumen für
authentifizierte Live-Aufrufe über Netron. Beide Adapter teilen sich den isolierten,
reinen Node-Einstiegspunkt `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`,
`registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`);
das AST-Root-Paket und der Browser-Einstiegspunkt importieren das Server-SDK nicht.
Diagnosemeldungen gehen nach stderr, und der Transport schließt eine Eingabe, die
das Pufferlimit von 1 MiB überschreitet, noch bevor ein Zeilenumbruch eintrifft.

`createLumenMcpServer(corpus, identity)` erstellt einen eigenständigen `McpServer`
mit einem serverweiten Limit von `maxToolInputElements: 128`. Wenn eine Anwendung
bereits einen `McpServer` (mit eigenen Tools, Ressourcen und eigenem Host-Wert für
`maxToolInputElements`) besitzt, rufen Sie `registerLumenMcp(server, corpus)` **vor**
`server.connect(transport)` auf (ein Aufruf nach dem Verbindungsaufbau löst einen Fehler aus):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Jedes Lumen-Tool (`search_corpus`, `get_document`, `lumen_inspect_ast`) erzwingt
vor der strikten Zod-Validierung eine eigene rekursive Obergrenze von 128 Argumentelementen
und bewahrt dabei das exakte `tools/list`-JSON-Schema (ein niedrigerer Host-Wert für
`maxToolInputElements` greift weiterhin zuerst; Byte-Limits für den Transport werden
separat konfiguriert). `registerLumenMcp` reserviert die Tool-Namen `search_corpus`,
`get_document` und `lumen_inspect_ast`, das Ressourcen-Template `'corpus'` sowie das
URI-Präfix `lumen://corpus/`. Bei jedem Namenskonflikt (einschließlich der Registrierung
eines zweiten Korpus auf demselben Server) macht es jeden während dieses Aufrufs
hinzugefügten Eintrag rückgängig und lässt vorherige Server-Capabilities und Handler
unberührt. Die Host-Anwendung bleibt für Authentifizierung, Transporteinrichtung,
Herunterfahren und die Bereitstellung einer autorisierten Korpus-Projektion pro Server verantwortlich.

## Programmatische Korpus- und Build-API {#programmatic-corpus-and-build-api}

Websites und Tooling, die Lumen direkt einbetten, können seinen Korpus-Graphen,
die Verifizierungs-Gates, den statischen Builder und den CLI-Runner programmatisch aufrufen:

| Einstiegspunkt | Zentrale Exporte |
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

### Mathematische Publikationen und Beweisalternativen {#mathematical-publications}

`CorpusGraph` kann veröffentlichte mathematische Behauptungen (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) über Ausgaben und Locales hinweg verfolgen und die Belegstützung
neu berechnen, sobald ein Quelldokument ersetzt oder entfernt wird:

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

Fragen Sie `projectCorpus(graph, { roles })` ab, bevor Sie `getMathSupport` für eine
eingeschränkte Zielgruppe prüfen, damit ausgeschlossene Quellen keine Beweisstützung
liefern können; verwenden Sie `resolveMathRef(anchor, docId)`, wenn sich mehrere
Ausgaben denselben Anker teilen.

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichner-Typen. Umfangreichere Dienste sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt für sich genommen keinen Persistenzdienst.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und eine Pagefind-Indexierung pro Locale sind integriert (einschließlich Titelindizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern ICU-Japanisch-Segmentierung vorhanden ist), während Workflows für das Übersetzungs-Authoring, die Benutzeroberfläche für den Sprachwechsler und die Dokumentationsversionierung Integrationen auf Website-Ebene bleiben. Validieren Sie die mehrsprachige Suche explizit. Ebenso ist ein Codeblock kein getestetes Programm: `codeExamplesGate` prüft leere Top-Level-Beispiele, während Twoslash nur explizit markierte Codeblöcke analysiert. Siehe die [Grenzen der Verifizierung](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Build dieser Website](./this-site.md)
- [Exakte öffentliche Paketexporte](../reference/api-index.mdx)
