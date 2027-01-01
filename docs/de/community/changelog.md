---
sidebar_position: 3
id: "de/community/changelog"
slug: "/de/docs/community/changelog"
title: "Versionshinweise"
description: "Was in Omnitron veröffentlicht wurde, wo der zugehörige Quellcode zu finden ist und wie Sie ein Upgrade planen."
locale: "de"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Versionshinweise {#release-notes}

Der [API-Index](../reference/api-index.mdx) deckt die 35 Pakete in
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45) ab.
Diese Seite hebt Änderungen hervor, die Einrichtung, Anwendungscode und Betrieb betreffen.
Alle Releases finden Sie im [vollständigen Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Was in 0.4.45 veröffentlicht wurde {#where-to-find-release-notes}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Lokale Storage-Admission, native Probes und Docker-Wiederherstellung härten | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) und [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) steuern gleichzeitiges Festplatten- und MinIO-Wachstum über persistente Controller-Reservierungen; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) prüfen eingehängte Volumes bei Bedarf; native Docker-Probes (`probe-unverified`) sowie **Check space** / **Not ready** in Console verifizieren neue Container-Health-Checks; die lokale Docker-Exit-255-Wiederherstellung und [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) stellen Checkout-Gateways wieder her. |
| Cluster-Kapazitätsrichtlinie, Fleet-Placement-Holds und Console-Workflow-Upgrades hinzufügen | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) und [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) berechnen Replica-Budgets und pausieren Rolling Updates, bevor die Reservekapazität überschritten wird. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) verwalten Placement-Holds für exakte Endpunkte (`OmnitronFleet`: 9 Methoden). [Console](../omnitron/console.md) ergänzt einklappbare **By project**-Dashboard-Gruppen, als Lesezeichen speicherbare `?tab=`-Links in Settings und Backups, einen gemeinsamen Metrikverlaufs-Reader, **Replica capacity**, **Remove registration**, bereichsbezogenes **Releases → Prune** mit Review-Digests sowie eine Studio-Entwurfsisolation pro Konversation. |
| Unbeaufsichtigte Deployments, direkte Linux-Upgrades und SDK-Reattestierung vereinheitlichen | [`xec update deploy`](../community/contributing.md#managed-controller-updates) und `xec update host-auto` koordinieren direkte kalte A→C-Linux-Systemersetzungen (einschließlich systemd 249 sowie `observe-prepare`/`observe`-Wiederherstellung über `service system-preview` und `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) und `sdk status --explain` bestätigen Preserve-Starts und `staticCheckoutFiles`-Änderungen auf APFS-UUID-Belegen. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) validiert vorbereitete lokale Release-Migrationen, und `--add-application` / `--return-expansion` ermöglichen reversible Einzel-App-Erweiterungen. |
| Titan-Failover, Deadlines, Streams, Metriken, Storage und PM verschärfen | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) führt standardmäßig nur noch einen Versuch aus und erfordert für ein Failover `hints.idempotent: true` pro Aufruf; ergänzt `setBackendDraining`, `hints.signal` und `getBackendCallFailure`. HTTP-Transports erzwingen `min(requestTimeout, hints.timeout)`-Deadlines mit `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) ergänzt methodenbezogene ES256-Lesetokens, [`PreparedWork`](../titan/application/shutdown.md) steuert `activation: 'after-ready'` und [`checkResponseCompatibility`](../titan/validation/contracts.md) prüft die Rollout-Reihenfolge. [`titan-metrics`](../titan/modules/metrics.mdx) ergänzt ein begrenztes `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, Label-Budgets vor dem Puffer sowie gehärtete `MetricsRpcService`-Berechtigungen; [`titan-storage`](../titan/modules/storage.md) behebt die Fehlerweiterleitung von `S3Adapter.exists()` und ergänzt `AbortSignal` sowie `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implementiert `heartbeat.maxMissed` und das Handoff unbestätigter Spawns; [`titan-notifications`](../titan/modules/notifications.mdx) ergänzt `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) schließt moduleigenes Standalone-Redis bei Destroy. |
| Netron-Subscriptions und Lese-Revisionen bestätigen sowie Prism/Lumen härten | [`netron-react`](../frontend/netron/react.md) ergänzt `QueryRead` (`lastReadRevision`, `isReadConfirmed`), passive deaktivierte `useQuery`-Observer ohne `queryFn` sowie bestätigte native WebSocket-`useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) ergänzt das Draining benannter Backends, `HttpRefusalError`, positionelles `WebSocketPeer`-Framing und eine gehärtete Multi-Tab-Leader-Election (`pagehide`/`freeze`-Handoff, Heartbeats, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) beschränkt Standard-HTTP-Retries auf sichere Methoden (`GET`/`HEAD`/`OPTIONS`) und weist unlesbare JSON-Antworten zurück, re-exportiert `EmptyConfig`/`DashboardBlockLabels` aus `/blocks` und ergänzt `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsives `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` sowie `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) validiert Suchanker und macht fehlende Kapitelübersetzungen sichtbar (`resolveSearchSelection`). |

## Was in 0.4.44 veröffentlicht wurde {#release-0-4-44}

- **0.4.44** führte begrenzte lokale Storage-Batch-Reservierungen (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, Prism-HTTP-Retries nur für sichere Methoden, bestätigte native WebSocket-Subscriptions und `QueryRead`-Revisionen ein. **0.4.45** vervollständigte den direkten Linux-A→C-Deployment-Pfad, vorbereitete lokale Release-Migrationen (`infra migrate --release --ledger`), macOS-APFS-Volume-UUID-SDK-Belege, die **By project**-Gruppierung sowie **Check space**- / **Not ready**-Diagnosen in Console und aktualisierte Workspace-Pins auf pnpm `12.31.0`, Xec `^0.13.11` und Kysera `0.10.8`.

## Was in 0.4.43 veröffentlicht wurde {#release-0-4-43}

| Bereich | Was zu prüfen ist |
| --- | --- |
| Docker-JSON-RPC-Health-Checks und Probe-Zugangsdaten härten | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) ergänzt opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` und `probeNetrcAuth` (`'basic' \| 'digest'`), kombiniert mit [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) meldet `startedAt` und `healthCheck` (`{ completedAt, exitCode }`), gefiltert auf die aktuelle Container-Inkarnation. |
| Release-Gates begrenzen, SDK-Retention parallelisieren und Registry-Baselines nachverfolgen | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) setzt Deadlines pro Gate (`1..1440` Min., Standard `120` Min.), die an Git gepinnt und vor jedem Gate erneut geprüft werden. Die SDK-Retention kopiert und hasht parallel mit 2-Sekunden-Fortschrittsausgabe, [`sdk status --stack`](../omnitron/cli.md#development-sdk) prüft Ketten akzeptierter `local-sync`-Updates (`registrySdk`), und [Backend-Handoffs](../omnitron/backend-handoff.md#replace-the-backend) verifizieren sowohl Kandidaten- als auch Rollback-Artefakte sowie `prepareBinding`-Checkpoints des Guardians. |
| Lumen-MCP-Tools komponieren und veraltetes Highlighting bzw. Scans abbrechen | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) bindet Lumens Tools und Ressourcen an einen anwendungseigenen `McpServer` mit einem Limit von 128 Elementen pro Tool und atomarem Konflikt-Rollback. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) akzeptiert `{ signal }`, `CodeBlock` bricht überholte Highlights ab und klappt unformatierte Endabschnitte ein, `DocumentCode` aktualisiert inkrementell, und [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) bricht stornierte SQL-Scans an Seitengrenzen ab. |
| Titan-Garantien für Cache, Health, Datenbank, Scheduler und Events verschärfen | [`HealthService`](../titan/modules/health.mdx#ttl-caching) führt gleichzeitige zwischengespeicherte Prüfungen pro Generation zusammen und kapselt verwaiste DB-/Redis-Treiber-Probes. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) grenzt verschachtelte/fremde Transaktionen ab und beschränkt PostgreSQL-Finalisierungs-Retries auf direkte `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) ergänzt `context.preventRetry()`, `observerTimeout` und `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) ergänzt `getL2TagStats()`, reine L1-Überlaufschreibvorgänge ab 50.000 Tag-Paaren, `IL2CacheAdapter.expiresAt`, serialisiertes Write-Back mit absoluten Deadlines sowie Decorator-Fencing. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) erstellt Snapshots bestätigter Listener nach `before`-Interceptoren und prüft auf übereinstimmende `@omnitron-dev/eventemitter`-Versionen. |
| Sensible Browser-Lesevorgänge isolieren und Netron-Transports härten | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (sowie `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) löscht private Daten synchron bei `pagehide`, ausgeblendetem Tab oder optionalem Window-Blur und bleibt von der SSR-Dehydration ausgeschlossen. Der Standard-[`RetryManager`](../frontend/netron/errors.md#retry-classification) erfordert nun `idempotent: true` für HTTP `429`, HTTP-Auth-Retries erfordern `preRpc401` oder `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) erzwingen `Retry-After`-Untergrenzen und [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) laden per Lazy-Loading nur den konfigurierten Transport. |
| Prism-Route-Bundles verschlanken und Barrierefreiheit verbessern | Prism ergänzt neun gezielte Subpaths, darunter festes LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), serverneutrales [`/update-monitor`](../frontend/prism/components.md#update-notices) und [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) sowie [`/components/emoji`](../frontend/prism/components.md#content); ergänzt [`ComparisonScale`](../frontend/prism/components.md#table) und [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); und lädt MapLibre-, PMTiles- sowie `DateRangePicker`-Felder bei Bedarf per Lazy-Loading. |

## Was in 0.4.42 veröffentlicht wurde {#release-0-4-42}

- Lumen wendet serverseitig gerenderte Stile an, bevor gemeinsame Komponenten ihre Caches initialisieren. Interaktive Beispiele werden weiterhin bei Bedarf geladen.
- Netron React und Prism können gleichzeitige Lesevorgänge innerhalb eines expliziten Zugriffs-Scopes teilen. Titan meldet Admission-Zähler und beobachtet Retry-Fenster.
- Administratoren können Metriken und Betriebsprotokolle in der CLI oder in Console getrennt zurücksetzen. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Prüfen Sie eine lokale Gateway-Änderung nach einem Kaltstart, ohne Anwendungen zu starten. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Neuerungen in 0.4.41 {#release-0-4-41}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Eine additive PostgreSQL-Migration mit einem unabhängigen Data Owner proben | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) und `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verifizieren bestehende, Kandidaten- und kompatible Rückkehr-Releases gegen einen dedizierten PostgreSQL-Data-Owner (`OmnitronPreservedDataOwner`) mit Writer-Fencing, monatlichen Partitionsprüfungen und dauerhaften Recovery-Quittungen. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) stellt die Rückkehr eines Handlers mit demselben SDK bereit (Staging), und `reviewRegistryCliRelease` verifiziert historische Registry-Migrationsprogramme. |
| Online-PostgreSQL-Aufgaben zwischen festgeschriebenen Migrationen ausführen | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) ergänzt die Callbacks `afterMigration` und `afterMigrationPrefix`, die sich einen gemeinsamen Session-Advisory-Lock, den ausgeliehenen `MigrationSqlClient`, die ausgeliehene Kysely-Instanz `db` und `advisoryLockKey` teilen; `HardenedMigrationRunner.upTo(target)` wendet ein inklusives Präfix an. |
| Gemeinsam an Live-Dokumenten und strukturierten Review-Workflows arbeiten | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) erweitert `LumenService` über 14 Migrationen (`lumen_001`–`lumen_014`) auf 38 RPC-Methoden: Bereichsbearbeitungen mit fortsetzbaren Cursorn, Revisionsverlauf und Wiederherstellung, verankerte Diskussionen und Erwähnungen, Vorschläge, bedingte Review-Routen/-Phasen/-Quoren/-Erinnerungen/-Eskalationen/-Neugewichtungen, Review-Übersichts- und Analytics-Streams, Lesebestätigungen für den persönlichen Posteingang sowie instanzübergreifende Redis-Auswahlsynchronisierung (`createRedisLiveEditBus`). [Prism-Research-Workspaces](../frontend/prism/research.md) ergänzen `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visuelle TipTap-Gleichungen/-Tabellen und `useKnowledgeNavigation`. |
| DOM-Auswahlen auf Markdown-Quelltext abbilden und mathematische Beweisalternativen nachverfolgen | `@omnitron-dev/lumen-ast` ergänzt `projectTextRange` für eine exakte UTF-16-Quelle-zu-Text-Projektion ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), und `@omnitron-dev/lumen` ergänzt mathematische Publikationen in `CorpusGraph` sowie die Neuberechnung der Unterstützung mehrerer Beweise ([Lumen-Übersicht](../lumen/overview.md#mathematical-publications)). |
| Veralteten Cache bei Zugriffsverweigerung bereinigen | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) löscht bei endgültigen 401/403-Antworten sowohl reguläre als auch Infinite-Query-Einträge sowie `keepPreviousData` und bricht ausstehende Lesevorgänge bei `setError` ab; `@omnitron-dev/netron-browser/middleware` (und `@omnitron-dev/prism/netron`) exportieren `errorStatus` neben `isAuthError`. |
| Alerts, Flows, Container, Traces und Dashboards in der [Console](../omnitron/console.md) sichten | Einheitlicher Posteingang für Alert- und Flow-Benachrichtigungen (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` und `ReviewDialog`), optimistische Revisionsprüfungen für Alert-Regeln (`expectedRevision`), `expectedContainerId`-Bindung für Container-Aktionen, Navigation von Logs zu Traces, Projekt- und Pipeline-Suche, Ablauf veralteter Readiness-Zustände sowie Dashboard-Bearbeitung per Tastatur. |

## Neuerungen in 0.4.40 {#release-0-4-40}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Backups und Workspace-Bereich in der [Console](../omnitron/console.md#backups) prüfen | Seitenleiste und Befehlspalette gruppieren Controller- und Projektaufgaben in fünf Bereiche. Die neue Seite **Backups** (`/backups`) zeigt die Abdeckung, durchsuchbare Archiveinträge und Vorgangsquittungen. Beim Bearbeiten des SSH-Ziels eines Nodes werden frühere Anmeldedaten gelöscht und eine explizite Auswahl wird erforderlich. |
| Ein lokales Gateway-Lua-Modul neu laden | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) prüft eine Änderung an `lua/*.lua` zwischen zwei Git-Commits gegen die live gemounteten Dateien und verifiziert die neuen OpenResty-Worker, während der Container erhalten bleibt. |
| Einen abgelehnten direkten Gateway-Upload wiederherstellen | Der Empfänger schreibt eingehende Archive als das registrierte Servicekonto (`0600`) und validiert die Dateiidentität vor der Veröffentlichung. Das [Gateway-Staging](../omnitron/releases.md#prepare-gateway) unterstützt nach einer Ablehnung einen geprüften einzelnen, rein statischen Wiederholungsversuch. |
| Ein unterbrochenes Backend-Handoff fortsetzen | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspiziert eine unterbrochene Aktivierung schreibgeschützt. Verwaltete macOS-Benutzerinstallationen verifizieren eine entladene Supervision und unterstützen [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement), nachdem eine wiederhergestellte Quelle beendet wurde. |
| Kontrolliertes Herunterfahren in [Titan](../titan/application/shutdown.md#appstop-options) zeitlich begrenzen | Ein direkter Aufruf von `app.stop({ timeout })` teilt sich eine einzige monotone Frist über Drain, Hooks, Shutdown-Tasks, Disposal, Netron-Stop und Cleanup-Handler hinweg. |
| Fokus und Scrollen in der UI vorhersehbar halten | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) schließt seinen Drawer und hebt Fokusfalle sowie Scroll-Sperre auf, sobald die Desktop-Ansicht übernimmt. [Knowledge-Graph](../frontend/prism/components.md#knowledgegraph) beschriftet seinen erweiterten Dialog anhand seines Titels und gibt den Fokus an „Erweitern“ zurück. [Lumen-Tabs](../lumen/architecture.md#static-html-and-selective-react-activation) halten fokussierte Panels während der Hydration aktiv und verzögern das Einklappen von Panels während eines Zeigerdrucks. |

## Neuerungen in 0.4.39 {#release-0-4-39}

| Aufgabe | Was Sie prüfen sollten |
| --- | --- |
| Einen [Titan-Event-Batch](../titan/modules/events.mdx#transactions) festschreiben | Das Commit wartet nun auf jede Bestätigung und bricht bei einem Fehler ab. Verwenden Sie jeden Batch nur einmal und gleichen Sie frühere Effekte ab. |
| Ungespeicherte Arbeit geöffnet halten | [Prism-Update-Hinweise](../frontend/prism/components.md#update-notices) trennen einen neuen Build von einem fehlgeschlagenen Ressourcen-Ladevorgang. Die [Console](../omnitron/console.md#publishing-console-updates) bietet ein Neuladen an und behält dabei geöffnete Editoren bei. |
| Einen Neustart diagnostizieren | Nutzen Sie beim Auslesen der Readiness die [Start-Generation](../omnitron/console.md#which-launch). Der Log-Verlauf kann Neustarts überspannen. Eine Zugriffsverweigerung löscht betroffene Snapshots. |
| First Paint verbessern | [Lumen-Layouts](../lumen/this-site.md#client-asset-url) können eine Schriftart mit Fingerprint vorladen und identische CSS-URLs gemeinsam nutzen. Prism positioniert die aktive Seite bereits vor der Aktivierung in der Seitenleiste. |
| Einen neueren Branch prüfen | [Fixieren Sie beide Quellrevisionen](../omnitron/releases.md#published-source) für ein einzelnes Update. Der registrierte Checkout bleibt dabei unverändert erhalten. |
| Frühere Infrastrukturnachweise verifizieren | [Mount-Prüfungen](../omnitron/backend-handoff.md#historical-mounts) können eine vollständige historische Quittung anhand derselben Docker-Beobachtung validieren. Die native Auslieferung budgetiert sowohl die Archivvalidierung als auch die Extraktion. |

## Neuerungen in 0.4.38 {#release-0-4-38}

| Aufgabe | Änderung |
| --- | --- |
| Pakete installieren | Arbeitsstationen und CI können [Pakete ohne Anmeldung herunterladen](../getting-started/package-registry.md). Für die Veröffentlichung ist weiterhin der verwaltete Publisher erforderlich. |
| Lokale Event-Zustellung bestätigen | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) lässt den Producer auf unmittelbare Listener warten, bevor ein Outbox-Eintrag als zugestellt markiert wird. Consumer müssen weiterhin Duplikate verarbeiten können. |
| Ein Gateway aktualisieren | Eine geprüfte [Gateway-Änderung](../omnitron/releases.md#prepare-gateway) kann auf kompatiblen Hosts ein bestehendes OpenResty-Lua-Modul bereitstellen (Staging). Die Prüfung umfasst die laufenden Worker, beide Verzeichnisbäume sowie das Rückkehr-Release. |
| Einen fehlgeschlagenen Start bewerten | Der beibehaltene Deployment-Pfad prüft aktuelle HTTP-Probe-Ergebnisse. Das mehrfache Auftreten desselben zwischengespeicherten Fehlers kann keinen Rollback autorisieren. |
| Veröffentlichung wiederherstellen | Wenn lediglich das GitHub-Release fehlt, [verifizieren Sie den ursprünglichen Release-Workspace](./contributing.md#browser-approval-for-a-package-batch), bevor Sie ihn reparieren. |

## Aktuelle Änderungen nach Aufgabe {#recent-changes}

- **0.4.37** hat die Beibehaltung der Infrastruktur zum Standard für Xec-Stack-Updates gemacht. Bestehende direkte Gateways können neue statische Assets vor dem Umschalten bereitstellen (Staging). Prüfen Sie zuerst die [Release-Zulassung](../omnitron/releases.md).
- **0.4.35–0.4.36** hat einen geprüften Registry-SDK-Übergang sowie die Vorbereitung eines Rollback-Snapshots hinzugefügt, während Anwendungen weiterlaufen.
- **0.4.32** hat das per Tastatur bedienbare Kopieren von Quelltexten in Lumen hinzugefügt. Netron React hat das Entfernen von Queries und das Leeren des Caches für eingebundene Ansichten ergänzt.

## Neuerungen in 0.4.17 {#release-0-4-17}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Zugriffswiederherstellung | Ein Installationsinhaber kann einen Passkey registrieren und Einmalcodes offline aufbewahren. Eine gekoppelte Anwendung kann anschließend das Passwort des Inhabers ersetzen und frühere Sitzungen widerrufen. [Owner-Recovery](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Projekt-SDK | Ein Release kann SDK-Archive voraussetzen, die zusammen mit der Anwendung committet wurden. Stellen Sie diese Distribution nach der lokalen Entwicklung mit `omnitron sdk vendored` wieder her und verifizieren Sie die installierten Dateien mit `omnitron sdk status`. [SDK-Auswahl](../omnitron/releases.md) |
| Objektspeicher | S3-Kopien bewahren Schlüssel mit Unicode-Zeichen, Leerzeichen und literalen Prozent-Escapes. [Storage-Operationen](../titan/modules/storage.md#operations) |

## Neuerungen in 0.4.16 {#release-0-4-16}

| Bereich | Was sich für Sie ändert |
| --- | --- |
| Remote-Deployments | Wenn eine Verbindung abbricht, kann der Controller das Startergebnis des empfangenden Nodes und die geprüften Dateien für einen erneuten Versuch nutzen. Ein teilweiser Start meldet die bereits online befindlichen Anwendungen. [Deployment-Wiederherstellung](../omnitron/releases.md) |
| Dokumentation | Lumen bewahrt Tabellenkopfzeilen und Spaltenausrichtung über HTML, Markdown und PDF hinweg. Code-Kommentare bleiben in beiden Themes gut lesbar. Breadcrumbs folgen bereits ab der ersten gerenderten Seite dem aktiven Theme. [Lumen](../lumen/architecture.md) |
| React-Anwendungen | Prism behält den Zustand von Kindkomponenten bei, wenn eine Provider-Liste neu aufgebaut wird. Netron isoliert standardmäßige Memory-Sitzungen pro Client und berücksichtigt expliziten Browser-Speicher in seinem React-Client und Authentifizierungs-Provider. [Netron für React](../frontend/netron/multi-backend.md) |
| Benachrichtigungen | Das Schließen von Rotif während des Starts gibt wartende Publisher frei. Multiprozess-Abonnements bewahren vollständige Channel-Muster. [Titan-Benachrichtigungen](../titan/modules/notifications.mdx) |

## Neuerungen in 0.4.15 {#release-0-4-15}

| Wenn Sie… | Starten Sie hier |
| --- | --- |
| Mit mehreren Agents in einem Projekt arbeiten möchten | Erstellen Sie einen Raum, wählen Sie einen Lead aus und verbinden Sie lokale Adapter. Mitglieder können Notizen teilen und Aufgaben übernehmen. [Agent Studio](../omnitron/studio.md#team-room) |
| Einen Vorgang automatisieren möchten | Zeichnen Sie einen Flow, zeigen Sie eine Vorschau eines Beispiel-Events an und prüfen Sie die nächste Revision vor der Aktivierung. Ein anderer registrierter Controller kann einen inaktiven Entwurf zur eigenen Prüfung empfangen. [Event-Flows](../omnitron/flows.md) |
| Herausfinden möchten, warum ein Node einen Storage-Alert ausgelöst hat | Untersuchen Sie die RAID- und NVMe-Beobachtungen des meldenden Linux-Nodes in der Console. [Host-Storage-Zustand](../omnitron/diagnostics.md#host-storage-health) |
| Eine Dokumentations-Website erstellen möchten | Lumen gibt während des parallelen Renderings zwischen Seiten die Kontrolle ab und kann eine veröffentlichte Generation ausliefern, ohne seinen Renderer zu laden. [Rendern eines großen Korpus](../lumen/architecture.md#rendering-a-large-corpus) |

Das Release umfasst außerdem Controller-Updates, Release-Aufbewahrung, Netron React und Prism. Die vollständige Liste sowie frühere Releases finden Sie im [Repository-Changelog](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Eine Installation ihrem Quellcode zuordnen {#versioning-policy}

1. Prüfen Sie das installierte Paket mit `npm ls @omnitron-dev/titan`, oder ersetzen Sie es durch das Paket, das Ihre Anwendung verwendet.
2. Öffnen Sie das passende Git-Tag. Dessen Manifeste deklarieren die unterstützten Runtimes und Peer-Dependency-Bereiche.
3. Bei Änderungen, die als **main** beschrieben sind, prüfen Sie den genannten Commit, bevor Sie sich darauf verlassen. **Design-Vorschlag** kennzeichnet eine Spezifikation, deren Umsetzung noch aussteht.

### Wie Paketversionen aufeinander abgestimmt sind {#per-package-versioning}

Der Xec-Release-Workflow übernimmt bei der Vorbereitung eines Releases die verfassten **Unreleased**-Hinweise in den versionierten Abschnitt. Das Repository verwendet eine einheitliche Release-Version für alle veröffentlichten Pakete. Eigenständige Projekte wie Xec und Kysera besitzen ihre eigenen Release-Historien. [Release-Prozess](./contributing.md#release-process)

### Kompatibilität vor Version 1.0 {#pre-10-exception}

Ein Minor-Release vor Version 1.0 kann öffentliche Verträge ändern. Prüfen Sie Client und Server gemeinsam, wenn Sie unabhängig voneinander deployte Services aktualisieren.

## Ein Upgrade planen {#upgrade-guides}

Lesen Sie die dazwischenliegenden Changelog-Einträge, pinnen Sie Ihren Abhängigkeitsgraphen und testen Sie die von Ihrem Projekt genutzten Pfade. Ein Runtime-Update erfordert zudem einen kompatiblen Anwendungs-Build und einen getesteten Wiederherstellungspfad. [Kompatibilität](../reference/compatibility.md) · [Runtime-Updates](../omnitron/cli.md#local-runtime-updates)

### Breaking Changes identifizieren {#breaking-change-communication}

Vergleichen Sie die beiden getaggten Changelogs, die öffentlichen Deklarationen und die Migrationshinweise für die von Ihrer Anwendung genutzten Pfade. Die [Migrationsleitfäden](../titan/migrations/index.md) beschreiben konkrete Übergänge und weisen auf vorgeschlagene Designs hin.

### Support prüfen {#support-windows}

Informationen zu Runtime-Anforderungen finden Sie unter [Kompatibilität](../reference/compatibility.md). Die [Sicherheitsrichtlinie](./security.md#supported-versions) nennt die unterstützten Release-Zweige für Schwachstellenmeldungen.

## Releases verfolgen {#subscribe-to-releases}

### Veröffentlichungsdaten {#release-cadence}

Nutzen Sie das Git-Tag, um ein Release zeitlich einzuordnen. Die [Package Registry](../getting-started/package-registry.md) erfasst den Importzeitpunkt für migrierte Archive. Prüfen Sie beim Vergleichen von Releases die genaue Paketversion und Integrität.

GitHub stellt das [Release-Archiv](https://github.com/omnitron-dev/omni/releases) und den [Atom-Feed](https://github.com/omnitron-dev/omni/releases.atom) bereit. Um ein Paket unabhängig zu prüfen, führen Sie `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` aus.

### Weiterführende Referenzen {#see-also}

Finden Sie ein Paket anhand seiner Rolle im [Paketindex](../reference/packages.md), oder inspizieren Sie ein öffentliches Symbol im [API-Index](../reference/api-index.mdx).
