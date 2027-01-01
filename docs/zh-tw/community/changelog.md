---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 各版本發布內容、對應原始碼位置以及升級規劃指南。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45) 中的 35 個套件。
本頁重點介紹會影響設定、應用程式碼與維運的變更。
若要查看所有版本的完整紀錄，請參閱[完整變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)。

## 0.4.45 發布內容 {#where-to-find-release-notes}

| 領域 | 檢查重點 |
| --- | --- |
| 強化本機儲存空間准入控制、原生探針與 Docker 復原機制 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 與 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) 透過持續性的控制器保留機制管控並行磁碟與 MinIO 空間成長；[`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) 可依需求檢查已掛載的磁碟區；原生 Docker 探針（`probe-unverified`）與 Console **檢查空間（Check space）** / **尚未就緒（Not ready）** 可驗證新建容器的健康檢查；本機 Docker exit-255 復原機制與 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) 可復原簽出閘道（checkout gateways）。 |
| 新增叢集容量原則、Fleet 配置保留與 Console 工作流程升級 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) 與 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) 會計算副本預算，並在跨越保留容量前暫停滾動更新。[`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) 管理精確端點的配置保留（`OmnitronFleet`：9 個方法）。[Console](../omnitron/console.md) 新增可摺疊的**依專案（By project）**儀表板群組、設定（Settings）與備份（Backups）中可加入書籤的 `?tab=` 連結、共享的指標歷史紀錄讀取器、**副本容量（Replica capacity）**、**移除註冊（Remove registration）**、附帶審查摘要的限定範圍**發布版本 → 清理（Releases → Prune）**，以及依對話隔離的 Studio 草稿。 |
| 整合無人值守部署、直接 Linux 升級與 SDK 重新認證 | [`xec update deploy`](../community/contributing.md#managed-controller-updates) 與 `xec update host-auto` 協調直接冷機 A→C Linux 系統替換（包含 systemd 249，以及透過 `service system-preview` 與 `fleet rollout system-preview` 進行 `observe-prepare`/`observe` 復原）。[`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) 與 `sdk status --explain` 會在 APFS-UUID 收據上確認保留啟動與 `staticCheckoutFiles` 編輯。[`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) 會驗證已準備的本機發布版本遷移，而 `--add-application` / `--return-expansion` 則支援可逆的單一應用程式擴展。 |
| 收緊 Titan 容錯移轉、期限、串流、指標、儲存與 PM 規範 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) 現在預設僅嘗試一次，並要求每次呼叫皆須設定 `hints.idempotent: true` 才會進行容錯移轉；另新增 `setBackendDraining`、`hints.signal` 與 `getBackendCallFailure`。HTTP 傳輸層透過 `AbortSignal` 強制執行 `min(requestTimeout, hints.timeout)` 期限，[`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) 新增限定方法範圍的 ES256 讀取權杖，[`PreparedWork`](../titan/application/shutdown.md) 負責把關 `activation: 'after-ready'`，而 [`checkResponseCompatibility`](../titan/validation/contracts.md) 則會檢查推出順序。[`titan-metrics`](../titan/modules/metrics.mdx) 新增有上限的 `maxSeries`（`getSeriesStatus()`）、`METRICS_POSTGRES_SCHEMA_V2`、緩衝區前標籤預算及強化後的 `MetricsRpcService` 授權；[`titan-storage`](../titan/modules/storage.md) 修正了 `S3Adapter.exists()` 的錯誤傳遞並新增 `AbortSignal` 與 `getReadMetrics()`；[`titan-pm`](../titan/modules/pm.mdx) 實作 `heartbeat.maxMissed` 與未確認啟動（unconfirmed-spawn）交接；[`titan-notifications`](../titan/modules/notifications.mdx) 新增 `NotificationWorkerService.onDestroy()`；[`titan-discovery`](../titan/modules/discovery.mdx) 會在銷毀時關閉由模組擁有的獨立 Redis。 |
| 確認 Netron 訂閱、讀取修訂版本並強化 Prism/Lumen | [`netron-react`](../frontend/netron/react.md) 新增 `QueryRead`（`lastReadRevision`、`isReadConfirmed`）、不含 `queryFn` 的被動停用 `useQuery` 觀察器，以及已確認的原生 WebSocket `useSubscription`（`status`、`generation`、`gap`、`onGap`、`backend`）。[`netron-browser`](../frontend/netron/transports.md) 新增具名後端排空、`HttpRefusalError`、位置式 `WebSocketPeer` 訊框封裝（framing），以及強化後的多分頁領導者選舉（`pagehide`/`freeze` 交接、心跳訊號、`fallback: 'single-tab'`）。[`prism`](../frontend/prism/index.md) 將預設 HTTP 重試限制為安全方法（`GET`/`HEAD`/`OPTIONS`）並拒絕無法讀取的 JSON 回應，從 `/blocks` 重新匯出 `EmptyConfig`/`DashboardBlockLabels`，並新增 `/components/field/upload`、`/components/image`（`ImageAction`）、`PrismProvider.muiLocale`、`createPrismThemeWithLocale`、`Table.rowGroup`、響應式 `Tabs.compactBelow`、`ConfirmDialog.mobileSheet`、`Markdown.math`、`placeMapLabels` 與 `SettingsDrawer.labels`。[`lumen-ui`](../lumen/this-site.md) 會驗證搜尋錨點並顯示缺少的章節翻譯（`resolveSearchSelection`）。 |

## 0.4.44 發布內容 {#release-0-4-44}

- **0.4.44** 引入了有上限的本機儲存空間批次保留機制（`storage-batch`、`runtime-space`）、`omnitron storage roots`、`omnitron fleet list/drain/resume/release-offline`、`omnitron topology capacity`、`omnitron sdk reattest`、`xec update deploy` / `host-auto` / `local-cleanup --installed`、`activation: 'after-ready'`（`PreparedWork`）、`checkResponseCompatibility`、`@omnitron-dev/titan-auth/preset/service-token`、僅限安全方法的 Prism HTTP 重試、已確認的原生 WebSocket 訂閱與 `QueryRead` 修訂版本。**0.4.45** 完成了直接 Linux A→C 部署路徑、已準備的本機發布版本遷移（`infra migrate --release --ledger`）、macOS APFS 磁碟區 UUID SDK 收據、Console **依專案（By project）**群組與**檢查空間（Check space）** / **尚未就緒（Not ready）**診斷功能，並將工作區釘選版本升級至 pnpm `12.31.0`、Xec `^0.13.11` 與 Kysera `0.10.8`。

## 0.4.43 發布內容 {#release-0-4-43}

| 領域 | 檢查重點 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探針憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可選啟用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報針對目前容器實體篩選後的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發布閘門時間、平行化 SDK 保留處理並追蹤登錄基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 設定每個閘門的期限（`1..1440` 分鐘，預設 `120` 分鐘），釘選至 Git 並在每個閘門執行前重新檢查。SDK 保留處理會平行進行複製與雜湊並每 2 秒輸出進度，[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`），而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)則會驗證候選與回滾成品以及守護程式（guardian）`prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯/掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 將 Lumen 的工具與資源附加至應用程式擁有的 `McpServer`，具備每個工具 128 個元素的限制與不可分割的衝突回滾機制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }`，`CodeBlock` 會中止被取代的語法突顯並摺疊未套用樣式的尾端，`DocumentCode` 會進行增量重新整理，而 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 會在分頁邊界中止已取消的 SQL 掃描。 |
| 收緊 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代（generation）合併並行的快取檢查，並隔離已放棄的 DB/Redis 驅動程式探針。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會隔離巢狀/外部交易，並將 PostgreSQL 終結階段重試限制於直接的 `40001`/`40P01` 錯誤碼。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、達到 50,000 個標籤配對時的僅 L1 溢位寫入、`IL2CacheAdapter.expiresAt`、具絕對期限的序列化回寫與裝飾器隔離。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後對已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離敏感瀏覽器讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或選用的視窗失焦時同步清除私密資料，並排除於 SSR 脫水（dehydration）之外。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在針對 HTTP `429` 要求 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 強制執行 `Retry-After` 下限，而 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 則只會延遲載入已設定的傳輸層。 |
| 精簡 Prism 路由套件並改善無障礙性 | Prism 新增九個特定子路徑，包含固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 發布內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取前套用伺服器算繪的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共享並行讀取。Titan 會回報准入計數器並觀察重試視窗。
- 管理員可在 CLI 或 Console 中分別重設指標與維運日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷啟動後檢視本機閘道變更，無須啟動應用程式。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版本更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 透過獨立資料擁有者演練增量 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專用的 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現有版本、候選版本及相容的回退版本，並包含寫入隔離（writer fencing）、每月分區檢查與持久復原憑證。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存相同 SDK 的處理常式回退版本，而 `reviewRegistryCliRelease` 則會驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 與 `afterMigrationPrefix` 回呼函式，共用單一工作階段諮詢鎖定（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 會套用包含目標本身的前置遷移集合。 |
| 進行即時文件協作與結構化審查工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 透過 14 個遷移（`lumen_001`–`lumen_014`）將 `LumenService` 擴充至 38 個 RPC 方法：包含具備可續傳游標的範圍編輯、修訂歷史與還原、錨定討論與提及、編輯建議、條件式審查路由／階段／法定人數／提醒／升級／重新平衡、審查總覽／分析串流、個人收件匣已讀回條，以及多執行個體 Redis 選取同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md) 新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格，以及 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增了 `projectTextRange` 以提供精確的 UTF-16 原始碼至文字投影（[撰寫指南](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增了 `CorpusGraph` 數學出版品與多證明支援重算功能（[Lumen 概觀](../lumen/overview.md#mathematical-publications)）。 |
| 在存取權限撤銷時清除過時快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在最終收到 401/403 回應時清除一般與無限查詢項目及 `keepPreviousData`，並在 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（以及 `@omnitron-dev/prism/netron`）則一併匯出 `errorStatus` 與 `isAuthError`。 |
| 在 [Console](../omnitron/console.md) 中分類處理警示、流程、容器、追蹤與儀表板 | 統一的警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism 的 `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本保護（`expectedRevision`）、容器操作的 `expectedContainerId` 繫結、日誌至追蹤（Logs-to-Traces）導覽、專案與管線搜尋、過時就緒狀態逾時失效，以及鍵盤儀表板編輯功能。 |

## 0.4.40 版本更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器和專案任務分為五個區段。全新的 **Backups** 頁面（`/backups`）顯示備份涵蓋範圍、可搜尋的封存紀錄及操作憑證。編輯節點的 SSH 目的地時會清除先前的認證資訊，並要求明確重新選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會比對兩個 Git 提交之間單一 `lua/*.lua` 檔案的變更與目前掛載的即時檔案，並在保留容器的情況下驗證替換後的 OpenResty 工作程序。 |
| 復原遭拒的直接閘道上傳 | 接收端會以已註冊的服務帳戶身分寫入傳入的封存檔（權限 `0600`），並在發佈前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行經審查的單次僅限靜態檔案重試。 |
| 恢復中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀模式檢查中斷的啟用作業。受管理的 macOS 使用者安裝環境會驗證已卸載的監管服務，並在還原的來源結束後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限制正常關機時間 | 直接呼叫 `app.stop({ timeout })` 時，會在排空、勾點（hooks）、關機任務、資源釋放、Netron 停止與清理處理常式之間共用單一單調遞增（monotonic）期限。 |
| 保持 UI 中的焦點與捲動行為可預期 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會在切換為桌面版配置時關閉抽屜並釋放焦點鎖定與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會依據其標題為展開的對話方塊加上標籤，並在關閉後將焦點返回「展開」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持聚焦面板為啟用狀態，並在指標按下期間延後摺疊面板。 |

## 0.4.39 版本更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 現在提交會等待每一筆確認訊息，並在發生失敗時停止。每個批次僅能使用一次，並需協調先前的執行結果。 |
| 保留尚未儲存的開啟工作 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會將新版本建置與資源載入失敗區分開來。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留編輯器內容的情況下重新載入的選項。 |
| 診斷重新啟動 | 讀取就緒狀態時請搭配使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史紀錄可橫跨多次重新啟動。存取遭拒時會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有雜湊指紋的字型，並共用相同的 CSS URL。Prism 會在啟用前於側邊欄中定位目前頁面。 |
| 審查較新的分支 | 針對單次更新[同時鎖定兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄會維持在原處。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測資料來驗證完整的歷史憑證。原生傳遞會同時為封存驗證與解壓縮編列時間預算。 |

## 0.4.38 版本更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 可[無需登入即可下載套件](../getting-started/package-registry.md)。發佈套件仍須透過受管理的發佈工具進行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 可讓產生者在將外寄箱（outbox）項目標記為已傳遞之前，等待即時接聽程式完成處理。取用端仍需自行處理重複事件。 |
| 更新閘道 | 經審查的[閘道變更](../omnitron/releases.md#prepare-gateway)可在相容的主機上暫存單一現有的 OpenResty Lua 模組。審查範圍涵蓋執行中的工作程序、兩個檔案樹狀結構與回退版本。 |
| 評估啟動失敗 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不會授權執行回滾。 |
| 復原發佈 | 若僅缺少 GitHub 版本發佈，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道可在切換前先暫存新的靜態資產。請先檢查[版本發佈准許條件](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換功能，以及在應用程式持續執行期間準備回滾快照的支援。
- **0.4.32** 在 Lumen 中新增了可透過鍵盤操作的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版本更新內容 {#release-0-4-17}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行密鑰（passkey）並離線保存一次性備援碼。之後已配對的應用程式即可替換擁有者的密碼並撤銷先前的工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發佈可要求使用隨應用程式一併提交的 SDK 封存檔。完成本機開發後，請使用 `omnitron sdk vendored` 還原該發佈版本，並使用 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製操作會保留包含 Unicode、空格及字面百分比逸出字元的索引鍵。[儲存空間操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新內容 {#release-0-4-16}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可使用接收節點的啟動結果與已檢查的檔案進行重試。部分啟動時會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 會在 HTML、Markdown 與 PDF 之間保留表格標題與欄位對齊方式。程式碼註解在兩種佈景主題下皆保持清晰易讀。導覽路徑（breadcrumbs）從第一個算繪的頁面起即會套用目前啟用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存體。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 時會釋放等待中的發佈者。多處理序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新內容 {#release-0-4-15}

| 若您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立協作室、選擇負責人並連線本機轉接器。成員可共用筆記並接取指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化作業流程 | 繪製流程圖、預覽範例事件，並在啟用前審查其下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以進行獨立審查。[事件流程](../omnitron/flows.md) |
| 查明節點發出儲存警示的原因 | 在 Console 中檢查回報該警示的 Linux 節點其 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會在頁面之間讓出執行權，且無需載入算繪器即可提供已發佈的文件世代。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

本版本亦涵蓋控制器更新、版本發佈保留策略、Netron React 與 Prism。如需完整清單與更早期的版本資訊，請參閱[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)。

## 將已安裝版本對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤。其中的資訊清單（manifest）會宣告支援的執行時期與同級相依性（peer dependency）範圍。
3. 對於標註為 **main** 的變更，請先檢查指定的提交（commit）再行相依。**設計提案（Design proposal）**代表尚有實作項目待完成的規格。

### 套件版本的對齊方式 {#per-package-versioning}

Xec 發佈工作流程在準備發佈版本時，會將已撰寫的**尚未發佈（Unreleased）**說明提升至對應的版本區段中。本儲存庫會為整組發佈的套件使用單一發佈版本號。Xec 與 Kysera 等獨立專案則各有其發佈歷史紀錄。[發佈流程](./contributing.md#release-process)

### 1.0 版前的相容性 {#pre-10-exception}

1.0 版之前的次要版本（minor release）可能會變更公開介面合約。升級獨立部署的服務時，請務必一併檢查您的用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀中介版本的變更日誌項目、鎖定您的相依性圖表，並針對專案使用到的路徑進行測試。執行時期更新同時還需要相容的應用程式建置版本以及經過驗證的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個標籤之間的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)詳細說明了特定的轉換步驟，並標示出尚在提案階段的設計。

### 確認支援範圍 {#support-windows}

如需執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了可供回報弱點的受支援發佈分支。

## 追蹤發佈動態 {#subscribe-to-releases}

### 發佈日期 {#release-cadence}

請以 Git 標籤來確認發佈日期。[套件登錄檔](../getting-started/package-registry.md)會記錄已遷移封存檔的匯入時間。比對不同發佈版本時，請確認確切的套件版本號與完整性。

GitHub 提供了[發佈封存清單](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立查詢特定套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

您可以依據套件角色在[套件索引](../reference/packages.md)中尋找所需套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
