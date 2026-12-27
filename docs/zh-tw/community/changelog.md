---
sidebar_position: 3
id: "zh-tw/community/changelog"
slug: "/zh-tw/docs/community/changelog"
title: "版本說明"
description: "Omnitron 的發佈內容、對應原始碼的查詢方式，以及升級規劃指南。"
locale: "zh-tw"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# 版本說明 {#release-notes}

[API 索引](../reference/api-index.mdx) 涵蓋了
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39) 中的 35 個套件。
本頁面重點說明影響設定、應用程式碼與維運的變更。
如需查看每個版本的完整記錄，請參閱[完整變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md)。

## 0.4.39 的發佈內容 {#where-to-find-release-notes}

| 任務 | 檢查項目 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交作業現在會等待每個確認回應，並在發生失敗時停止。每個批次請僅使用一次，並對先前的執行結果進行對帳處理。 |
| 保留未儲存的工作畫面 | [Prism 更新通知](../frontend/prism/components.md#update-notices) 會將新建置版本與資源載入失敗區分開來。[Console](../omnitron/console.md#publishing-console-updates) 會在保留編輯器的同時提供重新載入選項。 |
| 診斷重新啟動 | 讀取就緒狀態時，請使用[啟動世代](../omnitron/console.md#which-launch)。日誌歷史紀錄可橫跨多次重新啟動。存取遭拒時會清除受影響的快照。 |
| 改善首次繪製效能 | [Lumen 版面配置](../lumen/this-site.md#client-asset-url) 可預先載入帶有指紋雜湊的字型並共用相同的 CSS URL。Prism 會在啟用前先將目前頁面定位於側邊欄中。 |
| 檢視較新的分支 | 針對單次更新[鎖定兩端的原始碼修訂版本](../omnitron/releases.md#published-source)。已註冊的簽出目錄將維持在原地不動。 |
| 驗證先前的基礎設施證據 | [掛載檢查](../omnitron/backend-handoff.md#historical-mounts) 可使用相同的 Docker 觀測結果來驗證完整的歷史憑證。原生傳遞機制同時將封存檔驗證與解壓縮納入預算考量。 |

## 0.4.38 的發佈內容 {#release-0-4-38}

| 任務 | 變更內容 |
| --- | --- |
| 安裝套件 | 工作站與 CI 可[無需登入即可下載套件](../getting-started/package-registry.md)。發佈套件仍須透過受管發佈者執行。 |
| 確認本機事件傳遞 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 讓產生端在將寄件匣項目標記為已傳遞之前，等待即時接聽程式完成處理。消費端仍需處理重複事件。 |
| 更新閘道器 | 經過審核的[閘道器變更](../omnitron/releases.md#prepare-gateway)可在相容主機上暫存單一現有的 OpenResty Lua 模組。審核範圍涵蓋執行中的工作者程序、兩側的樹狀目錄以及退回發佈版本。 |
| 評估失敗的啟動 | 保留的部署路徑會檢查最新的 HTTP 探測結果。多次看見相同的快取失敗結果並不足以授權執行回復。 |
| 復原發佈狀態 | 若僅遺失 GitHub 發佈項目，請在修復前先[驗證原始發佈工作區](./contributing.md#browser-approval-for-a-package-batch)。 |

## 依任務分類的近期變更 {#recent-changes}

- **0.4.37** 將基礎設施保留設為 Xec 堆疊更新的預設行為。
  現有的直接閘道器可在切換前暫存新的靜態資產。請先檢查[發佈准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了經審核的登錄檔 SDK 轉換機制，
  並支援在應用程式持續運作期間準備回復快照。
- **0.4.32** 在 Lumen 中新增了支援鍵盤無障礙操作的原始碼複製功能。
  Netron React 為已掛載的檢視新增了查詢移除與快取清除功能。

## 0.4.17 的發佈內容 {#release-0-4-17}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 存取復原 | 安裝擁有者可註冊密碼金鑰並離線保存一次性代碼。已配對的應用程式接著可替換擁有者密碼並撤銷先前的連線階段。[擁有者復原](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 專案 SDK | 發佈版本可要求使用與應用程式一同提交的 SDK 封存檔。本機開發完成後，請使用 `omnitron sdk vendored` 還原該發佈套件，並使用 `omnitron sdk status` 驗證已安裝的檔案。[SDK 選擇](../omnitron/releases.md) |
| 物件儲存 | S3 複製作業會保留包含 Unicode、空格與字面百分比跳脫字元的索引鍵。[儲存作業](../titan/modules/storage.md#operations) |

## 0.4.16 的發佈內容 {#release-0-4-16}

| 領域 | 對您的影響與變更 |
| --- | --- |
| 遠端部署 | 當連線中斷時，控制器可利用接收節點的啟動結果與已檢查的檔案進行重試。部分啟動會回報已上線的應用程式。[部署復原](../omnitron/releases.md) |
| 文件系統 | Lumen 在 HTML、Markdown 與 PDF 格式中皆會保留表格標頭與欄對齊設定。程式碼註解在兩種佈景主題下皆保持清晰可讀。麵包屑導覽列從第一個算繪頁面起即會跟隨目前啟用的佈景主題。[Lumen](../lumen/architecture.md) |
| React 應用程式 | 當提供者清單重建時，Prism 會保留子元件狀態。Netron 會為每個用戶端隔離預設的記憶體連線階段，並在 React 用戶端與驗證提供者中遵循明確指定的瀏覽器儲存空間設定。[適用於 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知系統 | 在啟動期間關閉 Rotif 會釋放等待中的發佈者。多程序訂閱會保留完整的頻道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 的發佈內容 {#release-0-4-15}

| 如果您想要… | 請從這裡開始 |
| --- | --- |
| 在單一專案中與多個代理程式協作 | 建立討論室、指派主導者並連線本機配接器。成員可共用筆記並接手任務。[Agent Studio](../omnitron/studio.md#team-room) |
| 自動化執行維運作業 | 繪製流程、預覽範例事件，並在啟用前檢視下一個修訂版本。另一個已註冊的控制器可接收未啟用的草稿以供自行審核。[事件流程](../omnitron/flows.md) |
| 查明節點發出儲存警示的原因 | 在 Console 中檢視回報該警示的 Linux 節點 RAID 與 NVMe 觀測資料。[主機儲存健康狀況](../omnitron/diagnostics.md#host-storage-health) |
| 建置文件網站 | Lumen 在平行算繪期間會於頁面之間讓出執行權，且無需載入算繪器即可提供已發佈的世代版本。[算繪大型語料庫](../lumen/architecture.md#rendering-a-large-corpus) |

此發佈版本亦涵蓋控制器更新、發佈保留、Netron React 與 Prism。如需完整清單與更早期的發佈版本，請閱讀[儲存庫變更紀錄](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)。

## 將安裝項目對應至其原始碼 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 檢查已安裝的套件，或替換為您的應用程式所使用的套件。
2. 開啟對應的 Git 標籤。其資訊清單宣告了支援的執行時期與同級相依性範圍。
3. 對於標註為 **main** 的變更，請先檢查所指明的提交紀錄再行依賴。**設計提案（Design proposal）** 則表示該規格仍有待實作的項目。

### 套件版本的對應方式 {#per-package-versioning}

Xec 發佈工作流程在準備發佈版本時，會將撰寫的 **Unreleased** 說明提升至對應的版本區段。整個儲存庫會為發佈集合使用單一發佈版本號。Xec 與 Kysera 等獨立專案則各自擁有其發佈歷史紀錄。[發佈流程](./contributing.md#release-process)

### 1.0 版之前的相容性 {#pre-10-exception}

1.0 版之前的次要版本發佈可能會變更公開合約。升級獨立部署的服務時，請一併檢查您的用戶端與伺服器。

## 規劃升級 {#upgrade-guides}

請閱讀版本之間的變更紀錄項目、鎖定相依性圖表，並實際測試您的專案所使用到的執行路徑。執行時期更新同樣需要相容的應用程式建置版本以及經過測試的復原路徑。[相容性](../reference/compatibility.md) · [執行時期更新](../omnitron/cli.md#local-runtime-updates)

### 識別重大變更 {#breaking-change-communication}

請比對兩個標籤版本之間，針對您的應用程式所使用路徑的變更紀錄、公開宣告與遷移說明。[遷移指南](../titan/migrations/index.md)說明了具體的轉換步驟，並標示出尚屬提案階段的設計。

### 檢查支援期間 {#support-windows}

如需瞭解執行時期需求，請參閱[相容性](../reference/compatibility.md)。[安全性原則](./security.md#supported-versions)則列明了可接受弱點通報的受支援發佈版本線。

## 追蹤發佈動態 {#subscribe-to-releases}

### 發佈日期 {#release-cadence}

請以 Git 標籤來確認發佈版本的日期。[套件登錄檔](../getting-started/package-registry.md)會記錄已遷移封存檔的匯入時間。比對發佈版本時，請檢查確切的套件版本號與完整性。

GitHub 提供了[發佈封存檔](https://github.com/omnitron-dev/omni/releases)與 [Atom 摘要](https://github.com/omnitron-dev/omni/releases.atom)。若要單獨查詢套件資訊，請執行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相關參考資料 {#see-also}

請在[套件索引](../reference/packages.md)中依功能角色尋找套件，或在 [API 索引](../reference/api-index.mdx)中檢視公開符號。
