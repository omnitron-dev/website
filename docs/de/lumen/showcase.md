---
id: "de/lumen/showcase"
slug: "/de/docs/lumen/showcase"
title: "Lumen-Showcase"
description: "Probieren Sie funktionierende Lumen-Beispiele aus und sehen Sie, welche Teile während des Builds gerendert werden oder im Browser laufen."
locale: "de"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Lumen-Showcase {#lumen-showcase}

Diese Beispiele laufen innerhalb dieser Lumen-Publikation. Jedes hat eine klare Abgrenzung: Dokumentnavigation, Browser-Status oder ein isolierter Worker. Sie demonstrieren Komponenten und Integration, anstatt eine bereitgestellte Omnitron-Instanz zu steuern.

## Die Publishing-Pipeline verfolgen {#follow-the-publishing-pipeline}

Öffnen Sie den [interaktiven Architektur-Rundgang](./architecture.md#explore-the-pipeline). Seine sechs Phasen zeigen tatsächlich erfasste API-Ergebnisse für zwei Dokumente: geparste Knoten, aufgelöste Anker, erfolgreiche und fehlgeschlagene Gate-Läufe, anonyme Projektion und Publikationsartefakte. Die letzte Phase ergänzt ein Live-React-Steuerelement mit einem expliziten Umschalter zwischen statisch und interaktiv.

Dies ist ein Erklärungsmodell mit reproduzierbaren Fixtures. Es gibt nicht vor, eine Website im Browser zu kompilieren. Verwenden Sie **Missing target**, um die echte Diagnose zu prüfen, und vergleichen Sie **HTML**, **Markdown**, **Search** und **Agent index**, um die Ausgabegrenzen zu sehen.

## Durch ein kleines Dokument navigieren {#navigate-a-small-document}

Wählen Sie **Prepare** oder **Verify**, oder nutzen Sie die Schaltfläche, um zwischen beiden zu wechseln. Der ausgewählte Abschnitt wird als React-Status in `DocLayout` und `DocSidebar` von Prism verwaltet. Dies ist eine funktionierende Komponentenvorschau; sie ändert nicht die Route der Website. Die umgebende Seitenleiste und die Seitenlinks bilden die tatsächliche Navigation der Website.

<PrismExample example="doc-layout" hydrate="visible" locale="de" />

Der Quellcode-Bereich des Beispiels zeigt dasselbe TSX-Modul, das auch die Vorschau rendert. Ein Zurücksetzen lädt die Komponente neu (Remount). Diese Verbindung zwischen Implementierung und angezeigtem Code ist Teil des Beispiel-Wrappers der Website und nutzt `ComponentExample` von Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Ein lokales Dokument bearbeiten {#edit-a-local-document}

Ändern Sie den Text im Editor und wählen Sie **Save snapshot**. Klappen Sie **Saved Markdown** auf, um den erfassten Quelltext zu prüfen. Dies aktualisiert nur den Arbeitsspeicher des Browsers: Beim Neuladen wird die Änderung verworfen, und es wird kein Dokumentendienst aufgerufen.

<PrismExample example="research-editor" hydrate="visible" locale="de" />

Der `ResearchEditor` von Prism gibt einen Quelltext-Snapshot aus. Eine produktive Autoren-Anwendung kann diesen Wert mit dem revisionsfähigen Dienst von Titan-Lumen verbinden, muss aber Authentifizierung, Speicherung und Konfliktbehandlung selbst bereitstellen. Der Zeitangaben-Satz in der Vorschau ist ein Beispieltext und keine Leistungsmessung.

## Eine begrenzte Berechnung ausführen {#execute-a-bounded-computation}

Ändern Sie den Multiplikator oder das Array und führen Sie den Ausdruck dann aus. Das Ergebnis wird durch eine frische QuickJS-Ausführung in einem Browser-Worker erzeugt. Es handelt sich nicht um eine vorab aufgezeichnete Ausgabe. Das Beispiel erhält keinen Zugriff auf DOM, Netzwerk, Dateisystem oder Host-Anmeldedaten.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Ein Syntaxfehler erscheint im Ergebnisbereich. Ein erneuter Durchlauf startet eine neue Ausführung. Dieser Playground demonstriert eine JavaScript-Berechnung; er importiert weder das Omnitron SDK noch ruft er einen Remote-Dienst auf.

## Ein Dokument in mehreren Formaten lesen {#read-one-document-in-several-formats}

Die folgenden Tabs sind Lumen-Dokumentdirektiven. Ihr Inhalt ist im statischen HTML vorhanden; das Browser-Verhalten ergänzt Auswahl und Tastaturnavigation. Verwenden Sie die Pfeiltasten zum Wechseln der Tabs oder Pos1 und Ende, um an den Anfang oder das Ende zu springen.

:::tabs{label="Ein Lumen-Dokument inspizieren"}
:::tab{label="HTML" value="html"}
Lesen Sie die [Architektur](./architecture.md) mit ihren Überschriften, Tabellen und der Navigation.
:::
:::tab{label="Markdown" value="markdown"}
Öffnen Sie den [Markdown-Spiegel der Architektur](/de/docs/lumen/architecture.md) und prüfen Sie denselben öffentlichen Text.
:::
:::tab{label="Agenten-Index" value="agents"}
Verwenden Sie den [Agenten-Index](https://omnitron.dev/llms.txt), um Dokumente zu entdecken, ohne die Navigation zu scrapen.
:::
:::

## Diese Publikation durchsuchen {#search-this-publication}

Öffnen Sie das Suchfeld in der Kopfzeile und suchen Sie nach **Lumen architecture**. Folgen Sie einem Ergebnis zum eigentlichen Dokument. Der Client lädt Pagefind-Assets aus der veröffentlichten Ausgabe dieser Website; es ist kein Titan-Suchdienst beteiligt. Der [API-Index](../reference/api-index.mdx) ist eine separate interaktive Ansicht über ein generiertes Symbolverzeichnis mit Paket- und Import-Pfad-Filtern.

Suchen und Filtern beantworten unterschiedliche Fragen. Die Volltextsuche findet eine Erklärung; der API-Index identifiziert einen öffentlichen Export. Keines von beiden belegt, dass ein beschriebenes Runtime-Verhalten getestet wurde.

## Rendering-Grenzen prüfen {#inspect-rendering-boundaries}

Der [Autoren-Leitfaden](./authoring.md) enthält ein echtes im Browser gerendertes Mermaid-Diagramm, eine zur Build-Zeit erzeugte KaTeX-Ausgabe und eine Twoslash-Typabfrage. Vergleichen Sie deren initiales HTML mit dem aktivierten Zustand. Der Quelltext-Fallback eines Diagramms, das gesetzte HTML einer Gleichung und eine vom Compiler generierte Annotation spiegeln jeweils eine andere Phase der Pipeline wider.

Details zur Implementierung finden Sie unter [Build dieser Website](./this-site.md). Informationen zur unterstützten Syntax und Registrierung finden Sie unter [Autoren-Leitfaden](./authoring.md). Diese Demonstrationen verwenden das bestehende Prism-Theme und die Lumen-Island-Runtime der Website; sie fügen kein separates Anwendungs-Framework hinzu.

## Siehe auch {#see-also}

- [Architektur](./architecture.md)
- [Autoren-Beispiele](./authoring.md)
- [Anwendungsfälle](./use-cases.md)
- [Technischer Vergleich](./comparison.md)
- [Implementierung dieser Website](./this-site.md)
