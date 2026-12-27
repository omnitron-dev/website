---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Übersicht"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen ist der Dokument-Compiler und das Publikationssystem von Omnitron. Es verwandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegel und für Agenten lesbare Exporte. Ein typisierter Dokumentbaum und ein Korpusgraph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Nutzen Sie Lumen für eine Produktdokumentationswebsite, eine technische Wissensdatenbank oder eine Fachpublikation, die sowohl gut lesbare Seiten als auch strukturierte Wiederverwendung erfordert. React-Islands fügen interaktive Beispiele hinzu, wo sie sinnvoll sind. Diese Website nutzt diesen Ansatz mit Prism-Komponenten; ein gewöhnliches Dokument bleibt lesbar, noch bevor seine interaktiven Steuerelemente geladen sind.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was geschieht zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsentwicklung? | [Anwendungsfälle](./use-cases.md) trennt statisches Publishing von authentifizierten Diensten |
| Wie schneidet es im Vergleich zu anderen Dokumentationswerkzeugen ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich konkret interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Die richtige Abgrenzung wählen {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown-/PDX-Parsing, typisierte Knoten, HTML-/Markdown-/Typst-Transformationen, Syntax-Highlighting, Mathematik- und Diagrammunterstützung |
| `@omnitron-dev/lumen` | Korpusgraph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Suchoberfläche und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumentdienste in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Konvertierung von Docusaurus-Inhalten sowie Routen- und Ankervergleich |

Prism liefert das React-Komponentensystem, Design-Tokens sowie Recherche- und Dokument-Steuerelemente; Lumen liefert den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen einander.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur hinzu, wenn die Anwendung authentifizierte Dokumentdienste benötigt. Ein öffentliches statisches Artefakt ist für jeden lesbar, der seine Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Abgrenzung.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie das Eingabe- und Ausgabeverzeichnis explizit fest:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` lehnt ungültige Routen und defekte interne Links ab, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds; es startet kein Backend und führt kein Deployment der Website durch. `dev` erstellt überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es nach Änderungen an der Build-Konfiguration neu.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über einen Markdown-Spiegel. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion erzeugt wie die Website.

Öffnen Sie den Markdown-Spiegel neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus fasst sie für Clients zusammen, die einen einzigen Download benötigen.

Die standardmäßige statische Zielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agenten-Exporte erstellt werden. Legen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props ab.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und `lumen_inspect_ast` bereit. Ressourcenpfade sind relativ zum Korpus, zum Beispiel `lumen://corpus/docs/intro.md`. Der lokale Endpunkt legt ausschließlich die anonyme Projektion offen: Eingeschränkte Dokumente und Abschnitte fehlen in der Suche, in den Ressourcen und in der AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start zurückgewiesen.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene Rollen gewähren keinen Zugriff. Verwenden Sie den Adapter von Titan-Lumen für authentifizierte Live-Aufrufe über Netron. Beide Adapter teilen sich den isolierten, reinen Node-Einstiegspunkt `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); der AST-Root- und der Browser-Einstiegspunkt importieren das Server-SDK nicht. Diagnoseausgaben erfolgen auf stderr, und der Transport schließt eine Eingabe, die das Pufferlimit von 1 MiB überschreitet, noch bevor ein Zeilenumbruch eintrifft.

## Programmatische Korpus- und Build-API {#programmatic-corpus-and-build-api}

Websites und Werkzeuge, die Lumen direkt einbetten, können den Korpusgraphen, die Verifizierungs-Gates, den statischen Builder und den CLI-Runner programmatisch aufrufen:

| Einstiegspunkt | Wichtige Exporte |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` kann veröffentlichte mathematische Aussagen (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) über Editionen und Locales hinweg verfolgen und die Belegunterstützung neu berechnen, sobald ein Quelldokument ersetzt oder entfernt wird:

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

Die CLI bietet eine funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichnertypen. Weitergehende Dienste sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt für sich allein keinen Persistenzdienst.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und Pagefind-Indexierung pro Locale sind integriert (einschließlich Titel-Indizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern ICU-Japanisch-Segmentierung vorhanden ist), während Workflows zur Übersetzungserstellung, UI-Elemente für den Sprachwechsel und Dokumentationsversionierung Integrationen auf Website-Ebene bleiben. Validieren Sie die mehrsprachige Suche explizit. Ebenso ist ein Codeblock kein getestetes Programm: `codeExamplesGate` prüft leere Top-Level-Beispiele, während Twoslash nur explizit markierte Codeblöcke analysiert. Siehe die [Verifizierungsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Der Build dieser Website](./this-site.md)
- [Exakte öffentliche Paket-Exporte](../reference/api-index.mdx)
