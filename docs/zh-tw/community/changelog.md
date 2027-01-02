---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 的發布內容、對應原始碼位置以及升級規劃方式。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47) 中的 35 個套件。
本頁重點說明影響設定、應用程式碼與維運的變更。
如需所有版本的完整紀錄，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)。

## 0.4.47 發布內容 {#where-to-find-release-notes}

| 領域 | 檢查重點 |
| --- | --- |
| 撤回未認領的儲存任務、復原已確認的提交並隔離交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增了 `declineReady`（以原子方式將未認領的 `'ready'` 任務轉換為 `'withdrawn'` 並確認 `declined-ready` 結算）以及 `recoverCommitted`（在嚴格較新的執行授權下發生非預期隔離擁有者遺失後的單次嘗試結算）。`runStorageBatch` / `bindStorageJob` 會在執行前透過 `storageStatus` 驗證已持久化的 `jobVersion`、`withdrawalDigest` 與 `outstandingTopology`，而常駐程式會在交接或重新啟動前排空未結算的儲存保留（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前綴掃描、單次嘗試版本刪除與路由驗證 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增了 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、無快取的 `ListObjectsV2` 清單查詢，在頁面不完整或排序錯誤時會失敗）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（在未確認刪除時拋出 `S3DeleteVersionOutcomeUnknownError`；絕不回退至僅依金鑰刪除），並強化了單次嘗試 `PUT`、`HEAD` 與 `GET` 的固定目的地金鑰／方法／路徑／主機檢查。 |
| 在單一 Fleet 審查下暫存並轉移 Linux user-manager 服務 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增了 `user-operator`、`user-pair-prepare`、`user-pair-import` 與 `user-pair` 操作（由 `OmnitronNodes` 管理 RPC 與 `stack maintenance --user-hold` 支援），同時 [`xec host-operator --user-pair` 與 `xec update deploy`](../omnitron/cluster.md) 在單一部署審查（`verifyManagedBoot`）下協調 `kind: 'user'` 後端暫存與常駐 user-manager 交接，並提供 `fleet rollout system-transition observe-external` 與 `xec update supersede-deploy` 以協調獨立接受的安裝。 |
| 重複使用已驗證的本機執行時期、增量建置與共用 SDK 封存檔 | 僅限 Controller 的變更會保留無關的 Turbo 建置金鑰不變（`OMNITRON_DEV_BUILD_ENV` 允許清單可指定額外建置環境變數），`xec update local-auto` 會重複使用已驗證的 `--dry-run` 計畫，`copyRuntimeTree` 會重疊執行獨立的套件複製並保留 Node 22 二進位檔，[SDK 復原映像](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會將 `>= 8 MiB` 的 `node_modules` 串流傳輸為具索引的格式 1 封存檔並在讀取端之間共用封存檔驗證，且 GitHub 原生建置會以有界範圍下載（`xec update fetch --baseline-catalog`）。 |
| 強化 Prism 焦點／分頁／確認防護與 Console 推出協調 | [Prism](../frontend/prism/components.md) 封裝了 `Select`/`TextField` 與 `Field.Select` 以在快速重新開啟時重設選單焦點而不重新掛載、在 `AdminDataTable` 重新整理期間保留已鍵控列的焦點、在固定時隱藏每頁筆數選擇器（`usePageSizeOptions`），並同步防護 `ConfirmDialog` 以防止重複送出／關閉。[Console](../omnitron/console.md) 會記錄每個分頁的送出標記以阻擋重複部署／推出、在不重新傳送啟動指令的情況下輪詢未確認的啟動、回報 `preflightSelectionRevision`，並在載入失敗時保持先前 Pipelines 頁面可存取。 |

## 0.4.46 發布內容 {#release-0-4-46}

| 領域 | 檢查重點 |
| --- | --- |
| 持久化有界儲存核准並協調中斷的任務 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 與 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 讓受信任的排程器能夠持久化以 HMAC 密封的有界核准（預設 `1024` 筆項目、`25.75 MiB` 配額、`StorageJournalFullError`）、透過 `observedSettlement: true` 與全新的寫入後結算（`settleStorage({ ticket, outcome, snapshot })`）保留共用容量、在結算前驗證目前擁有者、在最後一次收據讀取時若存取權過期仍保留結算資格，並依業務 ID 復原中斷的工作（`reconcile`）。需要私有的 `0700` POSIX 目錄與 `node:sqlite` 防禦模式（已測試基準：Node.js `24.13.0`，[相容性](../reference/compatibility.md)）。 |
| 在指標擷取期間保護虛擬主機保留空間並限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 會在開啟 PostgreSQL 指標寫入交易前檢查 `vm` 與 `backing` 儲存根目錄並扣除未結算的保留空間（在保留清理持續執行期間額外保留 `1/16` 空間），透過 `3×`/`2×` 遲滯調整封存週期（壓力下為 `60 s`，在裕度充足的情況下進行並行 `/metrics` 抓取時為 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清楚回報 `sampledOut` 而不發出警告，並從 `getLatest()` / `getSnapshot()` 排除匯出器抓取量測指標。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限為 `flushInterval` 的有界自動排清重試退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目的地並強制執行明確的寫入／刪除收據 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 與 `assertDestination`，以在每次請求與重試前固定儲存貯體、明確的 HTTP/HTTPS 來源、區域與定址模式；新增了 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在分派後發生模稜兩可的失敗時拋出 `S3PutOutcomeUnknownError`，在缺少／空白 ETag 時拋出 `S3PutAcknowledgementError`）；並在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中強制執行嚴格的每批次 1 對 1 金鑰核對。 |
| 在 Prism `AdminDataTable` 中區分初始讀取、重新整理與空白頁面 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增了選擇性啟用的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 與 `paginationLabels.previousPage`：透過抑制過早的總數來保持待定頁面處於中性狀態、在重新整理期間使用 `inert` 加上捕獲階段 portal 阻擋來將已確認的列維持唯讀（同時保留 `Tab`/`Escape`）、要求呼叫端在查詢或範圍變更時清除列並切換為 `loading`，並在後續的空白頁面上保留往回的 `Previous page` 導覽。 |
| 驗證 SHA-1/SHA-256 消費者提交並保留首次轉換的 Prism 回滾修補 | [SDK 轉換與 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 支援驗證 SHA-1（40 位十六進位）與 SHA-256（64 位十六進位）格式的完整消費者 Git 物件 ID，同時維持框架提交為 SHA-1；在沒有先前 SDK 收據的首次限定範圍登錄檔轉換中，可保留一個確切已提交的 `@omnitron-dev/prism` 修補以供回滾使用（`plan.before.rollbackPatch` 與 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且僅包含完整性的鎖定檔案套件項目會明確加以建模。 |

## 0.4.45 版本更新內容 {#release-0-4-45}

| 領域 | 檢查項目 |
| --- | --- |
| 強化本機儲存准入控制、原生探針與 Docker 復原 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 透過持續性控制器預留機制管制並行磁碟與 MinIO 空間增長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探針（`probe-unverified`）與 Console 的**檢查空間** / **尚未就緒**狀態可驗證新啟動容器的健康檢查；本機 Docker exit-255 復原機制與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原簽出閘道器。 |
| 新增叢集容量原則、Fleet 配置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 可計算複本預算，並在跨越保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 可管理精確端點的配置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增可折疊的**依專案**儀表板群組、「設定」與「備份」中可加入書籤的 `?tab=` 連結、共用指標歷史記錄讀取器、**複本容量**、**移除註冊**、附帶審查摘要的範圍化**發行版本 → 清理**功能，以及依對話隔離的 Studio 草稿機制。 |
| 統一無人值守部署、Linux 直接升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 可協調直接的冷態 A→C Linux 系統替換（包含 systemd 249，以及透過 `service system-preview` 與 `fleet rollout system-preview` 進行 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 可確認 APFS-UUID 收據上的保留啟動與 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 可驗證已準備的本機發行版本遷移，而 `--add-application` / `--return-expansion` 則支援可逆的單一應用程式擴充。 |
| 強化 Titan 容錯移轉、截止時間、串流、指標、儲存與程序管理 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現在預設僅嘗試一次，且必須在每次呼叫時傳入 `hints.idempotent: true` 才會觸發容錯移轉；另新增 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸層透過 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 截止時間；[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增限定方法範圍的 ES256 讀取權杖；[`PreparedWork`](../titan/application/shutdown.md) 負責管制 `activation: 'after-ready'`；[`checkResponseCompatibility`](../titan/validation/contracts.md) 則會檢查推出順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增受限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、預先緩衝標籤預算與強化的 `MetricsRpcService` 權限；[`titan-storage`](../titan/modules/storage.md) 修正了 `S3Adapter.exists()` 的錯誤傳遞，並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作了 `heartbeat.maxMissed` 與未確認產生程序的交接機制；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 在銷毀時關閉由模組擁有的獨立 Redis 執行個體。 |
| 確認 Netron 訂閱、讀取修訂版，並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被動停用 `useQuery` 觀察者，以及已確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名後端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 框架封裝，以及強化的多分頁主導者選舉（`pagehide`/`freeze` 交接、心跳檢查、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應，從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，並新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 會驗證搜尋錨點並顯示缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 版本更新內容 {#release-0-4-44}

- **0.4.44** 引入了受限的本機儲存批次預留機制（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱以及 `QueryRead` 修訂版。**0.4.45** 則完成了 Linux 直接 A→C 部署路徑、已準備的本機發行版本遷移（`infra migrate --release --ledger`）、macOS APFS 磁碟區 UUID SDK 收據、Console 的**依專案**分組與**檢查空間** / **尚未就緒**診斷功能，並將工作區版本鎖定升級至 pnpm `12.31.0`、Xec `^0.13.11` 與 Kysera `0.10.8`。

## 0.4.43 版本更新內容 {#release-0-4-43}

| 領域 | 檢查項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探針憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增選用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報篩選至目前容器執行個體的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發行閘道時間、平行化 SDK 保留處理並追蹤登錄基準線 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定了每個閘道的截止時間（`1..1440` 分鐘，預設 `120` 分鐘），該設定會固定於 Git 並在每個閘道執行前重新檢查。SDK 保留處理會以平行方式複製與計算雜湊值，並每 2 秒輸出進度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`）；而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)則會同時驗證候選與回滾成品，以及守護程序的 `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯與掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 將 Lumen 的工具與資源附加至應用程式擁有的 `McpServer`，具備每個工具 128 個元素的限制與原子性衝突回滾。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`、`CodeBlock` 會中止已被取代的語法突顯並折疊未套用樣式的尾端、`DocumentCode` 會進行增量重新整理，而 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 會在分頁邊界中止已取消的 SQL 掃描。 |
| 強化 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代合併並行的快取檢查，並隔離已捨棄的資料庫／Redis 驅動程式探針。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會隔離巢狀／外部交易，並將 PostgreSQL 完成重試限制為直接的 `40001`/`40P01` 錯誤。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、達 50,000 個標籤對時僅寫入 L1 的溢位處理、`IL2CacheAdapter.expiresAt`、具絕對截止時間的序列化回寫以及裝飾器隔離機制。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在執行 `before` 攔截器後對已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離敏感瀏覽器讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失焦時同步清除私密資料，且不參與 SSR 反序列化。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在針對 HTTP `429` 要求 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 會強制執行 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 只會延遲載入已設定的傳輸層。 |
| 精簡 Prism 路由套件並改善無障礙功能 | Prism 新增了九個目標子路徑，包含固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器無關的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 與 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 版本更新內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取之前套用伺服器端轉譯的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共用並行讀取。Titan 會回報准入計數器並觀察重試時間視窗。
- 管理員可在 CLI 或 Console 中分別重設指標與操作日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷啟動後檢視本機閘道器變更，無須啟動應用程式。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 透過獨立資料擁有者預演累加式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專屬 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現有版本、候選版本及相容回退版本，並搭配寫入端隔離（writer fencing）、每月分區檢查與持久化復原回執。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 可暫存同 SDK 處理常式的回退流程，而 `reviewRegistryCliRelease` 則會驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 與 `afterMigrationPrefix` 回呼函式，共用單一工作階段諮詢鎖（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則會套用包含目標本身的前置遷移。 |
| 針對即時文件與結構化審核工作流程進行協作 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 透過 14 個遷移（`lumen_001`–`lumen_014`）將 `LumenService` 擴充至 38 個 RPC 方法：支援具備可接續游標的範圍編輯、修訂紀錄與還原、錨定討論與提及、修訂建議、條件式審核路徑／階段／法定人數／提醒／升級／重新平衡、審核總覽／分析串流、個人收件匣已讀回執，以及多執行個體 Redis 選取區同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md) 新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 公式／表格，以及 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 以實現精確的 UTF-16 原始碼至純文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增 `CorpusGraph` 數學出版物與多重證明支援度重算功能（[Lumen 概觀](../lumen/overview.md#mathematical-publications)）。 |
| 在存取權限撤銷時清除過期快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在收到最終的 401/403 回應時清除一般與無限查詢項目及 `keepPreviousData`，並在 `setError` 時取消待處理的讀取請求；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）同時匯出 `errorStatus` 與 `isAuthError`。 |
| 在 [Console](../omnitron/console.md) 中分類處理警示、流程、容器、追蹤與儀表板 | 整合警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本保護（`expectedRevision`）、容器操作的 `expectedContainerId` 繫結、從日誌導覽至追蹤、專案與管線搜尋、過期就緒狀態到期處理，以及鍵盤儀表板編輯功能。 |

## 0.4.40 版更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務歸類為五個區段。全新的 **Backups** 頁面（`/backups`）顯示覆蓋率、可搜尋的封存紀錄與操作回執。編輯節點的 SSH 目的地會清除先前的憑證，並要求明確重新選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會將兩個 Git 提交之間的單一 `lua/*.lua` 變更與線上掛載的檔案進行比對審查，並在保留容器的情況下驗證替換後的 OpenResty 背景工作程序（worker）。 |
| 復原遭拒絕的直接閘道上傳 | 接收端會以已註冊的服務帳號身分寫入傳入的封存檔（`0600`），並在發佈前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒絕後進行一次經審查的純靜態重試。 |
| 接續中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管服務，並在還原後的來源結束執行後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限制優雅關機時間 | 直接呼叫 `app.stop({ timeout })` 時，會在排空、勾點、關機任務、資源釋放、Netron 停止及清理處理常式之間共用單一單調遞增期限（monotonic deadline）。 |
| 維持 UI 中焦點與捲動行為的可預期性 | 當切換為桌面版檢視時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉抽屜並釋放焦點陷阱與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會根據其標題為展開後的對話方塊加上標籤，並將焦點返回至「展開」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已聚焦面板處於啟用狀態，並在指標按下期間延後面板收合。 |

## 0.4.39 版更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交作業現在會等待每一筆確認訊息，並在失敗時立即停止。每個批次僅可使用一次，並需對先前的影響進行協調校正。 |
| 保留開啟未儲存的工作內容 | [Prism 更新通知](../frontend/prism/components.md#update-notices)區分了新建置與資源載入失敗的狀況。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留編輯器狀態的同時重新載入頁面。 |
| 診斷重新啟動狀況 | 讀取就緒狀態時請使用[啟動世代（launch generation）](../omnitron/console.md#which-launch)。日誌紀錄可跨越多個重新啟動週期。拒絕存取會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型並共用相同的 CSS URL。Prism 會在啟用前先將目前頁面定位於側邊欄中。 |
| 審查較新的分支 | 針對單一更新[同時釘選兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄將維持在原位。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測結果驗證完整的歷史回執。原生傳遞會同時編列封存檔驗證與解壓縮的資源預算。 |

## 0.4.38 版更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 環境無需登入即可[下載套件](../getting-started/package-registry.md)。發佈套件仍須透過受管理的發佈者進行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓產生端能在將發件匣項目標記為已傳遞之前，等待即時監聽器完成處理。消費端仍需自行處理重複事件。 |
| 更新閘道 | 經審查的[閘道變更](../omnitron/releases.md#prepare-gateway)可在相容主機上暫存一個現有的 OpenResty Lua 模組。審查範圍涵蓋執行中的背景工作程序、兩組目錄樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不足以授權執行復原（rollback）。 |
| 復原發佈狀態 | 若僅遺失 GitHub 版本發佈，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道可在切換前先暫存新的靜態資產。請先檢查[版本准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換流程，並支援在應用程式持續執行期間準備復原快照。
- **0.4.32** 在 Lumen 中新增了支援鍵盤無障礙操作的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版更新內容 {#release-0-4-17}

| 領域 | 變更內容 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行金鑰（passkey）並離線保存單次使用復原碼。隨後已配對的應用程式即可替換擁有者密碼並撤銷先前的工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 發佈版本可要求使用隨應用程式一同提交的 SDK 封存檔。在本機開發完成後，請使用 `omnitron sdk vendored` 還原該發佈套件，並使用 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選取](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與字面百分比逸出字元的索引鍵。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版更新內容 {#release-0-4-16}

| 領域 | 變更內容 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可使用接收節點的啟動結果與已檢查檔案進行重試。部分啟動會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件 | Lumen 在 HTML、Markdown 與 PDF 輸出中皆會保留表格標頭與欄對齊方式。程式碼註解在兩種佈景主題下皆保持清晰可讀。麵包屑導覽從第一個算繪的頁面起即會跟隨目前啟用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者清單重建時，Prism 會保留子元件狀態。Netron 會在每個用戶端間隔離預設記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知 | 在啟動期間關閉 Rotif 會釋放等待中的發佈端。多程序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版更新內容 {#release-0-4-15}

| 如果您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立工作間、指派主持人並連線本機配接器。成員可共用筆記並承接指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化作業流程 | 繪製流程圖、預覽範例事件並在啟用前審查下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以供自行審查。[事件流程](../omnitron/flows.md) |
| 查明節點觸發儲存警示的原因 | 在 Console 中檢視回報該警示的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會在頁面之間讓出執行權，且無需載入算繪器即可提供已發佈的世代版本服務。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此發佈亦涵蓋控制器更新、發佈保留、Netron React 與 Prism 的相關改進。如需完整清單與更早期的發佈紀錄，請參閱[儲存庫變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)。

## 將安裝對應至其來源 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤。其資訊清單宣告了支援的執行時期與對等相依套件範圍。
3. 對於描述為 **main** 的變更，在依賴它們之前請先檢查所指明的提交。**Design proposal**（設計提案）表示該規格仍有待實作的工作。

### 套件版本如何對齊 {#per-package-versioning}

Xec 發布工作流程在準備發布時，會將撰寫好的 **Unreleased**（未發布）說明提升至帶版本號的區段。此儲存庫對所發布的套件組使用單一發布版本號。諸如 Xec 與 Kysera 等獨立專案則擁有各自的版本發布歷史。[發布流程](./contributing.md#release-process)

### 1.0 前版本的相容性 {#pre-10-exception}

1.0 前的次版本可能會變更公開合約。在升級獨立部署的服務時，請同時檢查您的用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

閱讀這段期間內的變更日誌項目、鎖定您的相依性圖譜，並測試您專案所使用的路徑。執行時期更新同時也需要相容的應用程式建置版本與經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您應用程式所使用的路徑，比較兩個標籤版本的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的過渡方式並標示出提議中的設計。

### 檢查支援狀態 {#support-windows}

有關執行時期的需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了接受漏洞回報的受支援發布版本線。

## 追蹤版本發布 {#subscribe-to-releases}

### 發布日期 {#release-cadence}

請以 Git 標籤來確定版本的發布日期。[套件登錄檔](../getting-started/package-registry.md)記錄了已遷移封存檔的匯入時間。比較各個版本時，請檢查確切的套件版本與完整性。

GitHub 提供了[版本發布封存](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立檢查某個套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
