---
id: "de/lumen/showcase"
slug: "/de/docs/lumen/showcase"
title: "Lumen-Showcase"
description: "Probieren Sie funktionierende Lumen-Beispiele aus und sehen Sie, welche Teile während des Builds gerendert werden oder im Browser laufen."
locale: "de"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Lumen-Showcase {#lumen-showcase}

Diese Beispiele laufen innerhalb dieser Lumen-Publikation. Jedes hat eine klare Abgrenzung: Dokumentnavigation, Browser-Zustand oder ein isolierter Worker. Sie demonstrieren Komponenten und deren Integration, anstatt eine bereitgestellte Omnitron-Instanz zu steuern.

## Der Publishing-Pipeline folgen {#follow-the-publishing-pipeline}

Öffnen Sie die [interaktive Architektur-Übersicht](./architecture.md#explore-the-pipeline). Ihre sechs Phasen zeigen echte erfasste API-Ergebnisse für zwei Dokumente: geparste Knoten, aufgelöste Anker, erfolgreiche und fehlgeschlagene Gate-Läufe, anonyme Projektion und Publikationsartefakte. Die letzte Phase ergänzt ein Live-React-Steuerelement mit einem expliziten Umschalter zwischen statisch und interaktiv.

Dies ist ein Erklärungsmodell mit reproduzierbaren Testdaten. Es gibt nicht vor, eine Website im Browser zu kompilieren. Nutzen Sie **Missing target**, um die echte Diagnosemeldung zu prüfen, und vergleichen Sie **HTML**, **Markdown**, **Search** und **Agent index**, um die jeweiligen Ausgabegrenzen zu sehen.

## Durch ein kleines Dokument navigieren {#navigate-a-small-document}

Wählen Sie **Prepare** oder **Verify** oder nutzen Sie die Schaltfläche, um zwischen beiden zu wechseln. Der ausgewählte Abschnitt wird als React-Zustand innerhalb von `DocLayout` und `DocSidebar` von Prism verwaltet. Dies ist eine funktionierende Komponentenvorschau; die Route der Website ändert sich dadurch nicht. Die umgebende Seitenleiste und die Seitenlinks bilden die tatsächliche Navigation der Website.

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Der Quellcode-Bereich des Beispiels zeigt dasselbe TSX-Modul, das auch die Vorschau rendert. Ein Zurücksetzen bindet die Komponente neu ein. Diese Verbindung zwischen Implementierung und angezeigtem Code ist Teil des Beispiel-Wrappers der Website, der `ComponentExample` von Prism nutzt.

## Ein lokales Dokument bearbeiten {#edit-a-local-document}

Ändern Sie den Text im Editor und wählen Sie **Save snapshot**. Klappen Sie **Saved Markdown** auf, um den erfassten Quelltext zu prüfen. Dadurch wird nur der Arbeitsspeicher des Browsers aktualisiert: Ein Neuladen verwirft die Änderung, und es wird kein Dokumentendienst aufgerufen.

<PrismExample example="research-editor" hydrate="visible" locale="de" />

Der `ResearchEditor` von Prism gibt einen Quelltext-Snapshot aus. Eine produktive Autoren-Anwendung kann diesen Wert mit dem revisionsfähigen Dienst von Titan-Lumen verbinden, muss dabei jedoch Authentifizierung, Speicherung und Konfliktbehandlung selbst bereitstellen. Die Zeitangabe in der Vorschau ist ein Beispieltext und keine Leistungsmessung.

## Eine begrenzte Berechnung ausführen {#execute-a-bounded-computation}

Ändern Sie den Multiplikator oder das Array und führen Sie anschließend den Ausdruck aus. Das Ergebnis entsteht durch eine frische QuickJS-Ausführung in einem Browser-Worker. Es handelt sich nicht um eine vorab aufgezeichnete Ausgabe. Das Beispiel erhält keinen Zugriff auf DOM, Netzwerk, Dateisystem oder Host-Anmeldeinformationen.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Ein Syntaxfehler wird im Ergebnisbereich angezeigt. Ein nachfolgender Durchlauf startet eine neue Ausführung. Dieser Playground demonstriert JavaScript-Berechnungen; er importiert nicht das Omnitron-SDK und ruft keinen Remote-Dienst auf.

## Ein Dokument in mehreren Formaten lesen {#read-one-document-in-several-formats}

Die folgenden Tabs sind Lumen-Dokumentdirektiven. Ihr Inhalt liegt im statischen HTML vor; das Browserverhalten ergänzt Auswahl und Tastaturnavigation. Verwenden Sie die Pfeiltasten zum Wechseln der Tabs oder Pos1 und Ende, um zum jeweiligen Ende zu springen.

:::tabs{label="Ein Lumen-Dokument untersuchen"}
:::tab{label="HTML" value="html"}
Lesen Sie die [Architektur](./architecture.md) mit ihren Überschriften, Tabellen und der Navigation.
:::
:::tab{label="Markdown" value="markdown"}
Öffnen Sie den [Markdown-Spiegel der Architektur](/de/docs/lumen/architecture.md) und prüfen Sie denselben öffentlichen Text.
:::
:::tab{label="Agenten-Index" value="agents"}
Nutzen Sie den [Agenten-Index](https://omnitron.dev/llms.txt), um Dokumente zu entdecken, ohne die Navigation zu scrapen.
:::
:::

## Diese Publikation durchsuchen {#search-this-publication}

Öffnen Sie das Suchfeld in der Kopfzeile und suchen Sie nach **Lumen architecture**. Folgen Sie einem Ergebnis zum eigentlichen Dokument. Der Client lädt Pagefind-Assets aus der veröffentlichten Ausgabe dieser Website; es ist kein Titan-Suchdienst beteiligt. Der [API-Index](../reference/api-index.mdx) ist eine separate interaktive Ansicht über ein generiertes Symbolverzeichnis mit Filtern für Pakete und Importpfade.

Suchen und Filtern beantworten unterschiedliche Fragen. Die Volltextsuche findet eine Erklärung; der API-Index identifiziert einen öffentlichen Export. Keines von beiden belegt, dass ein beschriebenes Laufzeitverhalten getestet wurde.

## Rendering-Grenzen untersuchen {#inspect-rendering-boundaries}

Der [Leitfaden für Autoren](./authoring.md) enthält ein echtes im Browser gerendertes Mermaid-Diagramm, eine zur Build-Zeit erzeugte KaTeX-Ausgabe sowie eine Twoslash-Typabfrage. Vergleichen Sie deren initiales HTML und den aktivierten Zustand. Der Quelltext-Fallback eines Diagramms, das gesetzte HTML einer Gleichung und eine vom Compiler generierte Annotation spiegeln jeweils eine andere Phase der Pipeline wider.

Implementierungsdetails finden Sie unter [Build dieser Website](./this-site.md). Unterstützte Syntax und Registrierung sind im [Leitfaden für Autoren](./authoring.md) dokumentiert. Diese Demonstrationen nutzen das bestehende Prism-Theme der Website und die Lumen-Island-Runtime; sie fügen kein separates Anwendungs-Framework hinzu.

## Siehe auch {#see-also}

- [Architektur](./architecture.md)
- [Beispiele für Autoren](./authoring.md)
- [Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Implementierung dieser Website](./this-site.md)
