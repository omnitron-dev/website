---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 各版本的新增與變更內容、對應原始碼位置以及升級規劃指南。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46) 中的 35 個套件。
本頁面重點整理會影響環境設定、應用程式程式碼與維運作業的變更。
若要查看所有版本的完整紀錄，請參閱[完整變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)。

## 0.4.46 版本更新內容 {#where-to-find-release-notes}

| 領域 | 檢查重點 |
| --- | --- |
| 持久化具上限的儲存核准紀錄並協調中斷的工作 | `@omnitron-dev/omnitron/storage-batch` 中的 [`openStorageJournal` 與 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 讓受信任的排程器能夠持久化以 HMAC 密封的具上限核准紀錄（預設 `1024` 筆、`25.75 MiB` 配額、`StorageJournalFullError`），透過 `observedSettlement: true` 與全新的寫入後結算（`settleStorage({ ticket, outcome, snapshot })`）保留共用容量，在結算前驗證目前擁有者，在最終讀取收據時若存取權過期仍保留結算資格，並依業務 ID 復原中斷的工作（`reconcile`）。此功能需要私密的 `0700` POSIX 目錄與 `node:sqlite` 防禦模式（測試基準：Node.js `24.13.0`，請參閱[相容性說明](../reference/compatibility.md)）。 |
| 在指標擷取期間保護虛擬主機保留空間並限制 Prometheus 抓取頻率 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 會在開啟 PostgreSQL 指標寫入交易前檢查 `vm` 與 `backing` 儲存根目錄並扣除未結算的保留量（在資料保留機制持續運作的同時額外保留 `1/16` 的緩衝空間），以 `3×`/`2×` 遲滯機制調整封存頻率（壓力下為 `60 s`，在餘裕充足的並行 `/metrics` 抓取下為 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清楚回報 `sampledOut` 而不觸發警告，並將匯出器抓取量測指標（scrape gauges）排除在 `getLatest()` / `getSnapshot()` 之外。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限為 `flushInterval` 的自動排清重試退避機制，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 鎖定 S3 目的地並在 `titan-storage` 中強制執行明確的寫入／刪除回執 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 與 `assertDestination`，在每次請求與重試前鎖定貯體（bucket）、明確的 HTTP/HTTPS 來源、區域與定址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在派發後發生不明確失敗時擲出 `S3PutOutcomeUnknownError`，於 ETag 遺失或空白時擲出 `S3PutAcknowledgementError`）；並在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中強制執行嚴格的每批次 1 對 1 鍵值核對。 |
| 在 Prism `AdminDataTable` 中區分初次讀取、重新整理與空白頁面 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增選擇性啟用的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 與 `paginationLabels.previousPage`：透過抑制過早顯示總數讓待定頁面維持中性狀態，在重新整理期間使用 `inert` 搭配擷取階段（capture-phase）的 portal 阻擋將已確認資料列維持唯讀（同時保留 `Tab`/`Escape` 鍵操作），要求呼叫端在查詢或範圍變更時清除資料列並切換至 `loading`，並在後續頁面為空時保留向後返回上一頁（`Previous page`）的導覽功能。 |
| 驗證 SHA-1/SHA-256 消費端提交並保留首次轉換的 Prism 回滾修補程式 | [SDK 轉換與 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會驗證 SHA-1（40 位十六進位）與 SHA-256（64 位十六進位）格式的完整消費端 Git 物件 ID，同時維持框架提交為 SHA-1；在沒有先前 SDK 收據的首次範圍限定登錄檔轉換中，可保留一個精確的已提交 `@omnitron-dev/prism` 修補程式供回滾使用（`plan.before.rollbackPatch` 以及 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且僅具完整性檢查的 lockfile 套件項目亦已明確建模。 |

## 0.4.45 版本更新內容 {#release-0-4-45}

| 領域 | 檢查重點 |
| --- | --- |
| 強化本機儲存准入控制、原生探測與 Docker 復原機制 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 透過持久化的控制器保留機制管制並行的磁碟與 MinIO 容量成長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探測（`probe-unverified`）與 Console 的 **Check space** / **Not ready** 狀態會驗證全新容器的健康檢查；本機 Docker exit-255 復原與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原簽出閘道器（checkout gateways）。 |
| 新增叢集容量原則、Fleet 配置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 會計算複本預算，並在跨越保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 管理精確端點的配置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增可收合的 **By project** 儀表板群組、Settings 與 Backups 中可加入書籤的 `?tab=` 連結、共用的指標歷史讀取器、**Replica capacity**、**Remove registration**、附帶檢視摘要的範圍限定 **Releases → Prune**，以及依對話隔離的 Studio 草稿機制。 |
| 統一無人值守部署、直接 Linux 升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 協調直接的冷 A→C Linux 系統替換（包含 systemd 249 以及透過 `service system-preview` 與 `fleet rollout system-preview` 進行的 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 確認保留式啟動以及 APFS-UUID 收據上的 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 驗證已準備的本機版本遷移，而 `--add-application` / `--return-expansion` 則支援可逆的單一應用程式擴展。 |
| 收緊 Titan 容錯移轉、期限控制、串流、指標、儲存與程序管理（PM） | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現預設僅嘗試一次，且需要每次呼叫設定 `hints.idempotent: true` 才會進行容錯移轉；並新增 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸層透過 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 期限，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增限定方法的 ES256 讀取權杖，[`PreparedWork`](../titan/application/shutdown.md) 閘控 `activation: 'after-ready'`，而 [`checkResponseCompatibility`](../titan/validation/contracts.md) 則檢查發布順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增具上限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、緩衝區前標籤預算與強化的 `MetricsRpcService` 授權；[`titan-storage`](../titan/modules/storage.md) 修復了 `S3Adapter.exists()` 的錯誤傳遞並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作 `heartbeat.maxMissed` 與未確認衍生程序的交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 會在銷毀時關閉模組擁有的獨立 Redis 執行個體。 |
| 確認 Netron 訂閱、讀取修訂版本並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、無須 `queryFn` 的被動停用 `useQuery` 觀察者，以及已確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名後端排清（named-backend draining）、`HttpRefusalError`、位置式 `WebSocketPeer` 框架處理與強化的多分頁領導者選舉（`pagehide`/`freeze` 交接、心跳檢測、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應、從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，並新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 會驗證搜尋錨點並顯示缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 版本更新內容 {#release-0-4-44}

- **0.4.44** 引入了具上限的本機儲存批次保留機制（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱以及 `QueryRead` 修訂版本。**0.4.45** 完成了直接的 Linux A→C 部署路徑、已準備的本機版本遷移（`infra migrate --release --ledger`）、macOS APFS 卷宗 UUID SDK 收據、Console 的 **By project** 群組與 **Check space** / **Not ready** 診斷功能，並將工作區固定版本升級至 pnpm `12.31.0`、Xec `^0.13.11` 與 Kysera `0.10.8`。

## 0.4.43 版本更新內容 {#release-0-4-43}

| 領域 | 檢查項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探測憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增選用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報篩選至目前容器執行個體的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發佈關卡時間、平行化 SDK 保留與追蹤登錄檔基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定每個關卡的截止期限（`1..1440` 分鐘，預設 `120` 分鐘），固定至 Git 並在每個關卡前重新檢查。SDK 保留會以平行方式複製與雜湊並每 2 秒輸出進度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`），而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)會同時驗證候選與回滾產物以及 guardian 的 `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯／掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 會將 Lumen 的工具與資源附加至應用程式擁有的 `McpServer`，具備每個工具 128 個元素的限制與不可分割的衝突回滾機制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 支援 `{ signal }`、`CodeBlock` 會中止被取代的突顯處理並收合未套用樣式的尾端、`DocumentCode` 會進行增量重新整理，且 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 會在分頁邊界中止已取消的 SQL 掃描。 |
| 強化 Titan 快取、健康狀態、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代合併並行快取檢查，並隔離已捨棄的資料庫／Redis 驅動程式探測。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會隔離巢狀／外部交易，並將 PostgreSQL 最終階段重試限制於直接的 `40001`/`40P01`。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、超過 50,000 個標籤對時的僅限 L1 溢位寫入、`IL2CacheAdapter.expiresAt`、具絕對截止期限的序列化寫回與裝飾器隔離機制。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後建立已確認監聽器的快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離瀏覽器敏感讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失去焦點時同步清除私人資料，且不會參與 SSR 脫水（dehydration）。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在針對 HTTP `429` 要求 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 會強制執行 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 僅延遲載入已設定的傳輸層。 |
| 精簡 Prism 路由套件並改善無障礙性 | Prism 新增九個精準子路徑，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 版本更新內容 {#release-0-4-42}

- Lumen 會在共用元件初始化快取前套用伺服器渲染的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共享並行讀取。Titan 會回報准入計數器並觀測重試時間窗。
- 管理員可在 CLI 或 Console 中分別重設指標與營運日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷啟動後檢閱本機閘道變更，無需啟動應用程式。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 使用獨立資料擁有者演練附加式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專屬 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現任、候選與相容的回退版本，具備寫入端隔離、每月分割區檢查與持久性復原收據。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存同 SDK 處理常式回退，而 `reviewRegistryCliRelease` 則會驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 與 `afterMigrationPrefix` 回呼函式，共用單一工作階段諮詢鎖定（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 會套用包含目標在內的前綴遷移。 |
| 協作即時文件與結構化檢閱工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 跨越 14 個遷移（`lumen_001`–`lumen_014`）將 `LumenService` 擴展至 38 個 RPC 方法：具備可續傳游標的範圍編輯、修訂歷史與還原、錨點討論與提及、建議、條件式檢閱路由／階段／法定人數／提醒／升級／重新平衡、檢閱總覽／分析串流、個人收件匣已讀回條以及多執行個體 Redis 選取同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格與 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 以進行精確的 UTF-16 原始碼至文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 新增 `CorpusGraph` 數學出版物與多重證明支援重新計算（[Lumen 概覽](../lumen/overview.md#mathematical-publications)）。 |
| 在撤銷存取權時清除過時快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在最終收到 401/403 回應時清除一般與無限查詢項目及 `keepPreviousData`，並在 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）除了 `isAuthError` 之外也匯出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分流處理警示、流程、容器、追蹤與儀表板 | 整合警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂保護（`expectedRevision`）、容器動作的 `expectedContainerId` 繫結、日誌至追蹤（Logs-to-Traces）導覽、專案與管線搜尋、過時就緒狀態過期處理與鍵盤儀表板編輯。 |

## 0.4.40 版本更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢閱備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務分組為五個區段。全新的 **備份（Backups）** 頁面（`/backups`）顯示涵蓋範圍、可搜尋的封存記錄與操作收據。編輯節點的 SSH 目的地會清除先前的憑證並要求明確選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會比對兩個 Git 提交之間單一 `lua/*.lua` 檔案的變更與即時掛載檔案，並在保留容器的同時驗證替換後的 OpenResty worker。 |
| 復原被拒絕的直接閘道上傳 | 接收端會以註冊的服務帳號身分寫入傳入的封存檔（`0600`），並在發佈前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行經檢閱的單次僅限靜態檔案重試。 |
| 恢復中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管狀態，並在還原的來源結束後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中的正常關機時間 | 直接呼叫 `app.stop({ timeout })` 會在排空（drain）、勾點（hooks）、關機任務、資源釋放（disposal）、Netron 停止與清理處理常式之間共用單一單調遞增截止期限。 |
| 維持 UI 中可預期的焦點與捲動行為 | 當桌面版接管時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉其抽屜並釋放焦點陷阱與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會根據其標題為展開的對話方塊加上標籤，並將焦點返回至「展開（Expand）」。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已聚焦的面板為作用中，並在指標按下期間延後面板收合。 |

## 0.4.39 版本更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交作業現在會等待每個確認（acknowledgement），並在失敗時停止。每個批次僅能使用一次，並需協調先前的影響。 |
| 保留未儲存的作業 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會區分新建置與失敗的資源載入。[Console](../omnitron/console.md#publishing-console-updates) 提供重新載入選項，同時保留編輯器狀態。 |
| 診斷重新啟動 | 讀取就緒狀態時請使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史記錄可跨越多個重新啟動。存取遭拒會清除受影響的快照。 |
| 改善首次繪製（first paint） | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋的字型並共用相同的 CSS URL。Prism 會在啟用前於側邊欄定位目前作用中的頁面。 |
| 檢閱較新的分支 | 針對單次更新[同時釘選兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄（checkout）會保持原位。 |
| 驗證先前的基礎架構證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測驗證完整的歷史收據。原生傳遞會為封存檔驗證與解壓縮同時編列時間預算。 |

## 0.4.38 版本更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 可以[無需登入即可下載套件](../getting-started/package-registry.md)。發佈套件仍需要使用受管理的發佈程式。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 可讓產生端在將 outbox 項目標記為已傳遞之前，等待即時監聽器完成處理。消費端仍需處理重複事件。 |
| 更新閘道器 | 經過審查的[閘道器變更](../omnitron/releases.md#prepare-gateway)可在相容的主機上預備一個現有的 OpenResty Lua 模組。審查範圍涵蓋執行中的 worker、兩個檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看見相同的快取失敗無法作為授權復原的依據。 |
| 復原發佈 | 若僅缺少 GitHub 版本發佈，請在修復之前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道器可在切換前預備新的靜態資源。請先確認[版本準入規範](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換機制，並支援在應用程式持續執行期間準備復原快照。
- **0.4.32** 在 Lumen 中新增了可透過鍵盤操作的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版本更新內容 {#release-0-4-17}

| 領域 | 變更內容與影響 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊密碼金鑰（passkey）並離線保存單次使用復原碼。之後透過已配對的應用程式即可更換擁有者密碼並撤銷先前的連線工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發佈可要求使用隨應用程式一併提交的 SDK 封存檔。在本機開發完成後，可使用 `omnitron sdk vendored` 還原該發佈版本，並透過 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與字面百分比跳脫字元的鍵值。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新內容 {#release-0-4-16}

| 領域 | 變更內容與影響 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收節點的啟動結果與已檢查檔案進行重試。若為部分啟動，則會回報已經上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式中皆會保留表格標頭與欄位對齊方式。程式碼註解在深淺雙佈景主題下皆保持清晰可讀。麵包屑導覽列從第一個算繪頁面開始即遵循作用中的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當 provider 清單重建時，Prism 會保留子元件狀態。Netron 會依個別用戶端隔離預設記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 時會釋放等待中的發佈端。多行程訂閱會完整保留頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新內容 {#release-0-4-15}

| 如果您想… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立聊天室、選擇主導代理程式並連接本機配接器。成員可共享筆記並領取指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化維運操作 | 繪製流程、預覽範例事件，並在啟用前審查下一個修訂版本。另一個已註冊的控制器也能接收未啟用的草稿以進行獨立審查。[事件流程](../omnitron/flows.md) |
| 查明節點發出儲存空間警報的原因 | 在 Console 中檢視回報異常的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會於頁面之間讓出執行權，且無須載入算繪器即可提供已發佈的文件世代。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留機制、Netron React 與 Prism。如需完整清單與早期版本資訊，請閱讀[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md)。

## 將已安裝版本對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您應用程式所使用的套件名稱。
2. 開啟對應的 Git 標籤（tag）。其清單檔案宣告了支援的執行時期與同級相依套件（peer dependency）範圍。
3. 對於標註為 **main** 的變更，在依賴這些變更前請先檢查指定的提交（commit）。**Design proposal** 則代表仍有部分功能尚待實作的規格。

### 套件版本如何對齊 {#per-package-versioning}

Xec 發佈工作流程在準備發佈時，會將撰寫好的 **Unreleased** 說明升級至對應的版本區段。此儲存庫對發佈的整組套件採用單一發佈版本號。Xec 與 Kysera 等獨立專案則各自擁有獨立的發佈歷史記錄。[發佈流程](./contributing.md#release-process)

### 1.0 版前的相容性說明 {#pre-10-exception}

1.0 版之前的次要版本發佈可能會變更公開介面合約。在升級獨立部署的服務時，請一併檢查用戶端與伺服端的相容性。

## 規劃升級 {#upgrade-guides}

請閱讀期間各版本的變更日誌項目、鎖定相依套件版本樹，並驗證專案所使用的各項路徑。執行時期更新也需要搭配相容的應用程式建置版本以及經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您應用程式所使用的路徑，比對兩個版本標籤之間的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)詳細說明了特定的轉換步驟，並標示出尚在提案階段的設計。

### 確認支援週期 {#support-windows}

關於執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了支援漏洞通報的發佈版本線。

## 追蹤版本發佈 {#subscribe-to-releases}

### 發佈日期 {#release-cadence}

請使用 Git 標籤來確認版本的發佈日期。[套件登錄檔](../getting-started/package-registry.md)會記錄已遷移封存檔的匯入時間。比對不同版本時，請確認確切的套件版本與完整性校驗資訊。

GitHub 提供[版本發佈封存檔](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立查詢套件版本，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

您可在[套件索引](../reference/packages.md)中依功能角色尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
