---
sidebar_position: 2
id: "zh-tw/titan/concepts/architecture"
slug: "/zh-tw/docs/titan/concepts/architecture"
title: "架構"
description: "子系統、邊界，以及執行時期各元件的權責歸屬。"
locale: "zh-tw"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# 架構 {#architecture}

Titan 是協調九個專職子系統的編排核心。每個子系統各自負責單一職責、擁有單一進入點，並與其他子系統透過具型別的合約進行互動。理解這些邊界能讓整個框架更容易推敲與掌握。

## 九大子系統 {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

圖表中的每個區塊都是一個實際的型別，並具備有文件記錄的公開介面。除了透過 `src/types/` 中宣告的合約外，它們彼此之間互不相知。

## 子系統職責 {#subsystem-responsibilities}

### 引導啟動（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

引導啟動層是唯一的進入點。它只做三件事，除此之外別無其他：

1. 建置**容器（Container）**（見下方 DI）。
2. 解析並實體化**模組註冊表（Module Registry）**（見下方模組）。
3. 將控制權交給**生命週期（Lifecycle）**狀態機。

在引導啟動完成後，`Application` 物件會作為一個外觀（façade）——它持有對其他子系統的參照，並透過精簡的公開介面（`use`、`resolve`、`on`、`emit`、`config`）對外提供這些能力。

→ 參考：[應用程式引導啟動](../application/bootstrap.md)

### 生命週期狀態機 {#lifecycle-state-machine}

驅動各狀態之間的轉換（`created → starting → started → stopping → stopped`），並在每次轉換時依**相依順序**觸發 hook。負責管理逾時、並行規則以及強制退出（hard-exit）的保證。

狀態。公開的 `app.state` 會回報 **`ApplicationState`** 列舉——包含六個值，代表核心轉換的粗粒度軸線：

| `ApplicationState` | 含義 |
| ------------------ | -------------------------------------------------------- |
| `created`          | 已建置容器，尚未觸發任何 hook |
| `starting`         | 正在執行啟動序列（`onStart` hook 與模組啟動） |
| `started`          | 啟動完成；服務介面已上線運行 |
| `stopping`         | 正在執行停止序列（依反向相依順序） |
| `stopped`          | 停止完成 |
| `failed`           | 某個階段拋出例外；應用程式處於損毀（poisoned）狀態 |

另一個更細粒度的 **`LifecycleState`** 列舉（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`）會透過 `getProcessMetrics().state` 提供給診斷用途。請勿將兩者混淆：`app.state` 回傳的是 `ApplicationState`。

→ 參考：[生命週期](../application/lifecycle.md)、[關閉流程](../application/shutdown.md)

### 事件匯流排 {#event-bus}

將框架事件（`module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` 等）廣播給透過 `app.on(event, handler)` 註冊的訂閱者。事件名稱來自 `ApplicationEvent` 列舉；完整清單及各自攜帶的酬載（payload）請參閱[應用程式事件](../application/events.md)。

→ 參考：[應用程式事件](../application/events.md)

### 模組註冊表 {#module-registry}

掌握載入至應用程式中的每一個模組。計算模組之間的相依圖譜、偵測循環匯入，並驅動依序初始化。

模組是一個靜態或動態的描述子（descriptor）：

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ 參考：[模組](../modules-system/defining-modules.md)、[動態模組](../modules-system/dynamic-modules.md)

### 設定儲存庫 {#config-store}

具型別、分層且支援熱重載（hot-reload）的設定來源。多個來源會以深層合併（deep-merge）語意進行合併；每個鍵值由最後一個來源勝出。驗證器可套用於單一來源或全域層級。

→ 參考：[設定](../configuration/overview.md)

### 健康狀態彙總器 {#health-aggregator}

彙總來自已註冊指標（資料庫、Redis、磁碟空間、自訂指標）的健康狀態探針（health probe）。對外提供單一的 `IHealthStatus`（`healthy | degraded | unhealthy`）以及各指標的詳細資訊。供 `/healthz`、負載平衡器及 Omnitron 編排器使用。

→ 參考：[健康檢查](../application/health.md)

### 關閉協調器 {#shutdown-coordinator}

分階段的優雅關閉（graceful shutdown）。工作任務會宣告優先順序、逾時時間與關鍵（critical）旗標；優先順序會被歸類到三個階段之一（`pre-stop → stop-runtime → dispose`）。若任何階段或任務的期限到期，`LifecycleController` 會立即以 `LifecycleTimeoutError` 中止關閉流程，而不會繼續執行後續階段，同時全域看門狗（watchdog）會強制執行硬退出。

→ 參考：[關閉流程](../application/shutdown.md)

### 程序主機 {#process-host}

繫結作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`），設定未捕捉例外（uncaught exception）與未處理拒絕（unhandled rejection）的處理常式，並公開執行時期指標（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）。若將 Titan 嵌入較大的程序或測試架構中，可透過 `processHandlers: false` 停用作業系統訊號與致命錯誤繫結（`disableGracefulShutdown: true` 則是獨立選項，僅會跳過預先植入預設關閉任務）。

### 服務公開器 {#service-exposer}

連結 DI 容器與 Netron 之間的橋樑。當標記有 `@Service` 的提供者（provider）被解析時，服務公開器會將其註冊到正在執行的 Netron `LocalPeer`，使其 `@Public` 方法可透過網路呼叫。

→ 參考：[Netron 服務](../netron/services.md)

## 兩個 RPC 層級 {#the-two-rpc-layers}

Netron 擁有兩層容易混淆的中介軟體（middleware）：

- **DI 中介軟體** — 包裝**容器解析**。在建構時期執行。用於橫切物件圖（object-graph）的關注點（記錄實體化日誌、建構失敗時重試、快取已解析的實體）。
- **RPC 中介軟體** — 包裝 **Netron 呼叫**。在每次呼叫時執行。用於橫切網路通訊的關注點（驗證授權、速率限制、追蹤、序列化調整）。

兩者彼此獨立。一般的應用程式會視需求選擇不使用、使用其中一種，或兩者並用。

→ 參考：[DI 中介軟體](../di/middleware.md)、[RPC 中介軟體](../netron/middleware.md)

## 各元件所在位置 {#what-lives-where}

| 關注點 | 子路徑 |
| ----------------------------------- | ----------------------------------------- |
| 應用程式與生命週期 hook（`OnInit`、`OnStart`、`OnStop`、`OnDestroy`） | `@omnitron-dev/titan/application` |
| 分階段關閉與預備工作閘控（`LifecycleController`、`LifecycleTimeoutError`、`bucketOf`、`PreparedWork`） | `@omnitron-dev/titan/lifecycle` |
| 共用核心介面（`ILifecycle`、`IApplication`、`IApplicationOptions`） | `@omnitron-dev/titan/types` |
| DI 容器（Nexus） | `@omnitron-dev/titan/nexus` |
| 裝飾器 | `@omnitron-dev/titan/decorators` |
| 驗證 | `@omnitron-dev/titan/validation` |
| 錯誤處理 | `@omnitron-dev/titan/errors` |
| Netron RPC | `@omnitron-dev/titan/netron` |
| 傳輸層（netron 下的子路徑） | `…/netron/transport/{http,websocket,tcp,unix}` |
| 驗證授權（netron 下的子路徑） | `…/netron/auth` |
| 多後端（Multi-backend） | `…/netron/multi-backend` |
| 設定模組 | `@omnitron-dev/titan/module/config` |
| 日誌模組 | `@omnitron-dev/titan/module/logger` |
| RLS 模組與守衛（Guards） | `@omnitron-dev/titan/module/rls` |
| 診斷 | `@omnitron-dev/titan/diagnostics` |
| 追蹤 | `@omnitron-dev/titan/tracing` |
| 韌性與執行時期公用程式 | `@omnitron-dev/titan/utils` |

這些子路徑皆為穩定介面。根路徑（無子路徑）刻意只重新匯出極精簡的公開介面——DI 裝飾器、`Application`、`startApp`/`createApp`、以及 Token——而**不包含**其餘項目。`@Public`、`@Validate`、`@Timeout`、`@RateLimit` 與 `@Cache` 等十八個裝飾器僅能從 `@omnitron-dev/titan/decorators` 取得；`OnStart`/`OnStop` 則來自 `@omnitron-dev/titan/application`。請優先使用子路徑匯入：那是符號實際定義的位置，也能讓打包（bundle）保持精簡。

## 子系統之間的邊界 {#boundaries-between-subsystems}

這些邊界不只是架構圖表上的概念——而是框架強制執行的具體規則：

- **Application 核心永遠不持有業務狀態。** 它只擁有模組、提供者與生命週期的中繼資料（metadata）。業務狀態存在於您的服務之中，並由容器所擁有。
- **容器永遠不知道 Netron 的存在。** 碰巧標記了 `@Service` 的服務同時也會註冊到 Netron，但容器只將它們視為一般的提供者。
- **Netron 永遠不知道您的業務邏輯。** 它僅負責將請求分派給對應的方法。這些方法以純 TypeScript 撰寫，完全不會察覺自己正透過網路被呼叫。
- **模組之間永遠不會直接互相呼叫。** 模組匯入並匯出的是*提供者（providers）*。被注入的是提供者。模組實體只是一個被動的描述子，並非可定址的物件。

正是這些邊界讓 Titan 易於測試：您可以單獨替換任何子系統。您可以模擬（mock）容器、在不啟動 Netron 的情況下引導啟動，也可以繫結假的傳輸層來進行不依賴 socket 的端對端測試。
