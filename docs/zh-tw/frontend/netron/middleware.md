---
sidebar_position: 5
id: "zh-tw/frontend/netron/middleware"
slug: "/zh-tw/docs/frontend/netron/middleware"
title: "中介軟體"
description: "三階段中介軟體管線、內建中介軟體與自訂中介軟體。"
locale: "zh-tw"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "924548cf75b1793b"
---

# 中介軟體 {#middleware}

中介軟體管線會圍繞每一次 RPC 呼叫執行——涵蓋驗證、日誌記錄、計時、錯誤轉換、CSRF 防護與自訂勾點（hook）。管線分為三個階段，並在每個階段內依優先權順序執行。

`@omnitron-dev/netron-browser` 中的中介軟體是**回傳 `MiddlewareFunction` 的工廠函式**——這裡沒有中介軟體類別（class）。您需要將它們註冊在 `HttpClient` 或 `WebSocketClient` 上（而非 `NetronClient`——請參閱[註冊中介軟體](#registering-middleware)）。

## 三階段管線 {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| 階段 | 常數 | 執行時機 | 常見用途 |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 傳輸呼叫之前 | 附加驗證標頭、附加 CSRF 權杖、開始計時 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 傳輸呼叫成功之後 | 記錄／測量回應、讀取回應標頭 |
| `error` | `MiddlewareStage.ERROR` | 傳輸擲出錯誤之後 | 重新整理權杖並重試（驗證）、轉換錯誤 |

在同一個階段內，`priority` 數值較低者會先執行（預設為 `100`）。`error` 階段會執行您的錯誤中介軟體；在 HTTP 傳輸層上，發出驗證重試訊號的中介軟體只會觸發**一次**請求重新傳送（請參閱 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重試、快取與斷路器在此套件中**並非**中介軟體——請參閱[非中介軟體的功能](#not-middleware)。

## 中介軟體結構 {#middleware-shape}

中介軟體是一個純函式：`(ctx, next) => …`。呼叫 `await next()` 即可執行鏈中剩餘的中介軟體。

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

上下文物件（`ClientMiddlewareContext`）：

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

個別中介軟體的設定（`MiddlewareConfig`，除了 `name` 之外皆為選填）：

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## 註冊中介軟體 {#registering-middleware}

`client.use(middleware, config?, stage?)` 會註冊一個中介軟體並回傳 `this`（可鏈式呼叫）。此方法可在 `HttpClient` 與 `WebSocketClient` 上使用。`stage` 預設為 `MiddlewareStage.PRE_REQUEST`。

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

您也可以預先建立好管線再傳入。`middleware` 選項是**單一**的 `IMiddlewareManager`（即 `MiddlewarePipeline` 實例）——**而非陣列**：

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` 沒有 middleware 選項。** 高階的 `createClient()` / `NetronClient` API **並未**公開 `middleware` 選項。若要註冊中介軟體，請直接建立 `HttpClient` 或 `WebSocketClient` 並使用 `.use(...)`（或上方的 `middleware` 管線選項）。

## 內建中介軟體 {#built-in-middleware}

大多數工廠函式都可以從套件根目錄（`@omnitron-dev/netron-browser`）匯入。兩個驗證**錯誤**輔助函式僅位於 `/middleware` 子路徑上——文中會特別標註。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 階段將驗證權杖附加到外送請求上。`tokenProvider` 為必填，其餘皆為選填。針對 T#176 Cookie 模式可提供 `transport` 策略（bearer / cookie / hybrid）；若省略，系統會依據舊有的 `headerName` / `tokenPrefix` 選項合成一個 bearer 傳輸策略。

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `tokenProvider` | — | **必填。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（自動合成） | `IClientTokenTransport` 策略；cookie / hybrid 模式會設定 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 舊有僅限 bearer 的設定；提供 `transport` 時會被忽略 |
| `tokenPrefix` | `'Bearer '` | 舊有僅限 bearer 的設定；提供 `transport` 時會被忽略 |
| `skipServices` | `[]` | 要略過的服務名稱清單 |
| `skipMethods` | `[]` | 要略過的 `service.method` 配對清單 |

權杖提供者（Token-provider）輔助函式：

- `SimpleTokenProvider(token | () => string | null)` — 包裝靜態字串或取值函式（getter）。
- `StorageTokenProvider(storage, key)` — 從 `localStorage` / `sessionStorage` 讀取。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 請從 **`/middleware` 子路徑**（`@omnitron-dev/netron-browser/middleware`）匯入。這兩個輔助函式不會從套件根目錄重新匯出。

一個用於處理驗證失敗的 **error** 階段中介軟體：遇到 401 時會透過 `AuthenticationClient` 重新整理權杖並發出重試訊號（HTTP 傳輸層會重新傳送一次）；遇到 403 與 429 則透過回呼函式通知。請將它註冊在 `ERROR` 階段。

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `authClient` | — | **必填。** 用於重新整理權杖的 `AuthenticationClient` |
| `onSessionExpired` | — | 遇到 401 且重新整理失敗時呼叫 |
| `onAccessDenied` | — | 遇到 403 時呼叫，參數為 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 遇到 429 時呼叫，參數為 `retryAfter` 秒數 |
| `maxRetries` | `1` | 最大重新整理並重試的次數 |
| `retryStatusCodes` | `[401]` | 觸發重新整理與重試的狀態碼 |
| `emitEvents` | `true` | 是否在驗證用戶端上發出事件 |

另外也提供簡寫函式：

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

`/middleware` 子路徑同時匯出了錯誤分類輔助函式 `isAuthError(error)` 與 `isRateLimitError(error)`，以及當 `emitEvents: true` 時所發出的 `AuthErrorEvents` 事件名稱常數。

### `createLoggingMiddleware` {#createloggingmiddleware}

記錄請求、回應與錯誤。會在 `next()` 周圍包裝所有三個階段。

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | 任何 `Logger`（`debug` / `info` / `warn` / `error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | 包含 `ctx.args`——請避免在正式環境開啟 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`Logger` 介面、`ConsoleLogger` 類別，以及 `LogLevel` 型別。

### `createTimingMiddleware` {#createtimingmiddleware}

透過 `performance` API 測量呼叫耗時、將結果記錄至收集器（collector），並可標記慢速呼叫。

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`；套件內建提供 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次呼叫執行的 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 觸發慢速呼叫回呼的毫秒（ms）門檻 |
| `onSlowRequest` | console.warn | 當 `duration > slowThreshold` 時呼叫 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`MetricsCollector` / `PerformanceMetrics` 型別與 `InMemoryMetricsCollector`（位於套件根目錄）。若要觀察所發出的 `performance.measure` 項目，還可使用 `createPerformanceObserver(cb)`，此函式僅從 `/middleware` 子路徑（`@omnitron-dev/netron-browser/middleware`）匯出，而不在套件根目錄。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一個 **error** 階段中介軟體，將擲出的錯誤標準化為一致的 `NormalizedError` 格式，並可（選擇性地）將錯誤代碼對應至面向使用者的訊息。

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 接收到標準化錯誤時呼叫 |
| `includeStack` | `true` | 是否包含 `error.stack` |
| `includeContext` | `true` | 是否包含 `service` / `method` |
| `errorMessages` | `{}` | 錯誤代碼 → 訊息的對應表 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`defaultErrorTransformer`、`CommonErrorMessages`，以及型別守衛函式 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用於 Cookie 模式驗證（T#176）的 pre-request 中介軟體。會讀取 CSRF Cookie 並將其回寫至 `X-CSRF-Token` 標頭（雙重提交檢查）。在瀏覽器環境之外或尚未設定該 Cookie 之前不會執行任何動作（no-op）。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | 要讀取的 CSRF Cookie 名稱 |
| `headerName` | `'X-CSRF-Token'` | 要回寫該值的標頭名稱 |
| `skipMethods` | `[]` | 伺服器端已豁免檢查的 `service.method` 配對清單 |

使用 Cookie 權杖傳輸策略時，請將此中介軟體與 `createAuthMiddleware` 一同註冊；bearer 模式則不需要它。

## 自訂中介軟體 {#custom-middleware}

任何 `(ctx, next)` 函式都可以作為中介軟體使用。在呼叫 `next()` 之前讀取／寫入 `ctx.request.headers`；在 `next()` 之後檢查 `ctx.response` / `ctx.error`。

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### 實用模式 {#useful-patterns}

**快取命中時略過傳輸層**（設定 `skipRemaining` 並填入 `ctx.response`）：

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**為 Sentry 加上錯誤標籤**（註冊在 `ERROR` 階段）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**透過設定限制只在特定服務／方法執行**：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## 執行順序規則 {#ordering-rules}

在同一個階段內，`priority` 數值較低者會先執行（預設為 `100`）。限定特定服務與方法作用域（scoped）的中介軟體會與全域中介軟體合併，整組再依優先權重新排序。典型的執行順序如下：

| 階段 | 優先權 | 中介軟體 | 原因 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | 驗證 | 在進入傳輸層前附加權杖 |
| pre-request | 20 | CSRF | 附加 CSRF 標頭（Cookie 模式） |
| pre-request | 30 | 計時（開始） | 包夾整個呼叫區間 |
| pre-request | 50 | 租戶／上下文 | 附加其他請求屬性 |
| post-response | 30 | 日誌記錄 | 寫入最終日誌 |
| post-response | 50 | 計時（記錄） | 記錄延遲時間 |
| error | 10 | 驗證錯誤處理器 | 遇到 401 時重新整理權杖並重試 |
| error | 100 | 錯誤轉換 | 將擲出的錯誤標準化 |
| error | 200 | Sentry | 回報錯誤，然後重新擲出 |

## 非中介軟體的功能 {#not-middleware}

有些*看起來*像中介軟體的功能實際上是在此套件的其他地方設定的——請勿為它們尋找中介軟體工廠函式。

### 重試 — `HttpClient` 選項 {#retry--an-httpclient-option}

請求重試**並非**中介軟體。它是內建的 `HttpClient` 選項：請設定 `retry: true` 與 `maxRetries`。退避時間（backoff）採用指數退避（`2^n × 1000ms`），且**僅適用於 HTTP 傳輸層**。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

完整的用戶端選項請參閱[瀏覽器用戶端](./browser.md)。

### 斷路器與快取 — 流暢 HTTP 介面 {#circuit-breaking--caching--the-fluent-http-interface}

斷路器與回應快取位於**進階流暢 HTTP 介面**（`HttpRemotePeer` / `FluentInterface`，與 `@omnitron-dev/netron-http-core` 相同介面）中，而非中介軟體管線內：

- **快取** — `HttpCacheManager`、`CacheOptions`（以及針對單次呼叫的 `.cache({ ... })` 流暢建構器）。
- **斷路器** — `CircuitBreakerOptions`。
- **流暢重試** — 帶有 `attempts` 欄位的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。請注意，此 `attempts` 欄位是*流暢介面*的重試選項——與上方 `HttpClient` 的 `retry` / `maxRetries` 選項無關，且本套件也沒有重試中介軟體。

這些項目均從套件根目錄匯出以供進階使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它們的文件歸類在流暢介面章節，而非此處。

## 最佳實踐 {#best-practices}

- **務必使用 `await next()`。** 射後不理（fire-and-forget）會破壞執行順序，並遺失回應或錯誤。
- **寫入前先初始化 `ctx.request.headers`。** 兩者皆有可能為 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **除非您確實已恢復錯誤，否則在錯誤中介軟體中請重新擲出錯誤**——吞掉錯誤會掩蓋失敗狀況。
- **為您的中介軟體命名。** `config.name` 會顯示在管線針對各中介軟體的指標統計（`getMetrics()`）中。
- **不要在正式環境記錄酬載（payload）。** 請保持關閉 `logRequestPayload`，或針對敏感呼叫使用 `skipServices` / `skipMethods`。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md) — 包含 `retry` / `maxRetries` 在內的 `HttpClient` 選項
- [驗證](./auth.md) — `AuthenticationClient`、權杖傳輸策略與 Cookie 模式
- [錯誤處理](./errors.md) — 錯誤型別與代碼
- [傳輸層](./transports.md) — 中介軟體所包裝的底層對象
