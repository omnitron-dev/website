---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) umfasst die 35 Pakete in
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Alle Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Neuerungen in 0.4.39 {#where-to-find-release-notes}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) committen | Das Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Effekte ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) unterscheiden zwischen einem neuen Build und einem fehlgeschlagenen Laden von Ressourcen. [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen unter Beibehaltung geöffneter Editoren an. |
| Einen Neustart diagnostizieren | Nutzen Sie beim Prüfen der Bereitschaft die [Startgeneration](../omnitron/console.md#which-launch). Der Logverlauf kann mehrere Neustarts umfassen. Bei einer Zugriffsverweigerung werden betroffene Snapshots gelöscht. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine Schriftart mit Fingerprint vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite in der Seitenleiste vor der Aktivierung. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quellrevisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt bestehen. |
| Frühere Infrastrukturnachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können einen vollständigen historischen Beleg anhand derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Workstations und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für das Veröffentlichen ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) lässt den Producer auf direkte Listener warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin Duplikate behandeln. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein vorhandenes OpenResty-Lua-Modul auf kompatiblen Hosts bereitstellen. Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume und das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrfache Auftreten desselben zwischengespeicherten Fehlers kann kein Rollback autorisieren. |
| Veröffentlichung wiederherstellen | Wenn nur das GitHub-Release fehlt, [prüfen Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie es reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat die Erhaltung der Infrastruktur zum Standard für Xec-Stack-Updates
  gemacht. Bestehende direkte Gateways können neue statische Assets vor dem
  Umschalten bereitstellen. Prüfen Sie zuerst die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** hat einen geprüften Registry-SDK-Übergang sowie die Vorbereitung
  eines Rollback-Snapshots bei laufenden Anwendungen hinzugefügt.
- **0.4.32** hat das per Tastatur bedienbare Kopieren von Quellcode in Lumen hinzugefügt.
  Netron React hat das Entfernen von Queries und das Leeren des Caches für gemountete Views ergänzt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann anschließend das Passwort des Inhabers ersetzen und frühere Sitzungen widerrufen. [Inhaber-Wiederherstellung](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann mit der Anwendung committete SDK-Archive erfordern. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und überprüfen Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien bewahren Keys mit Unicode, Leerzeichen und literalen Prozent-Escape-Sequenzen. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis und die geprüften Dateien des empfangenden Knotens für einen erneuten Versuch nutzen. Ein Teilstart meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen bewahrt Tabellenköpfe und Spaltenausrichtung über HTML, Markdown und PDF hinweg. Codekommentare bleiben in beiden Themes lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Child-State bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert standardmäßige Memory-Sessions pro Client und berücksichtigt expliziten Browser-Storage in seinem React-Client und Authentifizierungs-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Multiprozess-Subscriptions bewahren vollständige Channel-Muster. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie … möchten | Starten Sie hier |
| --- | --- |
| Mit mehreren Agents in einem Projekt arbeiten | Erstellen Sie einen Raum, wählen Sie eine Leitung und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Vorgang automatisieren | Zeichnen Sie einen Flow, zeigen Sie eine Vorschau eines Beispiel-Events an und prüfen Sie die nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung erhalten. [Event-Flows](../omnitron/flows.md) |
| Herausfinden, warum ein Knoten eine Speicherwarnung ausgelöst hat | Prüfen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Knotens in Console. [Host-Speicherzustand](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentationswebsite erstellen | Lumen gibt während des parallelen Renderings zwischen den Seiten Kontrolle ab und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Rendering eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Eine Installation dem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder ersetzen Sie es durch das von Ihrer Anwendung verwendete Paket.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Bei Änderungen, die als **main** beschrieben sind, prüfen Sie den genannten Commit, bevor Sie sich darauf stützen. **Design proposal** kennzeichnet eine Spezifikation, die noch implementiert werden muss.

### Wie Paketversionen aufeinander abgestimmt sind {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise bei der Vorbereitung eines Releases in den versionierten Abschnitt. Das Repository verwendet eine einheitliche Release-Version für das veröffentlichte Gesamtpaket. Unabhängige Projekte wie Xec und Kysera haben ihre eigenen Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor 1.0 {#pre-10-exception}

Ein Minor-Release vor 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig voneinander bereitgestellte Dienste aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, fixieren Sie Ihren Abhängigkeitsgraphen und testen Sie die von Ihrem Projekt genutzten Pfade. Ein Runtime-Update erfordert außerdem einen kompatiblen Anwendungs-Build und einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes erkennen {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die von Ihrer Anwendung genutzten Pfade. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und kennzeichnen geplante Entwürfe.

### Support prüfen {#support-windows}

Informationen zu den Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die unterstützten Release-Linien für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Verwenden Sie das Git-Tag, um das Datum eines Releases zu bestimmen. Die [Paket-Registry](../getting-started/package-registry.md) erfasst den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleichen von Releases die genaue Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paketindex](../reference/packages.md) oder untersuchen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
