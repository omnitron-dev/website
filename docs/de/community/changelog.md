---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) umfasst die 35 Pakete in
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Alle Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Neuerungen in 0.4.40 {#where-to-find-release-notes}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Backups und Workspace-Umfang in [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Bereiche. Die neue Seite **Backups** (`/backups`) zeigt Abdeckung, durchsuchbare Archiveinträge und Vorgangsnachweise. Beim Bearbeiten des SSH-Ziels eines Knotens werden vorherige Zugangsdaten gelöscht und eine explizite Auswahl ist erforderlich. |
| Ein lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine `lua/*.lua`-Änderung zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert Ersatz-OpenResty-Worker, während der Container erhalten bleibt. |
| Einen abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als registriertes Dienstkonto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. Das [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen Wiederholungsversuch nur für statische Dateien. |
| Eine unterbrochene Backend-Übergabe fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) prüft eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen verifizieren die entladene Supervision und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Kontrolliertes Herunterfahren in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Direktes `app.stop({ timeout })` teilt eine einzige monotone Frist über Drain, Hooks, Shutdown-Tasks, Disposal, Netron-Stopp und Cleanup-Handler hinweg. |
| Fokus und Scrollen in der UI vorhersagbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt seinen Drawer und gibt Focus Trap sowie Scroll Lock frei, wenn die Desktop-Ansicht übernimmt. Der [Knowledge Graph](../frontend/prism/components.md#knowledgegraph) beschriftet seinen erweiterten Dialog anhand seines Titels und gibt den Fokus an Expand zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen von Panels während Pointer-Klicks. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) committen | Das Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Effekte ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) trennen einen neuen Build von einem fehlgeschlagenen Ressourcen-Load. [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen an, während Editoren erhalten bleiben. |
| Einen Neustart diagnostizieren | Verwenden Sie die [Start-Generation](../omnitron/console.md#which-launch), wenn Sie die Bereitschaft prüfen. Die Log-Historie kann Neustarts umfassen. Eine Zugriffsverweigerung löscht betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine mit Fingerprint versehene Schriftart vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite vor der Aktivierung in der Seitenleiste. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quell-Revisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt an Ort und Stelle. |
| Frühere Infrastrukturnachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können einen vollständigen historischen Nachweis mit derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Workstations und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Das Veröffentlichen erfordert weiterhin den verwalteten Publisher. |
| Lokale Event-Zustellung bestätigen | Mit [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) kann der Producer auf unmittelbare Listener warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin Duplikate behandeln. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein vorhandenes OpenResty-Lua-Modul auf kompatiblen Hosts stagen. Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume und das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrfache Auftreten desselben zwischengespeicherten Fehlers berechtigt nicht zu einem Rollback. |
| Veröffentlichung wiederherstellen | Wenn nur das GitHub-Release fehlt, [verifizieren Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat die Erhaltung der Infrastruktur zum Standard für Xec-Stack-Updates gemacht. Bestehende direkte Gateways können vor dem Umschalten neue statische Assets stagen. Prüfen Sie zuerst die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** hat eine geprüfte Registry-SDK-Umstellung sowie die Vorbereitung eines Rollback-Snapshots bei laufenden Anwendungen hinzugefügt.
- **0.4.32** hat das tastaturzugängliche Kopieren von Quellcode in Lumen hinzugefügt. Netron React hat das Entfernen von Queries und das Leeren des Caches für gemountete Views hinzugefügt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann dann das Passwort des Inhabers ersetzen und vorherige Sitzungen widerrufen. [Wiederherstellung des Installationsinhabers](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive erfordern, die mit der Anwendung committet wurden. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und verifizieren Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien bewahren Schlüssel mit Unicode, Leerzeichen und literalen Prozent-Maskierungen. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis und die geprüften Dateien des empfangenden Knotens für einen erneuten Versuch nutzen. Ein teilweiser Start meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen bewahrt Tabellenköpfe und Spaltenausrichtung über HTML, Markdown und PDF hinweg. Code-Kommentare bleiben in beiden Themes lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Child-State bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert standardmäßige Memory-Sessions pro Client und berücksichtigt expliziten Browser-Speicher in seinem React-Client und Authentication-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Prozessübergreifende Subscriptions bewahren vollständige Channel-Muster. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie… | Starten Sie hier |
| --- | --- |
| mit mehreren Agents in einem Projekt arbeiten möchten | Erstellen Sie einen Room, wählen Sie einen Lead und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| einen Vorgang automatisieren möchten | Zeichnen Sie einen Flow, zeigen Sie eine Vorschau eines Beispiel-Events an und prüfen Sie die nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung empfangen. [Event-Flows](../omnitron/flows.md) |
| herausfinden möchten, warum ein Knoten eine Speicherwarnung ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Knotens in Console. [Speicherzustand des Hosts](../omnitron/diagnostics.md#host-storage-health) |
| eine Dokumentations-Website erstellen möchten | Lumen gibt während des parallelen Renderings zwischen Seiten frei und kann eine veröffentlichte Generation ausliefern, ohne den Renderer zu laden. [Rendern eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste und frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Eine Installation ihrem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder setzen Sie das Paket ein, das Ihre Anwendung verwendet.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Prüfen Sie bei als **main** beschriebenen Änderungen den genannten Commit, bevor Sie sich darauf verlassen. **Design proposal** kennzeichnet eine Spezifikation, deren Implementierung noch aussteht.

### Wie Paketversionen zusammenhängen {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise in den versionierten Abschnitt, wenn er ein Release vorbereitet. Das Repository verwendet eine einheitliche Release-Version für das veröffentlichte Gesamtpaket. Eigenständige Projekte wie Xec und Kysera haben ihre eigenen Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor Version 1.0 {#pre-10-exception}

Ein Minor-Release vor 1.0 kann öffentliche Verträge ändern. Prüfen Sie Ihren Client und Server gemeinsam, wenn Sie unabhängig bereitgestellte Dienste aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, fixieren Sie Ihren Dependency-Graphen und testen Sie die von Ihrem Projekt genutzten Pfade. Ein Runtime-Update erfordert außerdem einen kompatiblen Anwendungs-Build und einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Lokale Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes identifizieren {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die von Ihrer Anwendung genutzten Pfade. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und weisen auf vorgeschlagene Designs hin.

### Support prüfen {#support-windows}

Informationen zu den Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die unterstützten Release-Linien für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Verwenden Sie das Git-Tag, um ein Release zu datieren. Die [Paket-Registry](../getting-started/package-registry.md) erfasst den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleichen von Releases die exakte Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paket-Index](../reference/packages.md) oder prüfen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
