---
id: "de/foundations/composition"
slug: "/de/docs/foundations/composition"
title: "Komposition und Build-Grenzen"
description: "Wählen Sie zuerst kleine Primitive und fügen Sie Transporte, Benutzeroberflächen und Infrastruktur anschließend gezielt hinzu."
locale: "de"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Komposition und Build-Grenzen {#composition-and-build-boundaries}

Wählen Sie Pakete nach ihrer Zuständigkeit aus. Eine gemeinsame Domänen-Richtlinie
sollte ohne Server-Container laufen; eine Browser-Komponente sollte keinen
Datenbank- oder JWT-Code importieren. Belassen Sie Anwendungskataloge,
Geschäfts-Invarianten und Datenhoheit in der Anwendung. Fügen Sie
Framework-Adapter genau an der Grenze hinzu, die sie benötigt.

| Bedarf | Kleinste relevante Oberfläche | Bei Bedarf ergänzen |
| --- | --- | --- |
| Rollen und Berechtigungsentscheidungen | `@omnitron-dev/access` | Plattform-Preset, Session-Verifier, Ressourcen-Adapter |
| Browser-RPC | `@omnitron-dev/netron-browser/client` | React-Bindings und Devtools |
| React-Oberflächen-Primitive | `@omnitron-dev/prism/ui` | Karten, Editoren, Knowledge-Graphen und deren CSS-Einstiegspunkte |
| Service-Prozess und DI | `@omnitron-dev/titan/application` | Authentifizierung, Datenbank, Cache und weitere Module |
| Objekt-Bytes | `@omnitron-dev/titan-storage` | Anwendungs-Metadaten, Quoten, Eigentümerschaft und Freigabe |
| Prozessüberwachung | `@omnitron-dev/omnitron` | Deployment, Telemetrie und betriebliche Workflows |

## Richtlinien portabel halten {#keep-policy-portable}

Legen Sie Rollendefinition und Berechtigungskatalog in einem gemeinsamen
Anwendungspaket ab. Der Server nutzt dies zur Durchsetzung, die UI für
sichtbare Bedienelemente. Token-Aussteller und Verifier verwenden dieselbe
Expansion. Trennen Sie Rang von Vererbung, sodass unabhängige Fähigkeiten
nicht zu einer einzigen Leiter verschmelzen. Der
[Leitfaden zu Zugriffsrichtlinien](../auth/access-policy.md) enthält die ausführbaren Primitive.

Adapter übersetzen den authentifizierten Kontext und den Domänenzustand in
diese Richtlinie. Sie verantworten Mandantentrennung, Transaktionsgrenzen,
Cache-Invalidierung und Fehlerverhalten. Ein fehlgeschlagener Lookup darf nicht
versehentlich eine uneingeschränkte Berechtigungsmenge erzeugen. Machen Sie
Anwendungs-Servicenamen oder Schemata nicht zu Framework-Standardwerten.

## Teure Funktionen hinter einer Importgrenze kapseln {#keep-expensive-features-behind-an-import-boundary}

Importieren Sie Prism-UI-Primitive über `/ui`. Laden Sie Karten,
Research-Editoren oder Knowledge-Graphen über deren eigenen öffentlichen
Einstiegspunkt genau dort, wo die jeweilige Funktion genutzt wird. Importieren
Sie das zugehörige Stylesheet explizit. Der [Prism-Leitfaden](../frontend/prism/index.md)
und der [API-Index](../reference/api-index.mdx) führen die unterstützten Pfade auf.

Verwenden Sie `import type` für gemeinsame Verträge. Vermeiden Sie ein
gemeinsames Barrel-Modul, das sowohl Browser-Richtlinien als auch Node-Adapter
re-exportiert: Das Auswerten dieses Barrels kann Server-Code in einen
Browser-Build ziehen. Das Feld `exports` eines Paket-Manifests bildet die
unterstützte Grenze; ein Quellverzeichnis ist nicht automatisch ein öffentlicher Importpfad.

## Das Artefakt verifizieren {#verify-the-artifact}

Ein Typecheck belegt die Typkompatibilität. Erstellen Sie zusätzlich die
tatsächlichen Browser- und Server-Einstiegspunkte, prüfen Sie die einfließenden
Module und testen Sie das gepackte Paket in realen Consumer-Anwendungen.
Messen Sie isolierte Fixtures und vollständige Anwendungs-Chunks getrennt.
Führen Sie ein Regressionsbudget für kleine Primitive und bestätigen Sie das
Tree-Shaking, statt davon auszugehen, dass `sideEffects: false` für jedes
Consumer-Bundle garantiert greift.

Verwenden Sie während der Framework-Entwicklung Workspace-Abhängigkeiten. Für
einen Consumer vor der Veröffentlichung in einer Registry ist ein
eingechecktes Paketarchiv mit Content-Digest und Lockfile maschinenübergreifend
portabel. Ein lokaler absoluter Symlink ist eine Entwicklungserleichterung, keine
reproduzierbare Release-Abhängigkeit.
