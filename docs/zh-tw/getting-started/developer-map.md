---
id: "zh-tw/getting-started/developer-map"
slug: "/zh-tw/docs/getting-started/developer-map"
title: "開發者導覽圖"
description: "從開發任務直達指南、API 參考與驗證步驟的路線。"
locale: "zh-tw"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# 開發者導覽圖 {#developer-map}

選擇您目前正在進行的任務。每條路線都將可執行的指南連結到應用程式變得更加複雜時所需的參考資料。

## 建置後端 {#build-a-backend}

| 任務 | 指南 | 驗證 |
| --- | --- | --- |
| 設定套件存取 | [Registry 設定](./package-registry.md) | 讀取套件中繼資料並檢查封存主機 |
| 啟動服務 | [快速入門](./quickstart.md) · [生命週期](../titan/application/lifecycle.md) | 編譯、進行一次 RPC 呼叫並正常停止 |
| 組織相依性 | [模組系統](../titan/modules-system/defining-modules.md) · [相依性注入 (DI)](../titan/di/overview.md) | 解析相依圖並測試覆寫 |
| 儲存資料 | [資料庫](../titan/modules/database.mdx) | 執行遷移並測試交易回滾 |
| 驗證呼叫身份 | [權杖核發](../auth/token-issuance.md) · [RPC 驗證](../titan/netron/authentication.md) | 測試缺少、過期與權限不足的憑證 |
| 隔離租戶 | [上下文防護](../titan/modules/rls.md) · [資料庫](../titan/modules/database.mdx) | 嘗試跨租戶的讀取與寫入 |
| 協調工作 | [鎖定機制](../titan/modules/lock.mdx) · [排程器](../titan/modules/scheduler.mdx) | 測試鎖定遺失、重疊工作與關機 |
| 從相依性故障中復原 | [韌性機制](../titan/resilience/overview.md) | 演練逾時、資源耗盡與復原 |

## 建置介面 {#build-an-interface}

| 任務 | 指南 | 驗證 |
| --- | --- | --- |
| 從任何 UI 呼叫 RPC | [瀏覽器用戶端](../frontend/netron/browser.md) | 連線、呼叫、處理具型別錯誤、中斷連線 |
| 從 React 查詢 | [React 繫結](../frontend/netron/react.md) · [快取](../frontend/netron/caching.md) | 載入中、空狀態、錯誤、變更與快取失效 |
| 組合畫面 | [Prism 元件](../frontend/prism/components.md) · [版面配置](../frontend/prism/layouts.md) | 鍵盤導覽與窄視埠 |
| 擷取輸入 | [表單](../frontend/prism/forms.md) | 用戶端驗證與伺服器拒絕 |
| 保留偏好設定 | [狀態](../frontend/prism/state.md) · [佈景主題](../frontend/prism/theme.md) | 水合 (Hydration) 與持久化狀態遷移 |
| 呼叫 REST 端點 | [HTTP 用戶端](../frontend/prism/http.md) | 取消請求與明確的重試策略 |
| 調整元件原始碼 | [Prism CLI](../frontend/prism/cli.md) | 檢視複製的程式碼與 Registry 差異 |
| 驗證無障礙性 | [無障礙性](../frontend/prism/accessibility.md) | 焦點、標籤、雙佈景主題與縮放 |

## 測試與維運 {#test-and-operate}

| 任務 | 指南 | 驗證 |
| --- | --- | --- |
| 測試模組 | [測試](../testing/index.md) · [測試輔助工具](../testing/testing-package.md) | 等待清理完成；隔離狀態與儲存空間 |
| 監管應用程式 | [維運](../omnitron/overview.md) · [組態](../omnitron/configuration.md) | 健康狀態、重新啟動與關機行為 |
| 發佈版本 | [發佈生命週期](../omnitron/releases.md) | 建置、閘道檢查、部署、證明並演練回滾 |
| 診斷部署 | [CLI](../omnitron/cli.md) · [可觀測性](../omnitron/observability.md) | 檢查實際的執行時期及其診斷結果 |
| 準備正式環境 | [就緒度](../deployment/production-readiness.md) | 演練故障與復原程序 |

## 建立專案與自動化工作 {#projects-and-automation}

| 任務 | 指南 | 驗證 |
| --- | --- | --- |
| 選擇入門範本 | [專案與堆疊](../omnitron/projects.md#choose-a-project) | 執行產生的服務、資料庫操作或 Xec 任務 |
| 連接代理團隊 | [Agent Studio](../omnitron/studio.md#team-room) | 指派邊界明確的任務並在專案室中檢視其結果 |
| 回應主機事件 | [事件流程](../omnitron/flows.md#disk-space) | 在啟用前預覽正常、空間不足與復原讀數 |
| 檢查中斷的執行 | [管線](../omnitron/automation.md) | 在恢復執行前比較步驟結果與遠端回執 |

## 尋找確切的 API {#find-the-exact-api}

使用[套件索引](../reference/packages.md)來選擇相依套件，並透過 [API 索引](../reference/api-index.mdx)尋找匯出或匯入路徑。[模組對應表](../titan/modules/module-map.mdx)說明了模組組合方式，而[詞彙表](../reference/glossary.md)則提供專有名詞的解釋。

標記為 **Design RFC** 的頁面描述了需要額外實作的應用程式架構。在採用 RFC 的程式碼結構之前，請先閱讀已發佈的模組參考資料。
