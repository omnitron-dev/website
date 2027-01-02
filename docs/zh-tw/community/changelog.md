---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 各版本釋出內容、對應原始碼位置以及升級規劃指南。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "f4e191f7f5b97225"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51) 中的 35 個套件。
本頁重點整理會影響環境設定、應用程式程式碼與維運作業的變更。
若要查看所有版本的完整記錄，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md)。

## 0.4.51 版本更新內容 {#where-to-find-release-notes}

| 項目領域 | 檢查重點 |
| --- | --- |
| 從 Console 與 Xec 佈建並驗證乾淨的 Linux 主機 | [`OmnitronNodes`](../omnitron/services-reference.md#omnitronnodes--node-managerrpc-servicets)（59 個方法）新增了 `installInitialNode` 與 `getInitialNodeInstall`（`InitialNodeInstall`），且 [Console → 節點](../omnitron/console.md#nodes)為透過固定 root SSH 連線的乾淨 Debian/Ubuntu x86-64 主機新增了 **Install Omnitron**（`InitialInstallDialog`）：會檢查帳號/套件/磁碟/systemd、在 `/var/lib/omnitron-node` 建立已鎖定的 `omnitron` 帳號、透過 Xec 安裝已驗證的發行版本、在啟用開機自動啟動前驗證所有三個角色（`ownerPid`、`guardianPid`、`backendPid`）與受管更新，並重新開啟原始控制器記錄。[`xec publish-initial-runtime`](../omnitron/cluster.md#commission-empty-linux-slave) 會驗證資格、下載/續傳或匯入包含固定版本 `@xec-sh/linux-fs` `0.13.10` 的密封 Linux x64 `v24.10.0` 發行版至 `$OMNITRON_HOME/initial-node-catalog/<artifact>`。[`DockerHealthIndicator`](../omnitron/observability.md#dockerhealthindicator) 在未經變動的空白初始從屬節點上會回報 `source: 'not-required'`（且首次系統準備會記錄已驗證的無 root 權限 `DOCKER_HOST`）。 |
| 在 Lumen 中分割多語系 `llms-full.txt`、設定標題並修正文章狀態 | [`@omnitron-dev/lumen`](../lumen/overview.md) 新增了 `llmsFull: { mode: 'split', maxBytes }`（`LumenLlmsFullConfigSchema`、`generateLlmsFullFiles`），將 `llms-full.txt` 輸出為依語言分類的目錄並連結至受大小限制的 `llms-full/<locale>/NNNN.txt` 分割檔案；新增了 `titleTemplate`（支援單頁設定 `titleTemplate: false` 停用，並在 `@omnitron-dev/lumen-ast` 上透過 `htmlHeadTitles` 拒絕重複或空白的明確 `<title>` 元素）；從可見的投影區段推導標題；並以確定性順序排列產生清單路徑。當未明確提供 `status` 時，`@omnitron-dev/lumen-ast` 現在會省略 `data-status` / `properties.dataStatus`。 |
| 修正 Prism 中 CountrySelect 與 FlagIcon 的無障礙支援 | [Prism `<CountrySelect>`](../frontend/prism/components.md#countryselect) 現在對每個國家/地區僅朗讀一次（將選擇器中的國旗/地球圖示標記為 `aria-hidden="true"` 並加上 `alt=""`），在高縮放比例下能妥善換行長標籤（`overflowWrap: 'anywhere'`），並將 ISO 代碼說明文字的對比度提升至 `text.secondary`；獨立的 `FlagIcon` 在圖片載入失敗或缺少圖片時仍會保留 `role="img"` 與 `aria-label`，同時保留明確設定 `alt=""` 的裝飾性用途，並在 `src` 變更時重設錯誤狀態。 |

## 0.4.50 版本更新內容 {#release-0-4-50}

| 項目領域 | 檢查重點 |
| --- | --- |
| 繫結獨占儲存復原工作階段並保留已結算的認可收據 | [`OmnitronInfra`](../omnitron/services-reference.md#omnitroninfra--infrastructurerpc-servicets)（31 個方法）新增了 `guardStorageRecovery`、`readStorageRecovery`、`acknowledgeStorageCommit` 與 `observeStorage().commitReceipts: true`；[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增了 `storageRecoveryDigest`、`StorageRecoveryPermit` / `StorageRecoveryReceipt` / `StorageRecoveryGuardRequest`、新日誌上可選擇啟用的 `retainCommit: true`（共用 256 個控制器認可插槽）、`TrustedJournal.readCommitted`（`StorageCommitReadOptions`、`StorageCommitReceipt`），以及在隔離（fenced）期間對並行讀取與撤回操作的被動處理機制。 |
| 在本機保留啟動時等待世代穩定並驗證已接受的 SDK 交接 | [`omnitron stack start <project> <stack> --working-tree --infrastructure preserve --review <digest> --wait-healthy <1-3600>`](../omnitron/cli.md#stack-management) 會確認同一處理程序世代的兩次獨立健康狀態觀測（`stopOperationId`、`infrastructureReview`）。[`xec update local-auto`](../omnitron/cli.md#local-runtime-updates) 在準備與啟用前，會透過 `omnitron --json sdk status --project-dir <root> --stack <stack>` 驗證獨立接受的 `stack-reattest`（`scopedReview`）交接；`sdk.js` 新增了結構化的 `[<code>]` 保留審查錯誤代碼（如 `native-probe-failed` 等）以及更清晰的消費者簽出與 `--previous` 回復簽出診斷資訊；而[原生封存檔下載](../omnitron/release-readiness.md#final-npm-qualification)在排入單一工作者序列前會重試停滯的 `1 MiB` 區段，同時以整體期限加上 5 分鐘無活動限制來約束單次 GET 請求。 |
| 強化 Prism 表格、DurationPicker 縮放、Console 焦點與 Titan Database 日誌記錄 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 在載入狀態停用標頭或移除批次操作時會保留表格結果中的鍵盤焦點，將展開的資料列呈現為扁平同層級的 `detail:` 資料列以便在排序或展開時保留聚焦的控制項與未儲存的編輯內容，並新增 `scrollMarginBlock` 以避免焦點外框被裁切；[`<DurationPicker>`](../frontend/prism/components.md#durationpicker) 在高縮放比例下會將較長的已翻譯單位標籤與驗證訊息換行顯示。[Console → 受管後端更新](../omnitron/console.md#nodes) 在窄螢幕上會自動換行顯示狀態標籤，並在送出時將焦點停駐於區段標題。[`@omnitron-dev/titan-database`](../titan/modules/database.mdx#query-metrics-and-health-probes) 會在永久性連線失敗導致自動健康檢查重試停止時另外記錄日誌。 |

## 0.4.49 版本更新內容 {#release-0-4-49}

| 項目領域 | 檢查重點 |
| --- | --- |
| 隔離私有 Docker 服務群組並在背景作業前確認工作者就緒 | [`IDockerNetworkConfig.internal: true`](../omnitron/infrastructure.md#docker-provider) 會建立採用 `restart: 'no'` 的堆疊本機無 root 權限橋接網路、固定無 root 權限磁碟區、受限的迴圈 [`publishPorts`](../omnitron/infrastructure.md#idockerserviceconfig)、必要服務升級（`IServiceOverride.critical: true`），以及嚴格的驗證探針（透過唯讀 `probe-netrc` 磁碟區設定 `IServiceOverride.internalProbeAuth: 'basic' \| 'digest'`）；切換 `networkMode` 現在需要為作用中的佈建器明確指定變體。已安裝的工作者會透過 [`RUNTIME_CONTEXT.observeInternalGroup`](../omnitron/orchestrator.md)（包含 `workersReady: boolean` 的 `RuntimeInternalGroupObservation`）檢查其群組，底層由 `@omnitron-dev/titan-pm` 上的 [`IProcessOptions.observeInternalServices`](../titan/modules/pm.mdx) 支援（需要子程序隔離、保留的 IPC 訊框、`10_000` ms `AbortSignal` 期限）。 |
| 預估儲存空間餘裕、檢查規劃峰值並隔離核准前拒絕狀態 | [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 匯出了 `readStorageHeadroom`（基準 `StorageHeadroom` 以及合併資料/WAL/暫存空間的 `StoragePeak` → `StoragePeakHeadroom`）、`storageTopology` 與 `storageSuccessor`；`OmnitronInfra`（28 個方法）新增了 `guardStorageDecline` 並以 `declineId` / `headroom` 擴充 `storageStatus`；`TrustedJournal` 新增了 `unapprovedKey`、`declineUnapproved` 與 `readUnapprovedDecline`（在同一日誌插槽中與 `approve` 進行不可分割的競爭，當核准勝出競態時會將 `release: StorageDeclineRelease` 傳遞給 `declineReady`），且 `submitStorage` 會在分派前重新檢查確切的票證與每筆未結清的保留項目。 |
| 將已完成的資料庫查詢指標與健康探針分離 | [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) 匯出了 `DatabaseQueryCounters` 與 `DatabaseQueryMetrics`，新增了 `DatabaseModuleOptions.slowQueryThresholdMs`（預設 `500` ms）、`DatabaseManager.getMetrics(name?)` 與 `resetQueryMetrics(name?)`（獨立於 `resetPoolMetrics`），跨 Postgres/MySQL/SQLite 對 Kysely 的 `executeQuery`/`streamQuery` 進行儀器化監測而不擷取 SQL 或參數，透過 `AsyncLocalStorage` 隔離 `healthQueries`，並在 `DatabaseHealthIndicator.check().metrics` 上回報彙總的 `available` / SHA-256 `generation` / 僅限應用程式的 `averageQueryTime`。 |
| 納管空白 Linux 主機、重新驗證密封計畫並回收過時的執行時期 | 新增空白主機 Linux systemd 從屬節點納管命令（[`omnitron service initialize-system-slave`](../omnitron/cli.md)、`publish-initial-system-plan`、`service system-pair-initial`）、單次使用密封保留狀態重新驗證（[`fleet rollout system-revalidate`](../omnitron/cluster.md#linux-system-delivery)、`OmnitronNodes.revalidateSystemPreparation` — 57 個方法、`service system-revalidate`、`xec update revalidate-deploy`）、自動汰除已被取代的 Linux 系統/使用者執行時期（`service system-transition retire --retention`、`service user-pair-retention`、`node.runtime.retention`）、確認升級後回收接收端發行封存檔（`OmnitronFileNode.confirmArchiveRetirement` — 2 個方法）、`xec host-usage --tree capacity`、`--native-archive` ZIP 重複使用，以及滯留構件區段續傳完成機制。 |
| 強化管線取消、完整 SHA-1/SHA-256 Git OID、Console 與 Prism 無障礙支援 | [`OmnitronPipelines`](../omnitron/automation.md) 追蹤 `PipelineRunStepResult.remoteOutcome`（`'completed' \| 'unconfirmed'`）、將 `cancelRun` 擴充為 `{ success, status?, unconfirmed? }`、在接受收據前排空完整的發行者 stdout，並在 CLI、Fleet 與 [Console](../omnitron/console.md) 中扣留未確認的建置/部署收據（`isGitOid` 強制檢查符合格式的 40 位十六進位 SHA-1 或 64 位十六進位 SHA-256；Console 隔離了 `shared/dto/internal-service.ts`）。[Prism](../frontend/prism/components.md) 新增了 `DurationPicker.onValidityChange` + 嚴格的 `1..9999` 整數驗證 + `labels`、`Drawer.closeLabel` + 自動 `aria-labelledby` + `useOverlayFocusReturn` 中的有序 `fallbackFocusRef` 陣列、`AdminDataTable.viewportRef` + 受裁切水平焦點顯示 + 可換行的批次操作、`FilterToolbar` 的 `aria-pressed` 與 `<fieldset>` 邊界、`ConfirmDialog` 的已撤銷操作焦點防護、`Tabs` 的延遲關閉安全性、`Field.Upload` 的重設/拒絕清理、`FormAlert` 的減少動態效果捲動，以及 `Button`/`Chip`/`TextField` 在 200% 文字大小下的 `pxToRem` 縮放支援。 |

## 0.4.48 版發布內容 {#release-0-4-48}

| 領域 | 檢查項目 |
| --- | --- |
| 繫結受信任的儲存空間執行器、附帶證據的日誌與預檢工作涵蓋範圍 | 新增的 [`@omnitron-dev/omnitron/storage-bootstrap`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)（`startStorageBootstrap`、`StorageBootstrapOptions`、`StorageExecutor`）會將單一受信任的執行器附加至專用的已安裝 Titan 背景工作處理程序，並在關閉前完成附加結算；[`afterCreate(app, RootModule?)`](../omnitron/configuration.md#lifecycle-hooks) 會傳入精確載入的根建構函式。[`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `StorageApproval.evidence`（`storage-job/2`）、唯讀的 `TrustedJournal.readObligation` / `readClaim`（`StorageObligation`），以及在容量拒絕期間保留就緒預留直到呼叫 `declineReady` 的機制；[`omnitron doctor --storage-job <file>`](../omnitron/cli.md#omnitron-doctor) 可在不預留空間的情況下檢查涵蓋範圍（`infra.storage-job`），而 [`S3Adapter.scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory) 會在結算配額前拒絕非 200 或設有下界（`StartAfter`/`Delimiter`）的 S3 清單分頁。 |
| 強化選用式 JSON-RPC 健康狀態探測與原生探測驗收 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#bounded-jsonrpc-probes) 新增選用式 `resultProfile: 'strict-v1'`（70% curl / 80% `timeout --signal=KILL` 整個處理程序群組監控計時器，加上串流 `jq --stream` 拒絕重複的頂層封包欄位與巢狀深度 `> 64`），且冷啟動基礎架構預覽會區分 `'probe-pending'` 與 `'probe-unverified'`，讓未變更的線上配置能在啟動後觀察期限內完成結算。 |
| 在確認驗收後汰除過時封存檔、重複上傳與本機快取 | 控制器預設私有存放區中已確認的部署會自動[汰除未受參考的過時應用程式封存檔](../omnitron/releases.md#retain-recoverable-artifacts)（僅在兩次確認替換後才釋放已消耗的授權，同時保留復原資料、`statics/`、資訊清單與準備日誌），重複的遠端準備作業會重複使用已驗證路徑而不再產生額外 UUID 目錄，[`xec update local-sync` / `local-auto`](../omnitron/cli.md#local-runtime-updates) 會將驗收後清理工作交由獨立背景工作處理程序執行（`runtime/accepted-cleanup.json`），跨未中斷的擁有者交接鏈釋放本機角色參考，且 Linux 驗收僅會汰除已驗證的重複收件匣／接收端上傳與單一失效的 `.install-*` 複本。 |
| 完善 Linux 系統／使用者配對註冊、封存、磁碟使用量與範圍下載 | `OmnitronNodes`（56 個方法）新增 `inspectUserEnrollment`、`completeSystemReceiver` 與 `sealSystemPreparation`，同時新增 [`fleet rollout user-enrollment \| receiver-completion \| system-seal`](../omnitron/cluster.md#linux-system-delivery)、`service user-enrollment \| receiver-completion \| receiver-retention`、`backend select --check --check-return`、`RuntimeCopyRefused`、`xec host-usage`、`xec update seal-deploy`、`xec update supersede-deploy --relocation-evidence`（`releaseTrees` / `acceptedUnits`），以及用於 GitHub 發行版本下載（`xec release --receive`）的[有限範圍復原機制](../omnitron/release-readiness.md#final-npm-qualification)。SDK 檢查透過動態工作處理程序借用支援最多三個根目錄重疊執行，且本機相依套件重複使用能力擴展至 `pnpm exec` 簽出目錄、單一新增子路徑匯出與 APFS 存放區寫入順序。 |
| 跨 Prism 表格、對話方塊、篩選器與可捲動分頁保留鍵盤焦點 | [Prism `<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 會在展開的詳細資料列內保留具備索引鍵的焦點（`data-keyed`）、在跨頁面載入與空白後續分頁時還原鍵盤分頁焦點、於讀取中斷時關閉開啟的每頁筆數選單，並為群組索引鍵加上前綴（`group:`）；[`<ConfirmDialog>`](../frontend/prism/components.md#confirmdialog) 會在忙碌時將焦點援救回 `[role="dialog"]` 並忽略長按 Enter 產生的重複觸發；`<TableViewport>` 會略過巢狀 `combobox`/`option` 控制項與長按鍵重複觸發；`<FilterToolbar>` 會將防抖動搜尋編輯繫結至 `searchKey`；且可捲動 `<Tabs>` 會保持內縮焦點外框不被裁切（`outlineOffset: -4`）。 |

## 0.4.47 版發布內容 {#release-0-4-47}

| 領域 | 檢查項目 |
| --- | --- |
| 撤回未認領的儲存空間工作、復原已驗證的提交並圍籬保護交接 | `@omnitron-dev/omnitron/storage-batch` 上的 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs) 新增 `declineReady`（以不可分割方式將未認領的 `'ready'` 工作轉換為 `'withdrawn'` 並確認 `declined-ready` 結算）與 `recoverCommitted`（在受圍籬保護的擁有者意外遺失後，於嚴格較新的執行授權下進行單次嘗試結算）。`runStorageBatch` / `bindStorageJob` 會在執行前透過 `storageStatus` 驗證已保存的 `jobVersion`、`withdrawalDigest` 與 `outstandingTopology`，且幕後程式會在交接或重新啟動前排空未結算的儲存空間保留項目（`StorageAdmission.assertDrained()`）。 |
| 新增有限範圍 S3 前綴掃描、單次嘗試版本刪除與路由驗證 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) 新增 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)（有限範圍、無快取的 `ListObjectsV2` 清查，於分頁不完整或排序錯誤時失敗）、[`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)（刪除未確認時擲出 `S3DeleteVersionOutcomeUnknownError`；絕不退回為僅依索引鍵刪除），以及在單次嘗試 `PUT`、`HEAD` 與 `GET` 上強化的固定目的地索引鍵／方法／路徑／主機檢查。 |
| 在單一 Fleet 審查下暫存並轉移 Linux 使用者管理員服務 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations) 新增 `user-operator`、`user-pair-prepare`、`user-pair-import` 與 `user-pair` 操作（由 `OmnitronNodes` 管理員 RPC 與 `stack maintenance --user-hold` 支援），同時 [`xec host-operator --user-pair` 與 `xec update deploy`](../omnitron/cluster.md) 會在單一部署審查（`verifyManagedBoot`）下協調 `kind: 'user'` 後端暫存與常駐使用者管理員交接，並新增 `fleet rollout system-transition observe-external` 與 `xec update supersede-deploy` 用於協調獨立驗收的安裝。 |
| 重複使用已驗證的本機執行時期、累加建置與共用 SDK 封存檔 | 僅限控制器的變更會保持不相關的 Turbo 建置索引鍵不變（`OMNITRON_DEV_BUILD_ENV` 可將額外建置環境變數列入允許清單），`xec update local-auto` 會重複使用已驗證的 `--dry-run` 計畫，`copyRuntimeTree` 會重疊執行獨立的套件複製並保留 Node 22 二進位檔案，[SDK 復原映像檔](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會將 `>= 8 MiB` 的 `node_modules` 串流為具備索引的 format-1 封存檔並跨讀取端共用封存驗證，且 GitHub 原生建置會以有限範圍下載（`xec update fetch --baseline-catalog`）。 |
| 強化 Prism 焦點／分頁／確認防護與 Console 推出協調機制 | [Prism](../frontend/prism/components.md) 封裝 `Select`/`TextField` 與 `Field.Select` 以在快速重新開啟時重設選單焦點而無須重新掛載、在 `AdminDataTable` 重新整理期間保留具備索引鍵的資料列焦點、在每頁筆數固定時隱藏選取器（`usePageSizeOptions`），並以同步方式防護 `ConfirmDialog` 免於重複送出／關閉。[Console](../omnitron/console.md) 會記錄各分頁的送出標記以阻擋重複部署／推出、輪詢未確認的啟動作業而不重送啟動命令、回報 `preflightSelectionRevision`，並在載入失敗時保持先前的 Pipelines 頁面仍可存取。 |

## 0.4.46 版發布內容 {#release-0-4-46}

| 領域 | 檢查項目 |
| --- | --- |
| 保存有限範圍的儲存空間核准並協調中斷的工作 | `@omnitron-dev/omnitron/storage-batch` 上的 [`openStorageJournal` 與 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs) 讓受信任的排程器能保存經 HMAC 封裝的有限範圍核准（預設 `1024` 筆項目、`25.75 MiB` 配額、`StorageJournalFullError`）、透過 `observedSettlement: true` 與寫入後即時結算（`settleStorage({ ticket, outcome, snapshot })`）預留共用容量、在結算前驗證目前擁有者、在最終收據讀取時若存取權過期仍保留結算資格，並依業務 ID 復原中斷的工作（`reconcile`）。需要私有的 `0700` POSIX 目錄與 `node:sqlite` 防禦模式（測試基準：Node.js `24.13.0`，[相容性](../reference/compatibility.md)）。 |
| 在指標擷取期間保護虛擬主機預留空間並限制 Prometheus 抓取 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection) 會在開啟 PostgreSQL 指標寫入交易前檢查 `vm` 與 `backing` 儲存空間根目錄並扣除未結算的預留空間（在保留原則持續執行期間額外保留 `1/16` 預留量）、以 `3×`/`2×` 遲滯調整封存週期（高壓下為 `60 s`，餘裕充足時的並行 `/metrics` 抓取為 `5 s`）、於 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) 中清楚回報 `sampledOut` 而不發出警告，並從 `getLatest()` / `getSnapshot()` 排除匯出器抓取計量。[`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics) 新增 `IMetricsStorage.archiveObservation?`、`MetricsStorageStatus.sampledOut?`、上限為 `flushInterval` 的有限範圍自動清除重試退避，以及 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`。 |
| 在 `titan-storage` 中固定 S3 目的地並強制執行明確的寫入／刪除收據 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination) 新增 `S3Destination`、`S3Adapter.createVerified` 與 `assertDestination`，以在每次請求與重試前固定儲存貯體、明確的 HTTP/HTTPS 來源、區域與定址模式；新增 [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)（於分派後發生不明確失敗時擲出 `S3PutOutcomeUnknownError`，於缺少／空白 ETag 時擲出 `S3PutAcknowledgementError`）；並在 [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) 中強制執行嚴格的每批次 1 對 1 索引鍵記帳。 |
| 在 Prism `AdminDataTable` 中區分初始讀取、重新整理與空白分頁 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) 新增選用式 `refreshing`、`loadingLabel`、`refreshingLabel`、`paginationLabels.emptyPage` 與 `paginationLabels.previousPage`：透過抑制過早顯示的總數讓待處理分頁保持中性、在重新整理期間使用 `inert` 加上擷取階段入口封鎖將已確認的資料列維持為唯讀（同時保留 `Tab`/`Escape`）、要求呼叫端在查詢或範圍變更時清除資料列並切換至 `loading`，並在空白後續分頁上保留向後返回的 `Previous page` 導覽功能。 |
| 驗證 SHA-1/SHA-256 消費端提交並保留首次轉換的 Prism 復原修補檔 | [SDK 轉換與 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 會同時驗證 SHA-1（40 位十六進位）與 SHA-256（64 位十六進位）格式的完整消費端 Git 物件 ID，同時維持架構提交為 SHA-1；在沒有先前 SDK 收據的情況下，首次限定範圍的登錄檔轉換可保留單一精確已提交的 `@omnitron-dev/prism` 修補檔用於復原（`plan.before.rollbackPatch` 與 `@omnitron-dev/omnitron/source-layout` 上的 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)），且僅包含完整性的鎖定檔案套件項目會明確進行模型化。 |

## 0.4.45 版發布內容 {#release-0-4-45}

| 領域 | 檢查項目 |
| --- | --- |
| 強化本機儲存准入、原生探測與 Docker 復原 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 透過持續性的控制器保留機制管制並行磁碟與 MinIO 的空間成長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探測（`probe-unverified`）與 Console 的 **Check space** / **Not ready** 會驗證全新容器的健康檢查；本機 Docker exit-255 復原與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原簽出閘道。 |
| 新增叢集容量政策、Fleet 放置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 會計算複本預算，並在跨越保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 可管理精確端點的放置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增可收合的 **By project** 儀表板群組、Settings 與 Backups 中可加入書籤的 `?tab=` 連結、共用的指標歷史記錄讀取器、**Replica capacity**、**Remove registration**、具備審查摘要的限定範圍 **Releases → Prune**，以及依對話隔離的 Studio 草稿。 |
| 統一無人值守部署、直接 Linux 升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 可協調直接的冷機 A→C Linux 系統替換（包含 systemd 249 與透過 `service system-preview` 及 `fleet rollout system-preview` 進行的 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 可在 APFS-UUID 收據上確認保留啟動與 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 會驗證已準備好的本機發行版遷移，且 `--add-application` / `--return-expansion` 支援可逆的單一應用程式擴充。 |
| 收緊 Titan 容錯移轉、期限、串流、指標、儲存與 PM | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現在預設僅嘗試一次，且需要每次呼叫提供 `hints.idempotent: true` 才會進行容錯移轉；並新增 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸會以 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 期限，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增依方法劃分範圍的 ES256 讀取權杖，[`PreparedWork`](../titan/application/shutdown.md) 管制 `activation: 'after-ready'`，且 [`checkResponseCompatibility`](../titan/validation/contracts.md) 會檢查部署順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有上限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、預先緩衝標籤預算與強化的 `MetricsRpcService` 授權；[`titan-storage`](../titan/modules/storage.md) 修正 `S3Adapter.exists()` 錯誤傳播並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作 `heartbeat.maxMissed` 與未確認產生程序交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 會在銷毀時關閉模組擁有的獨立 Redis。 |
| 確認 Netron 訂閱、讀取修訂版本並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被動停用 `useQuery` 觀察者，以及已確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名後端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 框架與強化的多分頁主導者選舉（`pagehide`/`freeze` 交接、心跳訊號、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應、從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，並新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 會驗證搜尋錨點並顯示缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 版發布內容 {#release-0-4-44}

- **0.4.44** 引入了有上限的本機儲存批次保留（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱與 `QueryRead` 修訂版本。**0.4.45** 完成了直接 Linux A→C 部署路徑、已準備的本機發行版遷移（`infra migrate --release --ledger`）、macOS APFS 磁碟區 UUID SDK 收據、Console **By project** 群組與 **Check space** / **Not ready** 診斷功能，並將工作區固定版本升級至 pnpm `12.31.0`、Xec `^0.13.11` 與 Kysera `0.10.8`。

## 0.4.43 版發布內容 {#release-0-4-43}

| 領域 | 檢查項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探測憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增選用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報篩選至目前容器執行個體的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發行版閘門時間、平行化 SDK 保留並追蹤登錄檔基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定固定於 Git 並在每個閘門前重新檢查的個別閘門期限（`1..1440` 分鐘，預設 `120` 分鐘）。SDK 保留會以平行方式複製與計算雜湊並每 2 秒輸出進度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`），而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)會同時驗證候選與回滾成品以及守護程式的 `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯/掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 將 Lumen 的工具與資源附加至應用程式擁有的 `McpServer`，具備每個工具 128 個元素的限制與原子性衝突回滾。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`、`CodeBlock` 會中止被取代的語法突顯並收合未套用樣式的尾端、`DocumentCode` 會進行增量重新整理，且 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 會在分頁邊界中止已取消的 SQL 掃描。 |
| 收緊 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代合併並行的快取檢查，並隔離遭到放棄的 DB/Redis 驅動程式探測。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會圍欄隔離巢狀/外部交易，並將 PostgreSQL 終結重試限制為直接的 `40001`/`40P01`。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、在 50,000 個標籤配對時的僅限 L1 溢位寫入、`IL2CacheAdapter.expiresAt`、具備絕對期限的序列化回寫以及裝飾器圍欄隔離。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後為已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離敏感瀏覽器讀取並強化 Netron 傳輸 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失焦時同步清除私人資料，且不會進入 SSR 脫水。預設 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在要求 HTTP `429` 必須具備 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 強制執行 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 僅延遲載入已設定的傳輸。 |
| 精簡 Prism 路由套件並改善無障礙性 | Prism 新增九個目標子路徑，包含固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、與伺服器無關的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 與 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 版發布內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取前套用伺服器渲染的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共用並行讀取。Titan 會回報准入計數器並觀察重試視窗。
- 管理員可在 CLI 或 Console 中分別重設指標與營運日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷啟動後無須啟動應用程式即可檢視本機閘道變更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 使用獨立資料擁有者預演增量 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專用的 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現有版本、候選版本與相容的回退版本，並具備寫入端隔離（writer fencing）、按月分區檢查及持久性復原收據。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存相同 SDK 處理程式的回退版本，而 `reviewRegistryCliRelease` 則用於驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 與 `afterMigrationPrefix` 回呼，共用同一個工作階段諮詢鎖（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 以及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則會套用包含目標本身的前綴遷移。 |
| 即時文件協作與結構化審查工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 透過 14 個遷移（`lumen_001`–`lumen_014`）將 `LumenService` 擴展至 38 個 RPC 方法：包含支援可續傳游標的範圍編輯、修訂歷史與還原、錨點討論與提及、修訂建議、條件式審查路由／階段／法定人數／提醒／升級／重新平衡、審查概覽／分析串流、個人收件匣已讀回條，以及多執行個體 Redis 選取區同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格以及 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤替代數學證明 | `@omnitron-dev/lumen-ast` 新增了 `projectTextRange` 以提供精確的 UTF-16 原始碼到文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增了 `CorpusGraph` 數學出版物與多重證明支援度重算功能（[Lumen 概覽](../lumen/overview.md#mathematical-publications)）。 |
| 在存取權限撤銷時清除過期快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在收到最終 401/403 回應時清除一般與無限查詢項目及 `keepPreviousData`，並在呼叫 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）則與 `isAuthError` 一同匯出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分流處理警示、流程、容器、追蹤與儀表板 | 整合式警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本保護（`expectedRevision`）、容器操作的 `expectedContainerId` 繫結、日誌至追蹤（Logs-to-Traces）導覽、專案與管線搜尋、過期就緒狀態失效，以及鍵盤儀表板編輯功能。 |

## 0.4.40 版更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務分為五個區段。全新的 **Backups** 頁面（`/backups`）顯示覆蓋範圍、可搜尋的封存紀錄與操作收據。編輯節點的 SSH 目的地時會清除先前的憑證，並要求明確重新選取。 |
| 重新載入本機閘道器 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會比對兩個 Git 提交之間單一 `lua/*.lua` 檔案的變更與目前掛載中的檔案，並在保留容器的情況下驗證替換後的 OpenResty worker 行程。 |
| 復原遭拒的直接閘道器上傳 | 接收端會以已註冊的服務帳戶身分寫入傳入封存檔（權限 `0600`），並在發佈前驗證檔案身分。[閘道器暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行經審查的單次僅靜態檔案重試。 |
| 繼續中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀模式檢查中斷的啟用作業。受管理的 macOS 使用者安裝環境會驗證已卸載的監管服務，並在還原的來源程式結束後支援執行 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 優雅關閉的期限 | 直接呼叫 `app.stop({ timeout })` 時，會在排空、勾點、關閉任務、資源釋放、Netron 停止與清理處理程式之間共用單一單調遞增的截止時間。 |
| 維持 UI 中可預期的焦點與捲動行為 | 當桌面版版面接管時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉抽屜並釋放焦點鎖定與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會依據標題標記其展開對話框，並在關閉時將焦點返回「展開」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已取得焦點的面板處於啟用狀態，並在指標按下期間延遲面板摺疊。 |

## 0.4.39 版更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交作業現在會等待每個確認回應，並在發生失敗時停止。每個批次請僅使用一次，並對先前的影響進行協調（reconcile）。 |
| 保留尚未儲存的編輯工作 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會區分新版本建置與資源載入失敗。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留編輯器內容的同時重新載入的選項。 |
| 診斷重新啟動問題 | 讀取就緒狀態時請搭配使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史紀錄可橫跨多次重啟。存取遭拒時會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型並共用相同的 CSS URL。Prism 會在啟用前先將目前頁面定位於側邊欄中。 |
| 審查較新的分支 | 針對單次更新[同時釘選兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的檢出目錄會維持原位。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測資料驗證完整的歷史收據。原生傳遞會為封存檔驗證與解壓縮兩者計算時間預算。 |

## 0.4.38 版更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 環境現在可以[免登入下載套件](../getting-started/package-registry.md)。發佈套件仍須透過受管理的發佈工具進行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓產生端在將發件箱（outbox）項目標記為已傳遞前，先等待即時監聽器完成處理。接收端仍須自行處理重複事件。 |
| 更新閘道器 | 經審查的[閘道器變更](../omnitron/releases.md#prepare-gateway)可在相容主機上暫存單一現有的 OpenResty Lua 模組。審查範圍涵蓋執行中的 worker 行程、兩端檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不足以授權進行復原（rollback）。 |
| 復原發佈狀態 | 若僅遺漏 GitHub 版本發佈，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道器可在切換前先暫存新的靜態資產。請先查看[版本准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換機制，以及在應用程式持續執行期間準備復原快照的功能。
- **0.4.32** 在 Lumen 中新增了支援鍵盤無障礙操作的原始碼複製功能。Netron React 新增了針對已掛載檢視的查詢移除與快取清除功能。

## 0.4.17 版更新內容 {#release-0-4-17}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行金鑰（passkey）並離線保存一次性復原碼。之後已配對的應用程式即可替換擁有者的密碼並撤銷先前的登入工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發佈可要求使用隨應用程式一同提交的 SDK 封存檔。完成本機開發後，請使用 `omnitron sdk vendored` 還原該發佈套件，並使用 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選取](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與字面百分比逸出字元的鍵值。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版更新內容 {#release-0-4-16}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收節點的啟動結果與已檢查的檔案進行重試。若為部分啟動，系統會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式間皆能保留表格標題與欄位對齊方式。程式碼註解在亮色與暗色主題下皆保持清晰易讀。麵包屑導覽從第一個轉譯頁面起即遵循目前啟用的主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者（provider）清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間。[適用於 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 會釋放等待中的發佈端。多行程訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版更新內容 {#release-0-4-15}

| 如果您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立團隊房間、選擇主導者並連接本機配接器。成員可共享筆記並領取指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化作業流程 | 繪製流程、預覽範例事件，並在啟用前審查下一個修訂版本。另一部已註冊的控制器可接收未啟用的草稿以供自行審查。[事件流程](../omnitron/flows.md) |
| 查明節點為何發出儲存警示 | 在 Console 中檢視回報問題的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀態](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行轉譯期間會在頁面之間讓出執行權，且無須載入轉譯器即可提供已發佈的文件世代。[轉譯大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留機制、Netron React 與 Prism。如需完整清單與更早期的版本資訊，請參閱[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.51/CHANGELOG.md)。

## 將安裝項目對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤。其資訊清單宣告了支援的執行時期與對等相依套件範圍。
3. 對於描述為 **main** 的變更，在相依於這些變更前請先確認指定的提交。**Design proposal** 代表尚有工作待實作的規格。

### 套件版本如何對齊 {#per-package-versioning}

Xec 釋出工作流程會在準備釋出版本時，將已撰寫的 **Unreleased** 說明升級至對應的版本區段。此儲存庫對整個發佈套件組使用單一釋出版本。如 Xec 與 Kysera 等獨立專案則各自擁有其釋出歷史記錄。[釋出流程](./contributing.md#release-process)

### 1.0 版前相容性 {#pre-10-exception}

1.0 版前的次要版本可能會變更公開合約。升級獨立部署的服務時，請一併檢查用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀期間所有版本的變更日誌項目、鎖定相依性圖表，並實際測試專案所使用到的執行路徑。執行時期更新同時需要相容的應用程式建置版本以及經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個標籤版本的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的轉移步驟並標示出提案中的設計。

### 檢查支援狀態 {#support-windows}

有關執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)列出了支援弱點回報的釋出版本線。

## 追蹤釋出版本 {#subscribe-to-releases}

### 發佈日期 {#release-cadence}

請使用 Git 標籤來確認釋出版本的日期。[套件登錄庫](../getting-started/package-registry.md)記錄了已遷移封存檔的匯入時間。比對釋出版本時，請確認確切的套件版本與完整性。

GitHub 提供了[釋出封存檔](https://github.com/omnitron-dev/omni/releases)與 [Atom 摘要](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立檢查套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
