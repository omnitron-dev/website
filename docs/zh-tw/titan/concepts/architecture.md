---
sidebar_position: 2
id: "zh-tw/titan/concepts/architecture"
slug: "/zh-tw/docs/titan/concepts/architecture"
title: "架構"
description: "執行時期的子系統、邊界與職責劃分。"
locale: "zh-tw"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# 架構 {#architecture}

Titan 是協調九個專注子系統的編排器。每個子系統皆有單一職責、單一進入點，並與其他子系統透過型別化契約互動。理解這些邊界能讓您更輕鬆地掌握此框架的運作邏輯。

## 九個子系統 {#the-nine-subsystems}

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

圖中的每個區塊都是一個真實型別，並具備完整文件的公開介面。除了透過 `src/types/` 中宣告的契約之外，各區塊彼此之間互不知曉。

## 子系統職責 {#subsystem-responsibilities}

### 啟動引導（`Application.create`、`.start`、`.stop`） {#bootstrap-applicationcreate-start-stop}

啟動引導層是唯一的進入點。它只做三件事，別無其他：

1. 建立 **Container**（請參閱下方的 DI 說明）。
2. 解析並實例化 **Module Registry**（請參閱下方的模組說明）。
3. 將控制權移交給 **Lifecycle** 狀態機。

啟動引導完成後，`Application` 物件會作為一個外觀（façade）——它持有對其他子系統的參照，並透過精簡的公開介面（`use`、`resolve`、`on`、`emit`、`config`）對外提供這些子系統的能力。

→ 參考：[應用程式啟動引導](../application/bootstrap.md)

### 生命週期狀態機 {#lifecycle-state-machine}

負責驅動各狀態之間的轉換（`created → starting → started → stopping → stopped`），並在每次轉換時依照**相依順序**觸發鉤子（hooks）。同時管理逾時、平行處理規則以及強制結束保證。

狀態。公開的 `app.state` 會回報 **`ApplicationState`** 列舉——包含六個值，代表核心進行轉換的粗粒度軸線：

| `ApplicationState` | 意義                                       |
| ------------------ | ------------------------------------------ |
| `created`          | 容器已建立，尚未觸發任何鉤子               |
| `starting`         | 啟動序列執行中（`onStart` 鉤子 + 模組啟動） |
| `started`          | 啟動完成；服務介面已上線                   |
| `stopping`         | 停止序列執行中（反向相依順序）             |
| `stopped`          | 停止完成                                   |
| `failed`           | 某個階段拋出錯誤；應用程式處於異常污染狀態 |

另有一個更細粒度的 **`LifecycleState`** 列舉（`created`、`initializing`、`initialized`、`starting`、`running`、`stopping`、`stopped`、`shuttingDown`、`error`），透過 `getProcessMetrics().state` 提供診斷資訊。請勿混淆兩者：`app.state` 的型別為 `ApplicationState`。

→ 參考：[生命週期](../application/lifecycle.md)、[關機程序](../application/shutdown.md)

### 事件匯流排 {#event-bus}

將框架事件（`module:registered`、`config:changed`、`lifecycle:phase`、`shutdown:complete` 等）廣播給透過 `app.on(event, handler)` 註冊的訂閱者。事件名稱來自 `ApplicationEvent` 列舉；完整清單及各事件所攜帶的酬載（payload），請參閱[應用程式事件](../application/events.md)。

→ 參考：[應用程式事件](../application/events.md)

### 模組登錄表 {#module-registry}

掌握載入應用程式中的每一個模組。計算模組之間的相依圖、偵測循環匯入，並驅動依序初始化。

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

### 設定儲存區 {#config-store}

具型別化、分層且支援熱重載的設定來源。多個來源會以深度合併（deep-merge）語意進行合併；針對每個鍵，最後載入的來源將覆寫先前的值。驗證器可套用於個別來源或全域範圍。

→ 參考：[設定](../configuration/overview.md)

### 健康狀態彙整器 {#health-aggregator}

彙整來自已註冊指標（資料庫、Redis、磁碟空間、自訂項目）的健康探測結果。對外提供單一的 `IHealthStatus`（`healthy | degraded | unhealthy`）以及各指標的詳細狀態，供 `/healthz`、負載平衡器及 Omnitron 編排器使用。

→ 參考：[健康檢查](../application/health.md)

### 關機協調器 {#shutdown-coordinator}

分階段的優雅關機（graceful shutdown）。任務會宣告優先順序、逾時時間與關鍵（critical）旗標；優先順序會被歸類到三個階段之一（`pre-stop → stop-runtime → dispose`）。協調器會將每個階段執行至完成（或逾時），再進入下一個階段，並在最後一個階段結束後強制結束程序。

→ 參考：[關機程序](../application/shutdown.md)

### 程序宿主 {#process-host}

繫結作業系統訊號（`SIGTERM`、`SIGINT`、`SIGHUP`），設定未捕獲例外與未處理拒絕（unhandled rejection）的處理常式，並公開執行時期指標（`uptime`、`memoryUsage`、`cpuUsage`、`pid`）。若您將 Titan 嵌入較大型的程序中，可透過 `disableGracefulShutdown: true` 停用此功能。

### 服務公開器 {#service-exposer}

DI 容器與 Netron 之間的橋樑。當標記了 `@Service` 的提供者（provider）被解析時，服務公開器會將其註冊到執行中的 Netron `LocalPeer`，使其 `@Public` 方法可透過網路呼叫。

→ 參考：[Netron 服務](../netron/services.md)

## 兩層 RPC 機制 {#the-two-rpc-layers}

Netron 具有兩層容易混淆的中介軟體（middleware）：

- **DI 中介軟體**——封裝**容器解析**流程，於建構時期執行。用於處理跨切面的物件圖關注點（如記錄實例化日誌、建構失敗重試、快取已解析的實例）。
- **RPC 中介軟體**——封裝 **Netron 呼叫**，於每次呼叫時執行。用於處理跨切面的網路傳輸關注點（如驗證、速率限制、追蹤、序列化調整）。

兩者相互獨立。一般應用程式會依其需求決定不使用、僅使用其中之一，或兩者並用。

→ 參考：[DI 中介軟體](../di/middleware.md)、[RPC 中介軟體](../netron/middleware.md)

## 模組與子路徑配置 {#what-lives-where}

| 關注領域                            | 子路徑                                         |
| ----------------------------------- | ---------------------------------------------- |
| 應用程式與生命週期                  | `@omnitron-dev/titan/application`              |
| 生命週期介面                        | `@omnitron-dev/titan/lifecycle`                |
| DI 容器（Nexus）                    | `@omnitron-dev/titan/nexus`                    |
| 裝飾器                              | `@omnitron-dev/titan/decorators`               |
| 驗證                                | `@omnitron-dev/titan/validation`               |
| 錯誤                                | `@omnitron-dev/titan/errors`                   |
| Netron RPC                          | `@omnitron-dev/titan/netron`                   |
| 傳輸層（netron 下的子路徑）         | `…/netron/transport/{http,websocket,tcp,unix}` |
| 驗證授權（netron 下的子路徑）       | `…/netron/auth`                                |
| 多後端（Multi-backend）             | `…/netron/multi-backend`                       |
| 設定模組                            | `@omnitron-dev/titan/module/config`            |
| 日誌模組                            | `@omnitron-dev/titan/module/logger`            |
| 追蹤                                | `@omnitron-dev/titan/tracing`                  |
| 韌性輔助工具                        | `@omnitron-dev/titan/utils`                    |

這些子路徑皆為穩定介面。套件根目錄（無子路徑）刻意僅重新匯出一組精簡的 API——包含 DI 裝飾器、`Application`、`startApp`/`createApp` 及權杖（tokens）——而**不包含**其餘部分。`@Public`、`@Validate`、`@Timeout`、`@RateLimit` 與 `@Cache` 等十八個裝飾器僅能從 `@omnitron-dev/titan/decorators` 取得；`OnStart`/`OnStop` 則來自 `@omnitron-dev/titan/application`。請優先使用子路徑匯入：這不僅是符號實際所在的位置，也能讓打包（bundle）體積更精簡。

## 子系統之間的邊界 {#boundaries-between-subsystems}

這些邊界不僅僅是架構圖上的線條——它們是框架強制執行的具體規則：

- **Application 核心永遠不擁有業務狀態。**它僅擁有關於模組、提供者與生命週期的中繼資料。業務狀態存在於您的服務中，並由容器負責管理。
- **容器永遠不知道 Netron 的存在。**標記為 `@Service` 的服務同時也會註冊至 Netron，但容器僅將它們視為一般的提供者。
- **Netron 永遠不知道您的業務邏輯。**它只負責將請求分派到對應的方法。這些方法是以純 TypeScript 撰寫的，完全不需感知自己正透過網路被遠端呼叫。
- **模組永遠不會直接彼此呼叫。**模組匯入並匯出的是*提供者*，真正被注入的對象是提供者。模組實例只是一個被動的描述子，而非可定址的物件。

正因如此，Titan 的測試才會如此簡潔：您可以獨立替換任何子系統。您可以模擬（mock）容器、在不啟動 Netron 的情況下完成引導，或是繫結假的傳輸層來進行無需 socket 的端對端測試。
