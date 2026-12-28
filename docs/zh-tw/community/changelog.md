---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本發行說明"
description: "Omnitron 的更新內容、對應原始碼位置，以及如何規劃升級。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# 版本發行說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42) 中的 35 個套件。
本頁重點介紹會影響設定、應用程式碼與維運的變更。
如需查看每個版本的完整記錄，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)。

## 0.4.42 更新內容 {#where-to-find-release-notes}

- Lumen 會在共用元件初始化快取之前套用伺服器端樣式。互動式範例仍會視需要載入。
- Netron React 和 Prism 可以在明確指定的存取範圍內合併同時發出的讀取要求。Titan 提供要求准入計數，並遵守重試等候時間。
- 管理員可透過 CLI 或 Console 分別清除指標和作業記錄。 [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷啟動後，無須啟動應用程式即可檢查本機閘道器的變更。 [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 更新內容 {#release-0-4-41}

| 任務 | 檢查項目 |
| --- | --- |
| 使用獨立資料擁有者預演累加式 PostgreSQL 遷移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 與 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）會針對專用的 PostgreSQL 資料擁有者（`OmnitronPreservedDataOwner`），結合寫入者隔離、每月分區檢查與持久性復原回執，驗證現有版本、候選版本及相容的回退版本。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 會暫存相同 SDK 的處理函式回退版本，而 `reviewRegistryCliRelease` 則用於驗證歷史登錄檔遷移程式。 |
| 在已提交的遷移之間執行線上 PostgreSQL 作業 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增了 `afterMigration` 與 `afterMigrationPrefix` 回呼，共用同一個工作階段諮詢鎖、借用的 `MigrationSqlClient`、借用的 Kysely `db` 與 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 則會套用包含目標本身的前置遷移。 |
| 進行即時文件協作與結構化審查工作流程 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 透過 14 個遷移（`lumen_001`–`lumen_014`）將 `LumenService` 擴展至 38 個 RPC 方法：包含具備可續傳游標的範圍編輯、修訂歷史與還原、錨定討論與提及、建議、條件式審查路由／階段／法定人數／提醒／升級／重新平衡、審查總覽／分析串流、個人收件匣已讀回執，以及多執行個體 Redis 選取同步（`createRedisLiveEditBus`）。[Prism 研究工作區](../frontend/prism/research.md)新增了 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、視覺化 TipTap 方程式／表格與 `useKnowledgeNavigation`。 |
| 將 DOM 選取對應至 Markdown 原始碼並追蹤數學證明替代方案 | `@omnitron-dev/lumen-ast` 新增用於精確 UTF-16 原始碼至文字投影的 `projectTextRange`（[文件編寫](../lumen/authoring.md#programmatic-ast-and-ui)），而 `@omnitron-dev/lumen` 則新增 `CorpusGraph` 數學出版品與多重證明支援重算功能（[Lumen 概覽](../lumen/overview.md#mathematical-publications)）。 |
| 在存取權限撤銷時清除過期快取 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 會在收到最終 401/403 回應時清除一般與無限查詢項目以及 `keepPreviousData`，並在呼叫 `setError` 時取消待處理的讀取請求；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）會在 `isAuthError` 旁匯出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分流警報、流程、容器、追蹤與儀表板 | 整合警報與流程通知收件匣（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 與 `ReviewDialog`）、警報規則上的樂觀修訂防護（`expectedRevision`）、容器動作的 `expectedContainerId` 繫結、從日誌導覽至追蹤、專案與管線搜尋、過期就緒狀態到期處理，以及鍵盤儀表板編輯功能。 |

## 0.4.40 更新內容 {#release-0-4-40}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器和專案任務分為五個區段。全新的 **Backups** 頁面（`/backups`）可顯示涵蓋範圍、可搜尋的封存記錄與操作回執。編輯節點的 SSH 目的地會清除先前憑證並要求明確選取。 |
| 重新載入本機閘道 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會針對目前掛載的即時檔案，檢閱兩個 Git 提交之間單一 `lua/*.lua` 檔案的變更，並在保留容器的同時驗證替換後的 OpenResty 背景工作程序。 |
| 復原遭拒的直接閘道上傳 | 接收端會以已註冊的服務帳戶（`0600`）寫入傳入封存檔，並在發佈前驗證檔案身分。[閘道暫存](../omnitron/releases.md#prepare-gateway)在遭拒後支援經審核的單次僅靜態資源重試。 |
| 恢復中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 會以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證未載入的監管程式，並在還原的來源退出後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中正常關機的時間上限 | 直接呼叫 `app.stop({ timeout })` 會在排空、勾點、關機任務、資源釋放、Netron 停止與清理處理常式之間共用同一個單調遞增截止時間。 |
| 維持 UI 中焦點與捲動的可預測性 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在桌面版接管版面時會關閉其抽屜選單並釋放焦點鎖定與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會根據其標題為展開的對話方塊加上標籤，並將焦點返回至展開按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合期間保持已聚焦面板處於啟用狀態，並在指標按下期間延遲面板收合。 |

## 0.4.39 更新內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | Commit 現在會等待每個確認通知並在發生失敗時停止。每個批次請僅使用一次，並對先前的副作用進行對帳。 |
| 保留未儲存的開啟內容 | [Prism 更新通知](../frontend/prism/components.md#update-notices)將新版本建置與資源載入失敗區分開來。[Console](../omnitron/console.md#publishing-console-updates) 提供重新載入選項並同時保留編輯器內容。 |
| 診斷重新啟動問題 | 讀取就緒狀態時請參考[啟動世代](../omnitron/console.md#which-launch)。日誌歷史記錄可跨越多次重新啟動。存取遭拒會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型並共用相同的 CSS URL。Prism 會在啟用前先將目前頁面定位於側邊欄中。 |
| 檢閱較新的分支 | 為單次更新[鎖定兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄將維持在原位。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測結果驗證完整的歷史回執。原生交付會將封存檔驗證與解壓縮同時納入時間預算。 |

## 0.4.38 更新內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 可[無需登入即可下載套件](../getting-started/package-registry.md)。發佈作業仍需透過受管發佈者執行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓生產者在將寄件匣項目標記為已傳遞之前，先等待即時接聽程式完成處理。消費者仍需自行處理重複事件。 |
| 更新閘道 | 經審核的[閘道變更](../omnitron/releases.md#prepare-gateway)可在相容主機上暫存單一現有的 OpenResty Lua 模組。審核範圍涵蓋執行中的背景工作程序、兩側的檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看見相同的快取失敗並不能作為授權回滾的依據。 |
| 復原發佈作業 | 若僅缺少 GitHub 版本發佈，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。現有的直接閘道可在切換前先暫存新的靜態資產。請先查看[版本核准](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審核的登錄檔 SDK 轉換機制，以及在應用程式持續執行期間準備回滾快照的功能。
- **0.4.32** 在 Lumen 中新增了可使用鍵盤存取的原始碼複製功能。Netron React 則為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 更新內容 {#release-0-4-17}

| 領域 | 對您的影響 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行金鑰並離線保存單次使用代碼。配對的應用程式接著可替換擁有者的密碼並撤銷先前的工作階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 版本發佈可要求與應用程式一同提交的 SDK 封存檔。在本機開發完成後，請使用 `omnitron sdk vendored` 還原該發行套件，並透過 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選取](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與字面百分比逸出字元的索引鍵。[儲存操作](../titan/modules/storage.md#operations) |

## 0.4.16 更新內容 {#release-0-4-16}

| 領域 | 對您的影響 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可使用接收節點的啟動結果與已檢查的檔案進行重試。部分啟動會回報已經上線的應用程式。[部署復原](../omnitron/releases.md) |
| 說明文件 | Lumen 會在 HTML、Markdown 與 PDF 之間保留表格標題與欄位對齊方式。程式碼註解在兩種佈景主題中皆保持清晰易讀。麵包屑導覽從第一個算繪頁面起即會跟隨目前使用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | Prism 會在重建提供者清單時保留子元件狀態。Netron 會為每個用戶端隔離預設的記憶體工作階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知機制 | 在啟動期間關閉 Rotif 會釋放等待中的發佈者。多程序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 更新內容 {#release-0-4-15}

| 如果您想要… | 從這裡開始 |
| --- | --- |
| 在同一個專案中與多個代理程式協作 | 建立討論室、指派負責人並連接本機配接器。成員可共用筆記並接下任務指派。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化維運作業 | 繪製流程、預覽範例事件，並在啟用前檢閱下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以供自行檢閱。[事件流程](../omnitron/flows.md) |
| 找出節點發出儲存警報的原因 | 在 Console 中檢視回報該問題的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀態](../omnitron/diagnostics.md#host-storage-health) |
| 建置說明文件網站 | Lumen 在平行算繪期間會在各頁面之間讓出執行權，並可在不載入算繪器的情況下提供已發佈的世代版本。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此版本亦涵蓋控制器更新、版本保留、Netron React 與 Prism 的變更。如需完整清單與較早版本資訊，請參閱[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)。

## 將安裝項目對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤（tag）。其資訊清單（manifest）宣告了支援的執行時期與對等相依套件（peer dependency）範圍。
3. 對於描述為 **main** 的變更，請先檢查指定的提交（commit）再行相依。**設計提案（Design proposal）**代表尚有工作待實作的規格。

### 套件版本如何對應 {#per-package-versioning}

Xec 發布工作流程會在準備發布時，將已撰寫的**未發布（Unreleased）**說明提升至對應版本的區段中。此存放庫對整組發布的套件使用單一發布版本。如 Xec 與 Kysera 等獨立專案則各自擁有自己的發布歷史紀錄。[發布流程](./contributing.md#release-process)

### 1.0 之前的相容性 {#pre-10-exception}

1.0 之前的次要版本（minor release）可能會變更公開合約（public contract）。升級獨立部署的服務時，請一併檢查用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀版本之間的所有變更紀錄項目、鎖定相依性圖譜（dependency graph），並測試專案所使用的執行路徑。更新執行時期時，也需要相容的應用程式建置版本與經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個標籤版本之間的變更紀錄、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的轉換方式，並標示出提案中的設計。

### 檢查支援範圍 {#support-windows}

關於執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)則列出了接受弱點通報的受支援發布版本線。

## 追蹤發布動態 {#subscribe-to-releases}

### 發布日期 {#release-cadence}

請以 Git 標籤來確認發布日期。[套件登錄檔](../getting-started/package-registry.md)記錄了已遷移封存檔的匯入時間。比對發布版本時，請檢查確切的套件版本與完整性。

GitHub 提供[發布封存檔](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立查詢特定套件，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

在[套件索引](../reference/packages.md)中依角色尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
