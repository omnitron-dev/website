---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo Sie den passenden Quellcode finden und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) deckt die 35 Pakete in
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47) ab.
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Alle Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Neuerungen in 0.4.47 {#where-to-find-release-notes}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Nicht beanspruchte Storage-Jobs zurückziehen, nachgewiesene Commits wiederherstellen und Handoffs absichern (Fencing) | [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) unter `@omnitron-dev/omnitron/storage-batch` ergänzt `declineReady` (überführt nicht beanspruchte `'ready'`-Jobs atomar in `'withdrawn'` und bestätigt das `declined-ready`-Settlement) sowie `recoverCommitted` (einmaliger Settlement-Versuch nach einem unerwarteten Verlust des per Fencing abgesicherten Owners unter einem strikt neueren Execution Grant). `runStorageBatch` / `bindStorageJob` prüfen vor der Ausführung persistierte `jobVersion`, `withdrawalDigest` und `outstandingTopology` über `storageStatus`, und der Daemon baut offene Storage-Holds vor einem Handoff oder Neustart ab (`StorageAdmission.assertDrained()`). |
| Begrenzte S3-Präfix-Scans, einmalige Versionslöschungen und Routenprüfung hinzufügen | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) ergänzt [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) (ein begrenztes, nicht gecachtes `ListObjectsV2`-Inventar, das bei unvollständigen Seiten oder Sortierfehlern fehlschlägt), [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion) (`S3DeleteVersionOutcomeUnknownError` bei unbestätigten Löschungen; fällt niemals auf eine reine Key-Löschung zurück) sowie verschärfte Prüfungen von Key, Methode, Pfad und Host für gepinnte Ziele bei einmaligen `PUT`-, `HEAD`- und `GET`-Aufrufen. |
| Linux-User-Manager-Dienste unter einer gemeinsamen Fleet-Prüfung stagen und übertragen | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) ergänzen die Operationen `user-operator`, `user-pair-prepare`, `user-pair-import` und `user-pair` (gestützt durch Admin-RPCs von `OmnitronNodes` und `stack maintenance --user-hold`), während [`xec host-operator --user-pair` und `xec update deploy`](../omnitron/cluster.md) das Staging von Backends mit `kind: 'user'` und den Handoff residenter User-Manager unter einer Deployment-Prüfung (`verifyManagedBoot`) koordinieren; hinzu kommen `fleet rollout system-transition observe-external` und `xec update supersede-deploy` zum Abgleich unabhängig akzeptierter Installationen. |
| Verifizierte lokale Runtimes, inkrementelle Builds und gemeinsame SDK-Archive wiederverwenden | Reine Controller-Änderungen lassen unabhängige Turbo-Build-Keys unberührt (`OMNITRON_DEV_BUILD_ENV` erlaubt zusätzliche Build-Umgebungsvariablen), `xec update local-auto` nutzt verifizierte `--dry-run`-Pläne wieder, `copyRuntimeTree` überlappt unabhängige Paketkopien und bewahrt Node-22-Binaries, [SDK-Recovery-Images](../omnitron/releases.md#local-sdk-development-and-registry-deployments) streamen `node_modules` ab `>= 8 MiB` als indizierte Format-1-Archive mit gemeinsamer Archivprüfung über alle Reader hinweg, und native GitHub-Builds werden in begrenzten Ranges heruntergeladen (`xec update fetch --baseline-catalog`). |
| Fokus-, Paginierungs- und Bestätigungsschutz in Prism sowie Rollout-Abgleich in Console härten | [Prism](../frontend/prism/components.md) umschließt `Select`/`TextField` und `Field.Select`, um den Menüfokus bei schnellem Wiederöffnen ohne Remounting zurückzusetzen, bewahrt den Fokus zeilenbezogener Keys über Aktualisierungen von `AdminDataTable` hinweg, blendet Seitengrößen-Auswahlen bei fester Größe aus (`usePageSizeOptions`) und sichert `ConfirmDialog` synchron gegen doppeltes Absenden oder Verwerfen ab. [Console](../omnitron/console.md) zeichnet pro Tab Übermittlungsmarker auf, um doppelte Deploys/Rollouts zu blockieren, fragt unbestätigte Starts ohne erneutes Senden von Startbefehlen ab, meldet `preflightSelectionRevision` und hält frühere Pipelines-Seiten bei fehlgeschlagenen Ladevorgängen erreichbar. |

## Neuerungen in 0.4.46 {#release-0-4-46}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Begrenzte Storage-Freigaben persistieren und unterbrochene Jobs abgleichen | [`openStorageJournal` und `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) unter `@omnitron-dev/omnitron/storage-batch` ermöglichen es vertrauenswürdigen Schedulern, HMAC-versiegelte, begrenzte Freigaben zu persistieren (Standard: `1024` Einträge, `25.75 MiB` Kontingent, `StorageJournalFullError`), gemeinsame Kapazität mit `observedSettlement: true` und aktuellem Post-Write-Settlement (`settleStorage({ ticket, outcome, snapshot })`) zu reservieren, vor dem Settlement den aktuellen Owner zu prüfen, die Settlement-Berechtigung bei Ablauf des Zugriffs beim finalen Receipt-Read zu erhalten und unterbrochene Arbeit anhand der Business-ID wiederherzustellen (`reconcile`). Erfordert ein privates `0700`-POSIX-Verzeichnis und den Defensive-Modus von `node:sqlite` (getestete Baseline: Node.js `24.13.0`, [Kompatibilität](../reference/compatibility.md)). |
| Reserven von Virtual-Hosts bei der Metrikaufnahme schützen und Prometheus-Scrapes begrenzen | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) prüft die Storage-Roots `vm` und `backing` und zieht offene Reservierungen ab, bevor eine PostgreSQL-Metrik-Schreibtransaktion geöffnet wird (wobei eine zusätzliche `1/16`-Reserve erhalten bleibt, während die Retention weiterläuft), passt die Archivierungsfrequenz mit einer `3×`/`2×`-Hysterese an (`60 s` unter Last, `5 s` für gleichzeitige `/metrics`-Scrapes bei ausreichendem Spielraum), meldet `sampledOut` sauber in [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) ohne Warnung und schließt Exporter-Scrape-Gauges aus `getLatest()` / `getSnapshot()` aus. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) ergänzt `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, begrenzten Auto-Flush-Retry-Backoff bis `flushInterval` sowie `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| S3-Ziele pinnen und eindeutige Schreib-/Löschbelege in `titan-storage` erzwingen | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) ergänzt `S3Destination`, `S3Adapter.createVerified` und `assertDestination`, um Bucket, expliziten HTTP/HTTPS-Origin, Region und Adressierungsmodus vor jedem Request und Retry festzupinnen; ergänzt [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` bei mehrdeutigen Fehlern nach dem Versand, `S3PutAcknowledgementError` bei fehlendem/leerem ETag); und erzwingt eine strikte 1-zu-1-Key-Abrechnung pro Batch in [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Initiale Lesevorgänge, Aktualisierungen und leere Seiten in Prism `AdminDataTable` trennen | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) ergänzt opt-in `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` und `paginationLabels.previousPage`: hält ausstehende Seiten neutral durch Unterdrückung verfrühter Gesamtwerte, belässt bestätigte Zeilen während der Aktualisierung schreibgeschützt mit `inert` samt Capture-Phase-Portal-Blockierung (unter Beibehaltung von `Tab`/`Escape`), verlangt von Aufrufern das Leeren der Zeilen und den Wechsel auf `loading` bei Query- oder Scope-Änderungen und behält die Rückwärtsnavigation `Previous page` auf leeren Folgeseiten bei. |
| SHA-1-/SHA-256-Consumer-Commits verifizieren und einen ersten Prism-Rollback-Patch vorhalten | [SDK-Transitionen und `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) prüfen vollständige Consumer-Git-Objekt-IDs sowohl in SHA-1 (40 Hex-Zeichen) als auch in SHA-256 (64 Hex-Zeichen), während Framework-Commits bei SHA-1 bleiben; eine erste bereichsbezogene Registry-Transition ohne vorheriges SDK-Receipt kann genau einen festgeschriebenen `@omnitron-dev/prism`-Patch für ein Rollback vorhalten (`plan.before.rollbackPatch` und [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) unter `@omnitron-dev/omnitron/source-layout`), und reine Integrity-Lockfile-Paketeinträge werden explizit modelliert. |

## Neuerungen in 0.4.45 {#release-0-4-45}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Lokale Speicherzulassung, native Probes und Docker-Wiederherstellung härten | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) sowie [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) steuern paralleles Festplatten- und MinIO-Wachstum über persistente Controller-Reservierungen; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) prüfen eingehängte Volumes bei Bedarf; native Docker-Probes (`probe-unverified`) und **Check space** / **Not ready** in Console verifizieren Health-Checks neuer Container; die lokale Docker-Wiederherstellung nach Exit-255 und [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) stellen Checkout-Gateways wieder her. |
| Cluster-Kapazitätsrichtlinie, Fleet-Platzierungssperren und Console-Workflow-Upgrades hinzufügen | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) und [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) berechnen Replikat-Budgets und pausieren Rolling Updates, bevor die Reservekapazität überschritten wird. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) verwalten Platzierungssperren für exakte Endpoints (`OmnitronFleet`: 9 Methoden). [Console](../omnitron/console.md) ergänzt einklappbare Dashboard-Gruppen unter **By project**, als Lesezeichen speicherbare `?tab=`-Links in Settings und Backups, einen gemeinsamen Metrik-Verlaufsleser, **Replica capacity**, **Remove registration**, bereichsbezogenes **Releases → Prune** mit Prüf-Digests sowie eine konversationsbezogene Isolierung von Studio-Entwürfen. |
| Unbeaufsichtigte Deployments, direkte Linux-Upgrades und SDK-Reattestierung vereinheitlichen | [`xec update deploy`](../community/contributing.md#managed-controller-updates) und `xec update host-auto` koordinieren direkte kalte A→C-Linux-Systemwechsel (einschließlich systemd 249 und `observe-prepare`/`observe`-Wiederherstellung über `service system-preview` und `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) und `sdk status --explain` bestätigen Preserve-Starts sowie Änderungen an `staticCheckoutFiles` anhand von APFS-UUID-Belegen. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) validiert vorbereitete lokale Release-Migrationen, und `--add-application` / `--return-expansion` ermöglichen umkehrbare Einzel-App-Erweiterungen. |
| Titan-Failover, Deadlines, Streams, Metriken, Storage und PM verschärfen | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) führt nun standardmäßig nur einen Versuch durch und erfordert `hints.idempotent: true` pro Aufruf für ein Failover; ergänzt `setBackendDraining`, `hints.signal` und `getBackendCallFailure`. HTTP-Transports erzwingen `min(requestTimeout, hints.timeout)`-Deadlines mit `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) ergänzt methodenbezogene ES256-Lesetokens, [`PreparedWork`](../titan/application/shutdown.md) steuert `activation: 'after-ready'`, und [`checkResponseCompatibility`](../titan/validation/contracts.md) prüft die Rollout-Reihenfolge. [`titan-metrics`](../titan/modules/metrics.mdx) ergänzt begrenztes `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, Vorpuffer-Label-Budgets und gehärtete `MetricsRpcService`-Berechtigungen; [`titan-storage`](../titan/modules/storage.md) korrigiert die Fehlerweiterleitung von `S3Adapter.exists()` und ergänzt `AbortSignal` sowie `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementiert `heartbeat.maxMissed` und die Übergabe unbestätigter Spawns; [`titan-notifications`](../titan/modules/notifications.mdx) ergänzt `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) schließt moduleigenes Standalone-Redis beim Destroy. |
| Netron-Subscriptions und Lese-Revisionen bestätigen sowie Prism/Lumen härten | [`netron-react`](../frontend/netron/react.md) ergänzt `QueryRead` (`lastReadRevision`, `isReadConfirmed`), passive deaktivierte `useQuery`-Observer ohne `queryFn` sowie bestätigte native WebSocket-`useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) ergänzt benanntes Backend-Draining, `HttpRefusalError`, positionelles `WebSocketPeer`-Framing und eine gehärtete Multi-Tab-Leader-Election (`pagehide`/`freeze`-Übergabe, Heartbeats, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) beschränkt Standard-HTTP-Retries auf sichere Methoden (`GET`/`HEAD`/`OPTIONS`) und weist unlesbare JSON-Antworten ab, re-exportiert `EmptyConfig`/`DashboardBlockLabels` aus `/blocks`, ergänzt `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsives `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` und `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) validiert Suchanker und weist auf fehlende Kapitelübersetzungen hin (`resolveSearchSelection`). |

## Neuerungen in 0.4.44 {#release-0-4-44}

- **0.4.44** führte begrenzte lokale Speicher-Batch-Reservierungen (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, Prism-HTTP-Retries ausschließlich für sichere Methoden, bestätigte native WebSocket-Subscriptions und `QueryRead`-Revisionen ein. **0.4.45** vervollständigte den direkten Linux-A→C-Deployment-Pfad, vorbereitete lokale Release-Migrationen (`infra migrate --release --ledger`), macOS-APFS-Volume-UUID-SDK-Belege, die **By project**-Gruppierung sowie die Diagnosen **Check space** / **Not ready** in Console und aktualisierte die Workspace-Pins auf pnpm `12.31.0`, Xec `^0.13.11` und Kysera `0.10.8`.

## Neuerungen in 0.4.43 {#release-0-4-43}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Docker-JSON-RPC-Health-Checks und Probe-Zugangsdaten härten | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ergänzt opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` und `probeNetrcAuth` (`'basic' \| 'digest'`), kombiniert mit [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) meldet `startedAt` und `healthCheck` (`{ completedAt, exitCode }`), gefiltert auf die aktuelle Container-Inkarnation. |
| Release-Gates begrenzen, SDK-Retention parallelisieren und Registry-Baselines nachverfolgen | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) legt Gate-spezifische Deadlines (`1..1440` Min., Standard `120` Min.) fest, die an Git gepinnt und vor jedem Gate erneut geprüft werden. Die SDK-Retention kopiert und hasht parallel mit einer Fortschrittsausgabe alle 2 Sekunden, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifiziert Ketten akzeptierter `local-sync`-Updates (`registrySdk`), und [Backend-Übergaben](../omnitron/backend-handoff.md#replace-the-backend) prüfen sowohl Kandidaten- als auch Rollback-Artefakte sowie Guardian-`prepareBinding`-Checkpoints. |
| Lumen-MCP-Tools zusammensetzen und veraltetes Highlighting bzw. Scans abbrechen | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) bindet die Tools und Ressourcen von Lumen mit einem Limit von 128 Elementen pro Tool und atomarem Konflikt-Rollback an einen anwendungseigenen `McpServer` an. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akzeptiert `{ signal }`, `CodeBlock` bricht überholtes Highlighting ab und klappt ungestylte Enden ein, `DocumentCode` aktualisiert inkrementell, und [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) bricht abgebrochene SQL-Scans an Seitengrenzen ab. |
| Garantien für Titan-Cache, Health, Datenbank, Scheduler und Events verschärfen | [`HealthService`](../titan/modules/health.mdx#ttl-caching) führt parallele zwischengespeicherte Checks pro Generation zusammen und isoliert verwaiste DB-/Redis-Treiber-Probes. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) grenzt verschachtelte/fremde Transaktionen ab und beschränkt PostgreSQL-Finalisierungs-Retries auf direkte `40001`/`40P01`-Fehler. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ergänzt `context.preventRetry()`, `observerTimeout` und `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ergänzt `getL2TagStats()`, reine L1-Überlaufschreibvorgänge ab 50.000 Tag-Paaren, `IL2CacheAdapter.expiresAt`, serialisiertes Write-Back mit absoluten Deadlines und Decorator-Fencing. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) erstellt Snapshots bestätigter Listener nach `before`-Interceptoren und prüft übereinstimmende `@omnitron-dev/eventemitter`-Versionen. |
| Sensible Browser-Lesevorgänge isolieren und Netron-Transports härten | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (sowie `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) löscht private Daten synchron bei `pagehide`, ausgeblendetem Tab oder optionalem Fenster-Blur und bleibt aus der SSR-Dehydration ausgeschlossen. Der standardmäßige [`RetryManager`](../frontend/netron/errors.md#retry-classification) erfordert nun `idempotent: true` für HTTP `429`, HTTP-Auth-Retries erfordern `preRpc401` oder `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) erzwingen `Retry-After`-Untergrenzen, und [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) laden per Lazy Loading ausschließlich den konfigurierten Transport. |
| Prism-Routen-Bundles verschlanken und Barrierefreiheit verbessern | Prism ergänzt neun gezielte Subpfade, darunter fest auf LTR eingestelltes [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), serverneutrales [`/update-monitor`](../frontend/prism/components.md#update-notices) und [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) sowie [`/components/emoji`](../frontend/prism/components.md#content); ergänzt [`ComparisonScale`](../frontend/prism/components.md#table) und [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); und lädt MapLibre-, PMTiles- sowie `DateRangePicker`-Felder bei Bedarf per Lazy Loading. |

## Neuerungen in 0.4.42 {#release-0-4-42}

- Lumen wendet serverseitig gerenderte Styles an, bevor gemeinsam genutzte Komponenten ihre Caches initialisieren. Interaktive Beispiele werden weiterhin bei Bedarf geladen.
- Netron React und Prism können parallele Lesevorgänge innerhalb eines expliziten Zugriffs-Scopes teilen. Titan meldet Zulassungszähler und beobachtet Retry-Fenster.
- Administratoren können Metriken und Betriebslogs getrennt über die CLI oder in Console zurücksetzen. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Prüfen Sie eine lokale Gateway-Änderung nach einem Kaltstart, ohne Anwendungen zu starten. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Neuerungen in 0.4.41 {#release-0-4-41}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Eine additive PostgreSQL-Migration mit einem unabhängigen Daten-Owner durchspielen | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) und `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) prüfen aktive, Kandidaten- und kompatible Rückkehr-Releases gegen einen dedizierten PostgreSQL-Daten-Owner (`OmnitronPreservedDataOwner`) mit Writer-Fencing, monatlichen Partitionsprüfungen und dauerhaften Recovery-Belegen. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) bereitet eine Handler-Rückkehr mit demselben SDK vor, und `reviewRegistryCliRelease` prüft historische Registry-Migrationsprogramme. |
| Online-PostgreSQL-Aufgaben zwischen festgeschriebenen Migrationen ausführen | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ergänzt die Callbacks `afterMigration` und `afterMigrationPrefix`, die sich einen Session-Advisory-Lock, einen ausgeliehenen `MigrationSqlClient`, eine ausgeliehene Kysely-Instanz `db` sowie `advisoryLockKey` teilen; `HardenedMigrationRunner.upTo(target)` wendet ein inklusives Präfix an. |
| Gemeinsam an Live-Dokumenten und strukturierten Review-Workflows arbeiten | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) erweitert `LumenService` auf 38 RPC-Methoden über 14 Migrationen (`lumen_001`–`lumen_014`): Bereichsbearbeitungen mit fortsetzbaren Cursorn, Revisionsverlauf und Wiederherstellung, verankerte Diskussionen und Erwähnungen, Vorschläge, bedingte Review-Routen/-Stufen/-Quoren/-Erinnerungen/-Eskalationen/-Neugewichtungen, Review-Übersichts-/Analytics-Streams, Lesebestätigungen für den persönlichen Posteingang sowie instanzübergreifende Redis-Auswahlsynchronisierung (`createRedisLiveEditBus`). [Prism-Research-Workspaces](../frontend/prism/research.md) ergänzen `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visuelle TipTap-Gleichungen/-Tabellen sowie `useKnowledgeNavigation`. |
| DOM-Auswahlen auf Markdown-Quelltext abbilden und Alternativen mathematischer Beweise nachverfolgen | `@omnitron-dev/lumen-ast` ergänzt `projectTextRange` für eine exakte UTF-16-Projektion von Quelltext auf Text ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), und `@omnitron-dev/lumen` ergänzt mathematische Publikationen in `CorpusGraph` sowie die Neuberechnung der Unterstützung für Mehrfachbeweise ([Lumen-Übersicht](../lumen/overview.md#mathematical-publications)). |
| Veralteten Cache bei Entzug des Zugriffs leeren | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) leert sowohl reguläre als auch Infinite-Query-Einträge sowie `keepPreviousData` bei endgültigen 401/403-Antworten und bricht ausstehende Lesevorgänge bei `setError` ab; `@omnitron-dev/netron-browser/middleware` (und `@omnitron-dev/prism/netron`) exportieren `errorStatus` neben `isAuthError`. |
| Alerts, Flows, Container, Traces und Dashboards in [Console](../omnitron/console.md) sichten | Vereinheitlichter Posteingang für Alert- und Flow-Benachrichtigungen (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` und `ReviewDialog`), optimistische Revisionsprüfungen für Alert-Regeln (`expectedRevision`), `expectedContainerId`-Bindung für Container-Aktionen, Logs-zu-Traces-Navigation, Projekt- und Pipeline-Suche, Ablauf veralteter Readiness-Zustände sowie Tastaturbearbeitung von Dashboards. |

## Neuerungen in 0.4.40 {#release-0-4-40}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Backups und Workspace-Umfang in [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Bereiche. Die neue Seite **Backups** (`/backups`) zeigt Abdeckung, durchsuchbare Archivdatensätze und Ausführungsbelege. Das Bearbeiten des SSH-Ziels eines Nodes löscht frühere Zugangsdaten und erfordert eine explizite Auswahl. |
| Ein lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine Änderung an `lua/*.lua` zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert neue OpenResty-Worker, während der Container erhalten bleibt. |
| Einen abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als das registrierte Dienstkonto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen Wiederholungsversuch ausschließlich für statische Dateien. |
| Eine unterbrochene Backend-Übergabe fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspiziert eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen prüfen auf entladene Supervision und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Graceful Shutdown in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Ein direkter Aufruf von `app.stop({ timeout })` teilt sich eine einzige monotone Frist über Drain, Hooks, Shutdown-Aufgaben, Disposal, Netron-Stopp und Cleanup-Handler hinweg. |
| Fokus und Scrollen in der UI vorhersagbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt seinen Drawer und gibt Focus-Trap sowie Scroll-Sperre frei, sobald das Desktop-Layout übernimmt. Der [Knowledge Graph](../frontend/prism/components.md#knowledgegraph) beschriftet seinen erweiterten Dialog anhand seines Titels und setzt den Fokus auf „Expand“ zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen von Panels während Pointer-Presses. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) committen | Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Auswirkungen ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) unterscheiden zwischen einem neuen Build und einem fehlgeschlagenen Laden von Ressourcen. [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen an und behält Editoren dabei geöffnet. |
| Einen Neustart diagnostizieren | Nutzen Sie die [Start-Generation](../omnitron/console.md#which-launch) beim Auslesen der Readiness. Der Log-Verlauf kann Neustarts überspannen. Eine Zugriffsverweigerung leert betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine mit Fingerprint versehene Schriftart vorab laden und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite in der Seitenleiste noch vor der Aktivierung. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quell-Revisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt an Ort und Stelle. |
| Frühere Infrastruktur-Nachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können einen vollständigen historischen Beleg mithilfe derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Arbeitsstationen und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für die Veröffentlichung ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) ermöglicht es dem Producer, auf unmittelbare Listener zu warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen dennoch Duplikate verarbeiten können. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann ein bestehendes OpenResty-Lua-Modul auf kompatiblen Hosts im Staging bereitstellen. Die Prüfung umfasst die laufenden Worker, beide Dateibäume und das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft frische HTTP-Probe-Ergebnisse. Das mehrmalige Auftreten desselben zwischengespeicherten Fehlers autorisiert kein Rollback. |
| Veröffentlichung wiederherstellen | Wenn nur das GitHub-Release fehlt, [prüfen Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat den Erhalt der Infrastruktur zum Standard für Xec-Stack-Updates
  gemacht. Bestehende direkte Gateways können neue statische Assets vor dem
  Umschalten im Staging bereitstellen. Prüfen Sie zuerst die
  [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** haben einen geprüften Registry-SDK-Übergang sowie die
  Vorbereitung eines Rollback-Snapshots bei laufenden Anwendungen hinzugefügt.
- **0.4.32** hat das tastaturzugängliche Kopieren von Quelltext in Lumen
  hinzugefügt. Netron React hat das Entfernen von Queries und das Leeren des
  Caches für gemountete Views ergänzt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installations-Owner kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann anschließend das Passwort des Owners ersetzen und frühere Sitzungen widerrufen. [Owner-Wiederherstellung](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive erfordern, die mit der Anwendung committet wurden. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und prüfen Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien behalten Keys bei, die Unicode, Leerzeichen und literale Prozent-Escapes enthalten. [Speicheroperationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis und die geprüften Dateien des empfangenden Nodes für einen erneuten Versuch nutzen. Ein Teilstart meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen behält Tabellenköpfe und Spaltenausrichtung über HTML, Markdown und PDF hinweg bei. Codekommentare bleiben in beiden Themes lesbar. Breadcrumbs folgen ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Zustand von Kindkomponenten bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert Standard-Speichersitzungen pro Client und respektiert expliziten Browser-Speicher in seinem React-Client und Authentication-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Prozessübergreifende Abonnements behalten vollständige Channel-Muster bei. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie möchten… | Starten Sie hier |
| --- | --- |
| Mit mehreren Agents in einem Projekt arbeiten | Erstellen Sie einen Room, wählen Sie einen Lead aus und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Ablauf automatisieren | Zeichnen Sie einen Flow, sehen Sie sich ein Beispiel-Event in der Vorschau an und prüfen Sie die nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung empfangen. [Event-Flows](../omnitron/flows.md) |
| Herausfinden, warum ein Node einen Storage-Alert ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Nodes in Console. [Host-Storage-Zustand](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentations-Website erstellen | Lumen gibt während des parallelen Renderings zwischen Seiten die Kontrolle ab und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Einen großen Korpus rendern](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md).

## Eine Installation ihrem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder ersetzen Sie es durch das Paket, das Ihre Anwendung verwendet.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Bei Änderungen, die als **main** beschrieben sind, prüfen Sie den genannten Commit, bevor Sie darauf aufbauen. **Design proposal** kennzeichnet eine Spezifikation mit noch ausstehender Implementierung.

### Wie Paketversionen aufeinander abgestimmt sind {#per-package-versioning}

Der Xec-Release-Workflow überführt die verfassten **Unreleased**-Hinweise bei der Vorbereitung eines Releases in den versionierten Abschnitt. Das Repository verwendet eine einheitliche Release-Version für den veröffentlichten Paketsatz. Unabhängige Projekte wie Xec und Kysera haben ihre eigenen Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor 1.0 {#pre-10-exception}

Ein Minor-Release vor Version 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig voneinander deployte Services aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, pinnen Sie Ihren Dependency-Graphen und testen Sie die Pfade, die Ihr Projekt nutzt. Ein Runtime-Update erfordert außerdem einen kompatiblen Anwendungs-Build sowie einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes identifizieren {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, öffentlichen Deklarationen und Migrationshinweise für die Pfade, die Ihre Anwendung nutzt. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und weisen vorgeschlagene Designs aus.

### Support prüfen {#support-windows}

Informationen zu den Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die unterstützten Release-Linien für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Nutzen Sie das Git-Tag, um ein Release zeitlich einzuordnen. Die [Package Registry](../getting-started/package-registry.md) protokolliert den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleichen von Releases die exakte Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Verwandte Referenzen {#see-also}

Suchen Sie ein Paket anhand seiner Rolle im [Paketindex](../reference/packages.md) oder prüfen Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
