---
sidebar_position: 2
id: "zh-tw/foundations/architecture"
slug: "/zh-tw/docs/foundations/architecture"
title: "全端架構"
description: "Omnitron 如何在您掌控的基礎設施中整合後端、通訊、介面、文件與維運。"
locale: "zh-tw"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# 單一平台，從應用程式到維運 {#one-platform-from-application-to-operation}

Omnitron 是一套具備明確邊界的全端平台。您可以使用同一個平台開發應用程式、連結用戶端、撰寫合約文件，並維運其處理程序。執行位置與資料儲存地點皆由您自行選擇。[隱私與所有權](./privacy.md)說明了為何這是設計的出發點。

## 層級架構 {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan 執行於應用程式內部，而 Omnitron 負責監管應用程式。** Netron 是這兩個層級共同使用的通訊核心，但各自採用不同的服務與權限。使用者的應用程式工作階段不會授予管理 API 的存取權。Lumen 則獨立發布知識文件；閱讀靜態手冊並不需要執行中的監管程式。

維運圖表展示了常駐執行模式。詳細的[節點與機群架構](../omnitron/architecture.md)說明了後端、擁有者、守護程式、作業系統監管與更新邊界。

## 端對端請求流程 {#a-request-end-to-end}

1. Prism 介面會直接使用 Netron 瀏覽器用戶端，或透過 React 繫結來使用。
2. 用戶端向應用程式設定的 HTTP 或 WebSocket 端點發送服務呼叫。
3. 服務邊界會依據已註冊的應用程式合約，對呼叫端進行身分驗證、授權操作並驗證輸入內容。
4. Titan 解析該服務及其相依性；隨後由應用程式程式碼執行實際作業。
5. Netron 回傳結果或結構化錯誤，並由 React 繫結更新介面。

共用的 TypeScript 服務介面為呼叫端提供編譯時期型別，但執行時期的驗證與授權仍需仰賴已設定的結構描述與原則。僅靠型別本身無法驗證任意的網路訊息。[快速入門](../getting-started/quickstart.md)提供了可執行的註冊與傳輸設定範例。

管理請求則遵循另一條獨立路徑：維運人員 → 後端 → 擁有者或基礎設施提供者。將這些路徑分開，能讓應用程式權限與基礎設施權限各自獨立演進。

## 套件職責 {#where-each-package-lives-in-this-picture}

| 層級 | 套件 | 負責項目 |
| --- | --- | --- |
| 應用程式執行時期 | `@omnitron-dev/titan` | 模組、相依性注入、生命週期與伺服器端 Netron |
| 瀏覽器通訊 | `@omnitron-dev/netron-browser` | 瀏覽器 RPC 傳輸層與用戶端合約 |
| React 整合 | `@omnitron-dev/netron-react` | 查詢、變更與訂閱繫結 |
| 介面 | `@omnitron-dev/prism` | 共用元件、佈景主題、版面配置與互動模式 |
| 知識庫 | `@omnitron-dev/lumen` 與相關配套套件 | 文件編譯、導覽、本機搜尋、互動式孤島與匯出 |
| 維運 | `@omnitron-dev/omnitron` | 專案、堆疊、處理程序、版本發布、基礎設施、CLI、Console 與 MCP |
| 擴充能力 | `@omnitron-dev/titan-*` | 選用的資料庫、身分驗證、排程、指標與其他模組 |
| 共用基礎元件 | Common、CUID、事件、MessagePack 與測試套件 | 跨平台使用的可重用基礎組件 |

[Xec](https://xec.sh/) 為 Omnitron 工作流程提供執行與自動化基礎。Titan 的資料庫整合採用 [Kysera](https://kysera.dev/) 作為資料庫抽象層。這些相關專案皆有各自的 API 與版本發布邊界，並不需要託管式的 Omnitron 控制平面。

## 跨層面合約 {#cross-cutting-concerns}

- **隱私：** 資料流向由設定的目的地決定；執行控制平面不需要廠商遙測分析或雲端帳號。
- **安全性：** 型別化 API、輸入驗證、身分驗證與操作權限共同發揮作用。僅有私有網路並不等同於授權。
- **可靠性：** 生命週期擁有權、就緒狀態、持久狀態與觀測到的復原結果各自具備獨立合約。啟動一個處理程序並不等同於驗收一個健康的部署。
- **重用性：** 用戶端介面、伺服器模組、維運人員介面與文件皆共用相同的平台元件，而非各自維護獨立的合約實作。

請參閱 [Monorepo 架構總覽](./monorepo.md)來尋找具體實作位置，並參閱 [Titan 與 Omnitron 比較](./titan-vs-omnitron.md)以選擇合適的監管邊界。
