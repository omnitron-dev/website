---
id: "de/lumen/overview"
slug: "/de/docs/lumen/overview"
title: "Lumen – Überblick"
description: "Erstellen Sie eine statische Dokumentationswebsite mit Lumen und wählen Sie die Pakete aus, die Ihre Publikation benötigt."
locale: "de"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen ist das Dokumentcompiler- und Publikationssystem von Omnitron. Es verwandelt einen Korpus aus Markdown- und PDX-Dokumenten in statisches HTML, einen lokalen Suchindex, Markdown-Spiegelungen und für Agenten lesbare Exporte. Ein typisierter Dokumentbaum und ein Korpusgraph verknüpfen diese Ausgaben mit Routen, Überschriften, Referenzen und Zugriffsmetadaten.

Nutzen Sie es für eine Produktdokumentationswebsite, eine Engineering-Wissensdatenbank oder eine technische Publikation, die sowohl gut lesbare Seiten als auch strukturierte Wiederverwendung erfordert. React-Islands ergänzen interaktive Beispiele dort, wo sie sinnvoll sind. Diese Website nutzt diesen Ansatz mit Prism-Komponenten; ein normales Dokument bleibt bereits lesbar, bevor seine interaktiven Steuerelemente geladen werden.

## Beginnen Sie mit der Frage, die Sie beantworten möchten {#start-with-the-question-you-need-to-answer}

| Frage | Weiterlesen |
| --- | --- |
| Was passiert zwischen einer Quelldatei und dem Browser? | [Architektur](./architecture.md) verfolgt Parsing, Prüfungen, Projektion, Rendering und Aktivierung |
| Welche Teile sind einsatzbereit und welche erfordern Anwendungsentwicklung? | [Anwendungsfälle](./use-cases.md) trennt statische Publikation von authentifizierten Services |
| Wie schneidet es im Vergleich zu anderen Dokumentationstools ab? | [Technischer Vergleich](./comparison.md) untersucht Rendering, Authoring, Suche und Betriebskosten |
| Womit kann ich tatsächlich interagieren? | [Showcase](./showcase.md) enthält funktionierende Beispiele und erklärt deren Ausführungsgrenzen |
| Wie schreibe ich eine Seite? | [Authoring](./authoring.md) behandelt Direktiven, typisierte Beispiele, Mathematik und Playgrounds |

## Die Abgrenzung wählen {#choose-the-boundary}

| Paket | Zuständigkeit |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX-Parsing, typisierte Knoten, HTML-/Markdown-/Typst-Transformationen, Syntaxhervorhebung sowie Unterstützung für Mathematik und Diagramme |
| `@omnitron-dev/lumen` | Korpusgraph, Verifizierungs-Gates, statische Generierung und CLI |
| `@omnitron-dev/lumen-ui` | Dokumentationslayouts, lokale Suchoberfläche und ein gemeinsamer React-Kontext für selektiv aktivierte Islands |
| `@omnitron-dev/titan-lumen` | Über Netron bereitgestellte Dokumentservices in einer Titan-Anwendung, Zugriffsprojektion, revisionsbewusste Bearbeitung und ein HTTP-MCP-Adapter |
| `@omnitron-dev/lumen-migrate` | Konvertierung von Docusaurus-Inhalten sowie Routen-/Ankervergleich |

Prism stellt das React-Komponentensystem, Design-Tokens und Recherche-/Dokument-Steuerelemente bereit; Lumen übernimmt den Dokument- und Publikationslebenszyklus. Ihre Rollen ergänzen sich.

Ein statischer Build benötigt keinen Titan-Server. Fügen Sie Titan-Lumen nur hinzu, wenn die Anwendung authentifizierte Dokumentservices benötigt. Ein öffentliches statisches Artefakt kann von jedem gelesen werden, der dessen Dateien erhält; privilegierte Builds erfordern eine entsprechende Hosting-Grenze.

## Eine Dokumentationswebsite erstellen {#build-a-document-site}

Beginnen Sie mit einem Dokument und einer Konfigurationsdatei. Das Quellverzeichnis bestimmt die Dokumentrouten. Mit den Standard-Routenregeln wird `docs/intro.md` zu `/docs/intro`.

:::filetree{title="Technisches Handbuch"}
- `docs/` — öffentliche Dokumentquellen
  - `intro.md` — erste Seite
- `lumen.config.ts` — Build-Konfiguration
:::

Legen Sie Eingabe- und Ausgabeverzeichnisse explizit fest:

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

Öffnen Sie die Markdown-Spiegelung neben der HTML-Seite und vergleichen Sie die Überschriften. Der Agenten-Index verlinkt auf einzelne Dokumente. Der vollständige Korpus kombiniert sie für Clients, die einen einzigen Download benötigen.

Die statische Standardzielgruppe ist anonym. Eingeschränkte Dokumente und Abschnitte werden herausprojiziert, bevor HTML-, Such- oder Agenten-Exporte erzeugt werden. Legen Sie keine Geheimnisse in öffentlichen Inhalten oder Client-Props ab.

## Lokaler MCP-Zugriff {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Das offizielle MCP-SDK stellt `search_corpus`, `get_document` und `lumen_inspect_ast` bereit. Ressourcenpfade sind relativ zum Korpus, zum Beispiel `lumen://corpus/docs/intro.md`. Der lokale Endpunkt legt ausschließlich die anonyme Projektion offen: Eingeschränkte Dokumente und Abschnitte fehlen in der Suche, in den Ressourcen und in der AST-Ausgabe. Fehlende oder ungültige Korpora werden beim Start abgelehnt.

Der startende Prozess besitzt diese lokale Vertrauensgrenze. Vom Aufrufer übergebene Rollen gewähren keinen Zugriff. Verwenden Sie den Adapter von Titan-Lumen für authentifizierte Live-Aufrufe über Netron. Beide Adapter teilen sich den isolierten, reinen Node-Vertrag `lumen-ast/mcp`; der AST-Root und der Browser-Einstiegspunkt importieren das Server-SDK nicht. Diagnosen werden nach stderr ausgegeben, und der Transport schließt eine Eingabe, die sein Pufferlimit von 1 MiB überschreitet, noch bevor ein Zeilenumbruch eintrifft.

## Aktuelle Grenzen {#current-boundaries}

Die CLI bietet funktionierende statische Generierung, Korpusprüfungen, öffentliche Exporte, lokales MCP, PDF-Export und generierte Bezeichnertypen. Weitergehende Services sind separate Integrationen: Titan-Lumen muss innerhalb einer Anwendung konfiguriert werden, und eine Editor-Komponente erstellt für sich allein noch keinen Persistenzservice.

Locale-Metadaten und Prüfungen auf veraltete Übersetzungen sind vorhanden, aber Lumen bietet keinen vollständigen Workflow für Locale-Routing, Übersetzungsmanagement oder Dokumentationsversionierung. Der aktuelle Pagefind-Builder versieht seine Indexierungseingabe mit dem konfigurierten Standard-Locale. Validieren Sie mehrsprachige Abfragen explizit. Ebenso ist ein Codeblock kein getestetes Programm: `codeExamplesGate` prüft leere Top-Level-Beispiele, während Twoslash nur explizit markierte Codeblöcke analysiert. Siehe die [Verifizierungsgrenzen](./architecture.md#what-checks-prove).

## Siehe auch {#continue}

- [Architektur und Verifizierung](./architecture.md)
- [Deployment-Optionen und Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Authoring-Referenz](./authoring.md)
- [Build dieser Website](./this-site.md)
- [Exakte öffentliche Paket-Exporte](../reference/api-index.mdx)
