---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Übersicht"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die passenden Pakete für Ihre Publikation."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen ist das System zum Kompilieren und Veröffentlichen von Dokumenten in Omnitron. Es wandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und für Agenten lesbare Exporte um. Ein typisierter Dokumentbaum und ein Korpusgraph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Verwenden Sie es für eine Produktdokumentationswebsite, eine technische Wissensdatenbank oder eine Fachpublikation, die sowohl gut lesbare Seiten als auch strukturierte Wiederverwendung erfordert. React Islands ergänzen interaktive Beispiele dort, wo sie sinnvoll sind. Diese Website nutzt diesen Ansatz mit Prism-Komponenten; ein gewöhnliches Dokument bleibt lesbar, noch bevor seine interaktiven Steuerelemente geladen sind.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) beschreibt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsarbeit? | [Anwendungsfälle](./use-cases.md) trennt statisches Publishing von authentifizierten Services |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erläutert deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Die Systemgrenze wählen {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown-/PDX-Parsing, typisierte Nodes, HTML-/Markdown-/Typst-Transformationen, Syntax-Highlighting sowie Unterstützung für Mathematik und Diagramme |
| `@omnitron-dev/lumen` | Korpusgraph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Such-UI und ein gemeinsamer React Context für selektiv aktivierte Islands |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Über Netron bereitgestellte Dokumenten-Services in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Docusaurus-Inhaltskonvertierung sowie Routen- und Ankervergleich |

Prism liefert das React-Komponentensystem, Design-Tokens und Recherche-/Dokumentensteuerelemente; Lumen übernimmt den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen sich gegenseitig.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur dann hinzu, wenn die Anwendung authentifizierte Dokumenten-Services benötigt. Ein öffentliches statisches Artefakt ist für jeden lesbar, der dessen Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Geben Sie das Eingabe- und Ausgabeverzeichnis explizit an:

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

`build` weist ungültige Routen und defekte interne Links zurück, bevor die Ausgabe veröffentlicht wird. `serve` zeigt eine Vorschau des vorhandenen Builds an; es startet kein Backend und führt kein Deployment der Website durch. `dev` erstellt überwachte Inhalte neu und lädt die lokale Vorschau neu. Starten Sie es nach Änderungen an der Build-Konfiguration neu.

## Den Korpus lesen und wiederverwenden {#read-and-reuse-the-corpus}

Jedes öffentliche Dokument verfügt über eine Markdown-Spiegelung. [Diese Seite als Markdown](/de/docs/lumen/overview.md), der [Agenten-Index](https://omnitron.dev/llms.txt) und der [vollständige öffentliche Korpus](https://omnitron.dev/llms-full.txt) werden aus derselben öffentlichen Projektion erzeugt wie die Website.

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus fasst sie für Clients zusammen, die einen einzigen Download benötigen.

Die standardmäßige statische Zielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML, Suchindex oder Agenten-Exporte erstellt werden. Legen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props ab.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und
`lumen_inspect_ast` bereit. Ressourcenpfade sind relativ zum Korpus, zum Beispiel
`lumen://corpus/docs/intro.md`. Der lokale Endpunkt gibt ausschließlich die anonyme
Projektion preis: Eingeschränkte Dokumente und Abschnitte fehlen in Suche,
Ressourcen und AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start abgelehnt.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene Rollen
gewähren keinen Zugriff. Verwenden Sie den Adapter von Titan-Lumen für authentifizierte Live-Aufrufe über
Netron. Beide Adapter teilen sich den isolierten, reinen Node-Vertrag `lumen-ast/mcp`;
der AST-Root und der Browser-Einstiegspunkt importieren das Server-SDK nicht. Diagnoseausgaben gehen an
stderr, und der Transport schließt eine Eingabe, die sein 1-MiB-Pufferlimit überschreitet, noch
bevor ein Zeilenumbruch eintrifft.

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Identifier-Typen. Umfangreichere Services sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt für sich allein noch keinen Persistenz-Service.

Locale-Metadaten, Prüfungen auf veraltete Übersetzungen und eine Pagefind-Indexierung pro Locale sind integriert (einschließlich Titelindizes pro Locale und einer verifizierten japanischen Segmentierungstabelle, sofern ICU-Japanisch-Segmentierung vorhanden ist), während Workflows für das Übersetzungs-Authoring, UI-Elemente für den Sprachwechsler und die Dokumentationsversionierung weiterhin Integrationen auf Website-Ebene bleiben. Validieren Sie die mehrsprachige Suche explizit. Ebenso ist ein Codeblock kein getestetes Programm: `codeExamplesGate` prüft auf leere Top-Level-Beispiele, während Twoslash nur explizit markierte Codeblöcke analysiert. Siehe die [Verifizierungsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierender Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Build dieser Website](./this-site.md)
- [Exakte öffentliche Paket-Exporte](../reference/api-index.mdx)
