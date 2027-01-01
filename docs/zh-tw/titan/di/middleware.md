---
sidebar_position: 7
id: "zh-tw/titan/di/middleware"
slug: "/zh-tw/docs/titan/di/middleware"
title: "DI 中介軟體"
description: "包裹容器解析本身——重試、快取、速率限制、斷路器、記錄、驗證與交易。"
locale: "zh-tw"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI 中介軟體 {#di-middleware}

DI 中介軟體會包裹**容器解析（container resolution）**。它是在建構時期執行，而非在呼叫時期執行。請用它來為提供者（provider）的建構方式加入橫切關注點行為，而不是用來控制其方法的呼叫方式。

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

> **DI 中介軟體 ≠ Netron 中介軟體。** 本頁涵蓋的是包裹提供者的解析流程。
> 若要包裹每次呼叫的 RPC 分派，請參閱
> [Netron 中介軟體](../netron/middleware.md)。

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

`context` 包含以下屬性：

- `token` — 正在解析的權杖。
- `scope` — 目前的解析範圍（scope）。
- `parent` — 觸發此次解析的上層解析（用於深度與循環追蹤）。

`next()` 會解析提供者；請只呼叫一次並回傳其值。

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

| 中介軟體                   | 用途                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | 當建構過程擲出錯誤時進行重試                                |
| `LoggingMiddleware`        | 記錄每次解析及其耗時（使用 `createNullLogger()` — 除非以自訂記錄中介軟體取代，否則預設靜默） |
| `CachingMiddleware`        | 當 `(container as any).__middlewareCache` 掛載了 `Map` 時，依權杖名稱快取已解析的執行個體（否則為無操作） |
| `RateLimitMiddleware`      | 拒絕超過閾值的解析請求（**非同步** — 需要使用 `resolveAsync()`） |
| `ValidationMiddleware`     | 依據結構描述（schema）驗證已解析的執行個體                 |
| `TransactionMiddleware`    | 將解析包裹在交易（transaction）中（適用於具備資料庫感知能力的內容） |
| `CircuitBreakerMiddleware` | 在連續解析失敗後開啟斷路器（circuit breaker）               |

這些中介軟體分為兩種類型。`LoggingMiddleware`、`CachingMiddleware`、
`RetryMiddleware`、`ValidationMiddleware` 與 `TransactionMiddleware`
屬於**預先建置的中介軟體物件**（`export const … = createMiddleware(…)`）
——可直接加入使用。`CircuitBreakerMiddleware` 與
`RateLimitMiddleware` 則屬於**類別**，需透過 `new` 進行實例化
（例如 `new RateLimitMiddleware(100, 60000)`）。

## 套用中介軟體 {#applying-middleware}

透過 `container.addMiddleware()` 一次可加入一個中介軟體，
該方法會回傳容器本身以便進行鏈式呼叫：

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **同步與非同步中介軟體：** 任何 `execute` 函式會回傳
> `Promise` 的中介軟體（包含 `RateLimitMiddleware` 以及任何 `async` 自訂
> 中介軟體），都只能在 `await container.resolveAsync(token)` 下執行。當容器
> 已註冊非同步中介軟體時，若呼叫同步的 `container.resolve(token)`
> 將會擲出 `TitanError('Middleware async/sync mismatch: ...')`。若呼叫端
> 使用 `container.resolve()`，請撰寫同步的 `execute` 函式。

執行順序由各中介軟體的 `priority` 欄位決定
（優先權較高者會先執行）；容器會在插入時進行排序。系統不會依陣列位置
決定順序——當執行順序很重要時，請明確設定 `priority`。

## 透過 `createMiddleware` 自訂中介軟體 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

`composeMiddleware(...middlewares)` 接受其餘參數形式的中介軟體清單，
並產生一個將它們串聯起來的單一中介軟體。這適合用來將相關的
中介軟體分組為單一單元，再透過一次 `addMiddleware()` 呼叫加入
組合後的結果。請注意，`composeMiddleware` 一律會回傳一個
**`async`** 中介軟體——一旦加入容器，呼叫端就必須透過
`await container.resolveAsync(token)` 來解析權杖（同步的
`container.resolve()` 會擲出 `Middleware async/sync mismatch`）。

`MiddlewarePipeline` 是負責驅動執行的類別；容器會在內部
建立一個執行個體，但如果您需要隔離測試中介軟體，也可以自行
建構它。

## 條件式執行 {#conditional-execution}

中介軟體可透過 `condition` 針對單次解析選擇略過執行：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

當 `condition(ctx)` 回傳 false 時，該次解析會略過此中介軟體
並直接執行 `next()`。

## 針對特定權杖的中介軟體 {#per-token-middleware}

Nexus 在中介軟體建構函式上沒有內建的 `tokens` 篩選器，在提供者
定義上也沒有 `middleware:` 欄位。請如上方所示，使用
`condition: (ctx) => ctx.token === MY_TOKEN`（或
`condition: (ctx) => TARGET_TOKENS.has(ctx.token)`）來將中介軟體的
作用範圍限定於特定權杖。

## 何時需要撰寫 DI 中介軟體 {#when-to-write-di-middleware}

自訂 DI 中介軟體其實*相當罕見*。內建中介軟體已能涵蓋大多數情境。
僅在您有下列需求時才需自行撰寫：

- **專案專屬遙測** — 將資料發送至內建中介軟體不認識的指標後端。
- **橫切驗證** — 斷言每個已解析的提供者都符合某個結構描述（schema）。
- **追蹤檢測（Tracing instrumentation）** — 為每次解析附加一個 span。
- **僅限測試用的中介軟體** — 擷取解析圖譜以供測試斷言使用。

絕大多數的應用程式程式碼完全不需要 DI 中介軟體。

## 反模式 {#anti-patterns}

- **將商業邏輯放進 DI 中介軟體中。** 它是在建構時期執行，
  而非每次呼叫時執行。方法呼叫層級的關注點應放在
  Netron 中介軟體中。
- **在中介軟體中產生副作用。** 中介軟體應該只負責觀察與
  裝飾，而不應改變應用程式的狀態。會註冊更多提供者的中介軟體
  通常是不良設計的徵兆。
- **將應該放在 `onStart` 的非同步工作放進中介軟體。** 繁重的
  初始化設定屬於生命週期掛勾（lifecycle hook）的職責，讓框架
  能夠依序排程執行。
