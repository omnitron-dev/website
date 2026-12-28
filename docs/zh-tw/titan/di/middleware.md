---
sidebar_position: 7
id: "zh-tw/titan/di/middleware"
slug: "/zh-tw/docs/titan/di/middleware"
title: "DI 中介軟體"
description: "包裝容器解析本身 — 重試、快取、速率限制、斷路器、日誌記錄、驗證與交易處理。"
locale: "zh-tw"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# DI 中介軟體 {#di-middleware}

DI 中介軟體會包裝**容器解析（container resolution）**。它是在建構時期執行，而不是在呼叫時期執行。請使用它來為提供者的建構方式加入橫切關注點行為，而不是用來控制其方法的呼叫方式。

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

`context` 包含以下資訊：

- `token` — 正在解析的 Token。
- `scope` — 目前的解析範圍。
- `parent` — 觸發此解析的上層解析（用於深度與循環追蹤）。

`next()` 會解析提供者；請務必只呼叫一次並回傳其值。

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
| --- | --- |
| `RetryMiddleware` | 若建構過程拋出例外則進行重試 |
| `LoggingMiddleware` | 記錄每次解析與耗時（使用 `createNullLogger()` — 除非被自訂日誌中介軟體取代，否則不會輸出訊息） |
| `CachingMiddleware` | 當 `(container as any).__middlewareCache` 附加了 `Map` 時，依 Token 名稱快取已解析的實例（否則為無操作） |
| `RateLimitMiddleware` | 拒絕超過閾值的解析（**非同步** — 需要使用 `resolveAsync()`） |
| `ValidationMiddleware` | 依據結構描述驗證已解析的實例 |
| `TransactionMiddleware` | 將解析過程包裝在交易（transaction）中（適用於具資料庫感知能力的上下文） |
| `CircuitBreakerMiddleware` | 在連續多次解析失敗後開啟斷路器 |

這些中介軟體分為兩種類型。`LoggingMiddleware`、`CachingMiddleware`、`RetryMiddleware`、`ValidationMiddleware` 與 `TransactionMiddleware` 是**預先建立的中介軟體物件**（`export const … = createMiddleware(…)`）— 可直接加入使用。`CircuitBreakerMiddleware` 與 `RateLimitMiddleware` 則是**類別**，您必須使用 `new` 來建立實例（例如 `new RateLimitMiddleware(100, 60000)`）。

## 套用中介軟體 {#applying-middleware}

透過 `container.addMiddleware()` 一次加入一個中介軟體，該方法會回傳容器本身以支援鏈式呼叫：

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

> **同步與非同步中介軟體：** 任何 `execute` 函式回傳 `Promise` 的中介軟體（包含 `RateLimitMiddleware` 以及任何 `async` 自訂中介軟體）只能在 `await container.resolveAsync(token)` 下執行。若已註冊非同步中介軟體卻呼叫同步的 `container.resolve(token)`，將會拋出 `TitanError('Middleware async/sync mismatch: ...')`。當呼叫端使用 `container.resolve()` 時，請撰寫同步的 `execute` 函式。

執行順序由各中介軟體的 `priority` 欄位決定（優先權較高者先執行）；容器會在插入時進行排序。系統不會依據陣列位置順序執行 — 當順序很重要時，請明確設定 `priority`。

## 透過 `createMiddleware` 建立自訂中介軟體 {#custom-middleware-via-createmiddleware}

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

`composeMiddleware(...middlewares)` 接受其餘參數形式的多個中介軟體，並產生一個將它們串接起來的單一中介軟體。這對於將相關中介軟體分組為單一單元，再透過一次 `addMiddleware()` 呼叫加入複合中介軟體非常有用。

`MiddlewarePipeline` 是驅動執行的類別；容器會在內部建立一個實例，但如果您需要獨立測試中介軟體，也可以自行建構一個。

## 條件式執行 {#conditional-execution}

中介軟體可以透過 `condition` 針對單次解析選擇略過執行：

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

當 `condition(ctx)` 回傳 false 時，該次解析會略過此中介軟體並直接執行 `next()`。

## 針對特定 Token 的中介軟體 {#per-token-middleware}

Nexus 在中介軟體建構函式上沒有內建的 `tokens` 過濾器，在提供者定義上也沒有 `middleware:` 欄位。請如上方所示，使用 `condition: (ctx) => ctx.token === MY_TOKEN`（或 `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`）將中介軟體的作用範圍限定於特定 Token。

## 何時該撰寫 DI 中介軟體 {#when-to-write-di-middleware}

自訂 DI 中介軟體相當*罕見*。內建中介軟體已涵蓋大多數使用情境。僅在需要以下功能時才自行撰寫：

- **專案專屬遙測** — 將指標傳送至內建中介軟體未支援的指標後端。
- **橫切驗證** — 斷言每個已解析的提供者皆符合指定的結構描述。
- **追蹤檢測** — 為每次解析附加一個 span。
- **僅限測試用的中介軟體** — 擷取解析圖譜以供測試斷言使用。

大多數應用程式程式碼完全不需要 DI 中介軟體。

## 反模式 {#anti-patterns}

- **將商業邏輯放在 DI 中介軟體中。** 它是在建構時期執行，而不是在每次呼叫時執行。與方法呼叫相關的關注點屬於 Netron 中介軟體的職責。
- **在中介軟體中產生副作用。** 中介軟體應該只進行觀察與裝飾，而不應改變應用程式狀態。會額外註冊更多提供者的中介軟體是不良設計的徵兆。
- **將應放在 `onStart` 的非同步作業放進中介軟體。** 繁重的初始化作業屬於生命週期勾點，讓框架能夠依序安排執行。
