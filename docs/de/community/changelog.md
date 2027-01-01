---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) deckt die 35 Pakete in
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46) ab.
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Alle Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Neuerungen in 0.4.46 {#where-to-find-release-notes}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Begrenzte Storage-Freigaben persistieren und unterbrochene Jobs abgleichen | [`openStorageJournal` und `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) in `@omnitron-dev/omnitron/storage-batch` ermöglichen es vertrauenswürdigen Schedulern, HMAC-versiegelte begrenzte Freigaben zu persistieren (Standard `1024` Einträge, `25.75 MiB` Kontingent, `StorageJournalFullError`), gemeinsam genutzte Kapazität mit `observedSettlement: true` und frischer Post-Write-Abrechnung (`settleStorage({ ticket, outcome, snapshot })`) zu reservieren, den aktuellen Eigentümer vor der Abrechnung zu prüfen, die Abrechnungsberechtigung zu bewahren, falls der Zugriff beim abschließenden Quittungslesevorgang abläuft, und unterbrochene Vorgänge anhand der Business-ID wiederherzustellen (`reconcile`). Erfordert ein privates `0700`-POSIX-Verzeichnis und den Defensive-Modus von `node:sqlite` (getestete Basis: Node.js `24.13.0`, [Kompatibilität](../reference/compatibility.md)). |
| Virtual-Host-Reserven bei der Metrik-Erfassung schützen und Prometheus-Scrapes begrenzen | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) prüft die Storage-Roots `vm` und `backing` und zieht nicht abgerechnete Reservierungen vor dem Öffnen einer PostgreSQL-Metrik-Schreibtransaktion ab (wobei eine zusätzliche `1/16`-Reserve erhalten bleibt, während die Retention weiterläuft), passt die Archivierungskadenz mit `3×`/`2×`-Hysterese an (`60 s` unter Last, `5 s` für gleichzeitige `/metrics`-Scrapes bei ausreichendem Spielraum), meldet `sampledOut` sauber ohne Warnung in [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) und schließt Exporter-Scrape-Gauges aus `getLatest()` / `getSnapshot()` aus. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) ergänzt `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, ein begrenztes Auto-Flush-Retry-Backoff bis `flushInterval` sowie `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| S3-Ziele fixieren und eindeutige Schreib-/Löschquittungen in `titan-storage` erzwingen | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) ergänzt `S3Destination`, `S3Adapter.createVerified` und `assertDestination`, um Bucket, expliziten HTTP/HTTPS-Origin, Region und Adressierungsmodus vor jeder Anfrage und jedem Wiederholungsversuch zu fixieren; fügt [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) hinzu (`S3PutOutcomeUnknownError` bei mehrdeutigen Fehlern nach dem Versand, `S3PutAcknowledgementError` bei fehlendem/leerem ETag); und erzwingt eine strikte 1:1-Schlüsselabrechnung pro Batch in [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Initiales Laden, Aktualisierungen und leere Seiten in Prism `AdminDataTable` trennen | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) ergänzt opt-in `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` und `paginationLabels.previousPage`: hält ausstehende Seiten neutral, indem vorzeitige Gesamtwerte unterdrückt werden, hält bestätigte Zeilen während der Aktualisierung schreibgeschützt mit `inert` sowie Capture-Phase-Portal-Blockierung (unter Beibehaltung von `Tab`/`Escape`), verlangt von Aufrufern, bei Query- oder Scope-Änderungen die Zeilen zu leeren und auf `loading` umzuschalten, und erhält die Rückwärtsnavigation `Previous page` auf leeren Folgeseiten. |
| SHA-1/SHA-256-Consumer-Commits verifizieren und einen ersten Prism-Rollback-Patch beim Übergang aufbewahren | [SDK-Übergänge und `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) verifizieren vollständige Consumer-Git-Objekt-IDs sowohl im SHA-1-Format (40 Hex-Zeichen) als auch im SHA-256-Format (64 Hex-Zeichen), während Framework-Commits auf SHA-1 bleiben; ein erster bereichsbezogener Registry-Übergang ohne vorherige SDK-Quittung kann genau einen committeten `@omnitron-dev/prism`-Patch für ein Rollback aufbewahren (`plan.before.rollbackPatch` und [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) in `@omnitron-dev/omnitron/source-layout`), und reine Integrity-Lockfile-Paketeinträge werden explizit modelliert. |

## Neuerungen in 0.4.45 {#release-0-4-45}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Lokale Storage-Zulassung, native Probes und Docker-Wiederherstellung härten | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) und [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) steuern gleichzeitiges Festplatten- und MinIO-Wachstum über persistente Controller-Reservierungen; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) prüfen gemountete Volumes bei Bedarf; native Docker-Probes (`probe-unverified`) und **Check space** / **Not ready** in der Console verifizieren frische Container-Health-Checks; die lokale Docker-Exit-255-Wiederherstellung und [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) stellen Checkout-Gateways wieder her. |
| Cluster-Kapazitätsrichtlinie, Fleet-Placement-Holds und Console-Workflow-Upgrades hinzufügen | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) und [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) berechnen Replikat-Budgets und pausieren Rolling Updates, bevor die Reservekapazität überschritten wird. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) verwalten Placement-Holds für exakte Endpunkte (`OmnitronFleet`: 9 Methoden). Die [Console](../omnitron/console.md) ergänzt einklappbare Dashboard-Gruppen **By project**, mit Lesezeichen versehbare `?tab=`-Links unter Settings und Backups, einen gemeinsamen Metrik-Verlaufsleser, **Replica capacity**, **Remove registration**, bereichsbezogenes **Releases → Prune** mit Prüf-Digests sowie eine pro Konversation isolierte Studio-Entwurfsverwaltung. |
| Unbeaufsichtigte Deployments, direkte Linux-Upgrades und SDK-Reattestierung vereinheitlichen | [`xec update deploy`](../community/contributing.md#managed-controller-updates) und `xec update host-auto` koordinieren direkte kalte A→C-Linux-Systemersetzungen (einschließlich systemd 249 und `observe-prepare`/`observe`-Wiederherstellung über `service system-preview` und `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) und `sdk status --explain` bestätigen Preserve-Starts sowie `staticCheckoutFiles`-Änderungen auf APFS-UUID-Quittungen. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) validiert vorbereitete lokale Release-Migrationen, und `--add-application` / `--return-expansion` ermöglichen umkehrbare Einzel-App-Erweiterungen. |
| Titan-Failover, Deadlines, Streams, Metriken, Storage und PM verschärfen | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) führt standardmäßig nun nur einen Versuch durch und erfordert pro Aufruf `hints.idempotent: true` für Failover; ergänzt `setBackendDraining`, `hints.signal` und `getBackendCallFailure`. HTTP-Transports erzwingen `min(requestTimeout, hints.timeout)`-Deadlines mit `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) ergänzt methodenspezifische ES256-Lesetoken, [`PreparedWork`](../titan/application/shutdown.md) steuert `activation: 'after-ready'`, und [`checkResponseCompatibility`](../titan/validation/contracts.md) prüft die Rollout-Reihenfolge. [`titan-metrics`](../titan/modules/metrics.mdx) ergänzt ein begrenztes `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, Pre-Buffer-Label-Budgets und gehärtete `MetricsRpcService`-Berechtigungen; [`titan-storage`](../titan/modules/storage.md) behebt die Fehlerweitergabe in `S3Adapter.exists()` und ergänzt `AbortSignal` sowie `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementiert `heartbeat.maxMissed` und das Handoff unbestätigter Spawns; [`titan-notifications`](../titan/modules/notifications.mdx) ergänzt `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) schließt moduleigenes Standalone-Redis beim Zerstören (Destroy). |
| Netron-Subscriptions und Lese-Revisionen bestätigen sowie Prism/Lumen härten | [`netron-react`](../frontend/netron/react.md) ergänzt `QueryRead` (`lastReadRevision`, `isReadConfirmed`), passive deaktivierte `useQuery`-Observer ohne `queryFn` sowie bestätigte native WebSocket-`useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) ergänzt benanntes Backend-Draining, `HttpRefusalError`, positionales `WebSocketPeer`-Framing und eine gehärtete Multi-Tab-Leader-Election (`pagehide`/`freeze`-Handoff, Heartbeats, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) beschränkt Standard-HTTP-Retries auf sichere Methoden (`GET`/`HEAD`/`OPTIONS`) und weist unlesbare JSON-Antworten ab, re-exportiert `EmptyConfig`/`DashboardBlockLabels` aus `/blocks`, ergänzt `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsives `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` und `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) validiert Suchanker und weist auf fehlende Kapitelübersetzungen hin (`resolveSearchSelection`). |

## Neuerungen in 0.4.44 {#release-0-4-44}

- **0.4.44** führte begrenzte lokale Storage-Batch-Reservierungen (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, ausschließlich auf sichere Methoden beschränkte Prism-HTTP-Retries, bestätigte native WebSocket-Subscriptions und `QueryRead`-Revisionen ein. **0.4.45** vervollständigte den direkten Linux-A→C-Deployment-Pfad, vorbereitete lokale Release-Migrationen (`infra migrate --release --ledger`), macOS-APFS-Volume-UUID-SDK-Quittungen, die Console-Gruppierung **By project** sowie die Diagnosen **Check space** / **Not ready** und aktualisierte die Workspace-Pins auf pnpm `12.31.0`, Xec `^0.13.11` und Kysera `0.10.8`.

## Neuerungen in 0.4.43 {#release-0-4-43}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Docker-JSON-RPC-Health-Checks und Probe-Zugangsdaten absichern | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ergänzt die optionalen Felder `boundedProbe`, `requireResult`, `probeNetrcFile` und `probeNetrcAuth` (`'basic' \| 'digest'`), kombiniert mit [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) meldet `startedAt` und `healthCheck` (`{ completedAt, exitCode }`), gefiltert auf die aktuelle Container-Inkarnation. |
| Release-Gates zeitlich begrenzen, SDK-Aufbewahrung parallelisieren und Registry-Baselines nachverfolgen | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) legt Fristen pro Gate fest (`1..1440` Min., Standard `120` Min.), die an Git gebunden und vor jedem Gate erneut geprüft werden. Die SDK-Aufbewahrung kopiert und hasht parallel mit einer Fortschrittsausgabe im 2-Sekunden-Takt, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifiziert Ketten akzeptierter `local-sync`-Updates (`registrySdk`), und [Backend-Übergaben](../omnitron/backend-handoff.md#replace-the-backend) prüfen sowohl Kandidaten- als auch Rollback-Artefakte sowie `prepareBinding`-Checkpoints des Guardians. |
| Lumen-MCP-Tools zusammensetzen und veraltetes Highlighting sowie Scans abbrechen | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) bindet die Tools und Ressourcen von Lumen mit einem Limit von 128 Elementen pro Tool und atomarem Konflikt-Rollback an einen anwendungseigenen `McpServer` an. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akzeptiert `{ signal }`, `CodeBlock` bricht überholte Highlights ab und klappt unformatierte Restbereiche ein, `DocumentCode` aktualisiert inkrementell, und [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) bricht stornierte SQL-Scans an Seitengrenzen ab. |
| Titan-Garantien für Cache, Health, Datenbank, Scheduler und Events verschärfen | [`HealthService`](../titan/modules/health.mdx#ttl-caching) führt gleichzeitige zwischengespeicherte Prüfungen pro Generation zusammen und kapselt verwaiste DB-/Redis-Treiber-Probes ab. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) grenzt verschachtelte und fremde Transaktionen ab und beschränkt PostgreSQL-Finalisierungs-Retries auf direkte `40001`/`40P01`-Fehler. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ergänzt `context.preventRetry()`, `observerTimeout` und `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ergänzt `getL2TagStats()`, reine L1-Überlaufschreibvorgänge ab 50.000 Tag-Paaren, `IL2CacheAdapter.expiresAt`, serialisiertes Write-Back mit absoluten Fristen sowie Decorator-Fencing. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) erstellt Snapshots bestätigter Listener nach `before`-Interceptoren und prüft auf übereinstimmende `@omnitron-dev/eventemitter`-Versionen. |
| Sensible Browser-Lesezugriffe isolieren und Netron-Transporte absichern | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (und `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) löscht private Daten synchron bei `pagehide`, ausgeblendetem Tab oder optionalem Fenster-Blur und bleibt von der SSR-Dehydrierung ausgeschlossen. Der Standard-[`RetryManager`](../frontend/netron/errors.md#retry-classification) erfordert für HTTP `429` nun `idempotent: true`, HTTP-Auth-Retries erfordern `preRpc401` oder `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) erzwingen `Retry-After`-Untergrenzen, und [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) laden per Lazy Loading ausschließlich den konfigurierten Transport. |
| Prism-Routen-Bundles verschlanken und Barrierefreiheit verbessern | Prism fügt neun gezielte Subpaths hinzu, darunter das fest auf LTR eingestellte [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), die serverneutralen [`/update-monitor`](../frontend/prism/components.md#update-notices) und [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) sowie [`/components/emoji`](../frontend/prism/components.md#content); ergänzt [`ComparisonScale`](../frontend/prism/components.md#table) und [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); und lädt MapLibre, PMTiles sowie `DateRangePicker`-Felder bei Bedarf per Lazy Loading. |

## Neuerungen in 0.4.42 {#release-0-4-42}

- Lumen wendet servergerenderte Styles an, bevor gemeinsam genutzte Komponenten ihre Caches initialisieren. Interaktive Beispiele werden weiterhin bei Bedarf geladen.
- Netron React und Prism können gleichzeitige Lesezugriffe innerhalb eines expliziten Zugriffsbereichs teilen. Titan meldet Admission-Zähler und beobachtet Retry-Zeitfenster.
- Administratorinnen und Administratoren können Metriken und Betriebsprotokolle getrennt in der CLI oder Console zurücksetzen. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Prüfen Sie eine lokale Gateway-Änderung nach einem Kaltstart, ohne Anwendungen zu starten. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Neuerungen in 0.4.41 {#release-0-4-41}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Eine additive PostgreSQL-Migration mit einem unabhängigen Data-Owner erproben | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) und `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) prüfen bestehende, Kandidaten- und kompatible Rückkehr-Releases gegen einen dedizierten PostgreSQL-Data-Owner (`OmnitronPreservedDataOwner`) mit Writer-Fencing, monatlichen Partitionsprüfungen und dauerhaften Recovery-Quittungen. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) stellt die Rückkehr eines Handlers derselben SDK-Version bereit, und `reviewRegistryCliRelease` verifiziert historische Registry-Migrationsprogramme. |
| Online-PostgreSQL-Aufgaben zwischen committeten Migrationen ausführen | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ergänzt die Callbacks `afterMigration` und `afterMigrationPrefix`, die sich ein Session-Advisory-Lock, einen ausgeliehenen `MigrationSqlClient`, eine ausgeliehene Kysely-Instanz `db` und `advisoryLockKey` teilen; `HardenedMigrationRunner.upTo(target)` wendet ein inklusives Präfix an. |
| Gemeinsam an Live-Dokumenten und strukturierten Review-Workflows arbeiten | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) erweitert `LumenService` auf 38 RPC-Methoden über 14 Migrationen (`lumen_001`–`lumen_014`): Bereichsbearbeitungen mit fortsetzbaren Cursors, Revisionsverlauf und Wiederherstellung, verankerte Diskussionen und Erwähnungen, Vorschläge, bedingte Review-Routen/-Phasen/-Quoren/-Erinnerungen/-Eskalationen/-Neugewichtungen, Review-Übersichts-/-Analyse-Streams, persönliche Posteingangs-Lesebestätigungen und instanzübergreifende Redis-Auswahlsynchronisierung (`createRedisLiveEditBus`). [Prism-Research-Workspaces](../frontend/prism/research.md) ergänzen `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visuelle TipTap-Gleichungen/-Tabellen sowie `useKnowledgeNavigation`. |
| DOM-Auswahlen auf Markdown-Quelltext abbilden und mathematische Beweisalternativen nachverfolgen | `@omnitron-dev/lumen-ast` ergänzt `projectTextRange` für eine exakte UTF-16-Quelle-zu-Text-Projektion ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), und `@omnitron-dev/lumen` ergänzt mathematische `CorpusGraph`-Publikationen sowie die Neuberechnung von Multi-Beweis-Unterstützung ([Lumen-Übersicht](../lumen/overview.md#mathematical-publications)). |
| Veralteten Cache bei Zugriffsverlust leeren | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) löscht sowohl reguläre als auch Infinite-Query-Einträge sowie `keepPreviousData` bei finalen 401/403-Antworten und bricht ausstehende Lesezugriffe bei `setError` ab; `@omnitron-dev/netron-browser/middleware` (und `@omnitron-dev/prism/netron`) exportieren `errorStatus` neben `isAuthError`. |
| Alarme, Flows, Container, Traces und Dashboards in [Console](../omnitron/console.md) triagieren | Einheitlicher Posteingang für Alarm- und Flow-Benachrichtigungen (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` und `ReviewDialog`), optimistische Revisions-Guards für Alarmregeln (`expectedRevision`), `expectedContainerId`-Bindung für Container-Aktionen, Navigation von Logs zu Traces, Projekt- und Pipeline-Suche, Ablauf veralteter Readiness-Status sowie Dashboard-Bearbeitung per Tastatur. |

## Neuerungen in 0.4.40 {#release-0-4-40}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Backups und Workspace-Bereich in [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Bereiche. Die neue Seite **Backups** (`/backups`) zeigt Abdeckung, durchsuchbare Archiveinträge und Vorgangsquittungen. Das Bearbeiten des SSH-Ziels eines Nodes löscht frühere Zugangsdaten und erfordert eine explizite Auswahl. |
| Ein lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine einzelne `lua/*.lua`-Änderung zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert die neuen OpenResty-Worker unter Beibehaltung des Containers. |
| Einen abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als registriertes Dienstkonto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen rein statischen Wiederholungsversuch. |
| Eine unterbrochene Backend-Übergabe fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) untersucht eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen prüfen eine entladene Supervision und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Kontrolliertes Herunterfahren in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Ein direkter Aufruf von `app.stop({ timeout })` teilt sich eine einzige monotone Frist über Drain, Hooks, Shutdown-Aufgaben, Disposal, Netron-Stopp und Cleanup-Handler hinweg. |
| Fokus und Scrollen in der UI vorhersehbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt sein Drawer-Menü und gibt Fokusfalle sowie Scroll-Sperre frei, sobald das Desktop-Layout übernimmt. [Knowledge-Graph](../frontend/prism/components.md#knowledgegraph) beschriftet seinen erweiterten Dialog anhand seines Titels und gibt den Fokus an „Erweitern“ zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen eines Panels während Zeigerdrücken. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was zu prüfen ist |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) committen | Der Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Auswirkungen ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) trennen einen neuen Build von einem fehlgeschlagenen Ressourcen-Ladevorgang. [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen unter Beibehaltung geöffneter Editoren an. |
| Einen Neustart diagnostizieren | Nutzen Sie die [Start-Generation](../omnitron/console.md#which-launch), wenn Sie den Readiness-Status auslesen. Der Log-Verlauf kann Neustarts umspannen. Eine Zugriffsverweigerung löscht betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine mit Fingerprint versehene Schriftart vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite vor der Aktivierung in der Seitenleiste. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quell-Revisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt erhalten. |
| Frühere Infrastruktur-Nachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können eine vollständige historische Quittung anhand derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch das Entpacken. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Workstations und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für die Veröffentlichung ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) ermöglicht es dem Producer, auf unmittelbare Listener zu warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin Duplikate behandeln. |
| Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein vorhandenes OpenResty-Lua-Modul auf kompatiblen Hosts stagen. Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume und das Rückkehr-Release. |
| Fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrfache Auftreten desselben zwischengespeicherten Fehlers berechtigt nicht zu einem Rollback. |
| Veröffentlichung wiederherstellen | Wenn nur das GitHub-Release fehlt, [überprüfen Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat die Erhaltung der Infrastruktur zum Standard für Xec-Stack-Updates gemacht. Vorhandene direkte Gateways können neue statische Assets vor dem Umschalten stagen. Prüfen Sie zuerst die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** hat einen geprüften Übergang für das Registry-SDK sowie die Vorbereitung eines Rollback-Snapshots hinzugefügt, während Anwendungen weiterlaufen.
- **0.4.32** hat das per Tastatur zugängliche Kopieren von Quellcode in Lumen hinzugefügt. Netron React hat das Entfernen von Queries und das Leeren des Caches für eingebundene Ansichten ergänzt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann anschließend das Passwort des Inhabers ersetzen und frühere Sitzungen widerrufen. [Inhaber-Wiederherstellung](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive erfordern, die gemeinsam mit der Anwendung eingecheckt wurden. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und überprüfen Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien bewahren Keys mit Unicode, Leerzeichen und literalen Prozent-Escape-Sequenzen. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis des empfangenden Knotens und die geprüften Dateien für einen erneuten Versuch nutzen. Ein Teilstart meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen bewahrt Tabellenüberschriften und Spaltenausrichtung über HTML, Markdown und PDF hinweg. Codekommentare bleiben in beiden Themes gut lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Zustand von Kindkomponenten bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert Standard-Memory-Sessions pro Client und berücksichtigt expliziten Browser-Speicher in seinem React-Client und Authentifizierungs-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Multiprozess-Abonnements bewahren vollständige Kanalmuster. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie … möchten | Beginnen Sie hier |
| --- | --- |
| Mit mehreren Agents in einem Projekt arbeiten | Erstellen Sie einen Raum, wählen Sie eine Leitung und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Vorgang automatisieren | Zeichnen Sie einen Flow, zeigen Sie ein Beispiel-Event in der Vorschau an und prüfen Sie dessen nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung erhalten. [Event-Flows](../omnitron/flows.md) |
| Herausfinden, warum ein Knoten eine Speicherwarnung ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Knotens in der Console. [Zustand des Host-Speichers](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentationswebsite erstellen | Lumen gibt beim parallelen Rendern zwischen den Seiten die Kontrolle frei und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Rendern eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md).

## Eine Installation ihrem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan` oder ersetzen Sie es durch das Paket, das Ihre Anwendung verwendet.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Bei Änderungen, die als **main** beschrieben sind, prüfen Sie den genannten Commit, bevor Sie sich darauf stützen. **Design proposal** kennzeichnet eine Spezifikation, deren Umsetzung noch aussteht.

### Wie Paketversionen aufeinander abgestimmt sind {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise bei der Vorbereitung eines Releases in den versionierten Abschnitt. Das Repository verwendet eine einheitliche Release-Version für die veröffentlichte Paketgruppe. Eigenständige Projekte wie Xec und Kysera haben ihre eigene Release-Historie. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor Version 1.0 {#pre-10-exception}

Ein Minor-Release vor Version 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig voneinander bereitgestellte Dienste aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, fixieren Sie Ihren Dependency-Graphen und testen Sie die Pfade, die Ihr Projekt verwendet. Ein Runtime-Update erfordert zudem einen kompatiblen Anwendungs-Build sowie einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes identifizieren {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die Pfade, die Ihre Anwendung nutzt. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und kennzeichnen vorgeschlagene Entwürfe.

### Support prüfen {#support-windows}

Die Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die unterstützten Release-Linien für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Verwenden Sie das Git-Tag, um ein Release zeitlich einzuordnen. Die [Paket-Registry](../getting-started/package-registry.md) erfasst den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleich von Releases die exakte Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paketverzeichnis](../reference/packages.md) oder untersuchen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
