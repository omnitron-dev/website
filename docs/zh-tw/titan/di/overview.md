---
sidebar_position: 1
id: "zh-tw/titan/di/overview"
slug: "/zh-tw/docs/titan/di/overview"
title: "依賴注入"
description: "Nexus —— 管理所有 Titan 託管物件的 IoC 容器。"
locale: "zh-tw"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# 依賴注入 {#dependency-injection}

DI 容器是 Titan 應用程式中所有物件的單一事實來源（single source of truth）。它名為 **Nexus**，並隨附於 `@omnitron-dev/titan/nexus` 子路徑中。

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

本頁為入門總覽，詳細運作機制請參閱各個子頁面的參考文件。

## DI 容器的職責 {#what-a-di-container-does}

共有三項核心工作：

1. **註冊（Registration）** — 告訴容器「此 Token 對應到此提供者」。
2. **解析（Resolution）** — 向容器請求某個 Token；容器會依照提供者的定義建構（或回傳已快取的）實例。
3. **生命週期（Lifetime）** — 容器決定已建構的實例何時應被重複使用、限定作用域或釋放銷毀。

在 Titan 應用程式中，您幾乎不需要手動呼叫 `container.resolve`。您只需宣告帶有建構函式依賴的類別；容器會自動走訪建構函式簽章、解析各項依賴並將其注入。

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

## Nexus 超越基礎 DI 容器的功能 {#what-nexus-brings-beyond-a-basic-di-container}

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
> 偵錯器模組已遭移除（`NEXUS_FEATURES.SERVICE_MESH`、
> `DISTRIBUTED_TRACING` 與 `DEVTOOLS` 皆為 `false`）。
> 依賴圖匯出與生命週期觀察者則保留作為穩定的診斷工具——詳見 [DevTools](./devtools.md)。

- **多重 Token（Multi-tokens）** — 單一 Token 可容納多個提供者（`createMultiToken<T[]>('Validators')`）。
- **情境式注入（Contextual injection）** — 透過 `ContextManager` 與各種策略（`RoleBasedStrategy`、`EnvironmentStrategy`、`FeatureFlagStrategy`、`TenantStrategy`），依據每個請求 / 租戶 / 功能旗標解析不同的提供者。
- **DI 中介軟體（DI middleware）** — `RetryMiddleware`、`CachingMiddleware`、`LoggingMiddleware`、`RateLimitMiddleware`、`CircuitBreakerMiddleware`、`ValidationMiddleware`、`TransactionMiddleware` 可直接包裝解析流程本身。
- **跨平台** — 支援 Node、Bun、Deno 與瀏覽器。可透過 `Runtime`、`detectRuntime()`、`isBun()`、`isNode()`、`isDeno()`、`isBrowser()` 進行執行時期偵測。
- **生命週期勾點（Lifecycle hooks）** — 提供 `LifecycleManager`、`LifecycleEvent`、`LifecycleObserver`，以及內建的觀察者（`AuditObserver`、`MemoryObserver`、`PerformanceObserver`）。

您不需要學習全新的心智模型——Nexus 就是「您所熟知的 DI」——不過後續的進階頁面會涵蓋超出基礎範疇的功能。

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

在 Titan 應用程式中，您不需要手動撰寫 `container.register` 呼叫——`@Module`、`@Service` 與 `@Injectable` 在底層都會轉換為相同的註冊邏輯。

## 容器提供的保證 {#what-the-container-guarantees}

| 保證 | 說明 |
| --------------------------------------------- | -------------------------------------------------------------- |
| **拓撲順序解析** | 依賴項目會在使用該依賴的物件之前完成建構 |
| **循環偵測** | 於解析時期拋出 `CircularDependencyError` |
| **作用域正確性** | `Singleton` 每次都會回傳相同的實例 |
| **資源釋放** | `container.dispose()` 會執行生命週期清理流程 |
| **型別安全** | Token 具備完整型別；`resolve(LOGGER)` 會回傳 `ILogger` |
| **非同步解析** | 針對非同步提供者可使用 `resolveAsync<T>(token)` |

## 公開的錯誤型別 {#error-types-exposed}

Nexus 錯誤階層（`NexusError` → 專用子類別）：

| 錯誤類別 | 觸發時機 |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError` | 無效的提供者註冊 |
| `ResolutionError` | 一般性解析失敗 |
| `DependencyNotFoundError` | 找不到對應 Token 的已註冊提供者 |
| `CircularDependencyError` | 偵測到建構函式循環依賴 |
| `ScopeMismatchError` | 較窄的作用域被捕獲於較寬的作用域中 |
| `NotInjectableError` | 類別缺少 `@Injectable` 裝飾器 |
| `DuplicateRegistrationError` | 同一單一 Token 重複註冊了兩個提供者 |
| `InvalidProviderError` | 提供者定義格式錯誤 |
| `InitializationError` | 提供者建構過程中拋出例外 |
| `AsyncResolutionError` | 對非同步提供者呼叫同步的 `resolve()` |
| `ContainerDisposedError` | 在容器釋放後嘗試解析 |
| `DisposalError` | 資源清理過程中發生錯誤 |
| `NexusAggregateError` | 批次彙總多個錯誤（例如平行釋放資源時） |
| `ModuleError` | 模組層級的設定錯誤 |

## 進階主題頁面 {#read-the-deep-pages}

| 主題 | 適用閱讀時機 |
| --------------------------------------------- | --------------------------------------------------------- |
| [提供者](./providers.md) | 各種提供者型別與各自的使用時機 |
| [作用域](./scopes.md) | Transient / Singleton / Scoped / Request |
| [Tokens](./tokens.md) | 類別、Symbol、多重、延遲、非同步與可選 Token |
| [多重注入](./multi-injection.md) | 外掛程式模式與中介軟體鏈 |
| [情境式注入](./contextual-injection.md) | 依據每個請求 / 租戶 / 環境進行注入 |
| [中介軟體](./middleware.md) | 包裝解析流程本身 |
| [循環依賴](./circular-dependencies.md) | 診斷並修正循環依賴問題 |
| [DevTools](./devtools.md) | 於執行時期檢視容器狀態 |
