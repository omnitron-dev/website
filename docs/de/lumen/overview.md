---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Überblick"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen ist der Dokument-Compiler und das Publishing-System von Omnitron. Es wandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und für Agenten lesbare Exporte um. Ein typisierter Dokumentbaum und ein Korpus-Graph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Setzen Sie es für eine Produktdokumentations-Website, eine technische Wissensdatenbank oder eine Fachpublikation ein, die sowohl gut lesbare Seiten als auch strukturierte Wiederverwendung erfordert. React Islands fügen dort interaktive Beispiele hinzu, wo sie sinnvoll sind. Diese Website nutzt diesen Weg mit Prism-Komponenten; ein gewöhnliches Dokument bleibt bereits lesbar, bevor seine interaktiven Steuerelemente geladen werden.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsarbeit? | [Anwendungsfälle](./use-cases.md) trennt statisches Publishing von authentifizierten Diensten |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Wählen Sie die Systemgrenze {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX-Parsing, typisierte Knoten, HTML/Markdown/Typst-Transformationen, Syntax-Highlighting, Mathematik- und Diagrammunterstützung |
| `@omnitron-dev/lumen` | Korpus-Graph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Such-UI und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumentdienste in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Konvertierung von Docusaurus-Inhalten sowie Routen- und Ankervergleich |

Prism stellt das React-Komponentensystem, die Design-Tokens sowie Recherche- und Dokument-Steuerelemente bereit; Lumen übernimmt den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen einander.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur dann hinzu, wenn die Anwendung authentifizierte Dokumentdienste benötigt. Ein öffentliches statisches Artefakt ist für jeden lesbar, der seine Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie das Eingabe- und das Ausgabeverzeichnis explizit fest (`defineLumenConfig` setzt standardmäßig `outDir` auf `'dist'`, `url` auf `'http://localhost:3000'`, `baseUrl` auf `'/'`, `trailingSlash` auf `false` und `theme.defaultMode` auf `'dark'`):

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

Wichtige Optionen in `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` mit `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` und `pdf: { paperSections }`.

`build` weist ungültige Routen und defekte interne Links zurück, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds an; es startet kein Backend und stellt die Website nicht bereit. `dev` erstellt überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es nach Änderungen an der Build-Konfiguration neu.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über eine Markdown-Spiegelung. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion wie die Website erzeugt.

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus fasst sie für Clients zusammen, die einen einzigen Download benötigen.

Die statische Standardzielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agenten-Exporte erzeugt werden. Hinterlegen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und `lumen_inspect_ast` bereit. Ressourcenpfade sind korpusrelativ, zum Beispiel `lumen://corpus/docs/intro.md`. Der lokale Endpunkt legt ausschließlich die anonyme Projektion offen: Eingeschränkte Dokumente und Abschnitte fehlen in der Suche, den Ressourcen und der AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start abgewiesen.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene Rollen gewähren keinen Zugriff. Verwenden Sie den Adapter von Titan-Lumen für authentifizierte Live-Aufrufe über Netron. Beide Adapter teilen sich den isolierten, reinen Node-Einstiegspunkt `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); der AST-Root und der Browser-Einstiegspunkt importieren das Server-SDK nicht. Diagnoseausgaben gehen nach stderr, und der Transport schließt eine Eingabe, die das Pufferlimit von 1 MiB überschreitet, noch bevor ein Zeilenumbruch eintrifft.

## Programmatische Korpus- und Build-API {#programmatic-corpus-and-build-api}

Websites und Tooling, die Lumen direkt einbetten, können dessen Korpus-Graph, Verifizierungs-Gates, statischen Builder und CLI-Runner programmatisch aufrufen:

| Einstiegspunkt | Wichtige Exporte |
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

### Mathematische Publikationen und Beweisalternativen {#mathematical-publications}

`CorpusGraph` kann veröffentlichte mathematische Aussagen (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) über Editionen und Locales hinweg verfolgen und die Belegbasis neu berechnen, sobald ein Quelldokument ersetzt oder entfernt wird:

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

Fragen Sie `projectCorpus(graph, { roles })` ab, bevor Sie `getMathSupport` für eine eingeschränkte Zielgruppe prüfen, damit ausgeschlossene Quellen keine Beweisunterstützung liefern können; verwenden Sie `resolveMathRef(anchor, docId)`, wenn mehrere Editionen denselben Anker teilen.

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpus-Prüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichnertypen. Umfangreichere Dienste sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erzeugt für sich allein keinen Persistenzdienst.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und eine Pagefind-Indexierung pro Locale sind integriert (einschließlich Titelindizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern ICU-Japanisch-Segmentierung vorhanden ist), während Workflows zur Übersetzungserstellung, Locale-Umschalter-Oberflächen und Dokumentationsversionierung weiterhin Integrationen auf Website-Ebene bleiben. Validieren Sie die mehrsprachige Suche explizit. Ebenso ist ein Codeblock kein getestetes Programm: `codeExamplesGate` prüft auf leere Top-Level-Beispiele, während Twoslash nur explizit markierte Codeblöcke analysiert. Siehe die [Verifizierungsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierender Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Der Build dieser Website](./this-site.md)
- [Exakte öffentliche Paket-Exporte](../reference/api-index.mdx)
