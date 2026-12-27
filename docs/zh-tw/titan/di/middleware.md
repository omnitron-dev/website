---
sidebar_position: 7
id: "zh-tw/titan/di/middleware"
slug: "/zh-tw/docs/titan/di/middleware"
title: "DI 中介軟體"
description: "包裝容器解析本身 — 重試、快取、速率限制、斷路器、日誌記錄、驗證與交易。"
locale: "zh-tw"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI 中介軟體 {#di-middleware}

DI 中介軟體會包裝**容器解析**過程。它在建構時期執行，而非在呼叫時期執行。請使用它為提供者的建構方式加入橫切關注點行為，而不是用來控制其方法的呼叫方式。

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI 中介軟體 ≠ Netron 中介軟體。** 本頁說明如何包裝提供者的解析過程。若要包裝每次呼叫的 RPC 分派，請參閱 [Netron 中介軟體](../netron/middleware.md)。

## `Middleware` 介面 {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context` 攜帶以下屬性：

- `token` — 正在解析的權杖（token）。
- `scope` — 目前的解析範疇。
- `parent` — 觸發此次解析的上層解析（用於深度與循環追蹤）。

`next()` 會解析該提供者；請務必只呼叫一次並回傳其值。

## 內建中介軟體 {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| 中介軟體 | 用途 |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware` | 若建構拋出例外則進行重試 |
| `LoggingMiddleware` | 記錄每次解析與其耗時 |
| `CachingMiddleware` | 依據權杖與上下文快取已解析的執行個體 |
| `RateLimitMiddleware` | 拒絕超過閾值的解析請求 |
| `ValidationMiddleware` | 依據結構描述（schema）驗證已解析的執行個體 |
| `TransactionMiddleware` | 將解析過程包裝在交易中（適用於具備資料庫感知的上下文） |
| `CircuitBreakerMiddleware` | 在連續解析失敗後開啟斷路器 |

這些中介軟體有兩種形式。`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware` 與 `TransactionMiddleware` 是**預先建構的中介軟體物件**（`export const … = createMiddleware(…)`），可直接加入。`CircuitBreakerMiddleware` 與 `RateLimitMiddleware` 則是**類別**，您需要使用 `new` 來建立執行個體（例如 `new RateLimitMiddleware(100, 60000)`）。

## 套用中介軟體 {#applying-middleware}

中介軟體是透過 `container.addMiddleware()` 逐一加入，該方法會回傳容器本身以支援鏈式呼叫：

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

執行順序由每個中介軟體的 `priority` 欄位決定（優先權較高者先執行）；容器會在插入時進行排序。系統不依據陣列位置排序——當順序至關重要時，請明確設定 `priority`。

## 透過 `createMiddleware` 自訂中介軟體 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## 組合中介軟體 {#composing-middleware}

`composeMiddleware(...middlewares)` 接受中介軟體作為其餘參數（rest arguments），並產生一個將它們串聯起來的單一中介軟體。這對於將相關中介軟體分組為單一單元，然後僅需呼叫一次 `addMiddleware()` 即可加入整個組合非常有用。

`MiddlewarePipeline` 是驅動執行的類別；容器會在內部建立一個執行個體，但若您需要單獨測試中介軟體，也可以自行建構一個。

## 條件式執行 {#conditional-execution}

中介軟體可透過 `condition` 在每次解析時決定是否略過：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

當 `condition(ctx)` 回傳 false 時，該次解析將會略過此中介軟體並直接執行 `next()`。

## 個別權杖中介軟體 {#per-token-middleware}

部分中介軟體套件支援針對個別權杖（per-token）套用。請查看特定的內建中介軟體是否接受 `tokens` 篩選器，以及提供者定義中是否支援 `middleware:` 欄位。確切的介面有所差異，並記錄在各中介軟體的原始碼中。

## 何時該撰寫 DI 中介軟體 {#when-to-write-di-middleware}

自訂 DI 中介軟體相當*罕見*，內建功能已涵蓋多數情境。僅在您有以下需求時才需要自行撰寫：

- **專案專屬遙測** — 將指標傳送至內建元件不支援的指標後端。
- **橫切驗證** — 斷言每個已解析的提供者皆符合指定的結構描述。
- **追蹤檢測（Tracing instrumentation）** — 為每次解析附加一個跨度（span）。
- **僅限測試的中介軟體** — 擷取解析圖譜（resolution graph）以供測試斷言使用。

大多數應用程式程式碼完全不需要 DI 中介軟體。

## 反模式 {#anti-patterns}

- **將商業邏輯放入 DI 中介軟體。** 它是在建構時期執行，而非每次呼叫時執行。方法呼叫層級的關注點應放在 Netron 中介軟體中。
- **在中介軟體中產生副作用。** 中介軟體應僅負責觀察與裝飾，而非變更應用程式狀態。會註冊更多提供者的中介軟體是不良設計的徵兆。
- **將本應放在 `onStart` 的非同步工作放入中介軟體。** 繁重的初始化設定屬於生命週期鉤子（lifecycle hooks）的範疇，框架才能在該處為其排序執行。
