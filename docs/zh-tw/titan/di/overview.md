---
sidebar_position: 1
id: "zh-tw/titan/di/overview"
slug: "/zh-tw/docs/titan/di/overview"
title: "相依性注入"
description: "Nexus — 掌管每個 Titan 管理物件的 IoC 容器。"
locale: "zh-tw"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# 相依性注入 {#dependency-injection}

DI 容器是 Titan 應用程式中每個物件的單一事實來源（single source of truth）。它的名稱為 **Nexus**，並隨附於 `@omnitron-dev/titan/nexus` 子路徑中。

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

本頁為入門指南，詳細運作機制請參閱各主題參考文件。

## DI 容器的功能 {#what-a-di-container-does}

共有三項核心職責：

1. **註冊（Registration）** — 告訴容器「此 Token 對應到此提供者（Provider）」。
2. **解析（Resolution）** — 向容器請求某個 Token；容器會建構該提供者所定義的物件（或回傳已快取的執行個體）。
3. **生命週期（Lifetime）** — 容器決定何時重複使用、限定作用域或釋放已建構的執行個體。

在 Titan 應用程式中，您幾乎不需要手動呼叫 `container.resolve`。只要宣告一個在建構函式中包含相依性的類別，容器便會檢查建構函式簽章、解析每個相依項目並自動注入。

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Nexus 超越基礎 DI 容器的進階能力 {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> 實驗性的 Service Mesh、分散式追蹤（Distributed Tracing）與 DevTools
> 除錯器模組已經移除（`NEXUS_FEATURES.SERVICE_MESH`、
> `DISTRIBUTED_TRACING` 與 `DEVTOOLS` 皆為 `false`）。
> 相依性圖表匯出與生命週期觀察器則作為穩定的診斷工具保留下來 — 請參閱 [DevTools](./devtools.md)。

- **多重 Token（Multi-tokens）** — 單一 Token 可承載多個提供者（`createMultiToken<T>('Validators')`，透過 `resolveAll` 或 `@InjectAll` 解析）。
- **情境注入（Contextual injection）** — 透過 `ContextManager` 搭配策略（`RoleBasedStrategy`、`EnvironmentStrategy`、`FeatureFlagStrategy`、`TenantStrategy`），依據每次請求、租戶或功能旗標解析不同的提供者。
- **DI 中介軟體（Middleware）** — `RetryMiddleware`、`CachingMiddleware`、`LoggingMiddleware`、`RateLimitMiddleware`、`CircuitBreakerMiddleware`、`ValidationMiddleware`、`TransactionMiddleware` 可直接包裝解析流程本身。
- **跨平台支援** — 支援 Node、Bun、Deno 與瀏覽器。透過 `Runtime`、`detectRuntime()`、`isBun()`、`isNode()`、`isDeno()`、`isBrowser()` 進行執行時期偵測。
- **生命週期勾點（Lifecycle hooks）** — 提供 `LifecycleManager`、`LifecycleEvent`、`LifecycleObserver`，以及內建觀察器（`AuditObserver`、`MemoryObserver`、`PerformanceObserver`）。

您不需要學習全新的心智模型 — Nexus 就是「您所熟知的 DI」— 但更深入的章節將介紹超越基礎功能的進階部分。

## 完整範例 {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

在 Titan 應用程式中，您不需要手動編寫 `container.register` 呼叫 — `@Module`、`@Service` 與 `@Injectable` 會在底層轉換為相同的註冊邏輯。

## 容器提供的保證 {#what-the-container-guarantees}

| 保證 | 說明 |
| --- | --- |
| **拓撲解析** | 相依項目會在依賴它的物件之前建構完成 |
| **循環偵測** | 在解析時期偵測到循環相依時擲出 `CircularDependencyError` |
| **作用域正確性** | `Singleton` 每次都會回傳相同的執行個體 |
| **資源釋放** | `container.dispose()` 會執行生命週期清理程序 |
| **型別安全** | Token 具備完整型別資訊；`resolve(LOGGER)` 會回傳 `ILogger` |
| **非同步解析** | 使用 `resolveAsync<T>(token)` 解析非同步提供者 |

## 公開的錯誤型別 {#error-types-exposed}

Nexus 錯誤階層架構（`NexusError` → 各專用子類別）：

| 錯誤類別 | 觸發時機 |
| --- | --- |
| `RegistrationError` | 無效的提供者註冊 |
| `ResolutionError` | 一般解析失敗 |
| `DependencyNotFoundError` | 找不到該 Token 對應的已註冊提供者 |
| `CircularDependencyError` | 偵測到建構函式循環相依 |
| `ScopeMismatchError` | 較窄作用域的物件被較寬作用域的物件擷取 |
| `NotInjectableError` | 類別缺少 `@Injectable` 裝飾器 |
| `DuplicateRegistrationError` | 同一個單一 Token 註冊了兩個提供者 |
| `InvalidProviderError` | 提供者定義格式錯誤 |
| `InitializationError` | 提供者建構過程中擲出例外 |
| `AsyncResolutionError` | 對非同步提供者呼叫同步的 `resolve()` |
| `ContainerDisposedError` | 在容器釋放後仍嘗試解析 |
| `DisposalError` | 清理資源過程中發生錯誤 |
| `NexusAggregateError` | 批次彙整的多個錯誤（例如平行釋放資源時） |
| `ModuleError` | 模組層級的組態設定錯誤 |

## 深入閱讀各主題 {#read-the-deep-pages}

| 主題 | 適用閱讀時機 |
| --- | --- |
| [提供者](./providers.md) | 認識各種提供者型別及其適用時機 |
| [作用域](./scopes.md) | 了解 Transient / Singleton / Scoped / Request 作用域 |
| [Token](./tokens.md) | 掌握類別、Symbol、多重、延遲、非同步與選擇性 Token |
| [多重注入](./multi-injection.md) | 外掛程式模式與中介軟體鏈 |
| [情境注入](./contextual-injection.md) | 依請求、租戶或環境切換實作 |
| [中介軟體](./middleware.md) | 包裝與攔截解析流程本身 |
| [循環相依](./circular-dependencies.md) | 診斷與修復循環相依問題 |
| [DevTools](./devtools.md) | 在執行時期檢查容器狀態 |
