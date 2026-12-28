---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Welche Änderungen in Omnitron veröffentlicht wurden, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) deckt die 35 Pakete in
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42) ab.
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Eine Übersicht aller Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Neuerungen in 0.4.42 {#where-to-find-release-notes}

- Lumen übernimmt die serverseitigen Stile, bevor gemeinsame Komponenten ihre Caches initialisieren. Interaktive Beispiele werden weiterhin bei Bedarf geladen.
- Netron React und Prism können gleichzeitige Leseanfragen innerhalb eines expliziten Zugriffsbereichs bündeln. Titan zählt die Zulassungsentscheidungen und berücksichtigt Wartezeiten vor erneuten Anfragen.
- Administratoren können Metriken und Betriebsprotokolle in der CLI oder der Console getrennt löschen. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Prüfen Sie nach einem Kaltstart Änderungen am lokalen Gateway, ohne Anwendungen zu starten. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Neuerungen in 0.4.41 {#release-0-4-41}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Eine additive PostgreSQL-Migration mit einem unabhängigen Data Owner erproben | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) und `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) prüfen bestehende, Kandidaten- und kompatible Rückkehr-Releases gegen einen dedizierten PostgreSQL Data Owner (`OmnitronPreservedDataOwner`) mit Writer-Fencing, monatlichen Partitionsprüfungen und dauerhaften Wiederherstellungsbelegen. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) stellt eine Handler-Rückkehr auf demselben SDK bereit und `reviewRegistryCliRelease` prüft historische Registry-Migrationsprogramme. |
| Online-PostgreSQL-Aufgaben zwischen festgeschriebenen Migrationen ausführen | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ergänzt die Callbacks `afterMigration` und `afterMigrationPrefix`, die sich ein Session-Advisory-Lock, einen ausgeliehenen `MigrationSqlClient`, eine ausgeliehene Kysely-`db` und `advisoryLockKey` teilen; `HardenedMigrationRunner.upTo(target)` wendet ein inklusives Präfix an. |
| Gemeinsam an Live-Dokumenten und strukturierten Review-Workflows arbeiten | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) erweitert `LumenService` auf 38 RPC-Methoden über 14 Migrationen (`lumen_001`–`lumen_014`): Bereichsbearbeitungen mit fortsetzbaren Cursorn, Revisionshistorie und Wiederherstellung, verankerte Diskussionen und Erwähnungen, Vorschläge, bedingte Review-Routen/Phasen/Quoren/Erinnerungen/Eskalationen/Neugewichtungen, Review-Übersichts-/Analyse-Streams, persönliche Posteingangs-Lesebestätigungen und instanzübergreifende Redis-Auswahlsynchronisierung (`createRedisLiveEditBus`). [Prism-Research-Workspaces](../frontend/prism/research.md) ergänzen `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visuelle TipTap-Gleichungen/-Tabellen sowie `useKnowledgeNavigation`. |
| DOM-Auswahlen auf Markdown-Quelltext abbilden und mathematische Beweisalternativen nachverfolgen | `@omnitron-dev/lumen-ast` ergänzt `projectTextRange` für eine exakte UTF-16-Quelltext-zu-Text-Projektion ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), und `@omnitron-dev/lumen` ergänzt mathematische Publikationen in `CorpusGraph` sowie die Neuberechnung der Unterstützung mehrerer Beweise ([Lumen-Übersicht](../lumen/overview.md#mathematical-publications)). |
| Veralteten Cache bei Entzug von Zugriffsrechten leeren | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) löscht sowohl reguläre als auch Infinite-Query-Einträge sowie `keepPreviousData` bei endgültigen 401/403-Antworten und bricht ausstehende Lesevorgänge bei `setError` ab; `@omnitron-dev/netron-browser/middleware` (und `@omnitron-dev/prism/netron`) exportieren `errorStatus` neben `isAuthError`. |
| Warnungen, Flows, Container, Traces und Dashboards in [Console](../omnitron/console.md) sichten | Einheitlicher Posteingang für Warnungs- und Flow-Benachrichtigungen (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` und `ReviewDialog`), optimistische Revisionsprüfungen für Warnungsregeln (`expectedRevision`), `expectedContainerId`-Bindung für Container-Aktionen, Logs-zu-Traces-Navigation, Projekt- und Pipeline-Suche, Ablauf veralteter Bereitschaftszustände sowie Tastaturbearbeitung von Dashboards. |

## Neuerungen in 0.4.40 {#release-0-4-40}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Backups und Workspace-Bereich in [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Bereiche. Die neue Seite **Backups** (`/backups`) zeigt Abdeckung, durchsuchbare Archiveinträge und Vorgangsbelege an. Beim Bearbeiten des SSH-Ziels eines Knotens werden frühere Zugangsdaten gelöscht und eine explizite Auswahl wird erforderlich. |
| Ein lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine Änderung an `lua/*.lua` zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert neue OpenResty-Worker, während der Container erhalten bleibt. |
| Einen abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als das registrierte Dienstkonto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen rein statischen Wiederholungsversuch. |
| Eine unterbrochene Backend-Übergabe fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) untersucht eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen prüfen entladene Supervision-Dienste und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Geordnetes Herunterfahren in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Ein direkter Aufruf von `app.stop({ timeout })` teilt eine einzige monotone Frist über Drain, Hooks, Shutdown-Aufgaben, Disposal, Netron-Stopp und Cleanup-Handler hinweg. |
| Fokus und Scrollverhalten in der UI vorhersehbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt seinen Drawer und gibt Fokusfalle sowie Scroll-Sperre frei, sobald die Desktop-Ansicht übernimmt. [Knowledge Graph](../frontend/prism/components.md#knowledgegraph) benennt seinen erweiterten Dialog anhand seines Titels und gibt den Fokus an die Erweiterungsschaltfläche zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen eines Panels während Zeigerbetätigungen. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) festschreiben | Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Auswirkungen ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) trennen ein neues Build von einem fehlgeschlagenen Ressourcen-Ladevorgang. [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen an, während Editoren erhalten bleiben. |
| Einen Neustart diagnostizieren | Verwenden Sie beim Auslesen der Bereitschaft die [Start-Generation](../omnitron/console.md#which-launch). Der Log-Verlauf kann mehrere Neustarts umfassen. Eine Zugriffsverweigerung löscht betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine mit Fingerprint versehene Schriftart vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite bereits vor der Aktivierung in der Seitenleiste. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quell-Revisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt bestehen. |
| Frühere Infrastrukturnachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können einen vollständigen historischen Beleg mithilfe derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Arbeitsplatzrechner und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für die Veröffentlichung ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | Mit [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) kann der Produzent auf unmittelbare Listener warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin Duplikate verarbeiten können. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein bestehendes OpenResty-Lua-Modul auf kompatiblen Hosts bereitstellen. Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume und das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrfache Auftreten desselben zwischengespeicherten Fehlers berechtigt nicht zu einem Rollback. |
| Veröffentlichung wiederherstellen | Wenn nur das GitHub-Release fehlt, [prüfen Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat den Erhalt der Infrastruktur zum Standard für Xec-Stack-Updates
  gemacht. Bestehende direkte Gateways können neue statische Assets vor dem
  Umschalten bereitstellen. Prüfen Sie zuerst die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** hat einen geprüften Registry-SDK-Übergang sowie die Vorbereitung
  eines Rollback-Snapshots bei laufenden Anwendungen hinzugefügt.
- **0.4.32** hat das per Tastatur bedienbare Kopieren von Quelltext in Lumen hinzugefügt.
  Netron React ergänzt das Entfernen von Queries und das Leeren des Caches für gemountete Ansichten.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann dann das Passwort des Inhabers ersetzen und frühere Sitzungen widerrufen. [Inhaber-Wiederherstellung](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive voraussetzen, die zusammen mit der Anwendung eingecheckt sind. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und verifizieren Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien erhalten Schlüssel mit Unicode, Leerzeichen und literalen Prozent-Maskierungen. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Bricht eine Verbindung ab, kann der Controller das Startergebnis des empfangenden Knotens und die geprüften Dateien für einen erneuten Versuch nutzen. Ein Teilstart meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen behält Tabellenköpfe und Spaltenausrichtung über HTML, Markdown und PDF hinweg bei. Codekommentare bleiben in beiden Themes lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Child-State bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert Standard-Memory-Sitzungen pro Client und berücksichtigt expliziten Browser-Speicher in seinem React-Client und Authentifizierungs-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Multiprozess-Abonnements behalten vollständige Kanalmuster bei. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie … möchten | Starten Sie hier |
| --- | --- |
| Mit mehreren Agents in einem Projekt arbeiten | Erstellen Sie einen Raum, wählen Sie eine Leitung und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Vorgang automatisieren | Entwerfen Sie einen Flow, zeigen Sie eine Vorschau eines Beispiel-Events an und prüfen Sie die nächste Revision vor der Aktivierung. Ein weiterer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung empfangen. [Event-Flows](../omnitron/flows.md) |
| Herausfinden, warum ein Knoten eine Speicherwarnung ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Knotens in Console. [Zustand des Host-Speichers](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentationswebsite erstellen | Lumen gibt beim parallelen Rendering zwischen den Seiten die Kontrolle frei und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Rendering eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Eine Installation ihrer Quelle zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder ersetzen Sie es durch das Paket, das Ihre Anwendung verwendet.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Prüfen Sie bei Änderungen, die als **main** beschrieben sind, den genannten Commit, bevor Sie sich auf sie stützen. **Design-Vorschlag** kennzeichnet eine Spezifikation mit noch umzusetzender Arbeit.

### Wie Paketversionen aufeinander abgestimmt sind {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise in den versionierten Abschnitt, wenn er ein Release vorbereitet. Das Repository verwendet eine einheitliche Release-Version für das veröffentlichte Paketset. Eigenständige Projekte wie Xec und Kysera verfügen über eigene Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor Version 1.0 {#pre-10-exception}

Ein Minor-Release vor Version 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig deployte Services aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, pinnen Sie Ihren Dependency-Graphen und testen Sie die Pfade, die Ihr Projekt verwendet. Ein Runtime-Update erfordert zudem einen kompatiblen Anwendungs-Build sowie einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes erkennen {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die von Ihrer Anwendung genutzten Pfade. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und weisen auf vorgeschlagene Designs hin.

### Support prüfen {#support-windows}

Informationen zu Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) benennt unterstützte Release-Linien für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Verwenden Sie das Git-Tag, um ein Release zu datieren. Die [Paket-Registry](../getting-started/package-registry.md) erfasst den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleich von Releases die exakte Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paketindex](../reference/packages.md) oder untersuchen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
