---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) deckt die 35 Pakete in
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43) ab.
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Eine Übersicht aller Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Was in 0.4.43 veröffentlicht wurde {#where-to-find-release-notes}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Docker-JSON-RPC-Health-Checks und Probe-Zugangsdaten absichern | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ergänzt die Opt-in-Optionen `boundedProbe`, `requireResult`, `probeNetrcFile` und `probeNetrcAuth` (`'basic' \| 'digest'`), kombiniert mit [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) meldet `startedAt` und `healthCheck` (`{ completedAt, exitCode }`), gefiltert auf die aktuelle Container-Inkarnation. |
| Release-Gates zeitlich begrenzen, SDK-Retention parallelisieren und Registry-Baselines nachverfolgen | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) legt Deadlines pro Gate fest (`1..1440` Min., Standard `120` Min.), die an Git gekoppelt und vor jedem Gate erneut geprüft werden. Die SDK-Retention kopiert und hasht parallel mit 2-Sekunden-Fortschrittsausgabe, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifiziert Ketten akzeptierter `local-sync`-Updates (`registrySdk`), und [Backend-Handoffs](../omnitron/backend-handoff.md#replace-the-backend) verifizieren sowohl Kandidaten- als auch Rollback-Artefakte sowie Guardian-`prepareBinding`-Checkpoints. |
| Lumen-MCP-Tools komponieren und veraltetes Highlighting sowie Scans abbrechen | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) bindet die Tools und Ressourcen von Lumen an einen anwendungseigenen `McpServer` mit Limits von 128 Elementen pro Tool und atomarem Konflikt-Rollback. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akzeptiert `{ signal }`, `CodeBlock` bricht überholte Highlights ab und klappt nicht formatierte Endabschnitte ein, `DocumentCode` aktualisiert inkrementell, und [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) bricht abgebrochene SQL-Scans an Seitengrenzen ab. |
| Garantien für Titan-Cache, Health, Datenbank, Scheduler und Events verschärfen | [`HealthService`](../titan/modules/health.mdx#ttl-caching) führt gleichzeitige zwischengespeicherte Prüfungen pro Generation zusammen und kapselt abgebrochene DB-/Redis-Treiber-Probes ab. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) grenzt verschachtelte/fremde Transaktionen ab und beschränkt PostgreSQL-Finalisierungs-Retries auf direktes `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ergänzt `context.preventRetry()`, `observerTimeout` und `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ergänzt `getL2TagStats()`, reine L1-Überlauf-Schreibvorgänge ab 50.000 Tag-Paaren, `IL2CacheAdapter.expiresAt`, serialisiertes Write-Back mit absoluten Deadlines und Decorator-Fencing. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) erstellt Snapshots bestätigter Listener nach `before`-Interceptoren und verifiziert übereinstimmende `@omnitron-dev/eventemitter`-Versionen. |
| Sensible Browser-Lesevorgänge isolieren und Netron-Transports absichern | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (und `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) löscht private Daten synchron bei `pagehide`, ausgeblendetem Tab oder optionalem Window-Blur und bleibt aus der SSR-Dehydration ausgeschlossen. Der standardmäßige [`RetryManager`](../frontend/netron/errors.md#retry-classification) erfordert nun `idempotent: true` für HTTP `429`, HTTP-Auth-Retries erfordern `preRpc401` oder `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) erzwingen `Retry-After`-Untergrenzen, und [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) laden nur den konfigurierten Transport per Lazy-Loading. |
| Prism-Routen-Bundles verschlanken und Barrierefreiheit verbessern | Prism ergänzt neun gezielte Subpaths, darunter Fixed-LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), serverneutrale [`/update-monitor`](../frontend/prism/components.md#update-notices) und [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) und [`/components/emoji`](../frontend/prism/components.md#content); ergänzt [`ComparisonScale`](../frontend/prism/components.md#table) und [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); und lädt MapLibre, PMTiles und `DateRangePicker`-Felder bei Bedarf per Lazy-Loading. |

## Was in 0.4.42 veröffentlicht wurde {#release-0-4-42}

- Lumen wendet serverseitig gerenderte Styles an, bevor gemeinsam genutzte Komponenten ihre Caches initialisieren. Interaktive Beispiele werden weiterhin bei Bedarf geladen.
- Netron React und Prism können gleichzeitige Lesevorgänge innerhalb eines expliziten Zugriffs-Scopes teilen. Titan meldet Admission-Zähler und überwacht Retry-Fenster.
- Administratorinnen und Administratoren können Metriken und Betriebslogs getrennt in der CLI oder Console zurücksetzen. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Prüfen Sie eine lokale Gateway-Änderung nach einem Kaltstart, ohne Anwendungen zu starten. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Was in 0.4.41 veröffentlicht wurde {#release-0-4-41}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Additive PostgreSQL-Migration mit unabhängigem Data-Owner proben | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) und `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verifizieren Bestands-, Kandidaten- und kompatible Rückkehr-Releases gegen einen dedizierten PostgreSQL-Data-Owner (`OmnitronPreservedDataOwner`) mit Writer-Fencing, monatlichen Partitionsprüfungen und dauerhaften Recovery-Receipts. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) stellt eine Handler-Rückkehr für dasselbe SDK bereit, und `reviewRegistryCliRelease` verifiziert historische Registry-Migrationsprogramme. |
| Online-PostgreSQL-Aufgaben zwischen committeten Migrationen ausführen | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ergänzt `afterMigration`- und `afterMigrationPrefix`-Callbacks, die sich ein Session-Advisory-Lock, einen ausgeliehenen `MigrationSqlClient`, eine ausgeliehene Kysely-`db` und `advisoryLockKey` teilen; `HardenedMigrationRunner.upTo(target)` wendet ein inklusives Präfix an. |
| Gemeinsam an Live-Dokumenten und strukturierten Review-Workflows arbeiten | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) erweitert `LumenService` auf 38 RPC-Methoden über 14 Migrationen (`lumen_001`–`lumen_014`): Bereichsbearbeitungen mit fortsetzbaren Cursorn, Revisionshistorie und Wiederherstellung, verankerte Diskussionen und Erwähnungen, Vorschläge, bedingte Review-Routen/Stufen/Quoren/Erinnerungen/Eskalationen/Neugewichtungen, Review-Übersichts-/Analyse-Streams, persönliche Posteingangs-Lesebestätigungen und instanzübergreifende Redis-Auswahlsynchronisierung (`createRedisLiveEditBus`). [Prism-Forschungsarbeitsbereiche](../frontend/prism/research.md) ergänzen `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visuelle TipTap-Gleichungen/-Tabellen und `useKnowledgeNavigation`. |
| DOM-Auswahlen auf Markdown-Quellcode abbilden und mathematische Beweisalternativen verfolgen | `@omnitron-dev/lumen-ast` ergänzt `projectTextRange` für eine exakte UTF-16-Quellcode-zu-Text-Projektion ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), und `@omnitron-dev/lumen` ergänzt mathematische `CorpusGraph`-Publikationen sowie die Neuberechnung von Multi-Beweis-Unterstützung ([Lumen-Übersicht](../lumen/overview.md#mathematical-publications)). |
| Veralteten Cache bei Entzug von Zugriffsrechten leeren | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) leert sowohl reguläre als auch Infinite-Query-Einträge sowie `keepPreviousData` bei endgültigen 401/403-Antworten und bricht ausstehende Lesevorgänge bei `setError` ab; `@omnitron-dev/netron-browser/middleware` (und `@omnitron-dev/prism/netron`) exportieren `errorStatus` neben `isAuthError`. |
| Alerts, Flows, Container, Traces und Dashboards in der [Console](../omnitron/console.md) triagieren | Vereinheitlichter Posteingang für Alert- und Flow-Benachrichtigungen (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` und `ReviewDialog`), optimistische Revisionsprüfungen für Alert-Regeln (`expectedRevision`), `expectedContainerId`-Bindung für Container-Aktionen, Logs-zu-Traces-Navigation, Projekt- und Pipeline-Suche, Ablauf veralteter Readiness-Zustände und Tastaturbearbeitung für Dashboards. |

## Was in 0.4.40 veröffentlicht wurde {#release-0-4-40}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Backups und Workspace-Scope in der [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Abschnitte. Die neue Seite **Backups** (`/backups`) zeigt Abdeckung, durchsuchbare Archivdatensätze und Ausführungsbelege. Das Bearbeiten des SSH-Ziels eines Nodes löscht frühere Zugangsdaten und erfordert eine explizite Auswahl. |
| Lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine einzelne `lua/*.lua`-Änderung zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert neue OpenResty-Worker bei Erhalt des Containers. |
| Abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als das registrierte Service-Konto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen rein statischen Wiederholungsversuch. |
| Unterbrochenen Backend-Handoff fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspiziert eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen verifizieren entladene Supervision und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Graceful Shutdown in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Ein direktes `app.stop({ timeout })` teilt sich eine monotone Deadline über Drain, Hooks, Shutdown-Tasks, Disposal, Netron-Stopp und Cleanup-Handler hinweg. |
| Fokus und Scrollverhalten in der UI vorhersagbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt seinen Drawer und gibt Focus-Trap und Scroll-Lock frei, sobald das Desktop-Layout übernimmt. [Knowledge-Graph](../frontend/prism/components.md#knowledgegraph) beschriftet seinen erweiterten Dialog anhand seines Titels und gibt den Fokus an Erweitern zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen von Panels während Pointer-Klicks. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) committen | Der Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Auswirkungen ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) unterscheiden zwischen einem neuen Build und einem fehlgeschlagenen Ressourcen-Ladevorgang. Die [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen unter Beibehaltung der Editoren an. |
| Einen Neustart diagnostizieren | Nutzen Sie die [Startgeneration](../omnitron/console.md#which-launch) beim Auslesen der Bereitschaft. Die Log-Historie kann Neustarts umspannen. Eine Zugriffsverweigerung löscht betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine mit Fingerprint versehene Schriftart vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite in der Seitenleiste vor der Aktivierung. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quellrevisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt bestehen. |
| Frühere Infrastruktur-Nachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können einen vollständigen historischen Beleg anhand derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Workstations und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für das Veröffentlichen ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) lässt den Producer auf unmittelbare Listener warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin mit Duplikaten umgehen können. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein bestehendes OpenResty-Lua-Modul auf kompatiblen Hosts bereitstellen. Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume und das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrmalige Auftreten desselben zwischengespeicherten Fehlers autorisiert keinen Rollback. |
| Veröffentlichung wiederherstellen | Falls nur das GitHub-Release fehlt, [verifizieren Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat die Erhaltung der Infrastruktur zum Standard für
  Xec-Stack-Updates gemacht. Bestehende direkte Gateways können neue
  statische Assets vor dem Umschalten bereitstellen. Prüfen Sie zuerst
  die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** haben einen geprüften Registry-SDK-Übergang sowie die
  Vorbereitung eines Rollback-Snapshots bei laufenden Anwendungen hinzugefügt.
- **0.4.32** hat das per Tastatur zugängliche Kopieren von Quellcode in
  Lumen hinzugefügt. Netron React hat das Entfernen von Queries und das
  Leeren des Caches für eingebundene Views ergänzt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann dann das Passwort des Inhabers ersetzen und frühere Sitzungen widerrufen. [Inhaber-Wiederherstellung](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive voraussetzen, die mit der Anwendung eingecheckt wurden. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und verifizieren Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopiervorgänge erhalten Schlüssel mit Unicode-Zeichen, Leerzeichen und literalen Prozent-Escapes. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis des empfangenden Knotens und geprüfte Dateien für einen erneuten Versuch nutzen. Ein teilweiser Start meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen erhält Tabellenköpfe und Spaltenausrichtung über HTML, Markdown und PDF hinweg. Codekommentare bleiben in beiden Themes gut lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Zustand von Kindkomponenten bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert Standard-Memory-Sitzungen pro Client und berücksichtigt expliziten Browser-Speicher in seinem React-Client und Authentifizierungs-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Multiprozess-Abonnements behalten vollständige Channel-Muster bei. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie… | Hier starten |
| --- | --- |
| Mit mehreren Agenten in einem Projekt arbeiten möchten | Erstellen Sie einen Raum, wählen Sie eine Leitung und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Ablauf automatisieren möchten | Zeichnen Sie einen Flow, zeigen Sie eine Vorschau eines Beispiel-Events an und prüfen Sie die nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung empfangen. [Event-Flows](../omnitron/flows.md) |
| Herausfinden möchten, warum ein Knoten eine Speicherwarnung ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Knotens in Console. [Host-Speicherzustand](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentations-Website erstellen möchten | Lumen gibt während des parallelen Renderings zwischen den Seiten die Steuerung ab und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Rendering eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Eine Installation ihrem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder setzen Sie das von Ihrer Anwendung verwendete Paket ein.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Bei Änderungen, die als **main** beschrieben sind, prüfen Sie den genannten Commit, bevor Sie sich darauf stützen. **Design proposal** kennzeichnet eine Spezifikation, deren Umsetzung noch aussteht.

### Wie Paketversionen zusammenpassen {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise bei der Vorbereitung eines Releases in den versionierten Abschnitt. Das Repository verwendet eine einheitliche Release-Version für das veröffentlichte Gesamtpaket. Unabhängige Projekte wie Xec und Kysera verfügen über eigene Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor 1.0 {#pre-10-exception}

Ein Minor-Release vor 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig voneinander deployte Dienste aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, fixieren Sie Ihren Abhängigkeitsgraphen und testen Sie die von Ihrem Projekt genutzten Pfade. Ein Runtime-Update erfordert zudem einen kompatiblen Anwendungs-Build sowie einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes identifizieren {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die von Ihrer Anwendung genutzten Pfade. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und weisen auf vorgeschlagene Designs hin.

### Support prüfen {#support-windows}

Informationen zu den Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die für Schwachstellenmeldungen unterstützten Release-Linien.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Verwenden Sie das Git-Tag, um ein Release zeitlich einzuordnen. Die [Paket-Registry](../getting-started/package-registry.md) protokolliert den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleich von Releases die exakte Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paketindex](../reference/packages.md) oder untersuchen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
