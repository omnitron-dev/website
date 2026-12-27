---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "發行說明"
description: "Omnitron 發布的新內容、對應原始碼的查詢位置，以及升級規劃方式。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# 發行說明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵蓋了 [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40) 中的 35 個套件。
本頁面重點列出會影響設定、應用程式程式碼與維運作業的變更。
若要查看所有發行版本，請參閱[完整變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)。

## 0.4.40 發布內容 {#where-to-find-release-notes}

| 任務 | 檢查項目 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中檢視備份與工作區範圍 | 側邊欄與命令面板將控制器和專案任務分為五個區段。全新的 **Backups** 頁面（`/backups`）顯示涵蓋範圍、可搜尋的封存記錄與操作收據。編輯節點的 SSH 目的地會清除先前的憑證，並需要明確重新選擇。 |
| 重新載入本機閘道器 Lua 模組 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 會比對兩個 Git 提交之間單一 `lua/*.lua` 檔案的變更與即時掛載的檔案，並在保留容器的情況下驗證替換後的 OpenResty 工作程序。 |
| 復原被拒絕的直接閘道器上傳 | 接收端會以已註冊的服務帳號寫入傳入的封存檔（`0600`），並在發布前驗證檔案身分。[閘道器預備發布](../omnitron/releases.md#prepare-gateway)支援在遭拒後進行經審查的單次純靜態重試。 |
| 恢復中斷的後端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以唯讀方式檢查中斷的啟用作業。受管理的 macOS 使用者安裝會驗證已卸載的監管程序，並在還原的來源結束後支援 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中的正常關機時間 | 直接呼叫 `app.stop({ timeout })` 時，會在排空、勾點、關機任務、資源釋放、Netron 停止與清理處理常式之間共用單一單調遞增的截止期限。 |
| 保持 UI 中的焦點與捲動行為可預期 | 當切換為桌面版面時，[Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 會關閉其抽屜選單並釋放焦點鎖定與捲動鎖定。[知識圖譜](../frontend/prism/components.md#knowledgegraph)會依據其標題為展開的對話方塊加上標籤，並將焦點返回至展開按鈕。[Lumen 分頁](../lumen/architecture.md#static-html-and-selective-react-activation)會在水合（hydration）期間保持已取得焦點的面板處於啟用狀態，並在指標按壓期間延後收合面板。 |

## 0.4.39 發布內容 {#release-0-4-39}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交現在會等待每個確認回應，並在失敗時停止。每個批次僅能使用一次，並需協調先前的影響。 |
| 保留尚未儲存的編輯畫面 | [Prism 更新通知](../frontend/prism/components.md#update-notices)會區分新版本建置與資源載入失敗。[Console](../omnitron/console.md#publishing-console-updates) 提供重新載入選項，同時保留開啟中的編輯器。 |
| 診斷重新啟動 | 判讀就緒狀態時，請使用[啟動世代（launch generation）](../omnitron/console.md#which-launch)。日誌歷史紀錄可跨越多個重新啟動週期。存取遭拒會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url)可預先載入帶有指紋雜湊的字型，並共用相同的 CSS URL。Prism 會在啟用前於側邊欄定位目前頁面。 |
| 審查較新的分支 | 針對單一更新[鎖定兩個來源修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄會保留在原地。 |
| 驗證先前的基礎架構佐證 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts)可使用相同的 Docker 觀測資料驗證完整的歷史收據。原生傳遞會為封存檔驗證與解壓縮同時編列預算。 |

## 0.4.38 發布內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 環境現在可[免登入下載套件](../getting-started/package-registry.md)。發布套件仍須透過受管理的發布者進行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓產生者能先等待立即監聽器完成處理，再將寄件匣項目標記為已傳遞。取用端仍需處理重複事件的情況。 |
| 更新閘道器 | 經審查的[閘道器變更](../omnitron/releases.md#prepare-gateway)可在相容主機上預備發布單一現有的 OpenResty Lua 模組。審查範圍涵蓋執行中的工作程序、兩側檔案樹以及回退版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看到相同的快取失敗結果無法作為授權復原的依據。 |
| 復原發布狀態 | 若僅遺失 GitHub 發行版本，請在修復前先[驗證原始發行工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎架構保留設為 Xec 堆疊更新的預設行為。現有的直接閘道器可在切換前先預備發布新的靜態資產。請先查看[發行准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審查的登錄檔 SDK 轉換機制，並支援在應用程式持續運作期間準備復原快照。
- **0.4.32** 在 Lumen 中新增了可使用鍵盤操作的原始碼複製功能。Netron React 為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 發布內容 {#release-0-4-17}

| 領域 | 對您的影響 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊通行金鑰並離線保存單次使用復原碼。之後配對的應用程式即可重設擁有者密碼並撤銷先前的連線階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 發行版本可要求使用隨應用程式一併提交的 SDK 封存檔。本機開發完成後，可使用 `omnitron sdk vendored` 還原該發行套件，並透過 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空白與字面百分比逸出字元的索引鍵。[儲存作業](../titan/modules/storage.md#operations) |

## 0.4.16 發布內容 {#release-0-4-16}

| 領域 | 對您的影響 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可依據接收節點的啟動結果與已檢查的檔案進行重試。部分啟動時會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式中皆會保留表格標題列與欄位對齊方式。程式碼註解在亮暗兩種佈景主題下皆保持清晰可讀。麵包屑導覽列從第一個算繪頁面起即會跟隨目前的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設的記憶體連線階段，並在其 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知機制 | 在啟動期間關閉 Rotif 會釋放等待中的發布者。多程序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 發布內容 {#release-0-4-15}

| 如果您想要… | 請從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理協作 | 建立協作室、選擇主導代理並連接本機配接器。成員可共享筆記並承接指派任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化操作流程 | 繪製流程、預覽範例事件，並在啟用前審查下一個修訂版本。另一台已註冊的控制器可接收未啟用的草稿以進行獨立審查。[事件流程](../omnitron/flows.md) |
| 找出節點發出儲存警示的原因 | 在 Console 中檢視回報異常的 Linux 節點之 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會在頁面之間讓出執行權，且無須載入算繪器即可提供已發布的世代版本。[算繪大型文件集](../lumen/architecture.md#rendering-a-large-corpus) |

此發行版本亦涵蓋控制器更新、發行版本保留策略、Netron React 與 Prism。如需完整清單與更早的發行版本，請閱讀[儲存庫變更日誌](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)。

## 將安裝版本對應至原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或將其替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤。其資訊清單檔案中宣告了支援的執行時期與對等相依性版本範圍。
3. 對於標註為 **main** 的變更，請先檢查指定的提交紀錄再行依賴。**Design proposal** 代表尚有實作項目待完成的規格說明。

### 套件版本如何對齊 {#per-package-versioning}

Xec 發行工作流程在準備發行版本時，會將撰寫的 **Unreleased** 說明提升至對應的版本區段。此儲存庫對所有發布套件統一使用單一發行版本號。Xec 與 Kysera 等獨立專案則各自擁有獨立的發行歷史紀錄。[發行流程](./contributing.md#release-process)

### 1.0 以前版本的相容性 {#pre-10-exception}

1.0 以前的次要發行版本可能會變更公開合約。升級獨立部署的服務時，請一併檢查您的用戶端與伺服器端。

## 規劃升級 {#upgrade-guides}

請閱讀各中介版本的變更日誌項目、鎖定相依性圖表，並實際驗證您的專案所使用的執行路徑。更新執行時期時，同時需要相容的應用程式建置版本以及經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

針對您的應用程式所使用的路徑，比對兩個標籤之間的變更日誌、公開宣告與移轉說明。[移轉指南](../titan/migrations/index.md)詳細說明了特定轉換步驟並標示出規劃中的設計。

### 檢查支援週期 {#support-windows}

有關執行時期的需求，請參閱[相容性](../reference/compatibility.md)。[安全性政策](./security.md#supported-versions)列明了漏洞回報所支援的發行版本線。

## 追蹤發行版本 {#subscribe-to-releases}

### 發布日期 {#release-cadence}

請以 Git 標籤作為判斷發行日期的依據。[套件登錄檔](../getting-started/package-registry.md)會記錄已移轉封存檔的匯入時間。比對發行版本時，請確認確切的套件版本與完整性雜湊值。

GitHub 提供[發行版本封存庫](https://github.com/omnitron-dev/omni/releases)與 [Atom 訂閱源](https://github.com/omnitron-dev/omni/releases.atom)。若要獨立查詢套件版本，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資源 {#see-also}

您可在[套件索引](../reference/packages.md)中依職責尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
