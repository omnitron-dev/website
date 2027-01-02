---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 各版本的新增與變更內容、對應原始碼位置，以及升級規劃指南。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "62ce4ac855c01b6b"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.48](https://github.com/omnitron-dev/omni/tree/v0.4.48) 中的 35 個套件。
本頁面重點列出會影響設定、應用程式碼與維運的變更。
若要查看所有發佈版本，請參閱[完整變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)。

## 0.4.48 版本發佈內容 {#where-to-find-release-notes}

| 領域 | 檢查項目 |
| --- | --- |
| 繫結受信任的儲存執行器、附證據日誌與預檢作業涵蓋率 | 新增的 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）會將單一受信任的執行器附加至專用的已安裝 Titan 工作者（worker），並在關機前結算附加狀態；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 會傳遞確切載入的根建構函式。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、唯讀的 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在容量拒絕期間保留就緒預留直到呼叫 `declineReady` 的機制；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 可在不預留空間的情況下檢查涵蓋率（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 會在結算配額前拒絕非 200 回應或含下界參數（`StartAfter`/`Delimiter`）的 S3 清單分頁。 |
| 強化選用式 JSON-RPC 健康檢查探針與原生探針驗收 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增選用的 `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` 整個行程群組看門狗，搭配串流式 `jq --stream` 以拒絕重複的頂層封套欄位及巢狀深度 `> 64`），且冷啟動基礎設施預覽會區分 `'probe-pending'` 與 `'probe-unverified'`，讓未變更的即時配置能在啟動後觀察期限內完成結算。 |
| 在確認驗收後淘汰過時封存檔、重複上傳與本機快取 | 控制器預設私人存放區中已確認的部署會自動[淘汰未被引用的過時應用程式封存檔](../omnitron/releases.md#retain-recoverable-artifacts)（僅在兩次確認替換後才釋放已消耗的授權，同時保留回溯資料、`statics/`、資訊清單與準備紀錄），重複的遠端準備作業會重複使用已驗證的路徑而不建立額外的 UUID 目錄，[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 會將驗收後清理工作交由分離的工作者（`runtime/accepted-cleanup.json`）處理，跨未中斷的擁有者交接鏈釋放本機角色參照，而 Linux 驗收僅淘汰已驗證的重複收件匣/接收端上傳項目與單一無效的 `.install-*` 複本。 |
| 完善 Linux 系統／使用者配對註冊、封裝、磁碟用量與範圍下載 | `OmnitronNodes`（56 個方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 與 `sealSystemPreparation`，同時加入 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及針對 GitHub 發佈下載（`xec release --receive`）的[有界範圍復原](../omnitron/release-readiness.md#final-npm-qualification)。SDK 檢查透過動態工作者借用最多可重疊三個根目錄，而本機相依性重複使用現已延伸至 `pnpm exec` 簽出目錄、單一增量式子路徑匯出與 APFS 存放區寫入順序。 |
| 跨 Prism 表格、對話框、篩選器與可捲動分頁保留鍵盤焦點 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 會在展開的詳細資料列中保留具鍵值焦點（`data-keyed`）、跨分頁載入與空白後續分頁還原鍵盤分頁焦點、在中斷的讀取作業發生時關閉開啟的每頁筆數選單，並為群組鍵加上前綴（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 會在忙碌時將焦點救回 `[role="dialog"]` 並忽略長按 Enter 的重複觸發；`<TableViewport>` 會略過巢狀 `combobox`/`option` 控制項與長按按鍵重複；`<FilterToolbar>` 會將防抖（debounced）搜尋編輯繫結至 `searchKey`；可捲動的 `<Tabs>` 則會維持內嵌焦點外框不被裁切（`outlineOffset: -4`）。 |

## 0.4.47 版本發佈內容 {#release-0-4-47}

| 領域 | 檢查項目 |
| --- | --- |
| 撤回未認領的儲存作業、復原已證實的認可並隔離交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `declineReady`（將未認領的 `'ready'` 作業以原子操作轉換為 `'withdrawn'` 並確認 `declined-ready` 結算）與 `recoverCommitted`（在嚴格較新的執行授權下發生非預期的隔離擁有者遺失後進行單次嘗試結算）。`runStorageBatch` / `bindStorageJob` 會在執行前透過 `storageStatus` 驗證已保存的 `jobVersion`、`withdrawalDigest` 與 `outstandingTopology`，且背景服務（daemon）會在交接或重新啟動前排空未結算的儲存保留（`StorageAdmission.assertDrained()`）。 |
| 新增有界 S3 前綴掃描、單次嘗試版本刪除與路由驗證 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界、無快取的 `ListObjectsV2` 清查，於分頁不完整或排序錯誤時失敗）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（於未確認刪除時擲出 `S3DeleteVersionOutcomeUnknownError`，絕不退回僅依鍵刪除），以及針對單次嘗試 `PUT`、`HEAD` 與 `GET` 強化的固定目的地金鑰／方法／路徑／主機檢查。 |
| 在單一 Fleet 審查下暫存並移轉 Linux 使用者管理員服務 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增 `user-operator`、`user-pair-prepare`、`user-pair-import` 與 `user-pair` 操作（由 `OmnitronNodes` 管理 RPC 與 `stack maintenance --user-hold` 支援），而 [`xec host-operator --user-pair` 與 `xec update deploy`](../omnitron/cluster.md) 則在單一部署審查（`verifyManagedBoot`）下協調 `kind: 'user'` 後端暫存與常駐使用者管理員交接，並加入 `fleet rollout system-transition observe-external` 與 `xec update supersede-deploy` 以協調獨立驗收的安裝。 |
| 重複使用已驗證的本機執行時期、增量建置與共用 SDK 封存檔 | 僅涉及控制器的變更會保持無關的 Turbo 建置鍵不變（`OMNITRON_DEV_BUILD_ENV` 可將額外的建置環境變數列入允許清單），`xec update local-auto` 會重複使用已驗證的 `--dry-run` 計畫，`copyRuntimeTree` 會重疊執行獨立的套件複製並保留 Node 22 二進位檔，[SDK 復原映像檔](../omnitron/releases.md#local-sdk-development-and-registry-deployments)會將 `>= 8 MiB` 的 `node_modules` 串流傳輸為具索引的格式 1 封存檔，並在多個讀取端之間共用封存檔驗證，而 GitHub 原生建置則改以有界範圍下載（`xec update fetch --baseline-catalog`）。 |
| 強化 Prism 焦點／分頁／確認防護與 Console 部署協調 | [Prism](../frontend/prism/components.md) 包裝了 `Select`/`TextField` 與 `Field.Select`，使其在快速重新開啟時重設選單焦點而不重新掛載、在 `AdminDataTable` 重新整理期間保留具鍵值資料列焦點、在每頁筆數固定時隱藏選取器（`usePageSizeOptions`），並同步防護 `ConfirmDialog` 免於重複送出或關閉。[Console](../omnitron/console.md) 會記錄各分頁的送出標記以阻擋重複的部署／推出作業、輪詢未確認的啟動而不重新傳送啟動命令、回報 `preflightSelectionRevision`，並在載入失敗時讓先前的 Pipelines 頁面仍可存取。 |

## 0.4.46 版本發佈內容 {#release-0-4-46}

| 領域 | 檢查項目 |
| --- | --- |
| 保存有界儲存核准並協調中斷的作業 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 與 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 讓受信任的排程器可保存 HMAC 密封的有界核准（預設 `1024` 筆項目、`25.75 MiB` 配額、`StorageJournalFullError`）、透過 `observedSettlement: true` 與即時寫入後結算（`settleStorage({ ticket, outcome, snapshot })`）預留共用容量、在結算前驗證目前擁有者、在最終收據讀取時若存取權過期仍保留結算資格，並依業務 ID 復原中斷的工作（`reconcile`）。需要私人的 `0700` POSIX 目錄與 `node:sqlite` 防禦模式（測試基準：Node.js `24.13.0`，[相容性](../reference/compatibility.md)）。 |
| 在指標擷取期間保護虛擬主機預留空間並限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 會先檢查 `vm` 與 `backing` 儲存根目錄並在開啟 PostgreSQL 指標寫入交易前扣除未結算的預留（在保留機制持續執行的同時額外維持 `1/16` 預留空間）、以 `3×`/`2×` 遲滯調整封存頻率（壓力下為 `60 s`，餘裕充足時並行 `/metrics` 抓取為 `5 s`）、在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中乾淨回報 `sampledOut` 而不發出警告，並從 `getLatest()` / `getSnapshot()` 排除匯出器抓取量測值（scrape gauges）。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、以 `flushInterval` 為上限的有界自動清除重試退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目的地並強制執行明確的寫入／刪除收據 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增 `S3Destination`、`S3Adapter.createVerified` 與 `assertDestination`，以在每次請求與重試前固定儲存貯體、明確的 HTTP/HTTPS 來源、區域與定址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（於分派後發生不明確失敗時擲出 `S3PutOutcomeUnknownError`，於缺少或空白 ETag 時擲出 `S3PutAcknowledgementError`）；並在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中強制執行嚴格的逐批次 1 對 1 金鑰核對。 |
| 在 Prism `AdminDataTable` 中區分初次讀取、重新整理與空白分頁 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增選用的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 與 `paginationLabels.previousPage`：透過抑制過早顯示總數讓待處理分頁保持中性、在重新整理期間使用 `inert` 搭配擷取階段 portal 阻擋讓已確認的資料列維持唯讀（同時保留 `Tab`/`Escape`）、要求呼叫端在查詢或範圍變更時清除資料列並切換至 `loading`，並在空白的後續分頁保留向後的 `Previous page` 導覽。 |
| 驗證 SHA-1/SHA-256 消費端認可並保留首次轉換的 Prism 回溯修補 | [SDK 轉換與 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會同時驗證 SHA-1（40 個十六進位字元）與 SHA-256（64 個十六進位字元）格式的完整消費端 Git 物件 ID，同時維持架構認可為 SHA-1；沒有先前 SDK 收據的首次限定範圍登錄檔轉換可保留單一確切已認可的 `@omnitron-dev/prism` 修補以供回溯（`plan.before.rollbackPatch` 與 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且僅具完整性的鎖定檔套件項目會被明確建模。 |

## 0.4.45 版本更新內容 {#release-0-4-45}

| 領域 | 檢查項目 |
| --- | --- |
| 強化本機儲存准入、原生探測與 Docker 復原 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 透過持續性的控制器保留機制管控並行磁碟與 MinIO 成長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探測（`probe-unverified`）與 Console 的 **Check space** / **Not ready** 會驗證全新容器的健康檢查；本機 Docker exit-255 復原與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原 checkout 閘道器。 |
| 新增叢集容量策略、Fleet 放置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 會計算副本預算，並在超過保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 管理精確端點的放置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增了可收合的 **By project** 儀表板群組、Settings 與 Backups 中可加入書籤的 `?tab=` 連結、共享的指標歷史讀取器、**Replica capacity**、**Remove registration**、具備檢視摘要的限定範圍 **Releases → Prune**，以及個別對話的 Studio 草稿隔離。 |
| 統一無人值守部署、直接 Linux 升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 協調直接的冷 A→C Linux 系統替換（包含透過 `service system-preview` 與 `fleet rollout system-preview` 進行的 systemd 249 與 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 在 APFS-UUID 收據上確認保留啟動與 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 驗證已準備好的本機版本遷移，而 `--add-application` / `--return-expansion` 則支援可逆的單一應用程式擴展。 |
| 強化 Titan 容錯移轉、期限、串流、指標、儲存與 PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現在預設僅嘗試一次，且需要每次呼叫提供 `hints.idempotent: true` 才會進行容錯移轉；並新增 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸層透過 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 期限，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增限定方法範圍的 ES256 讀取權杖，[`PreparedWork`](../titan/application/shutdown.md) 管控 `activation: 'after-ready'`，而 [`checkResponseCompatibility`](../titan/validation/contracts.md) 會檢查部署推出順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增受限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、緩衝前標籤預算與強化的 `MetricsRpcService` 權限授與；[`titan-storage`](../titan/modules/storage.md) 修正了 `S3Adapter.exists()` 的錯誤傳播並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作了 `heartbeat.maxMissed` 與未確認衍生程序的交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 會在銷毀時關閉模組擁有的獨立 Redis。 |
| 確認 Netron 訂閱、讀取修訂版並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、無 `queryFn` 的被動停用 `useQuery` 觀察者，以及已確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名後端排空、`HttpRefusalError`、位置型 `WebSocketPeer` 框架封裝與強化的多分頁領導者選舉（`pagehide`/`freeze` 交接、心跳、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應，從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 驗證搜尋錨點並呈現缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 版本更新內容 {#release-0-4-44}

- **0.4.44** 引入了受限的本機儲存批次保留機制（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱以及 `QueryRead` 修訂版。**0.4.45** 完成了直接 Linux A→C 部署路徑、已準備的本機版本遷移（`infra migrate --release --ledger`）、macOS APFS 磁碟區 UUID SDK 收據、Console 的 **By project** 分組與 **Check space** / **Not ready** 診斷功能，並將工作區固定版本升級至 pnpm `12.31.0`、Xec `^0.13.11` 與 Kysera `0.10.8`。

## 0.4.43 版本更新內容 {#release-0-4-43}

| 領域 | 檢查項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探測憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增選用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 回報篩選為目前容器實例的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發布閘門、平行化 SDK 保留與追蹤登錄基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定了固定於 Git 並在每個閘門前重新檢查的個別閘門期限（`1..1440` 分鐘，預設 `120` 分鐘）。SDK 保留機制會平行複製並計算雜湊，每 2 秒輸出進度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 驗證已接受的 `local-sync` 更新鏈（`registrySdk`）；而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)則會同時驗證候選與回滾產物以及 guardian `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯／掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 將 Lumen 的工具與資源附加至應用程式擁有的 `McpServer`，具備每工具 128 個元素的限制與不可分割的衝突回滾機制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`，`CodeBlock` 會中止被取代的突顯處理並折疊未設定樣式的尾端，`DocumentCode` 支援漸進式重新整理，而 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 會在分頁邊界中止已取消的 SQL 掃描。 |
| 強化 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代合併並行的快取檢查並隔離已放棄的 DB/Redis 驅動程式探測。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 隔離巢狀／外部交易，並將 PostgreSQL 終結重試限制於直接的 `40001`/`40P01` 錯誤。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、達 50,000 個標籤對時僅寫入 L1 的溢位寫入、`IL2CacheAdapter.expiresAt`、具備絕對期限的序列化回寫以及裝飾器隔離。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後對已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離敏感瀏覽器讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失焦時同步清除私人資料，且不參與 SSR 脫水（dehydration）。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在要求 HTTP `429` 必須設定 `idempotent: true`，HTTP 驗證重試則要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 強制執行 `Retry-After` 下限，而 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 僅延遲載入已設定的傳輸層。 |
| 精簡 Prism 路由套件並改善無障礙體驗 | Prism 新增九個特定子路徑，包含固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 與 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 版本更新內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取前套用伺服器渲染的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共享並行讀取。Titan 會回報准入計數器並觀察重試視窗。
- 管理員可在 CLI 或 Console 中分別重設指標與操作日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷啟動後無需啟動應用程式即可檢視本機閘道器變更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 使用獨立資料擁有者演練增量式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專用的 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現有版本、候選版本及相容的回退版本，並搭配寫入端隔離保護（writer fencing）、每月分區檢查以及持久化的復原收據。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存相同 SDK 的處理常式回退，而 `reviewRegistryCliRelease` 則會驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 與 `afterMigrationPrefix` 回呼，共用同一個工作階段諮詢鎖（advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則會套用包含目標本身的前綴遷移。 |
| 針對即時文件與結構化審查工作流程進行協作 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 將 `LumenService` 擴充至涵蓋 14 個遷移（`lumen_001`–`lumen_014`）的 38 個 RPC 方法：包含具備可續傳游標的範圍編輯、修訂版本紀錄與還原、錨點討論與提及、建議變更、條件式審查路由／階段／法定人數／提醒／升級／負載重平衡、審查總覽／分析串流、個人收件匣已讀回條，以及多執行個體 Redis 選取範圍同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格以及 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增了 `projectTextRange` 以進行精確的 UTF-16 原始碼至文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增了 `CorpusGraph` 數學出版品與多證明支援重算功能（[Lumen 概觀](../lumen/overview.md#mathematical-publications)）。 |
| 在存取權限撤銷時清除過時快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在最終收到 401/403 回應時清除一般與無限查詢項目以及 `keepPreviousData`，並在呼叫 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（與 `@omnitron-dev/prism/netron`）則與 `isAuthError` 一同匯出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分類處理警示、流程、容器、追蹤與儀表板 | 整合式警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本保護（`expectedRevision`）、容器動作的 `expectedContainerId` 繫結、從記錄跳轉至追蹤的導覽功能、專案與管線搜尋、過時就緒狀態到期處理以及鍵盤操作儀表板編輯。 |

## 0.4.40 版本更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務歸納為五個區段。全新的 **Backups** 頁面（`/backups`）顯示覆蓋範圍、可搜尋的封存紀錄以及操作收據。編輯節點的 SSH 目的地會清除先前的憑證，並要求明確重新選取。 |
| 重新載入本機閘道器 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會將兩個 Git 提交之間的單一 `lua/*.lua` 變更與線上掛載的檔案進行比對審查，並在保留容器的同時驗證替換後的 OpenResty 背景工作程式（worker）。 |
| 復原遭拒的直接閘道器上傳 | 接收端會以已註冊的服務帳戶身分寫入傳入的封存檔（`0600`），並在發佈前驗證檔案身分。[閘道器暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行經審查的單次僅限靜態資產重試。 |
| 恢復中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管程序，並在還原後的來源結束後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限制正常關機時間 | 直接呼叫 `app.stop({ timeout })` 會在排空、勾點（hook）、關機任務、資源釋放、Netron 停止與清理處理常式之間共用單一單調截止期限。 |
| 維持 UI 中焦點與捲動行為的可預測性 | 當桌面版面接管時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉其抽屜選單並釋放焦點鎖定（focus trap）與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會依據其標題標記展開後的對話方塊，並在關閉後將焦點返回至「展開」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已聚焦面板處於啟用狀態，並在指標按下期間延後面板收合。 |

## 0.4.39 版本更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 現在提交作業會等待每一筆確認訊息，並在失敗時停止。每個批次請僅使用一次，並對先前的影響進行協調（reconcile）。 |
| 保留開啟未儲存的作業 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會將新建置與失敗的資源載入分開處理。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留編輯器狀態的同時進行重新載入的功能。 |
| 診斷重新啟動狀況 | 讀取就緒狀態時請搭配使用[啟動世代](../omnitron/console.md#which-launch)。記錄歷史可以跨越多個重新啟動週期。存取遭拒時會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型並共用相同的 CSS URL。Prism 會在啟用前先將目前頁面定位於側邊欄中。 |
| 審查較新的分支 | 為單一更新[同時釘選兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄將維持在原位。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測機制驗證完整的歷史收據。原生交付（native delivery）會同時為封存檔驗證與解壓縮配置時間預算。 |

## 0.4.38 版本更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 環境現在可[免登入下載套件](../getting-started/package-registry.md)。發佈套件仍須透過受管理的發佈程式進行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 可讓產生者在將外寄匣（outbox）項目標記為已傳遞之前，先等待即時接聽程式完成處理。取用者仍須自行處理重複事件。 |
| 更新閘道器 | 經過審查的[閘道器變更](../omnitron/releases.md#prepare-gateway)可在相容的主機上暫存單一既有的 OpenResty Lua 模組。審查範圍涵蓋執行中的背景工作程式、兩個檔案樹狀結構以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不會授權執行回滾。 |
| 復原發佈狀態 | 若僅遺失 GitHub 版本發佈，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。既有的直接閘道器可在切換前先行暫存新的靜態資產。請先檢查[版本准入條件](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換機制，以及在應用程式持續執行的同時預先準備回滾快照的功能。
- **0.4.32** 在 Lumen 中新增了可透過鍵盤操作的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版本更新內容 {#release-0-4-17}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行密鑰（passkey）並離線保存單次使用復原碼。之後已配對的應用程式即可替換擁有者的密碼並撤銷先前的工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發佈可要求使用隨應用程式一同提交的 SDK 封存檔。在本機開發完成後，請使用 `omnitron sdk vendored` 還原該發行套件，並透過 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選取](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與常值百分比逸出字元的索引鍵。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新內容 {#release-0-4-16}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收節點的啟動結果與已檢查的檔案進行重試。部分啟動會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式間皆會保留表格標頭與欄對齊方式。程式碼註解在兩種佈景主題下皆保持清晰可讀。麵包屑導覽從第一個轉譯的頁面開始即會跟隨目前啟用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者（provider）清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間設定。[適用於 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 會釋放等待中的發佈者。多處理序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新內容 {#release-0-4-15}

| 若您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立討論室、選擇主導者並連接本機配接器。成員可共用筆記並接取指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化作業流程 | 繪製流程圖、預覽範例事件並在啟用前審查其下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以供自行審查。[事件流程](../omnitron/flows.md) |
| 找出節點發出儲存警示的原因 | 在 Console 中檢視回報該警示的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行轉譯期間會於頁面之間讓出執行權（yield），且無須載入轉譯器即可提供已發佈的世代內容。[轉譯大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留機制、Netron React 與 Prism。如需完整清單與早期版本資訊，請參閱[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.48/CHANGELOG.md)。

## 將安裝版本對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git tag。其中的資訊清單（manifest）宣告了支援的執行時期與同級相依性（peer dependency）範圍。
3. 對於標示為 **main** 的變更，請先檢查指定的 commit 再依賴它們。**設計提案**代表尚有待實作工作的規格。

### 套件版本的對齊方式 {#per-package-versioning}

Xec 釋出工作流程會在準備釋出版本時，將已撰寫的 **Unreleased** 註記提升至帶版本編號的區段。此儲存庫對發佈的套件組合採用單一釋出版本號。像 Xec 與 Kysera 等獨立專案則各自擁有自己的釋出歷程記錄。[釋出流程](./contributing.md#release-process)

### 1.0 之前的相容性 {#pre-10-exception}

1.0 之前的次要版本釋出可能會變更公開契約。升級獨立部署的服務時，請一併檢查用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀各個間隔版本的變更日誌項目、鎖定您的相依性圖表，並實際執行專案所使用的路徑進行驗證。執行時期更新也需要相容的應用程式建置與經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個標籤版本的變更日誌、公開宣告與遷移註記。[遷移指南](../titan/migrations/index.md)說明了具體的轉移步驟，並標示出尚在提案中的設計。

### 檢查支援範圍 {#support-windows}

關於執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了接受漏洞回報的受支援釋出版本線。

## 追蹤釋出版本 {#subscribe-to-releases}

### 發佈日期 {#release-cadence}

請使用 Git tag 來確認釋出版本的日期。[套件登錄檔](../getting-started/package-registry.md)記錄了已遷移封存檔的匯入時間。比對釋出版本時，請檢查確切的套件版本與完整性（integrity）。

GitHub 提供了[釋出封存檔](https://github.com/omnitron-dev/omni/releases)與 [Atom 摘要](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立檢查套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
