---
id: "de/getting-started/developer-map"
slug: "/de/docs/getting-started/developer-map"
title: "Entwicklerübersicht"
description: "Direkte Wege von einer Entwicklungsaufgabe zum passenden Leitfaden, zur API-Referenz und zum Verifizierungsschritt."
locale: "de"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Entwicklerübersicht {#developer-map}

Wählen Sie die Aufgabe aus, an der Sie gerade arbeiten. Jeder Pfad verbindet einen praxisnahen Leitfaden mit der Referenz, die Sie benötigen, sobald die Anwendung komplexer wird.

## Backend entwickeln {#build-a-backend}

| Aufgabe | Leitfaden | Verifizierung |
| --- | --- | --- |
| Paketzugriff konfigurieren | [Registry-Einrichtung](./package-registry.md) | Paketmetadaten lesen und den Archiv-Host prüfen |
| Einen Service starten | [Schnellstart](./quickstart.md) · [Lebenszyklus](../titan/application/lifecycle.md) | Kompilieren, einen RPC-Aufruf ausführen, sauber beenden |
| Abhängigkeiten organisieren | [Modulsystem](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Den Abhängigkeitsgraphen auflösen und Overrides testen |
| Daten speichern | [Datenbank](../titan/modules/database.mdx) | Migrationen ausführen und Transaktions-Rollback testen |
| Aufrufe authentifizieren | [Token-Ausstellung](../auth/token-issuance.md) · [RPC-Authentifizierung](../titan/netron/authentication.md) | Fehlende, abgelaufene und unzureichende Anmeldedaten testen |
| Mandanten isolieren | [Kontext-Guards](../titan/modules/rls.md) · [Datenbank](../titan/modules/database.mdx) | Mandantenübergreifenden Lese- und Schreibzugriff testen |
| Aufgaben koordinieren | [Locks](../titan/modules/lock.mdx) · [Scheduler](../titan/modules/scheduler.mdx) | Lock-Verlust, überlappende Jobs und Shutdown testen |
| Ausfälle von Abhängigkeiten abfangen | [Resilienz](../titan/resilience/overview.md) | Timeout, Ressourcenerschöpfung und Wiederherstellung testen |

## Benutzeroberfläche entwickeln {#build-an-interface}

| Aufgabe | Leitfaden | Verifizierung |
| --- | --- | --- |
| RPC aus beliebiger UI aufrufen | [Browser-Client](../frontend/netron/browser.md) | Verbinden, aufrufen, typisierten Fehler behandeln, trennen |
| Abfragen aus React ausführen | [React-Bindings](../frontend/netron/react.md) · [Caching](../frontend/netron/caching.md) | Ladezustand, Leerzustand, Fehler, Mutation und Invalidierung |
| Eine Ansicht zusammenstellen | [Prism-Komponenten](../frontend/prism/components.md) · [Layouts](../frontend/prism/layouts.md) | Tastaturnavigation und schmaler Viewport |
| Eingaben erfassen | [Formulare](../frontend/prism/forms.md) | Clientseitige Validierung und serverseitige Ablehnung |
| Einstellungen persistieren | [State](../frontend/prism/state.md) · [Theme](../frontend/prism/theme.md) | Hydration und Migration eines persistierten Zustands |
| Einen REST-Endpunkt aufrufen | [HTTP-Client](../frontend/prism/http.md) | Abbruch und explizite Retry-Richtlinie |
| Komponenten-Quellcode anpassen | [Prism CLI](../frontend/prism/cli.md) | Kopierten Code und Registry-Diff prüfen |
| Barrierefreiheit validieren | [Barrierefreiheit](../frontend/prism/accessibility.md) | Fokus, Labels, beide Themes und Zoom |

## Testen und betreiben {#test-and-operate}

| Aufgabe | Leitfaden | Verifizierung |
| --- | --- | --- |
| Ein Modul testen | [Testing](../testing/index.md) · [Test-Hilfsfunktionen](../testing/testing-package.md) | Cleanup abwarten; Zustand und Speicher isolieren |
| Anwendungen überwachen | [Betrieb](../omnitron/overview.md) · [Konfiguration](../omnitron/configuration.md) | Health-Status, Neustart- und Shutdown-Verhalten |
| Ein Release ausliefern | [Release-Lebenszyklus](../omnitron/releases.md) | Build, Gate, Deployment, Attestierung und Rollback durchspielen |
| Ein Deployment diagnostizieren | [CLI](../omnitron/cli.md) · [Observability](../omnitron/observability.md) | Die tatsächliche Runtime und deren Diagnoseergebnisse untersuchen |
| Produktion vorbereiten | [Produktionsreife](../deployment/production-readiness.md) | Ausfall- und Wiederherstellungsverfahren durchspielen |

## Projekte erstellen und Arbeit automatisieren {#projects-and-automation}

| Aufgabe | Leitfaden | Verifizierung |
| --- | --- | --- |
| Ein Starter-Projekt wählen | [Projekte und Stacks](../omnitron/projects.md#choose-a-project) | Den generierten Service, die Datenbankoperation oder den Xec-Task ausführen |
| Ein Agenten-Team verbinden | [Agent Studio](../omnitron/studio.md#team-room) | Eine abgegrenzte Aufgabe zuweisen und das Ergebnis im Projektraum prüfen |
| Auf ein Host-Ereignis reagieren | [Event-Flows](../omnitron/flows.md#disk-space) | Messwerte für Normalzustand, knappen Speicherplatz und Wiederherstellung vor Aktivierung in der Vorschau prüfen |
| Einen unterbrochenen Lauf prüfen | [Pipelines](../omnitron/automation.md) | Schrittergebnisse vor der Fortsetzung mit Remote-Belegen abgleichen |

## Die genaue API finden {#find-the-exact-api}

Verwenden Sie den [Paketindex](../reference/packages.md), um eine Abhängigkeit auszuwählen, und den [API-Index](../reference/api-index.mdx), um einen Export- oder Importpfad zu finden. Die [Modulübersicht](../titan/modules/module-map.mdx) erläutert die Komposition. Das [Glossar](../reference/glossary.md) klärt Fachbegriffe.

Seiten mit der Kennzeichnung **Design RFC** beschreiben eine Anwendungsarchitektur, die zusätzliche Implementierung erfordert. Lesen Sie die Referenz des ausgelieferten Moduls, bevor Sie die Code-Struktur eines RFC übernehmen.
