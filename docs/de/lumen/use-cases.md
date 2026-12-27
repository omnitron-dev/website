---
id: "de/lumen/use-cases"
slug: "/de/docs/lumen/use-cases"
title: "Anwendungsfälle für Lumen"
description: "Wählen Sie einen Publikations-Workflow für ein Handbuch, eine interaktive Referenz oder einen authentifizierten Dokumentendienst."
locale: "de"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Anwendungsfälle für Lumen {#lumen-use-cases}

Wählen Sie Lumen anhand des Lebenszyklus, den Ihre Inhalte benötigen. Ein veröffentlichter Leitfaden, eine interaktive Komponentenreferenz und ein authentifizierter Bearbeitungsdienst teilen sich zwar Dokumentstrukturen, erfordern jedoch unterschiedlichen Aufwand für Deployment und Verifizierung.

## Die kleinste sinnvolle Grenze wählen {#choose-the-smallest-useful-boundary}

| Situation | Verfügbare Grundlage | Aufgaben der Anwendung |
| --- | --- | --- |
| Öffentliche Produkt- oder SDK-Dokumentation | Statische Seiten, Korpusprüfungen, Pagefind, Spiegelungen und Agent-Exporte | Navigation, Beispiele, Quellenverifizierung, Veröffentlichung und Weiterleitungen |
| Interne Engineering-Referenz | Zielgruppenprojektion und unabhängige statische Artefakte | Authentifizierung an der Hosting-Grenze, Cache-Richtlinie und Artefakttrennung |
| Interaktive Komponentendokumentation | Registrierte React-Islands, Prism `ComponentExample`, Quellcodeanzeige | SSR-kompatible Beispiele, Client-Registrierung, Tastatur- und Browser-Prüfungen |
| Mathematische oder technische Publikation | KaTeX, nummerierte mathematische Objekte, Referenzgraph und Offline-Typst-PDF | Redaktionelle Prüfung, unterstützte Notation, Schriftartenabdeckung und Exportinspektion |
| Live-Dokumentation in einer Titan-Anwendung | `LumenModule`, `LumenService`, Zugriffsrichtlinie, Live-Edit-Dienst und MCP-Adapter | Identitätszulassung, Speicherung, Behandlung von Revisionskonflikten und Service-Deployment |
| Mehrsprachiges Produktportal mit mehreren Versionen | Locale-Metadaten, Nachweise für veraltete Übersetzungen und benutzerdefinierte Layouts | Locale-Routen, Versions-Snapshots, Selektoren, übersetzte UI und Retrieval-Validierung |

Die letzte Zeile beschreibt ein Integrationsprojekt. Wenn vorgefertigte Locale- und Versions-Workflows die Hauptanforderung sind, vergleichen Sie diese Funktionen direkt mit [Docusaurus, Starlight, Rspress und anderen Systemen](./comparison.md#locales-and-versions).

## Einen Leitfaden mit wiederholbaren Prüfungen veröffentlichen {#publish-a-guide-with-repeatable-checks}

Verwalten Sie Dokumentquellen und den vertrauenswürdigen Website-Code in der Versionskontrolle. Führen Sie die Korpusprüfungen aus, bevor Sie eine vollständige Publikation erzeugen. Eine Minimalkonfiguration finden Sie in der [Übersicht](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Prüfen Sie das erzeugte HTML, das Suchergebnis, die Markdown-Spiegelung und den Agent-Eintrag für eine repräsentative Seite. Kompilieren Sie bei einem SDK-Leitfaden importierende Beispiele gegen die Paketversionen, die Leser installieren werden. `codeExamplesGate` übernimmt diese Kompilierung nicht für Sie. Vergleichen Sie bei einer Migration die erzeugten Routen und Fragmente mit der vorherigen Publikation, einschließlich Ankern, die von außerhalb der Website angesteuert werden.

Das Ergebnis lässt sich als statische Dateien ausliefern. Das Publikationssystem benötigt dennoch einen Host, Zertifikate, Cache-Regeln und eine Rollback-Methode. Die lokale Ausgabeersetzung von Lumen ist kein Deployment-Dienst.

## Eine API mit einer funktionierenden Komponente erklären {#explain-an-api-with-a-working-component}

Legen Sie das Beispiel in einem normalen TypeScript-React-Modul ab. Verwenden Sie die Steuerelemente und Theme-Tokens von Prism, registrieren Sie die Komponente bei Lumen und zeigen Sie den Quellcode aus demselben Modul an. So können Leser die exakte Implementierung statt einer separat gepflegten Annäherung einsehen.

Das initiale Rendering benötigt eine sinnvolle statische Vorschau. Steuerelemente sollten erst bedienbar werden, nachdem ihre Handler gebunden wurden. Abhängigkeiten, die nur im Browser laufen, benötigen einen expliziten Ladepfad. Das [Showcase](./showcase.md) demonstriert Navigation, Bearbeitung und isolierte Ausführung und benennt, welche Aktionen sich nur auf den Browserspeicher auswirken.

Für Code, der lediglich ein Ergebnis veranschaulicht, verwenden Sie einen Code-Block. Nutzen Sie Twoslash, wenn eine vom Compiler erzeugte Typannotation die Erklärung unterstützt. Verwenden Sie den isolierten Playground für eine kleine, bearbeitbare JavaScript-Berechnung. Dies sind unterschiedliche Arten von Nachweisen; ein Screenshot, eine Typannotation und eine erfolgreiche Ausführung sind nicht austauschbar.

## Ein Forschungs- oder Engineering-Paper veröffentlichen {#publish-a-research-or-engineering-paper}

Belassen Sie die Argumentation, Gleichungen und deklarierten mathematischen Beziehungen im Dokumentbaum. Ein Graph kann eine unaufgelöste Referenz oder einen Abhängigkeitszyklus erkennen; Gutachter müssen die Argumentation und deren Belege dennoch selbst bewerten.

Wählen Sie `pdf.paperSections` und führen Sie `lumen pdf --outDir papers` aus. Prüfen Sie die erzeugten Seiten, Schriftarten, Gleichungen und Quell-Fallbacks für Diagramme. Die HTML- und PDF-Transformationen dienen unterschiedlichen Lesekontexten, sodass keine visuelle Parität impliziert ist. Siehe [Erstellen mathematischer Dokumente](./authoring.md#mathematical-documents).

Lumen stellt keine Jupyter-/Knitr-Ausführungspipeline bereit. Vergleichen Sie bei Forschung, die auf Python-/R-/Julia-Notebooks aufbaut, zunächst Quarto oder MyST und deren Reproduzierbarkeits-Workflows, bevor Sie entscheiden, ob eine eigene Integration gerechtfertigt ist.

## Authentifizierte Dienste bei Bedarf hinzufügen {#add-authenticated-services-when-needed}

Titan-Lumen ist eine optionale Server-Integration. `LumenService` liest und durchsucht zulässige Dokumente, stellt bearbeitbare Dokumente über zugelassene Aufrufe bereit und unterstützt revisions- und hashbewusste Bearbeitungen. `LumenMcpAdapter` leitet MCP-Lesezugriffe über den Netron-Handler des bestehenden Hosts weiter. Der lokale CLI-MCP-Server bleibt eine anonyme Dateikorpus-Schnittstelle.

Ein nutzbares Bearbeitungsprodukt benötigt einen authentifizierten Host, konfigurierte Persistenz, Berechtigungen, einen mit dem Dienst verbundenen Editor sowie eine Lösung für Konflikte und Wiederholungsversuche. Der `ResearchEditor` von Prism stellt eine Bearbeitungsoberfläche bereit; er trifft diese Deployment-Entscheidungen nicht. Eine konfigurierte Wissensdatenbank ist ein zusätzlicher Suchpfad, nichts, was ein statischer Build automatisch startet.

Validieren Sie den vollständigen Request-Pfad mit den tatsächlichen Rollen des Aufrufers, einschließlich verweigerter Lesezugriffe, einer veralteten Bearbeitungsrevision und eines eingeschränkten Suchergebnisses. Stellen Sie einen In-Memory-Browser-Editor nicht als dauerhafte kollaborative Bearbeitung dar.

## Was vor der Einführung gemessen werden sollte {#what-to-measure-before-adopting}

Verwenden Sie Ihren eigenen Korpus und repräsentative Leser. Erfassen Sie die Publikationszeit, Artefaktgröße, Client-Code pro wichtiger Route, Übertragungsgröße und Relevanz der Suche, die Zeit bis zur Bedienbarkeit der Steuerelemente, das Tastaturverhalten sowie den Aufwand zur Reproduktion des Builds. Testen Sie den gewählten Hosting- und Exportpfad gegebenenfalls auch mit zugriffsbeschränkten Inhalten.

Diese Messwerte sind Entscheidungsgrundlagen, keine allgemeingültigen Ranglisten. Ein lokaler Index tauscht die Abhängigkeit von einem externen Dienst gegen Artefakterzeugung und Client-Downloads ein. Eine eigene Island bietet Kontrolle, erzeugt aber auch Wartungsaufwand für Code. Ein gemeinsamer Compiler reduziert doppelte Transformationen, doch jedes exportierte Format muss weiterhin validiert werden.

## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Dokumentenerstellung](./authoring.md)
- [Titan-Anwendungsframework](../titan/overview.md)
