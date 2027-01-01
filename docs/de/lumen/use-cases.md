---
id: "de/lumen/use-cases"
slug: "/de/docs/lumen/use-cases"
title: "Lumen-Anwendungsfälle"
description: "Wählen Sie einen Publikations-Workflow für ein Handbuch, eine interaktive Referenz oder einen authentifizierten Dokumentendienst."
locale: "de"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Lumen-Anwendungsfälle {#lumen-use-cases}

Wählen Sie Lumen anhand des Lebenszyklus aus, den Ihre Inhalte benötigen. Ein veröffentlichter Leitfaden, eine interaktive Komponentenreferenz und ein authentifizierter Bearbeitungsdienst nutzen zwar gemeinsame Dokumentstrukturen, erfordern jedoch unterschiedlichen Aufwand bei Deployment und Verifizierung.

## Die kleinste sinnvolle Abgrenzung wählen {#choose-the-smallest-useful-boundary}

| Situation | Verfügbare Grundlage | Aufgaben der Anwendung |
| --- | --- | --- |
| Öffentliche Produkt- oder SDK-Dokumentation | Statische Seiten, Korpusprüfungen, Pagefind, Mirrors und Agenten-Exporte | Navigation, Beispiele, Quellcode-Verifizierung, Veröffentlichung und Weiterleitungen |
| Private Engineering-Referenz | Zielgruppen-Projektion und unabhängige statische Artefakte | Authentifizierung an der Hosting-Grenze, Cache-Richtlinie und Trennung der Artefakte |
| Interaktive Komponentendokumentation | Registrierte React-Islands, Lumen UI `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`), Quellcode-Anzeige | SSR-kompatible Beispiele, Client-Registrierung, Tastatur- und Browser-Prüfungen |
| Mathematische oder technische Publikation | KaTeX, nummerierte mathematische Objekte, Referenzgraph und Offline-Typst-PDF | Redaktionelle Prüfung, unterstützte Notation, Schriftartenabdeckung und Exportprüfung |
| Live-Dokumentation innerhalb einer Titan-Anwendung | `LumenModule`, `LumenService`, Zugriffsrichtlinie, Live-Edit-Dienst und MCP-Adapter | Identitätszulassung, Speicherung, Behandlung von Revisionskonflikten und Service-Deployment |
| Mehrsprachiges Produktportal mit mehreren Versionen | Locale-Metadaten, Nachweise veralteter Übersetzungen und benutzerdefinierte Layouts | Locale-Routen, Versions-Snapshots, Selektoren, übersetzte Benutzeroberfläche und Retrieval-Validierung |

Die letzte Zeile stellt ein Integrationsprojekt dar. Wenn vorgefertigte Locale- und Versions-Workflows die Hauptanforderung sind, vergleichen Sie diese Funktionen direkt mit [Docusaurus, Starlight, Rspress und anderen Systemen](./comparison.md#locales-and-versions).

## Einen Leitfaden mit wiederholbaren Prüfungen veröffentlichen {#publish-a-guide-with-repeatable-checks}

Verwalten Sie die Dokumentquellen und den vertrauenswürdigen Website-Code in der Versionskontrolle. Führen Sie die Korpusprüfungen aus, bevor Sie eine vollständige Publikation erzeugen. Eine Minimalkonfiguration finden Sie in der [Übersicht](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Prüfen Sie das erzeugte HTML, die Suchergebnisse, den Markdown-Mirror und den Agenten-Eintrag für eine repräsentative Seite. Kompilieren Sie für einen SDK-Leitfaden die importierenden Beispiele gegen genau die Paketversionen, die Leser installieren werden. `codeExamplesGate` übernimmt diese Kompilierung nicht für Sie. Vergleichen Sie bei einer Migration die erzeugten Routen und Fragmente mit der vorherigen Publikation, einschließlich der Anker, die von außerhalb der Website angesteuert werden.

Das Ergebnis kann als statische Dateien bereitgestellt werden. Das Publikationssystem benötigt dennoch einen Host, Zertifikate, Cache-Regeln und eine Rollback-Methode. Lumens lokaler Austausch der Ausgabedateien ist kein Deployment-Dienst.

## Eine API anhand einer funktionierenden Komponente erklären {#explain-an-api-with-a-working-component}

Legen Sie das Beispiel in einem regulären TypeScript-React-Modul ab. Nutzen Sie die Steuerelemente und Theme-Tokens von Prism, registrieren Sie die Komponente bei Lumen und zeigen Sie den Quellcode direkt aus demselben Modul an. So können Leser die exakte Implementierung inspizieren statt einer separat gepflegten Annäherung.

Das initiale Rendering benötigt eine sinnvolle statische Vorschau. Steuerelemente sollten erst bedienbar werden, nachdem ihre Handler eingebunden wurden. Reine Browser-Abhängigkeiten erfordern einen expliziten Ladepfad. Das [Showcase](./showcase.md) demonstriert Navigation, Bearbeitung und isolierte Ausführung und benennt, welche Aktionen sich nur auf den Arbeitsspeicher des Browsers auswirken.

Für Code, der lediglich ein Ergebnis veranschaulicht, verwenden Sie einen Code-Block. Nutzen Sie Twoslash, wenn eine vom Compiler generierte Typannotation die Erklärung unterstützt. Verwenden Sie den isolierten Playground für eine kleine, bearbeitbare JavaScript-Berechnung. Dies sind unterschiedliche Arten von Nachweisen; ein Screenshot, eine Typannotation und eine erfolgreiche Ausführung sind nicht austauschbar.

## Ein Forschungs- oder Engineering-Paper veröffentlichen {#publish-a-research-or-engineering-paper}

Halten Sie den Fließtext, die Gleichungen und die deklarierten mathematischen Beziehungen im Dokumentbaum. Ein Graph kann eine nicht aufgelöste Referenz oder einen Abhängigkeitszyklus erkennen; Gutachter müssen dennoch die Argumentation und deren Belege bewerten.

Wählen Sie `pdf.paperSections` und führen Sie `lumen pdf --outDir papers` aus. Überprüfen Sie die erzeugten Seiten, Schriftarten, Gleichungen und Quell-Fallbacks für Diagramme. Die HTML- und PDF-Transformationen bedienen unterschiedliche Lesekontexte, daher ist eine visuelle Parität nicht impliziert. Siehe [mathematisches Authoring](./authoring.md#mathematical-documents).

Lumen bietet keine Jupyter-/Knitr-Ausführungspipeline. Vergleichen Sie bei Forschung, die auf Python-/R-/Julia-Notebooks aufbaut, Quarto oder MyST sowie deren Reproduzierbarkeits-Workflows, bevor Sie entscheiden, ob eine eigene Integration gerechtfertigt ist.

## Authentifizierte Dienste bei Bedarf hinzufügen {#add-authenticated-services-when-needed}

Titan-Lumen ist eine optionale Server-Integration. `LumenService` liest und durchsucht zulässige Dokumente, stellt bearbeitbare Dokumente über zugelassene Aufrufe bereit und unterstützt revisions- und hash-bewusste Bearbeitungen. `LumenMcpAdapter` leitet MCP-Lesezugriffe über den Netron-Handler des bestehenden Hosts. Der lokale CLI-MCP-Server bleibt eine anonyme Dateikorpus-Schnittstelle.

Ein nutzbares Bearbeitungsprodukt erfordert einen authentifizierten Host, konfigurierte Persistenz, Berechtigungen, einen mit dem Dienst verbundenen Editor sowie eine Lösung für Konflikte und Wiederholungsversuche. Prisms `ResearchEditor` stellt eine Bearbeitungsoberfläche bereit; er trifft diese Deployment-Entscheidungen nicht. Eine konfigurierte Wissensdatenbank ist ein zusätzlicher Suchpfad und nichts, was ein statischer Build automatisch startet.

Validieren Sie den vollständigen Anfragepfad mit den tatsächlichen Rollen des Aufrufers, einschließlich verweigerter Lesezugriffe, einer veralteten Bearbeitungsrevision und eines eingeschränkten Suchergebnisses. Stellen Sie einen In-Memory-Browser-Editor nicht als dauerhaftes kollaboratives Bearbeiten dar.

## Was vor der Einführung gemessen werden sollte {#what-to-measure-before-adopting}

Nutzen Sie Ihren eigenen Korpus und repräsentative Leser. Erfassen Sie die Publikationsdauer, die Artefaktgröße, den Client-Code für jede wichtige Route, die Übertragungsgröße und Relevanz der Suche, die Zeit bis zur Bedienbarkeit der Steuerelemente, das Tastaturverhalten sowie den Aufwand für die Reproduktion des Builds. Testen Sie den gewählten Hosting- und Exportpfad gegebenenfalls auch mit zugriffsbeschränkten Inhalten.

Diese Messwerte dienen als Entscheidungsgrundlage, nicht als universelle Ranglisten. Ein lokaler Index tauscht die Abhängigkeit von einem externen Dienst gegen Artefaktgenerierung und Client-Downloads ein. Ein benutzerdefiniertes Island bietet Kontrolle, erzeugt aber auch Code, der gewartet werden muss. Ein gemeinsamer Compiler reduziert doppelte Transformationen, aber jedes exportierte Format muss dennoch validiert werden.

## Siehe auch {#see-also}

- [Architektur und Verifizierungsgrenzen](./architecture.md)
- [Technischer Vergleich](./comparison.md)
- [Funktionierendes Showcase](./showcase.md)
- [Dokumente verfassen](./authoring.md)
- [Titan-Anwendungs-Framework](../titan/overview.md)
