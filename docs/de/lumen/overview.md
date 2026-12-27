---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Überblick"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen – Überblick {#lumen}

Lumen ist der Dokumenten-Compiler und das Publikationssystem von Omnitron. Es verwandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und agentenlesbare Exporte. Ein typisierter Dokumentenbaum und ein Korpusgraph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Nutzen Sie es für eine Produktdokumentationswebsite, eine Engineering-Wissensdatenbank oder eine technische Publikation, die sowohl lesbare Seiten als auch strukturierte Wiederverwendung benötigt. React-Islands ergänzen interaktive Beispiele, wo sie sinnvoll sind. Diese Website nutzt diesen Weg mit Prism-Komponenten; ein gewöhnliches Dokument bleibt lesbar, bevor seine interaktiven Steuerelemente geladen sind.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind sofort einsatzbereit und welche erfordern Anwendungsarbeit? | [Anwendungsfälle](./use-cases.md) trennt statisches Publishing von authentifizierten Services |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Wählen Sie die Systemgrenze {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown-/PDX-Parsing, typisierte Knoten, HTML-/Markdown-/Typst-Transformationen, Syntax-Highlighting, Mathematik- und Diagrammunterstützung |
| `@omnitron-dev/lumen` | Korpusgraph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentations-Layouts, lokale Such-UI und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumenten-Services in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Docusaurus-Inhaltskonvertierung sowie Routen- und Ankervergleich |

Prism liefert das React-Komponentensystem, Design-Tokens sowie Research- und Dokumenten-Steuerelemente; Lumen liefert den Dokumenten- und Publikationslebenszyklus. Ihre Rollen ergänzen einander.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur dann hinzu, wenn die Anwendung authentifizierte Dokumenten-Services erfordert. Ein öffentliches statisches Artefakt kann von jedem gelesen werden, der dessen Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie die Eingabe- und Ausgabeverzeichnisse explizit fest:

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

`build` lehnt ungültige Routen und fehlerhafte interne Links ab, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds an; es startet kein Backend und führt kein Deployment der Website durch. `dev` erstellt überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es nach Änderungen an der Build-Konfiguration neu.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über eine Markdown-Spiegelung. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion wie die Website erzeugt.

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus fasst sie für Clients zusammen, die einen einzelnen Download benötigen.

Die standardmäßige statische Zielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agenten-Exporte erzeugt werden. Legen Sie keine Secrets in öffentlichen Inhalten oder Client-Props ab.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und
`lumen_inspect_ast` bereit. Ressourcenpfade sind korpusrelativ, zum Beispiel
`lumen://corpus/docs/intro.md`. Der lokale Endpunkt legt ausschließlich die
anonyme Projektion offen: Eingeschränkte Dokumente und Abschnitte fehlen in der
Suche, in Ressourcen und in der AST-Ausgabe. Fehlende oder ungültige Korpora
werden beim Start abgelehnt.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer
übergebene Rollen gewähren keinen Zugriff. Verwenden Sie den Adapter von
Titan-Lumen für authentifizierte Live-Aufrufe über Netron. Beide Adapter teilen
sich den isolierten, reinen Node-Einstiegspunkt `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`,
`LumenMcpSearchResult`); das AST-Stammmodul und der Browser-Einstiegspunkt
importieren das Server-SDK nicht. Diagnosen werden nach stderr geschrieben, und
der Transport schließt eine Eingabe, die sein Pufferlimit von 1 MiB
überschreitet, noch bevor ein Zeilenumbruch eintrifft.

## Programmatische Korpus- und Build-API {#programmatic-corpus-and-build-api}

Websites und Tooling, die Lumen direkt einbetten, können den Korpusgraphen,
die Verifizierungs-Gates, den Static Builder und den CLI-Runner programmatisch
aufrufen:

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

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichnertypen. Umfangreichere Services sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt für sich allein keinen Persistenz-Service.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und eine pro Locale getrennte Pagefind-Indexierung sind integriert (einschließlich Titel-Indizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern ICU-Japanisch-Segmentierung vorhanden ist), während Workflows zur Übersetzungserstellung, Bedienelemente für den Locale-Wechsel und die Dokumentationsversionierung Integrationen auf Website-Ebene bleiben. Validieren Sie das mehrsprachige Retrieval explizit. Ebenso ist ein Code-Block kein getestetes Programm: `codeExamplesGate` prüft leere Top-Level-Beispiele, während Twoslash nur explizit markierte Code-Blöcke analysiert. Siehe die [Verifizierungsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierender Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Der Build dieser Website](./this-site.md)
- [Exakte öffentliche Paket-Exporte](../reference/api-index.mdx)
