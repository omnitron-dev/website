---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 各版本的新增與變更內容、對應原始碼位置，以及如何規劃升級。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "258dcb38be25f86c"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx) 涵蓋了
[Omnitron 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49) 中的 35 個套件。
本頁面重點說明影響設定、應用程式程式碼與維運的變更。
如需查看所有版本的完整紀錄，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)。

## 0.4.49 版本內容 {#where-to-find-release-notes}

| 領域 | 檢查重點 |
| --- | --- |
| 隔離私有 Docker 服務群組並在背景工作前確認 Worker 就緒 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) 會建立 stack 本機端的無根（rootless）橋接網路，具備 `restart: 'no'`、固定的無根磁碟區、受限的 loopback [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必要服務提升（`IServiceOverride.critical: true`），以及嚴格的驗證探針（透過唯讀 `probe-netrc` 磁碟區設定 `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）；切換 `networkMode` 現在需要為啟用中的佈建器（provisioner）指定明確的變體。已安裝的 Worker 可透過 [`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（`RuntimeInternalGroupObservation` 含 `workersReady: boolean`）檢查其所屬群組，底層由 `@omnitron-dev/titan-pm` 上的 [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) 提供支援（需要子程序隔離、保留的 IPC 框架、`10_000` ms `AbortSignal` 期限）。 |
| 估算儲存餘裕、檢查計畫峰值並圍堵預先核准拒絕 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 匯出 `readStorageHeadroom`（基準 `StorageHeadroom` 以及合併資料／WAL／暫存空間的 `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology` 與 `storageSuccessor`；`OmnitronInfra`（28 個方法）新增 `guardStorageDecline` 並在 `storageStatus` 中擴充 `declineId` / `headroom`；`TrustedJournal` 新增 `unapprovedKey`、`declineUnapproved` 與 `readUnapprovedDecline`（在同一個日誌槽位中與 `approve` 進行原子性競爭，當核准贏得競爭時會將 `release: StorageDeclineRelease` 傳遞給 `declineReady`），而 `submitStorage` 會在分派前重新檢查確切的憑證（ticket）與每一個未結清的保留鎖定（hold）。 |
| 將已完成的資料庫查詢指標與健康探針分離 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) 匯出 `DatabaseQueryCounters` 與 `DatabaseQueryMetrics`，新增 `DatabaseModuleOptions.slowQueryThresholdMs`（預設 `500` ms）、`DatabaseManager.getMetrics(name?)` 與 `resetQueryMetrics(name?)`（獨立於 `resetPoolMetrics`），跨 Postgres/MySQL/SQLite 對 Kysely `executeQuery`/`streamQuery` 進行插樁（不擷取 SQL 或參數），透過 `AsyncLocalStorage` 隔離 `healthQueries`，並在 `DatabaseHealthIndicator.check().metrics` 回報彙總的 `available` / SHA-256 `generation` / 僅限應用程式的 `averageQueryTime`。 |
| 啟用空 Linux 主機、重新驗證已封存計畫並回收過時執行時期 | 全新的空主機 Linux systemd 從屬端啟用命令（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、單次使用已封存保留區重新驗證（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` — 57 個方法、`service system-revalidate`、`xec update revalidate-deploy`）、自動汰除已被取代的 Linux 系統／使用者執行時期（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、在確認提升後回收接收端發行封存檔（`OmnitronFileNode.confirmArchiveRetirement` — 2 個方法）、`xec host-usage --tree capacity`、`--native-archive` ZIP 重複使用，以及擱淺成品範圍下載補齊。 |
| 強化管線取消機制、完整 SHA-1/SHA-256 Git OID、Console 與 Prism 無障礙支援 | [`OmnitronPipelines`](../omnitron/automation.md) 追蹤 `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`）、將 `cancelRun` 回傳拓寬為 `{ success, status?, unconfirmed? }`、在接受收據前排空完整的核發端 stdout，並在 CLI、Fleet 與 [Console](../omnitron/console.md) 中扣留未確認的建置／部署收據（`isGitOid` 強制檢查符合格式的 40 位十六進位 SHA-1 或 64 位十六進位 SHA-256；Console 隔離 `shared/dto/internal-service.ts`）。[Prism](../frontend/prism/components.md) 新增 `DurationPicker.onValidityChange` + 嚴格 `1..9999` 整數驗證 + `labels`、`Drawer.closeLabel` + 自動 `aria-labelledby` + `useOverlayFocusReturn` 中的有序 `fallbackFocusRef` 陣列、`AdminDataTable.viewportRef` + 裁切水平焦點顯示 + 可換行的批次操作、`FilterToolbar` `aria-pressed` 與 `<fieldset>` 邊界、`ConfirmDialog` 已撤銷操作焦點防護、`Tabs` 延遲關閉安全性、`Field.Upload` 重設／拒絕清理、`FormAlert` 減少動態捲動，以及在 200% 文字縮放時為 `Button`/`Chip`/`TextField` 提供 `pxToRem` 縮放支援。 |

## 0.4.48 版本內容 {#release-0-4-48}

| 領域 | 檢查重點 |
| --- | --- |
| 繫結受信任的儲存執行器、具佐證日誌與預檢工作涵蓋檢查 | 全新的 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）會將單一受信任執行器附加至專用的已安裝 Titan Worker，並在關機前完成附加程序；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 會傳入確切載入的根模組建構函式。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、唯讀 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在容量拒絕期間保留已就緒預約直至呼叫 `declineReady`；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 在不預約空間的情況下檢查涵蓋範圍（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 會在結算配額前拒絕非 200 或帶下界條件（`StartAfter`/`Delimiter`）的 S3 清單分頁。 |
| 強化選擇性加入的 JSON-RPC 健康探針與原生探針驗收 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增選擇性加入的 `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` 完整程序群組看門狗 + 串流式 `jq --stream` 拒絕重複的頂層封套欄位與超過 `64` 層的巢狀深度），且冷啟動基礎設施預覽會區分 `'probe-pending'` 與 `'probe-unverified'`，讓未變更的運作中配置能在啟動後觀察期限內完成穩定。 |
| 在確認驗收後汰除過時封存檔、重複上傳與本機快取 | 控制器預設私有存放區中已確認的部署會自動[汰除未被引用的過時應用程式封存檔](../omnitron/releases.md#retain-recoverable-artifacts)（僅在兩次確認替換後才釋放已消耗的授權額度，同時保留回滾、`statics/`、資訊清單與準備日誌），重複的遠端準備程序會直接重複使用已驗證路徑而不再產生額外的 UUID 目錄，[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 會將驗收後清理工作交給獨立的 Worker（`runtime/accepted-cleanup.json`），跨未中斷的擁有者交接鏈釋放本機角色參照，且 Linux 驗收只會汰除經過驗證的重複收件匣／接收端上傳檔案及單一失效的 `.install-*` 複本。 |
| 完成 Linux 系統／使用者配對註冊、封存、磁碟用量與範圍下載 | `OmnitronNodes`（56 個方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 與 `sealSystemPreparation`，同時新增 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及針對 GitHub 發行版下載（`xec release --receive`）的[有界範圍復原](../omnitron/release-readiness.md#final-npm-qualification)。SDK 檢查支援最多三個根目錄重疊執行並搭配動態 Worker 借用，而本機相依套件重複使用已擴展至 `pnpm exec` 簽出目錄、單一附加子路徑匯出及 APFS 存放區寫入順序。 |
| 在 Prism 表格、對話方塊、篩選器與可捲動分頁籤中保留鍵盤焦點 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 會在展開的詳細資料列中保留具鍵值焦點（`data-keyed`）、跨分頁載入與空白後續分頁恢復鍵盤分頁焦點、在發生中斷讀取時關閉開啟的每頁筆數選單，並為群組鍵加上前綴（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 會在忙碌時將焦點救援至 `[role="dialog"]` 並忽略長按 Enter 的重複觸發；`<TableViewport>` 會略過巢狀 `combobox`/`option` 控制項與長按按鍵重複；`<FilterToolbar>` 會將防抖（debounced）搜尋編輯繫結至 `searchKey`；且可捲動 `<Tabs>` 會保持內嵌焦點外框不被裁切（`outlineOffset: -4`）。 |

## 0.4.47 發行內容 {#release-0-4-47}

| 領域 | 檢查重點 |
| --- | --- |
| 撤回未認領的儲存作業、復原已驗證的提交並隔離交接 | 位於 `@omnitron-dev/omnitron/storage-batch` 的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增了 `declineReady`（以不可分割操作將未認領的 `'ready'` 作業轉換為 `'withdrawn'` 並確認 `declined-ready` 結算）與 `recoverCommitted`（在嚴格更新的執行授權下發生非預期隔離擁有者遺失後的單次嘗試結算）。`runStorageBatch` / `bindStorageJob` 會在執行前透過 `storageStatus` 驗證已持久化的 `jobVersion`、`withdrawalDigest` 與 `outstandingTopology`，而常駐程式會在交接或重新啟動前排空未結算的儲存保留（`StorageAdmission.assertDrained()`）。 |
| 新增有界限的 S3 前綴掃描、單次嘗試版本刪除與路由驗證 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增了 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有界限且不快取的 `ListObjectsV2` 清單查詢，會在頁面不完整或排序錯誤時失敗）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（在未確認刪除時擲出 `S3DeleteVersionOutcomeUnknownError`；絕不退回為僅依鍵刪除），並強化了單次嘗試 `PUT`、`HEAD` 與 `GET` 的固定目的地鍵／方法／路徑／主機檢查。 |
| 在單一 Fleet 審查下暫存並轉移 Linux user-manager 服務 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增了 `user-operator`、`user-pair-prepare`、`user-pair-import` 與 `user-pair` 操作（由 `OmnitronNodes` 管理員 RPC 與 `stack maintenance --user-hold` 支援），而 [`xec host-operator --user-pair` 與 `xec update deploy`](../omnitron/cluster.md) 會在單一部署審查（`verifyManagedBoot`）下協調 `kind: 'user'` 後端暫存與常駐 user-manager 交接，另提供 `fleet rollout system-transition observe-external` 與 `xec update supersede-deploy` 以協調獨立接受的安裝。 |
| 重複使用已驗證的本機執行時期、增量建置與共用 SDK 封存檔 | 僅限控制器的變更會保留不相關的 Turbo 建置鍵不變（`OMNITRON_DEV_BUILD_ENV` 可將額外的建置環境變數列入允許清單），`xec update local-auto` 會重複使用已驗證的 `--dry-run` 計畫，`copyRuntimeTree` 會重疊執行獨立的套件複製並保留 Node 22 二進位檔，[SDK 復原映像檔](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會將 `>= 8 MiB` 的 `node_modules` 以已建立索引的 format-1 封存檔串流傳輸，並在讀取端之間共用封存檔驗證，而 GitHub 原生建置則會以有界限的範圍下載（`xec update fetch --baseline-catalog`）。 |
| 強化 Prism 焦點／分頁／確認防護與 Console 推展協調 | [Prism](../frontend/prism/components.md) 包裝了 `Select`/`TextField` 與 `Field.Select`，以便在快速重新開啟時重設選單焦點而無須重新掛載，在 `AdminDataTable` 重新整理期間保留帶有鍵值的資料列焦點，當每頁筆數固定時隱藏頁面大小選擇器（`usePageSizeOptions`），並同步防護 `ConfirmDialog` 以防止重複送出／關閉。[Console](../omnitron/console.md) 會記錄每個分頁的送出標記以阻擋重複的部署／推展，在不重新傳送啟動指令的情況下輪詢未確認的啟動，回報 `preflightSelectionRevision`，並在載入失敗時保持先前的 Pipelines 頁面可存取。 |

## 0.4.46 發行內容 {#release-0-4-46}

| 領域 | 檢查重點 |
| --- | --- |
| 持久化有界限的儲存核准並協調中斷的作業 | 位於 `@omnitron-dev/omnitron/storage-batch` 的 [`openStorageJournal` 與 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 讓受信任的排程器得以持久化經 HMAC 密封的有界限核准（預設 `1024` 筆項目、`25.75 MiB` 配額、`StorageJournalFullError`），以 `observedSettlement: true` 與即時的寫入後結算（`settleStorage({ ticket, outcome, snapshot })`）保留共用容量，在結算前驗證目前擁有者，當存取權限在最後一次讀取收據時過期仍保留結算資格，並依業務 ID 復原中斷的工作（`reconcile`）。需要私有的 `0700` POSIX 目錄與 `node:sqlite` 防禦模式（已測試基準：Node.js `24.13.0`，請參閱[相容性](../reference/compatibility.md)）。 |
| 在指標擷取期間保護虛擬主機保留空間並限制 Prometheus 抓取頻率 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 會在開啟 PostgreSQL 指標寫入交易前檢查 `vm` 與 `backing` 儲存根目錄並扣除未結算的保留空間（同時保留額外 `1/16` 的保留空間並持續執行保留清理），透過 `3×`/`2×` 遲滯機制動態調整封存頻率（壓力下為 `60 s`，在具備充裕餘裕的並行 `/metrics` 抓取時為 `5 s`），在 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清楚回報 `sampledOut` 而不產生警告，並將匯出器抓取計量（gauge）排除在 `getLatest()` / `getSnapshot()` 之外。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增了 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、以 `flushInterval` 為上限的自動排清重試退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目的地並強制執行明確的寫入／刪除收據 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增了 `S3Destination`、`S3Adapter.createVerified` 與 `assertDestination`，以便在每次請求與重試前固定儲存貯體（bucket）、明確的 HTTP/HTTPS 來源、區域與定址模式；新增了 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（在分派後發生不明確失敗時擲出 `S3PutOutcomeUnknownError`，在缺少或空白 ETag 時擲出 `S3PutAcknowledgementError`）；並在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中強制執行嚴格的每批次一對一鍵值帳務核對。 |
| 在 Prism `AdminDataTable` 中區分初始讀取、重新整理與空白頁面 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增了可選用的 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 與 `paginationLabels.previousPage`：透過抑制過早顯示總數讓待定頁面保持中立狀態，在重新整理期間使用 `inert` 搭配捕獲階段的 portal 阻擋來將已確認的資料列維持為唯讀（同時保留 `Tab`/`Escape`），要求呼叫端在查詢或範圍變更時清除資料列並切換至 `loading`，並在空白的後續頁面上保留向後返回的 `Previous page` 導覽。 |
| 驗證 SHA-1/SHA-256 使用端提交並保留首次轉換的 Prism 回滾修補程式 | [SDK 轉換與 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會同時驗證 SHA-1（40 位十六進位）與 SHA-256（64 位十六進位）格式的使用端完整 Git 物件 ID，同時維持框架提交為 SHA-1；在沒有先前 SDK 收據的首次範圍登錄檔轉換中，可保留一個精確提交的 `@omnitron-dev/prism` 修補程式供回滾使用（位於 `@omnitron-dev/omnitron/source-layout` 上的 `plan.before.rollbackPatch` 與 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且僅含完整性雜湊的 lockfile 套件項目會被明確建模。 |

## 0.4.45 發行內容 {#release-0-4-45}

| 領域 | 檢查重點 |
| --- | --- |
| 強化本機儲存準入、原生探測與 Docker 復原 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 會透過持久化的控制器保留空間來管制並行磁碟與 MinIO 成長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探測（`probe-unverified`）與 Console 的 **Check space** / **Not ready** 會驗證新容器的健康檢查；本機 Docker exit-255 復原與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原簽出閘道。 |
| 新增叢集容量原則、Fleet 放置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 會計算副本預算，並在跨越保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 管理精確端點放置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增了可摺疊的 **By project** 儀表板群組、Settings 與 Backups 中可加入書籤的 `?tab=` 連結、共用的指標歷史記錄讀取器、**Replica capacity**、**Remove registration**、具備審查摘要的範圍限定 **Releases → Prune**，以及個別對話的 Studio 草稿隔離。 |
| 統一無人值守部署、直接 Linux 升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 會協調直接冷替換的 A→C Linux 系統置換（包含透過 `service system-preview` 與 `fleet rollout system-preview` 進行的 systemd 249 與 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 會在 APFS-UUID 收據上確認保留啟動與 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 會驗證已準備的本機發行版本移轉，而 `--add-application` / `--return-expansion` 則支援可逆的單一應用程式擴展。 |
| 強化 Titan 容錯移轉、截止期限、串流、指標、儲存與 PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現在預設只進行一次嘗試，且需要每次呼叫指定 `hints.idempotent: true` 才會進行容錯移轉；另新增了 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸會使用 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 截止期限，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增了方法範圍的 ES256 讀取權杖，[`PreparedWork`](../titan/application/shutdown.md) 會管制 `activation: 'after-ready'`，而 [`checkResponseCompatibility`](../titan/validation/contracts.md) 則會檢查推展順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增了有界限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、緩衝區前標籤預算與強化的 `MetricsRpcService` 授權；[`titan-storage`](../titan/modules/storage.md) 修復了 `S3Adapter.exists()` 的錯誤傳遞並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作了 `heartbeat.maxMissed` 與未確認衍生程序的交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增了 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 會在銷毀時關閉模組所擁有的獨立 Redis。 |
| 確認 Netron 訂閱、讀取修訂版本並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增了 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、無須 `queryFn` 的被動停用 `useQuery` 觀察者，以及經確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增了具名後端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 框架處理，以及強化的多分頁領導者選舉（`pagehide`/`freeze` 交接、心跳、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應，從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，新增了 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 會驗證搜尋錨點並呈現缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 更新內容 {#release-0-4-44}

- **0.4.44** 導入了有上限的本機儲存體批次保留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱以及 `QueryRead` 修訂版本。**0.4.45** 完成了 Linux A→C 直接部署路徑、已準備的本機發布遷移（`infra migrate --release --ledger`）、macOS APFS 卷宗 UUID SDK 收據、Console 的 **依專案（By project）** 分組與 **檢查空間（Check space）** / **尚未就緒（Not ready）** 診斷功能，並將工作區固定版本升級至 pnpm `12.31.0`、Xec `^0.13.11` 及 Kysera `0.10.8`。

## 0.4.43 更新內容 {#release-0-4-43}

| 領域 | 檢查項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探測憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增選用設定 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報經篩選、僅針對目前容器執行個體的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發布閘道逾時、平行處理 SDK 保留並追蹤登錄檔基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定個別閘道的期限（`1..1440` 分鐘，預設 `120` 分鐘），固定至 Git 並在每個閘道執行前重新檢查。SDK 保留程序會平行執行複製與雜湊計算並每 2 秒輸出進度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`）；而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)則會同時驗證候選與復原成品，以及守護程序的 `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法高亮與掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 會將 Lumen 的工具與資源掛載至應用程式擁有的 `McpServer`，具備每個工具 128 個元素的上限與不可分割的衝突復原機制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`、`CodeBlock` 會中止已被取代的高亮處理並收合未套用樣式的尾端內容、`DocumentCode` 會進行增量重新整理，而 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 則會在分頁邊界中止已取消的 SQL 掃描。 |
| 收緊 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代合併並行快取檢查，並隔離已棄置的資料庫／Redis 驅動程式探測。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會隔離巢狀／外部交易，並將 PostgreSQL 完成階段重試限制為直接的 `40001`/`40P01` 錯誤。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、達到 50,000 組標籤配對時僅寫入 L1 的溢位寫入、`IL2CacheAdapter.expiresAt`、具絕對期限的序列化回寫以及裝飾器隔離。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後對已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離瀏覽器敏感讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失焦時同步清除私密資料，且不納入 SSR dehydration。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在針對 HTTP `429` 要求 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 會強制套用 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 僅會延遲載入已設定的傳輸方式。 |
| 精簡 Prism 路由套件並改善無障礙體驗 | Prism 新增九個特定子路徑，包含固定由左至右（fixed-LTR）的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 更新內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取前套用伺服器渲染的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共用並行讀取。Titan 會回報准入計數器並觀測重試視窗。
- 管理員可在 CLI 或 Console 中分別重設指標與營運記錄檔。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 可在冷啟動後不啟動應用程式的情況下，檢視本機閘道變更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 使用獨立資料擁有者預演加法式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專用的 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現有、候選與相容的回退版本，具備寫入端隔離、每月分割區檢查與持久復原收據。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存同 SDK 處理常式回退，且 `reviewRegistryCliRelease` 會驗證歷史登錄檔遷移程式。 |
| 在已認可的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 與 `afterMigrationPrefix` 回呼，共用同一個工作階段諮詢鎖定（advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則會套用包含目標本身的前置遷移。 |
| 即時文件協作與結構化審查工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 將 `LumenService` 擴充至跨 14 個遷移檔（`lumen_001`–`lumen_014`）的 38 個 RPC 方法：包含具備可接續游標的範圍編輯、修訂歷史與還原、錨定討論與提及、修改建議、條件式審查路由／階段／法定人數／提醒／升級／重新平衡、審查概觀／分析串流、個人收件匣已讀回執以及多執行個體 Redis 選取範圍同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格與 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤替代數學證明 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange` 以進行精確的 UTF-16 原始碼至文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增 `CorpusGraph` 數學出版品與多證明支援重新計算（[Lumen 概觀](../lumen/overview.md#mathematical-publications)）。 |
| 撤銷存取權限時清除過時快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在收到最終的 401/403 回應時清除一般與無限查詢項目及 `keepPreviousData`，並在呼叫 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）則會一併匯出 `errorStatus` 與 `isAuthError`。 |
| 在 [Console](../omnitron/console.md) 中分流處理警示、流程、容器、追蹤與儀表板 | 整合警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本防護（`expectedRevision`）、容器操作的 `expectedContainerId` 繫結、從記錄檔導覽至追蹤、專案與管線搜尋、過時就緒狀態到期以及鍵盤儀表板編輯功能。 |

## 0.4.40 更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務分組為五個區段。全新的 **備份（Backups）** 頁面（`/backups`）顯示涵蓋範圍、可搜尋的封存記錄與操作收據。編輯節點的 SSH 目的地會清除先前的憑證並要求明確選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會將兩個 Git 提交之間的一項 `lua/*.lua` 變更與即時掛載的檔案進行比對審查，並在保留容器的同時驗證取代用的 OpenResty 工作程序。 |
| 復原遭拒的直接閘道上傳 | 接收端會以已註冊的服務帳號寫入傳入封存檔（`0600`），並在發布前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行一次經審查的純靜態重試。 |
| 接續中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管程序，並在還原的來源結束後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 的正常關機時間 | 直接呼叫 `app.stop({ timeout })` 時，會在排空、勾點、關機任務、資源釋放、Netron 停止與清理處理常式之間共用單一單調（monotonic）期限。 |
| 維持 UI 焦點與捲動行為的可預測性 | 當切換為桌面版配置時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉其抽屜並釋放焦點鎖定與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會依據標題為展開的對話方塊加上標籤，並在關閉時將焦點返回至「展開（Expand）」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在 hydration 期間保持聚焦面板處於作用中狀態，並在指標按下期間延後收合面板。 |

## 0.4.39 版本更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交現在會等待每個確認回執並在失敗時停止。每個批次僅能使用一次，並需核對先前的影響。 |
| 保留未儲存的作業開啟狀態 | [Prism 更新通知](../frontend/prism/components.md#update-notices) 會區分新建置與失敗的資源載入。[Console](../omnitron/console.md#publishing-console-updates) 提供重新載入選項，同時保留編輯器狀態。 |
| 診斷重新啟動 | 讀取就緒狀態時，請使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史紀錄可跨越多個重新啟動週期。存取遭拒會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url) 可預先載入帶有指紋雜湊的字型，並共用相同的 CSS URL。Prism 會在啟用前於側邊欄中定位目前頁面。 |
| 檢閱較新的分支 | 針對單一更新[鎖定兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄會維持原位。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts) 可使用相同的 Docker 觀測結果來驗證完整的歷史回執。原生交付機制會將封存檔驗證與解壓縮同時納入資源預算考量。 |

## 0.4.38 版本更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 環境現在可以[免登入下載套件](../getting-started/package-registry.md)。發布套件仍需透過受管理的發布工具進行。 |
| 確認本地事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 可讓產生者在將 Outbox 項目標記為已傳遞之前，等待即時監聽器的回應。取用者仍需處理重複事件。 |
| 更新閘道 | 經過審核的[閘道變更](../omnitron/releases.md#prepare-gateway) 可在相容的主機上暫存單一現有的 OpenResty Lua 模組。審核範圍涵蓋執行中的 Worker、兩組檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不會授權執行回滾。 |
| 復原發布作業 | 若僅缺少 GitHub Release，請在修復前先[驗證原始發布工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道可在切換前先暫存新的靜態資源。請先查看[版本準入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審核的登錄檔 SDK 轉換機制，以及在應用程式持續執行期間準備回滾快照的功能。
- **0.4.32** 在 Lumen 中新增了支援鍵盤無障礙操作的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版本更新內容 {#release-0-4-17}

| 領域 | 對您的變更影響 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊 Passkey 並離線保存一次性復原碼。之後透過已配對的應用程式即可取代擁有者密碼並撤銷先前的連線工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本可要求使用隨應用程式一併提交的 SDK 封存檔。本地開發完成後，請使用 `omnitron sdk vendored` 還原該發行套件，並透過 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製操作會保留包含 Unicode、空格與字面百分比跳脫字元的索引鍵。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新內容 {#release-0-4-16}

| 領域 | 對您的變更影響 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收端節點的啟動結果與已檢查的檔案進行重試。部分啟動會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式間皆能保留表格標題與欄位對齊。程式碼註解在兩種佈景主題下皆保持清晰可讀。麵包屑導覽列從第一個算繪的頁面起即會跟隨目前的主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當 Provider 清單重建時，Prism 會保留子元件狀態。Netron 會依用戶端隔離預設的記憶體工作階段，並在其 React 用戶端與驗證 Provider 中遵循明確指定的瀏覽器儲存空間。[適用於 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 會釋放等待中的發布者。多行程訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新內容 {#release-0-4-15}

| 如果您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理協作 | 建立工作室、指定主導者並連接本地配接器。成員可以分享筆記並承接任務指派。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化維運作業 | 繪製流程、預覽範例事件，並在啟用前檢閱其下一個修訂版本。另一個已註冊的控制器也可接收未啟用的草稿以進行獨立審核。[事件流程](../omnitron/flows.md) |
| 查明節點發出儲存空間警報的原因 | 在 Console 中檢視回報異常的 Linux 節點之 RAID 與 NVMe 觀測資訊。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會於頁面之間讓出執行權，且無須載入算繪器即可提供已發布世代的服務。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留機制、Netron React 與 Prism。如需完整清單與更早期的版本資訊，請閱讀[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.49/CHANGELOG.md)。

## 將安裝版本對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件名稱。
2. 開啟對應的 Git 標籤。其資訊清單宣告了支援的執行時期與同層相依套件（peer dependency）範圍。
3. 對於標示為 **main** 的變更，請先確認指定的提交紀錄再加以相依。**Design proposal** 則代表仍有待實作項目的規格。

### 套件版本如何對齊 {#per-package-versioning}

當 Xec 發布工作流程準備釋出版本時，會將已撰寫的 **Unreleased** 說明升級並移入對應的版本區段。此儲存庫對所有發布的套件組採用統一的版本號。Xec 與 Kysera 等獨立專案則擁有各自的發布歷史紀錄。[發布流程](./contributing.md#release-process)

### 1.0 之前的相容性說明 {#pre-10-exception}

1.0 之前的次要版本（minor release）可能會變更公開介面契約。升級獨立部署的服務時，請一併檢查用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀版本之間的所有變更日誌項目、鎖定相依性圖表，並針對專案實際使用的執行路徑進行測試。執行時期的更新同樣需要相容的應用程式建置與經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個版本標籤之間的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的轉換步驟並標示出提案中的設計。

### 檢查支援週期 {#support-windows}

關於執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了接受弱點通報的受支援版本線。

## 追蹤版本發布 {#subscribe-to-releases}

### 發布日期 {#release-cadence}

請以 Git 標籤作為版本發布日期的依據。[套件登錄檔](../getting-started/package-registry.md)會記錄已遷移封存檔的匯入時間。比對版本時，請確認確切的套件版本與完整性。

GitHub 提供[版本封存庫](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立查詢套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

請在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
