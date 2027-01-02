---
id: "community/changelog"
slug: "/docs/community/changelog"
sidebar_position: 3
title: Release notes
description: What shipped in Omnitron, where to find the matching source and how to plan an upgrade.
---

# Release notes

The [API index](../reference/api-index.mdx) covers the 35 packages in
[Omnitron 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48).
This page highlights changes that affect setup, application code and operations.
For every release, see the [full changelog](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md).

## What shipped in 0.4.48 {#where-to-find-release-notes}

| Area | What to check |
| --- | --- |
| Bind trusted storage executors, evidenced journals and preflight job coverage | New [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) (`startStorageBootstrap`, `StorageBootstrapOptions`, `StorageExecutor`) attaches one trusted executor to a dedicated installed Titan worker and settles attachment before shutdown; [`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) passes the exact loaded root constructor. [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) adds `StorageApproval.evidence` (`storage-job/2`), read-only `TrustedJournal.readObligation` / `readClaim` (`StorageObligation`), and ready-reservation retention across capacity refusals until `declineReady`; [`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) checks coverage without reserving space (`infra.storage-job`), and [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) rejects non-200 or lower-bounded (`StartAfter`/`Delimiter`) S3 list pages before settling quota. |
| Harden opt-in JSON-RPC health probes and native probe acceptance | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) adds opt-in `resultProfile: 'strict-v1'` (70% curl / 80% `timeout --signal=KILL` whole-process-group watchdog + streaming `jq --stream` rejection of duplicate top-level envelope fields and nesting depth `> 64`), and cold-start infrastructure previews distinguish `'probe-pending'` from `'probe-unverified'` so unchanged live allocations can settle within the post-start observation deadline. |
| Retire obsolete archives, duplicate uploads and local caches after confirmed acceptance | Confirmed deployments in the controller's default private store automatically [retire unreferenced obsolete application archives](../omnitron/releases.md#retain-recoverable-artifacts) (releasing consumed grants only after two confirmed replacements while preserving rollback, `statics/`, manifests and preparation logs), repeated remote preparations reuse verified paths without extra UUID directories, [`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) hand post-acceptance cleanup to a detached worker (`runtime/accepted-cleanup.json`) releasing local role references across unbroken owner-handoff chains, and Linux acceptance retires only verified duplicate inbox/receiver uploads and single dead `.install-*` copies. |
| Complete Linux system/user-pair enrollment, sealing, disk usage and range downloads | `OmnitronNodes` (56 methods) adds `inspectUserEnrollment`, `completeSystemReceiver` and `sealSystemPreparation` alongside [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery), `service user-enrollment \| receiver-completion \| receiver-retention`, `backend select --check --check-return`, `RuntimeCopyRefused`, `xec host-usage`, `xec update seal-deploy`, `xec update supersede-deploy --relocation-evidence` (`releaseTrees` / `acceptedUnits`), and [bounded range recovery](../omnitron/release-readiness.md#final-npm-qualification) for GitHub release downloads (`xec release --receive`). SDK inspections overlap up to three roots with dynamic worker borrowing, and local dependency reuse extends across `pnpm exec` checkouts, single additive subpath exports and APFS store write order. |
| Preserve keyboard focus across Prism tables, dialogs, filters and scrollable tabs | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) preserves keyed focus inside expanded detail rows (`data-keyed`), restores keyboard pagination focus across page loads and empty later pages, dismisses open page-size menus on interrupting reads, and prefixes group keys (`group:`); [`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) rescues focus to `[role="dialog"]` while busy and ignores held-Enter repeats; `<TableViewport>` skips nested `combobox`/`option` controls and held-key repeats; `<FilterToolbar>` binds debounced search edits to `searchKey`; and scrollable `<Tabs>` keep inset focus outlines unclipped (`outlineOffset: -4`). |

## What shipped in 0.4.47 {#release-0-4-47}

| Area | What to check |
| --- | --- |
| Withdraw unclaimed storage jobs, recover proven commits and fence handoffs | [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) on `@omnitron-dev/omnitron/storage-batch` adds `declineReady` (atomically transitioning unclaimed `'ready'` jobs to `'withdrawn'` and confirming `declined-ready` settlement) and `recoverCommitted` (single-attempt settlement after an unexpected fenced owner loss under a strictly newer execution grant). `runStorageBatch` / `bindStorageJob` verify persisted `jobVersion`, `withdrawalDigest` and `outstandingTopology` via `storageStatus` before execution, and the daemon drains unsettled storage holds (`StorageAdmission.assertDrained()`) before handoff or restart. |
| Add bounded S3 prefix scans, single-attempt version deletes and route verification | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) adds [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) (bounded, uncached `ListObjectsV2` inventory that fails on incomplete pages or ordering errors), [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion) (`S3DeleteVersionOutcomeUnknownError` on unconfirmed deletes; never falls back to key-only deletion), and tightened pinned-destination key/method/path/host checks on single-attempt `PUT`, `HEAD` and `GET`. |
| Stage and transfer Linux user-manager services under one Fleet review | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) add `user-operator`, `user-pair-prepare`, `user-pair-import` and `user-pair` operations (backed by `OmnitronNodes` admin RPCs and `stack maintenance --user-hold`), while [`xec host-operator --user-pair` and `xec update deploy`](../omnitron/cluster.md) coordinate `kind: 'user'` backend staging and resident user-manager handoff under one deployment review (`verifyManagedBoot`), plus `fleet rollout system-transition observe-external` and `xec update supersede-deploy` for reconciling independently accepted installs. |
| Reuse verified local runtimes, incremental builds and shared SDK archives | Controller-only changes leave unrelated Turbo build keys intact (`OMNITRON_DEV_BUILD_ENV` allowlists extra build env vars), `xec update local-auto` reuses verified `--dry-run` plans, `copyRuntimeTree` overlaps independent package copies and preserves Node 22 binaries, [SDK recovery images](../omnitron/releases.md#local-sdk-development-and-registry-deployments) stream `>= 8 MiB` `node_modules` as indexed format-1 archives with shared archive verification across readers, and GitHub native builds download in bounded ranges (`xec update fetch --baseline-catalog`). |
| Harden Prism focus/pagination/confirm guards and Console rollout reconciliation | [Prism](../frontend/prism/components.md) wraps `Select`/`TextField` and `Field.Select` to reset menu focus on rapid reopen without remounting, preserves keyed-row focus across `AdminDataTable` refreshes, hides page-size selectors when fixed (`usePageSizeOptions`), and guards `ConfirmDialog` synchronously against duplicate submission/dismissal. [Console](../omnitron/console.md) records per-tab submission markers to block duplicate deploys/rollouts, polls unconfirmed launches without re-sending start commands, reports `preflightSelectionRevision`, and keeps earlier Pipelines pages reachable on failed loads. |

## What shipped in 0.4.46 {#release-0-4-46}

| Area | What to check |
| --- | --- |
| Persist bounded storage approvals and reconcile interrupted jobs | [`openStorageJournal` and `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) on `@omnitron-dev/omnitron/storage-batch` let trusted schedulers persist HMAC-sealed bounded approvals (default `1024` entries, `25.75 MiB` quota, `StorageJournalFullError`), reserve shared capacity with `observedSettlement: true` and fresh post-write settlement (`settleStorage({ ticket, outcome, snapshot })`), verify the current owner before settlement, preserve settlement eligibility if access expires on the final receipt read, and recover interrupted work by business ID (`reconcile`). Requires a private `0700` POSIX directory and `node:sqlite` defensive mode (tested baseline: Node.js `24.13.0`, [compatibility](../reference/compatibility.md)). |
| Protect virtual-host reserves during metrics ingestion and bound Prometheus scrapes | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) checks `vm` and `backing` storage roots and subtracts unsettled reservations before opening a PostgreSQL metrics write transaction (preserving an extra `1/16` reserve while retention keeps running), adapts archive cadence with `3×`/`2×` hysteresis (`60 s` under pressure, `5 s` for concurrent `/metrics` scrapes with ample headroom), reports `sampledOut` cleanly in [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) without warning, and excludes exporter scrape gauges from `getLatest()` / `getSnapshot()`. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) adds `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, bounded auto-flush retry backoff to `flushInterval`, and `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`. |
| Pin S3 destinations and enforce unambiguous write/delete receipts in `titan-storage` | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) adds `S3Destination`, `S3Adapter.createVerified` and `assertDestination` to pin bucket, explicit HTTP/HTTPS origin, region and addressing mode before every request and retry; adds [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) (`S3PutOutcomeUnknownError` on ambiguous post-dispatch failures, `S3PutAcknowledgementError` on missing/blank ETag); and enforces strict 1-to-1 per-batch key accounting in [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts). |
| Separate initial reads, refreshes and empty pages in Prism `AdminDataTable` | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) adds opt-in `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` and `paginationLabels.previousPage`: keeps pending pages neutral by suppressing premature totals, holds confirmed rows read-only with `inert` plus capture-phase portal blocking during refresh (preserving `Tab`/`Escape`), requires callers to clear rows and switch to `loading` on query or scope changes, and keeps backward `Previous page` navigation on empty later pages. |
| Verify SHA-1/SHA-256 consumer commits and retain a first-transition Prism rollback patch | [SDK transitions and `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) verify full consumer Git object IDs in both SHA-1 (40 hex) and SHA-256 (64 hex) while keeping framework commits SHA-1; a first scoped registry transition with no prior SDK receipt can retain one exact committed `@omnitron-dev/prism` patch for rollback (`plan.before.rollbackPatch` and [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts) on `@omnitron-dev/omnitron/source-layout`), and integrity-only lockfile package entries are modeled explicitly. |

## What shipped in 0.4.45 {#release-0-4-45}

| Area | What to check |
| --- | --- |
| Harden local storage admission, native probes and Docker recovery | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) and [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) gate concurrent disk and MinIO growth with persistent controller reservations; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) inspect mounted volumes on demand; native Docker probes (`probe-unverified`) and Console **Check space** / **Not ready** verify fresh container health checks; local Docker exit-255 recovery and [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) recover checkout gateways. |
| Add cluster capacity policy, Fleet placement holds and Console workflow upgrades | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) and [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) calculate replica budgets and pause rolling updates before crossing reserve capacity. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) manage exact-endpoint placement holds (`OmnitronFleet`: 9 methods). [Console](../omnitron/console.md) adds collapsible **By project** dashboard groups, bookmarkable `?tab=` links in Settings and Backups, a shared metrics history reader, **Replica capacity**, **Remove registration**, scoped **Releases → Prune** with review digests, and per-conversation Studio draft isolation. |
| Unify unattended deployments, direct Linux upgrades and SDK reattestation | [`xec update deploy`](../community/contributing.md#managed-controller-updates) and `xec update host-auto` coordinate direct cold A→C Linux system replacements (including systemd 249 and `observe-prepare`/`observe` recovery via `service system-preview` and `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) and `sdk status --explain` confirm preserve launches and `staticCheckoutFiles` edits on APFS-UUID receipts. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) validates prepared local release migrations, and `--add-application` / `--return-expansion` enable reversible single-app expansions. |
| Tighten Titan failover, deadlines, streams, metrics, storage and PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) now makes one attempt by default and requires per-call `hints.idempotent: true` for failover; adds `setBackendDraining`, `hints.signal` and `getBackendCallFailure`. HTTP transports enforce `min(requestTimeout, hints.timeout)` deadlines with `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) adds method-scoped ES256 read tokens, [`PreparedWork`](../titan/application/shutdown.md) gates `activation: 'after-ready'`, and [`checkResponseCompatibility`](../titan/validation/contracts.md) checks rollout order. [`titan-metrics`](../titan/modules/metrics.mdx) adds bounded `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, pre-buffer label budgets and hardened `MetricsRpcService` grants; [`titan-storage`](../titan/modules/storage.md) fixes `S3Adapter.exists()` error propagation and adds `AbortSignal` and `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) implements `heartbeat.maxMissed` and unconfirmed-spawn handoff; [`titan-notifications`](../titan/modules/notifications.mdx) adds `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) closes module-owned standalone Redis on destroy. |
| Confirm Netron subscriptions, read revisions and harden Prism/Lumen | [`netron-react`](../frontend/netron/react.md) adds `QueryRead` (`lastReadRevision`, `isReadConfirmed`), passive disabled `useQuery` observers without `queryFn`, and confirmed native WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) adds named-backend draining, `HttpRefusalError`, positional `WebSocketPeer` framing and hardened multi-tab leader election (`pagehide`/`freeze` handoff, heartbeats, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) restricts default HTTP retries to safe methods (`GET`/`HEAD`/`OPTIONS`) and rejects unreadable JSON responses, re-exports `EmptyConfig`/`DashboardBlockLabels` from `/blocks`, adds `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, responsive `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` and `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) validates search anchors and surfaces missing chapter translations (`resolveSearchSelection`). |

## What shipped in 0.4.44 {#release-0-4-44}

- **0.4.44** introduced bounded local storage batch reservations (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, safe-method-only Prism HTTP retries, confirmed native WebSocket subscriptions and `QueryRead` revisions. **0.4.45** completed the direct Linux A→C deployment path, prepared local release migrations (`infra migrate --release --ledger`), macOS APFS volume UUID SDK receipts, Console **By project** grouping and **Check space** / **Not ready** diagnostics, and upgraded workspace pins to pnpm `12.31.0`, Xec `^0.13.11` and Kysera `0.10.8`.

## What shipped in 0.4.43 {#release-0-4-43}

| Area | What to check |
| --- | --- |
| Harden Docker JSON-RPC health checks and probe credentials | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) adds opt-in `boundedProbe`, `requireResult`, `probeNetrcFile` and `probeNetrcAuth` (`'basic' \| 'digest'`), paired with [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) reports `startedAt` and `healthCheck` (`{ completedAt, exitCode }`) filtered to the current container incarnation. |
| Bound release gates, parallelize SDK retention and trace registry baselines | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) sets per-gate deadlines (`1..1440` min, default `120` min) pinned to Git and rechecked before every gate. SDK retention copies and hashes in parallel with 2-second progress output, [`sdk status --stack`](../omnitron/cli.md#development-sdk) verifies chains of accepted `local-sync` updates (`registrySdk`), and [backend handoffs](../omnitron/backend-handoff.md#replace-the-backend) verify both candidate and rollback artifacts plus guardian `prepareBinding` checkpoints. |
| Compose Lumen MCP tools and cancel stale highlighting/scans | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) attaches Lumen's tools and resources to an application-owned `McpServer` with per-tool 128-element limits and atomic conflict rollback. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) accepts `{ signal }`, `CodeBlock` aborts superseded highlights and collapses unstyled tails, `DocumentCode` refreshes incrementally, and [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) aborts cancelled SQL scans at page boundaries. |
| Tighten Titan cache, health, database, scheduler and event guarantees | [`HealthService`](../titan/modules/health.mdx#ttl-caching) coalesces concurrent cached checks per generation and contains abandoned DB/Redis driver probes. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) fences nested/foreign transactions and restricts PostgreSQL finalization retries to direct `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) adds `context.preventRetry()`, `observerTimeout` and `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) adds `getL2TagStats()`, L1-only overflow writes at 50,000 tag pairs, `IL2CacheAdapter.expiresAt`, serialized write-back with absolute deadlines and decorator fencing. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) snapshots acknowledged listeners after `before` interceptors and verifies matching `@omnitron-dev/eventemitter` versions. |
| Isolate sensitive browser reads and harden Netron transports | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (and `useNetronSensitiveQuery` in `@omnitron-dev/prism/netron`) clears private data synchronously on `pagehide`, hidden tab or optional window blur and stays out of SSR dehydration. Default [`RetryManager`](../frontend/netron/errors.md#retry-classification) now requires `idempotent: true` for HTTP `429`, HTTP auth-retry requires `preRpc401` or `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) enforce `Retry-After` floors, and [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) lazy-load only the configured transport. |
| Slim Prism route bundles and improve accessibility | Prism adds nine targeted subpaths including fixed-LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), server-neutral [`/update-monitor`](../frontend/prism/components.md#update-notices) and [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) and [`/components/emoji`](../frontend/prism/components.md#content); adds [`ComparisonScale`](../frontend/prism/components.md#table) and [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); and lazy-loads MapLibre, PMTiles and `DateRangePicker` fields on demand. |

## What shipped in 0.4.42 {#release-0-4-42}

- Lumen applies server-rendered styles before shared components initialize their caches. Interactive examples still load on demand.
- Netron React and Prism can share concurrent reads within an explicit access scope. Titan reports admission counters and observes retry windows.
- Administrators can reset metrics and operational logs separately in the CLI or Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Review a local gateway change after a cold start without launching applications. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## What shipped in 0.4.41 {#release-0-4-41}

| Task | What to check |
| --- | --- |
| Rehearse an additive PostgreSQL migration with an independent data owner | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) and `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verify incumbent, candidate and compatible return releases against a dedicated PostgreSQL data owner (`OmnitronPreservedDataOwner`) with writer fencing, monthly partition checks and durable recovery receipts. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) stages a same-SDK handler return and `reviewRegistryCliRelease` verifies historical registry migration programs. |
| Run online PostgreSQL work between committed migrations | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) adds `afterMigration` and `afterMigrationPrefix` callbacks sharing one session advisory lock, borrowed `MigrationSqlClient`, borrowed Kysely `db` and `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` applies an inclusive prefix. |
| Collaborate on live documents and structured review workflows | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) expands `LumenService` to 38 RPC methods across 14 migrations (`lumen_001`–`lumen_014`): range edits with resumable cursors, revision history and restore, anchored discussions and mentions, suggestions, conditional review routes/stages/quorums/reminders/escalations/rebalancing, review overview/analytics streams, personal inbox read receipts and multi-instance Redis selection sync (`createRedisLiveEditBus`). [Prism research workspaces](../frontend/prism/research.md) add `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, visual TipTap equations/tables and `useKnowledgeNavigation`. |
| Map DOM selections to Markdown source and track mathematical proof alternatives | `@omnitron-dev/lumen-ast` adds `projectTextRange` for exact UTF-16 source-to-text projection ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), and `@omnitron-dev/lumen` adds `CorpusGraph` mathematical publications and multi-proof support recomputation ([Lumen overview](../lumen/overview.md#mathematical-publications)). |
| Clear stale cache on access revocation | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) clears both regular and infinite query entries and `keepPreviousData` on final 401/403 responses and cancels pending reads on `setError`; `@omnitron-dev/netron-browser/middleware` (and `@omnitron-dev/prism/netron`) export `errorStatus` alongside `isAuthError`. |
| Triage alerts, flows, containers, traces and dashboards in [Console](../omnitron/console.md) | Unified alert and flow notifications inbox (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` and `ReviewDialog`), optimistic revision guards on alert rules (`expectedRevision`), `expectedContainerId` binding for container actions, Logs-to-Traces navigation, project and pipeline search, stale readiness expiry and keyboard dashboard editing. |

## What shipped in 0.4.40 {#release-0-4-40}

| Task | What to check |
| --- | --- |
| Review backups and workspace scope in [Console](../omnitron/console.md#backups) | Sidebar and command palette group controller and project tasks into five sections. The new **Backups** page (`/backups`) shows coverage, searchable archive records and operation receipts. Editing a node's SSH destination clears previous credentials and requires explicit selection. |
| Reload a local gateway Lua module | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) reviews one `lua/*.lua` change between two Git commits against the live mounted files and verifies replacement OpenResty workers while preserving the container. |
| Recover a refused direct gateway upload | The recipient writes incoming archives as the enrolled service account (`0600`) and validates file identity before publication. [Gateway staging](../omnitron/releases.md#prepare-gateway) supports a reviewed single static-only retry after refusal. |
| Resume an interrupted backend handoff | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) inspects an interrupted activation read-only. Managed macOS user installations verify unloaded supervision and support [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) after a restored source exits. |
| Bound graceful shutdown in [Titan](../titan/application/shutdown.md#appstop-options) | Direct `app.stop({ timeout })` shares one monotonic deadline across drain, hooks, shutdown tasks, disposal, Netron stop and cleanup handlers. |
| Keep focus and scrolling predictable in UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) closes its drawer and releases focus trap and scroll lock when desktop takes over. [Knowledge graph](../frontend/prism/components.md#knowledgegraph) labels its expanded dialog from its title and returns focus to Expand. [Lumen tabs](../lumen/architecture.md#static-html-and-selective-react-activation) keep focused panels active during hydration and defer panel collapse during pointer presses. |

## What shipped in 0.4.39 {#release-0-4-39}

| Task | What to check |
| --- | --- |
| Commit a [Titan event batch](../titan/modules/events.mdx#transactions) | Commit now waits for each acknowledgement and stops on failure. Use each batch once and reconcile earlier effects. |
| Keep unsaved work open | [Prism update notices](../frontend/prism/components.md#update-notices) separate a new build from a failed resource load. [Console](../omnitron/console.md#publishing-console-updates) offers a reload while retaining editors. |
| Diagnose a restart | Use the [launch generation](../omnitron/console.md#which-launch) when reading readiness. Log history can span restarts. Access denial clears affected snapshots. |
| Improve first paint | [Lumen layouts](../lumen/this-site.md#client-asset-url) can preload a fingerprinted font and share identical CSS URLs. Prism positions the active page in the sidebar before activation. |
| Review a newer branch | [Pin both source revisions](../omnitron/releases.md#published-source) for a single update. The registered checkout stays in place. |
| Verify earlier infrastructure evidence | [Mount checks](../omnitron/backend-handoff.md#historical-mounts) can validate a complete historical receipt using the same Docker observation. Native delivery budgets both archive validation and extraction. |

## What shipped in 0.4.38 {#release-0-4-38}

| Task | Change |
| --- | --- |
| Install packages | Workstations and CI can [download packages without a login](../getting-started/package-registry.md). Publishing still requires the managed publisher. |
| Confirm local event delivery | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) lets the producer wait for immediate listeners before marking an outbox item delivered. Consumers still need to handle duplicates. |
| Update a gateway | A reviewed [gateway change](../omnitron/releases.md#prepare-gateway) can stage one existing OpenResty Lua module on compatible hosts. The review covers the running workers, both trees and the return release. |
| Assess a failed launch | The retained deployment path checks fresh HTTP probe results. Seeing the same cached failure several times cannot authorize a rollback. |
| Recover publication | If only the GitHub release is missing, [verify the original release workspace](./contributing.md#browser-approval-for-a-package-batch) before repairing it. |

## Recent changes by task {#recent-changes}

- **0.4.37** made infrastructure preservation the default for Xec stack
  updates. Existing direct gateways can stage new static assets before
  switching. Check [release admission](../omnitron/releases.md) first.
- **0.4.35–0.4.36** added a reviewed registry SDK transition and preparation
  of a rollback snapshot while applications continue to run.
- **0.4.32** added keyboard-accessible source copying in Lumen. Netron
  React added query removal and cache clearing for mounted views.

## What shipped in 0.4.17 {#release-0-4-17}

| Area | What changes for you |
| --- | --- |
| Access recovery | An installation owner can enroll a passkey and keep single-use codes offline. A paired application can then replace the owner's password and revoke previous sessions. [Owner recovery](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Project SDK | A release can require SDK archives committed with the application. After local development, restore that distribution with `omnitron sdk vendored` and verify the installed files with `omnitron sdk status`. [SDK selection](../omnitron/releases.md) |
| Object storage | S3 copies preserve keys containing Unicode, spaces and literal percent escapes. [Storage operations](../titan/modules/storage.md#operations) |

## What shipped in 0.4.16 {#release-0-4-16}

| Area | What changes for you |
| --- | --- |
| Remote deployments | When a connection drops, the controller can use the receiving node's startup result and checked files to retry. A partial start reports the applications already online. [Deployment recovery](../omnitron/releases.md) |
| Documentation | Lumen preserves table headers and column alignment across HTML, Markdown and PDF. Code comments remain legible in both themes. Breadcrumbs follow the active theme from the first rendered page. [Lumen](../lumen/architecture.md) |
| React applications | Prism keeps child state when a provider list is rebuilt. Netron isolates default memory sessions per client and honors explicit browser storage in its React client and authentication provider. [Netron for React](../frontend/netron/multi-backend.md) |
| Notifications | Closing Rotif during startup releases waiting publishers. Multi-process subscriptions preserve complete channel patterns. [Titan notifications](../titan/modules/notifications.mdx) |

## What shipped in 0.4.15 {#release-0-4-15}

| If you want to… | Start here |
| --- | --- |
| Work with several agents in one project | Create a room, choose a lead and connect local adapters. Members can share notes and take assignments. [Agent Studio](../omnitron/studio.md#team-room) |
| Automate an operation | Draw a flow, preview a sample event and review its next revision before activation. Another enrolled controller can receive an inactive draft for its own review. [Event flows](../omnitron/flows.md) |
| Find out why a node raised a storage alert | Inspect the reporting Linux node’s RAID and NVMe observations in Console. [Host storage health](../omnitron/diagnostics.md#host-storage-health) |
| Build a documentation site | Lumen yields between pages during parallel rendering and can serve a published generation without loading its renderer. [Rendering a large corpus](../lumen/architecture.md#rendering-a-large-corpus) |

The release also covers controller updates, release retention, Netron React and Prism. For the complete list and earlier releases, read the [repository changelog](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md).

## Match an installation to its source {#versioning-policy}

1. Check the installed package with `npm ls @omnitron-dev/titan`, or substitute the package your application uses.
2. Open the matching Git tag. Its manifests declare the supported runtimes and peer dependency ranges.
3. For changes described as **main**, check the named commit before depending on them. **Design proposal** identifies a specification with work still to implement.

### How package versions line up {#per-package-versioning}

The Xec release workflow promotes the authored **Unreleased** notes into the versioned section when it prepares a release. The repository uses one release version for the published set. Independent projects such as Xec and Kysera have their own release histories. [Release process](./contributing.md#release-process)

### Pre-1.0 compatibility {#pre-10-exception}

A pre-1.0 minor release can change public contracts. Check your client and server together when upgrading independently deployed services.

## Plan an upgrade {#upgrade-guides}

Read the intervening changelog entries, pin your dependency graph and exercise the paths your project uses. A runtime update also needs a compatible application build and a tested recovery path. [Compatibility](../reference/compatibility.md) · [Runtime updates](../omnitron/cli.md#local-runtime-updates)

### Identify breaking changes {#breaking-change-communication}

Compare the two tagged changelogs, public declarations and migration notes for the paths your application uses. The [migration guides](../titan/migrations/index.md) describe specific transitions and identify proposed designs.

### Check support {#support-windows}

For runtime requirements, consult [Compatibility](../reference/compatibility.md). The [security policy](./security.md#supported-versions) identifies supported release lines for vulnerability reports.

## Follow releases {#subscribe-to-releases}

### Publication dates {#release-cadence}

Use the Git tag to date a release. The [package registry](../getting-started/package-registry.md) records the import time for migrated archives. Check the exact package version and integrity when comparing releases.

GitHub provides the [release archive](https://github.com/omnitron-dev/omni/releases) and [Atom feed](https://github.com/omnitron-dev/omni/releases.atom). To check a package independently, run `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Related references {#see-also}

Find a package by its role in the [package index](../reference/packages.md), or inspect a public symbol in the [API index](../reference/api-index.mdx).
