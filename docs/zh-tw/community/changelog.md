---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 的發佈內容、對應原始碼的尋找位置，以及如何規劃升級。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了 [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43) 中的 35 個套件。
本頁重點說明會影響設定、應用程式程式碼與維運的變更。
如需查看所有版本的變更，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)。

## 0.4.43 版更新內容 {#where-to-find-release-notes}

| 領域 | 確認項目 |
| --- | --- |
| 強化 Docker JSON-RPC 健康檢查與探測憑證 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可選用的 `boundedProbe`、`requireResult`、`probeNetrcFile` 與 `probeNetrcAuth`（`'basic' \| 'digest'`），並搭配 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) 使用。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 會回報篩選至目前容器執行實例（incarnation）的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限制發佈閘道逾時、平行化 SDK 保留與追蹤登錄檔基準 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 可設定每個閘道的期限（`1..1440` 分鐘，預設 `120` 分鐘），該期限會綁定至 Git 並在每個閘道前重新檢查。SDK 保留作業會平行進行複製與雜湊計算並每 2 秒輸出進度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 會驗證已接受的 `local-sync` 更新鏈（`registrySdk`）；而[後端交接](../omnitron/backend-handoff.md#replace-the-backend)則會同時驗證候選與回滾成品，以及 guardian 的 `prepareBinding` 檢查點。 |
| 組合 Lumen MCP 工具並取消過時的語法突顯與掃描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 可將 Lumen 的工具與資源掛載至應用程式擁有的 `McpServer`，具備單一工具 128 個元素的上限與原子性衝突回滾機制。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 支援 `{ signal }` 參數，`CodeBlock` 會中止被取代的語法突顯作業並摺疊未套用樣式的尾端，`DocumentCode` 支援漸進式重新整理，而 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 則會在分頁邊界中止已取消的 SQL 掃描。 |
| 強化 Titan 快取、健康檢查、資料庫、排程器與事件保證 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 會依世代（generation）合併並行快取檢查，並隔離已放棄的 DB/Redis 驅動程式探測。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 會隔離巢狀或外部交易，並將 PostgreSQL 終結階段的重試限制在直接的 `40001`/`40P01` 錯誤碼。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 與 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、達 50,000 個標籤配對時僅寫入 L1 的溢位處理、`IL2CacheAdapter.expiresAt`、具絕對期限的序列化回寫以及裝飾器隔離（decorator fencing）。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 會在 `before` 攔截器之後對已確認的監聽器建立快照，並驗證相符的 `@omnitron-dev/eventemitter` 版本。 |
| 隔離瀏覽器敏感讀取並強化 Netron 傳輸層 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）會在 `pagehide`、分頁隱藏或可選的視窗失焦時同步清除私密資料，且不會參與 SSR 脫水（dehydration）。預設的 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 現在對 HTTP `429` 要求 `idempotent: true`，HTTP 驗證重試要求 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 會強制執行 `Retry-After` 下限，而 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 只會延遲載入已設定的傳輸層。 |
| 縮減 Prism 路由套件體積並改善無障礙性 | Prism 新增九個針對性子路徑，包括固定 LTR 的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、伺服器中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 與 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 與 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 與 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；並依需求延遲載入 MapLibre、PMTiles 與 `DateRangePicker` 欄位。 |

## 0.4.42 版更新內容 {#release-0-4-42}

- Lumen 會在共用元件初始化其快取之前套用伺服器渲染的樣式。互動式範例仍會依需求載入。
- Netron React 與 Prism 可在明確的存取範圍內共用並行讀取。Titan 會回報准入計數器並觀察重試時間窗。
- 管理員可在 CLI 或 Console 中分別重設指標與維運日誌。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 在冷啟動後檢視本機閘道變更，無須啟動應用程式。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 版更新內容 {#release-0-4-41}

| 任務 | 確認項目 |
| --- | --- |
| 使用獨立資料擁有者演練附加式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專屬 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`）驗證現任、候選與相容的回傳版本，並具備寫入端隔離、每月分區檢查與持久性復原收據。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存相同 SDK 的處理常式回傳，而 `reviewRegistryCliRelease` 會驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 與 `afterMigrationPrefix` 回呼函式，共用同一個工作階段諮詢鎖（advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則可套用包含目標本身的前置遷移集合。 |
| 即時文件協作與結構化審查工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 將 `LumenService` 擴充至跨 14 個遷移檔（`lumen_001`–`lumen_014`）的 38 個 RPC 方法：支援具可續傳游標的範圍編輯、修訂歷史與還原、錨定討論與提及、建議修改、條件式審查路由/階段/法定人數/提醒/升級/重新平衡、審查總覽/分析串流、個人收件匣已讀回條，以及多實例 Redis 選取同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式/表格與 `useKnowledgeNavigation`。 |
| 將 DOM 選取範圍對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增用於精確 UTF-16 原始碼至文字投影的 `projectTextRange`（[文件撰寫](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增 `CorpusGraph` 數學出版品與多證明支援重新計算功能（[Lumen 概觀](../lumen/overview.md#mathematical-publications)）。 |
| 在撤銷存取權限時清除過時快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在最終收到 401/403 回應時清除一般查詢與無限查詢項目以及 `keepPreviousData`，並在呼叫 `setError` 時取消待處理的讀取；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）則與 `isAuthError` 一同匯出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分類處理警示、流程、容器、追蹤與儀表板 | 整合的警示與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警示規則的樂觀修訂版本防護（`expectedRevision`）、容器動作的 `expectedContainerId` 綁定、日誌至追蹤（Logs-to-Traces）導覽、專案與管線搜尋、過時就緒狀態到期處理以及鍵盤儀表板編輯功能。 |

## 0.4.40 版更新內容 {#release-0-4-40}

| 任務 | 確認項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器與專案任務分為五個區段。全新的 **Backups** 頁面（`/backups`）可顯示涵蓋範圍、可搜尋的封存記錄與操作收據。編輯節點的 SSH 目的地會清除先前的憑證，並要求明確重新選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會針對目前掛載中的檔案審查兩個 Git 提交之間的單一 `lua/*.lua` 變更，並在保留容器的情況下驗證替換後的 OpenResty worker 程序。 |
| 復原遭拒的直接閘道上傳 | 接收端會以已註冊的服務帳號身分寫入傳入的封存檔（權限 `0600`），並在發佈前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行一次經審查的純靜態重試。 |
| 繼續執行中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 可唯讀檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管程序，並在還原的來源退出後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 在 [Titan](../titan/application/shutdown.md#appstop-options) 中限制正常關機時間 | 直接呼叫 `app.stop({ timeout })` 會在排空、勾點（hooks）、關機任務、資源釋放、Netron 停止與清理處理常式之間共用單一單調遞增（monotonic）的期限。 |
| 維持 UI 中可預期的焦點與捲動行為 | 當切換為桌面版配置時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉抽屜並釋放焦點限制與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會以其標題標記展開後的對話框，並將焦點返回至「Expand」按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已聚焦面板處於啟用狀態，並在指標按下期間延後摺疊面板。 |

## 0.4.39 版本更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | Commit 現在會等待每一次確認，並在發生失敗時停止。每個批次僅應使用一次，並對先前的影響進行對帳。 |
| 保持未儲存的工作開啟 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會將新組建與失敗的資源載入區分開來。[Console](../omnitron/console.md#publishing-console-updates) 會在保留編輯器的同時提供重新載入選項。 |
| 診斷重新啟動 | 讀取就緒狀態時，請使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史記錄可跨越多次重新啟動。存取遭拒時會清除受影響的快照。 |
| 改善首次繪製 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型，並共用相同的 CSS URL。Prism 會在啟用前先將作用中頁面定位於側邊欄中。 |
| 檢視較新的分支 | 針對單次更新[固定兩端來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄會保留在原地。 |
| 驗證早期的基礎架構證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測結果來驗證完整的歷史憑證。原生傳遞會同時為封存檔驗證與解壓縮編列預算。 |

## 0.4.38 版本更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 可以[無須登入即可下載套件](../getting-started/package-registry.md)。發布仍需使用受控發布者（managed publisher）。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓生產者在將寄件匣項目標記為已傳遞前，先等待即時監聽器完成處理。消費者仍需處理重複事件。 |
| 更新閘道 | 經過審核的[閘道變更](../omnitron/releases.md#prepare-gateway)可在相容主機上暫存一個現有的 OpenResty Lua 模組。審核範圍涵蓋執行中的工作程序、兩棵檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果並不足以授權回復。 |
| 復原發布 | 如果僅缺少 GitHub 版本發布，請在修復前先[驗證原始發布工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎架構保留設為 Xec 堆疊更新的預設行為。現有的直接閘道可在切換前暫存新的靜態資產。請先檢查[版本發布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審核的登錄檔 SDK 轉換機制，以及在應用程式持續執行期間準備回復快照的功能。
- **0.4.32** 在 Lumen 中新增了支援鍵盤無障礙操作的原始碼複製功能。Netron React 為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 版本更新內容 {#release-0-4-17}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行密鑰並離線保存一次性代碼。配對的應用程式接著可替換擁有者的密碼並撤銷先前的連線階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發布可要求使用隨應用程式一併提交的 SDK 封存檔。在本機開發完成後，可使用 `omnitron sdk vendored` 還原該發行版本，並使用 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製操作會保留包含 Unicode、空格及字面百分比逸出字元的鍵值。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本更新內容 {#release-0-4-16}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收節點的啟動結果與已檢查的檔案進行重試。部分啟動會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件 | Lumen 在 HTML、Markdown 與 PDF 之間皆會保留表格標頭與欄位對齊。程式碼註解在兩種佈景主題中都保持清晰可讀。麵包屑導覽列從第一個算繪頁面起即會跟隨目前使用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設的記憶體連線階段，並在其 React 用戶端與驗證提供者中遵守明確指定的瀏覽器儲存體設定。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知 | 在啟動期間關閉 Rotif 會釋放等待中的發布者。多處理序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本更新內容 {#release-0-4-15}

| 如果您想要… | 從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立聊天室、選擇主導者並連接本機配接器。成員可以分享筆記並接下指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化作業 | 繪製流程、預覽範例事件，並在啟用前檢視其下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以供其自行審核。[事件流程](../omnitron/flows.md) |
| 找出節點發出儲存警示的原因 | 在 Console 中檢視回報該警示的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會在頁面之間讓出執行權，且無須載入算繪器即可提供已發布世代的服務。[算繪大型文件集](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留機制、Netron React 與 Prism 的相關改進。如需完整清單與早期版本資訊，請參閱[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)。

## 將安裝對應至原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您應用程式所使用的套件。
2. 開啟相符的 Git 標籤。其資訊清單宣告了支援的執行時期與同層相依性範圍。
3. 對於標註為 **main** 的變更，在依賴它們之前請先檢查指定的提交。**設計提案**（Design proposal）則標示了尚有實作工作待完成的規格。

### 套件版本如何對齊 {#per-package-versioning}

Xec 版本發布工作流程在準備發布時，會將撰寫好的 **Unreleased** 說明提升至帶版本號的區段中。此儲存庫對已發布的套件集合採用單一發布版本號。像 Xec 與 Kysera 等獨立專案則擁有各自的版本發布歷史。[發布流程](./contributing.md#release-process)

### 1.0 版之前的相容性 {#pre-10-exception}

1.0 版之前的次要版本發布可能會變更公開介面契約。升級獨立部署的服務時，請一併檢查用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀期間所有版本的變更日誌項目、固定您的相依性圖表，並實測專案所使用的執行路徑。執行時期更新同時需要相容的應用程式組建與經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比較兩個標籤版本的變更日誌、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的轉移步驟，並標示出提案中的設計。

### 檢查支援週期 {#support-windows}

如需了解執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性原則](./security.md#supported-versions)則列出了接受弱點回報的支援版本線。

## 追蹤版本發布 {#subscribe-to-releases}

### 發布日期 {#release-cadence}

請使用 Git 標籤來確認版本的發布日期。[套件登錄檔](../getting-started/package-registry.md)會記錄已遷移封存檔的匯入時間。比較不同版本時，請檢查確切的套件版本與完整性雜湊。

GitHub 提供了[版本發布封存庫](https://github.com/omnitron-dev/omni/releases)與 [Atom 摘要](https://github.com/omnitron-dev/omni/releases.atom)。若要單獨檢查某個套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

您可以在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
