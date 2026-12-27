---
sidebar_position: 1
id: "zh-tw/titan/overview"
slug: "/zh-tw/docs/titan/overview"
title: "Titan 框架"
description: "可組合的 TypeScript 後端框架 — 提供依賴注入（DI）、生命週期、驗證與無關傳輸協定的 RPC 層。"
locale: "zh-tw"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Titan 框架 {#titan-framework}

Titan 是**核心後端框架**。它運行於您的 Node.js 應用程式中，並可直接使用 `node dist/main.js` 啟動。只需安裝其執行時期相依套件，並提供所選模組所需的組態與基礎設施即可。正式環境部署亦需具備應用程式本身的就緒檢查、安全性、資料遷移與復原程序；詳見[正式環境就緒指南](../deployment/production-readiness.md)。

> **Titan 可獨立運作。** [Omnitron](../omnitron/overview.md) 則是建立於其上的獨立選用層 — 適用於多應用程式叢集、Web 主控台、宣告式基礎設施佈建以及供 AI 代理使用的 MCP 伺服器。若僅開發單一後端服務，您並不需要 Omnitron。確切的職責邊界請參閱 [Titan 與 Omnitron 比較](../foundations/titan-vs-omnitron.md)。

它在設計上有意保持精簡的核心與豐富的擴展面 — 由專注的應用程式核心搭配完善的選用模組目錄組成。

## Titan 的定位 {#what-titan-is}

後端框架為您提供四項原本必須自行打造的能力：

1. **宣告結構的方式** — 存在哪些服務、它們彼此如何相依，以及何時啟動與停止。
2. **對外公開服務的方式** — 透過網路提供服務、整合身分驗證，並內建可觀測性。
3. **維運與管理的方式** — 組態管理、日誌記錄、健康檢查、指標、追蹤與排程任務。
4. **故障復原的方式** — 型別化錯誤、優雅關閉、重試機制、斷路器與分散式鎖。

Titan 透過刻意精簡的核心（包含 `Application`、`Container` 與 `Lifecycle`）以及可自由組合成目標執行時期的模組函式庫，完整提供上述四項能力。

## Titan 不是什麼 {#what-titan-is-not}

- **不是「包山包海」的執行時期。** 各模組皆為可獨立安裝的工作區套件。您只需搭配其中一個模組即可執行 Titan 應用程式。
- **並非毫無設計主張。** Titan 非常重視明確性：包括明確宣告的提供者（Provider）以及清楚的生命週期歸屬權。當傳輸層與身分驗證 API 需要請求上下文時，會使用 AsyncLocalStorage 進行傳遞。
- **不是可隨意替換的裝飾器 API。** Nexus 為 Titan 提供依賴注入能力；Titan 與 Netron 則各自定義其模組、生命週期與服務契約。遷移現有應用程式時請務必確認這些邊界。[NestJS 遷移指南](./migrations/from-nestjs.md) 列出了 API 對照表；語法相似並不代表兩者源自相同設計。執行時期支援詳情請參閱[相容性說明](../reference/compatibility.md)。

## 心智模型 {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Application 核心負責管理容器、生命週期與事件匯流排。模組會在容器中註冊提供者。服務（Service）本身也是提供者，同時會向 Netron 註冊自身。Netron 則透過各種傳輸層將服務對外公開，而中介軟體（Middleware）會包覆每一次呼叫。

就是這麼簡單。其餘一切 — 包含選用的生態系模組、驗證裝飾器與韌性輔助工具 — 皆建構於這四個基礎原語之上。

## 本章節涵蓋內容 {#what-this-section-covers}

本節為 Titan 本身的參考文件，內容精煉且偏重技術細節，並假設您已閱讀過[簡介](../intro.md)且完成了[快速入門](../getting-started/quickstart.md)。

| 領域                                                          | 適用閱讀時機                                          |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [核心概念](./concepts/design-principles.md)                   | 著手設計新的 Titan 系統之前                           |
| [應用程式](./application/bootstrap.md)                        | 需要啟動、停止或監管應用程式時                        |
| [模組系統](./modules-system/defining-modules.md)              | 需要將服務組織為可重用單元時                          |
| [依賴注入](./di/overview.md)                                  | 需要精細控制物件建構方式時                            |
| [裝飾器](./decorators/index.md)                               | 查閱框架內建所有裝飾器的完整參考時                    |
| [驗證](./validation/overview.md)                              | 當輸入資料跨越信任邊界時                              |
| [錯誤處理](./errors/overview.md)                              | 需要型別化且可分類的失敗處理機制時                    |
| [Netron RPC](./netron.md)                                     | 需要透過網路對外公開服務時                            |
| [組態管理](./configuration/overview.md)                       | 執行時期需要讀取設定值時                              |
| [日誌記錄](./logging/overview.md)                             | 需要具備上下文資訊的結構化日誌時                      |
| [追蹤](./tracing.md)                                          | 需要跨服務關聯作業執行脈絡時                          |
| [系統韌性](./resilience/overview.md)                          | 需要防範部分系統失效時                                |
| [測試](./testing/overview.md)                                 | 需要撰寫快速且具確定性的測試時                        |
| [最佳實踐](./best-practices/structuring-services.md)          | 希望團隊對開發慣例達成共識時                          |
| [模組目錄](./modules/index.mdx)                               | 查閱公開模組與其整合方式時                            |

## 版本控管與公開邊界 {#versioning-and-public-boundaries}

Titan 目前仍處於 1.0 之前的開發階段。請務必使用套件宣告的進入點、固定套件版本，並在升級時針對應用程式所依賴的契約進行驗證。次要版本（minor release）仍可能變更公開契約。詳情請參閱[相容性說明](../reference/compatibility.md)。

[API 索引](../reference/api-index.mdx) 會根據套件資訊清單（manifest）推導匯入路徑，並從 TypeScript 匯出項目取得符號。無法透過這些進入點存取的原始碼檔案皆屬於內部實作細節；僅靠原始碼註解並不會使任意深層匯入路徑獲得官方支援。

延伸閱讀：[設計原則](./concepts/design-principles.md)。
