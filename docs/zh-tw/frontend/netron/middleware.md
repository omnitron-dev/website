---
sidebar_position: 5
id: "zh-tw/frontend/netron/middleware"
slug: "/zh-tw/docs/frontend/netron/middleware"
title: "中介軟體"
description: "三階段中介軟體管線、內建元件與自訂中介軟體。"
locale: "zh-tw"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# 中介軟體 {#middleware}

中介軟體管線會圍繞每次 RPC 呼叫執行——涵蓋驗證、日誌記錄、計時、錯誤轉換、CSRF 防護以及自訂掛勾。管線分為三個階段，且各階段內部會依優先順序執行。

`@omnitron-dev/netron-browser` 中的中介軟體是**會回傳 `MiddlewareFunction` 的工廠函式**——套件中並沒有中介軟體類別。你可以將它們註冊在 `HttpClient` 或 `WebSocketClient` 上（而非 `NetronClient` 上——請參閱[註冊中介軟體](#registering-middleware)）。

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 傳輸呼叫前 | 附加驗證標頭、附加 CSRF 權杖、開始計時 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 傳輸呼叫成功後 | 記錄或測量回應、讀取回應標頭 |
| `error` | `MiddlewareStage.ERROR` | 傳輸層擲出錯誤後 | 重新整理權杖並重試（驗證）、轉換錯誤 |

在同一個階段中，`priority` 數值較低者會先執行（預設為 `100`）。`HttpClient` 與 `WebSocketClient` 會將 `PRE_REQUEST`、傳輸呼叫、`POST_RESPONSE` 與 `ERROR` 作為**彼此獨立**的管線通道來執行——`PRE_REQUEST` 中介軟體不會以 `try { await next(); } catch` 包覆網路請求，而在 `ERROR` 階段中，`ctx.error` 已經填入錯誤資訊，且 `next()` 不會擲出例外（在 `ERROR` 中介軟體內部擲出的例外會被 `HttpClient` 攔截，以保留原始的傳輸層錯誤）。在 HTTP 傳輸層上，當 `auth:revision` 工作階段尚未變更時，發出驗證重試訊號的 `ERROR` 階段中介軟體會觸發恰好**一次**請求重送（請參閱 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重試、快取與斷路器（circuit-breaking）在此套件中並**非**中介軟體——請參閱[非中介軟體項目](#not-middleware)。

## 中介軟體型態 {#middleware-shape}

中介軟體是一個純函式：`(ctx, next) => …`。呼叫 `await next()` 即可執行鏈中後續的中介軟體。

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

傳入 `client.use(mw, config?, stage?)` 的個別中介軟體設定為 `Partial<MiddlewareConfig>`（包含 `name` 在內的所有欄位皆為選填）：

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

或者先預先建置管線再傳入。`middleware` 選項是一個**單一的** `IMiddlewareManager`（`MiddlewarePipeline` 執行個體）——**而非陣列**：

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

**`createClient()` / `NetronClient` 沒有 `middleware` 選項。** 高階的 `createClient()` / `NetronClient` API **並未**公開 `middleware` 選項。若要註冊中介軟體，請直接建構 `HttpClient` 或 `WebSocketClient`，並使用 `.use(...)`（或上方的 `middleware` 管線選項）。

## 內建中介軟體 {#built-in-middleware}

大多數工廠函式皆可從套件根目錄（`@omnitron-dev/netron-browser`）匯入。兩個驗證**錯誤**輔助函式僅存在於 `/middleware` 子路徑中——以下會在內文中特別標註。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 階段將驗證權杖附加至外發請求。`tokenProvider` 為必填；其餘選項皆為選填。可為 T#176 Cookie 模式提供 `transport` 策略（bearer / cookie / hybrid）；若省略，系統會依據舊版的 `headerName` / `tokenPrefix` 選項合成一個 bearer 傳輸策略。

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
| `transport` | bearer（自動合成） | `IClientTokenTransport` 策略；cookie/hybrid 會設定 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 僅適用於舊版 bearer；當提供 `transport` 時將被忽略 |
| `tokenPrefix` | `'Bearer '` | 僅適用於舊版 bearer；當提供 `transport` 時將被忽略 |
| `skipServices` | `[]` | 要略過的服務名稱清單 |
| `skipMethods` | `[]` | 要略過的 `service.method` 配對清單 |

權杖提供者（Token-provider）輔助工具：

- `SimpleTokenProvider(token | () => string | null)` — 包裝靜態字串或取值函式（getter）。
- `StorageTokenProvider(storage, key)` — 從 `localStorage` / `sessionStorage` 讀取。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 請從 **`/middleware` 子路徑**匯入——`@omnitron-dev/netron-browser/middleware`。這兩個輔助函式不會從套件根目錄重新匯出。

一個用於處理驗證失敗的 **error** 階段中介軟體：當收到 401 時，它會在執行 `refreshToken()` 前後皆驗證 `auth:revision` 是否仍與 `authClient.getSessionRevision()` 相符（確保先前工作階段的過期 401 回應絕不會清除或重試進入較新的工作階段），並發出重試訊號（HTTP 傳輸層會重送一次）；403 與 429 則會透過回呼函式呈現（在 429/503 上使用解析後的 `retryAfterMs` / `Retry-After` 時間區間）。請將其註冊於 `ERROR` 階段。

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
| `authClient` | — | **必填。** 用於重新整理的 `AuthenticationClient` |
| `onSessionExpired` | — | 當 401 且重新整理失敗時呼叫 |
| `onAccessDenied` | — | 當 403 時呼叫，並傳入 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 當 429 時呼叫，並傳入 `retryAfter` 秒數 |
| `maxRetries` | `1` | 最大重新整理並重試次數 |
| `retryStatusCodes` | `[401]` | 觸發重新整理與重試的狀態碼 |
| `emitEvents` | `true` | 在驗證用戶端上發出事件 |

另外也有簡寫函式可用：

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

`/middleware` 子路徑亦匯出了分類輔助函式 `errorStatus(error)`、`isAuthError(error)` 與 `isRateLimitError(error)`（`errorStatus` 與 `isAuthError` 也會從 `@omnitron-dev/prism/netron` 重新匯出），以及當 `emitEvents: true` 時所發出的 `AuthErrorEvents` 事件名稱常數。

### `createLoggingMiddleware` {#createloggingmiddleware}

依據所註冊的階段，記錄請求中繼資料、回應或錯誤。由於 `PRE_REQUEST`、傳輸分派、`POST_RESPONSE` 與 `ERROR` 是作為各自獨立的管線通道執行，因此在 `PRE_REQUEST` 註冊此中介軟體會在傳送前進行記錄（且不會涵蓋傳輸延遲）；請依需求分別註冊處理函式，或將其傳入 `POST_RESPONSE` / `ERROR`。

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
| `logger` | `new ConsoleLogger()` | 任何 `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | 包含 `ctx.args` —— 正式環境請避免開啟 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`Logger` 介面、`ConsoleLogger` 類別與 `LogLevel` 型別。

### `createTimingMiddleware` {#createtimingmiddleware}

透過 `performance` API 測量中介軟體階段的執行時間、將指標記錄至收集器，並可標記過慢的耗時。由於傳輸執行是介於 `PRE_REQUEST` 與 `POST_RESPONSE` 通道之間，而非位於 `PRE_REQUEST` 的 `next()` 內部，因此在測量端對端傳輸延遲時，請在 `POST_RESPONSE` 處理函式中使用 `ctx.timing.start`。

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
| `collector` | — | `MetricsCollector`；套件內建 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次呼叫時觸發的 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 觸發慢速呼叫回呼的毫秒閾值 |
| `onSlowRequest` | console.warn | 當 `duration > slowThreshold` 時呼叫 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`MetricsCollector` / `PerformanceMetrics` 型別與 `InMemoryMetricsCollector`（位於套件根目錄）。若要觀察發出的 `performance.measure` 項目，套件還提供了 `createPerformanceObserver(cb)`，該函式僅從 `/middleware` 子路徑（`@omnitron-dev/netron-browser/middleware`）匯出，而非套件根目錄。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一個 **error** 階段輔助函式，可將錯誤正規化為一致的 `NormalizedError` 型態，並（選擇性地）將錯誤碼對應為面向使用者的訊息。請將其註冊於 `MiddlewareStage.ERROR`（請注意，`HttpClient` 與 `WebSocketClient` 會將 `ERROR` 作為獨立通道執行且此時已設定好 `ctx.error`，而非由 `next()` 擲出錯誤，因此撰寫自訂錯誤階段中介軟體時請直接檢查 `ctx.error`）：

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 接收正規化後錯誤的回呼函式 |
| `includeStack` | `true` | 是否包含 `error.stack` |
| `includeContext` | `true` | 是否包含 `service` / `method` |
| `errorMessages` | `{}` | 錯誤碼 → 訊息的對應表 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`defaultErrorTransformer`、`CommonErrorMessages`，以及型別守衛函式 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

適用於 Cookie 模式驗證（T#176）的 pre-request 中介軟體。會讀取 CSRF Cookie 並將其回傳至 `X-CSRF-Token` 標頭（雙重提交機制）。在瀏覽器環境之外或尚未設定該 Cookie 時，此中介軟體不會執行任何操作。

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
| `headerName` | `'X-CSRF-Token'` | 用於回傳權杖的標頭名稱 |
| `skipMethods` | `[]` | 伺服器端已豁免的 `service.method` 配對清單 |

使用 Cookie 權杖傳輸策略時，請將此中介軟體與 `createAuthMiddleware` 一併註冊；Bearer 模式則不需要此中介軟體。

## 自訂中介軟體 {#custom-middleware}

任何 `(ctx, next)` 函式皆可使用。可在呼叫 `next()` 前讀取或寫入 `ctx.request.headers`；在呼叫後檢查 `ctx.response` / `ctx.error`。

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

### 常用模式 {#useful-patterns}

**在快取命中時略過傳輸層**（設定 `skipRemaining` 並填入 `ctx.response`）：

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

**為 Sentry 標記錯誤**（註冊於 `ERROR` 階段並直接檢查 `ctx.error` —— 傳輸錯誤是透過 `ctx.error` 傳遞，而非由 `next()` 擲出）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**透過設定限制特定的服務或方法**（`methods` 比對的是純方法名稱 `ctx.method`，而非 `service.method`）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 執行順序規則 {#ordering-rules}

在同一個階段中，`priority` 數值較低者會先執行（預設為 `100`）。針對特定服務與方法作用域的中介軟體會與全域中介軟體合併，並對整個集合依據優先順序重新排序。典型的執行順序如下：

| 階段 | 優先順序 | 中介軟體 | 原因 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | 在傳輸前附加權杖 |
| pre-request | 20 | CSRF | 附加 CSRF 標頭（Cookie 模式） |
| pre-request | 30 | Timing (start) | 標記呼叫起訖範圍 |
| pre-request | 50 | Tenant / context | 其他請求屬性 |
| post-response | 30 | Logging | 最終記錄 |
| post-response | 50 | Timing (record) | 記錄延遲時間 |
| error | 10 | Auth error handler | 遇到 401 時重新整理並重試 |
| error | 100 | Error transform | 正規化擲出的錯誤 |
| error | 200 | Sentry | 回報錯誤，然後重新擲出 |

## 非中介軟體 {#not-middleware}

有些*看起來*像中介軟體的功能其實是在此套件的其他地方設定的——請勿尋找它們的中介軟體工廠函式。

### 重試 — `HttpClient` 選項 {#retry--an-httpclient-option}

請求重試並**不是**中介軟體。它是內建的 `HttpClient` 選項：設定 `retry: true` 與 `maxRetries`，並將每個可重試的呼叫標記為 `{ idempotent: true }`（`HttpClient` 永遠不會自動重試非冪等呼叫）。退避時間採用指數增長（`2^n × 1000ms`），遵循 HTTP `429` / `503` 的 `Retry-After`（`retryAfterMs`），且**僅適用於 HTTP 傳輸**。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

如需完整的用戶端選項，請參閱[瀏覽器用戶端](./browser.md)。

### 斷路器與快取 — 流暢式 HTTP 介面 {#circuit-breaking--caching--the-fluent-http-interface}

斷路器與回應快取位於**進階流暢式 HTTP 介面**（`HttpRemotePeer` / `FluentInterface`，與 `@omnitron-dev/netron-http-core` 相同的介面層）中，而非位於中介軟體管線中：

- **快取** — `HttpCacheManager`、`CacheOptions`（以及針對單次呼叫的 `.cache({ ... })` 流暢式建構器）。
- **斷路器** — `CircuitBreakerOptions`。
- **流暢式重試** — 帶有 `attempts` 欄位的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。請注意，此 `attempts` 欄位是*流暢式*重試選項——它與上述 `HttpClient` 的 `retry`/`maxRetries` 選項無關，且並沒有重試中介軟體。

這些項目已從套件根目錄匯出供進階使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。相關文件記載於流暢式介面章節中，此處不另贅述。

## 最佳實踐 {#best-practices}

- **務必執行 `await next()`。** 射後不理（Fire-and-forget）會破壞執行順序並遺失回應或錯誤。
- **寫入前先初始化 `ctx.request.headers`。** 這兩者皆可能為 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在錯誤中介軟體中重新拋出錯誤**，除非你確實已復原該狀態——吞掉錯誤會隱藏失敗情況。
- **為你的中介軟體命名。** `config.name` 會顯示在管線中各個中介軟體的指標（`getMetrics()`）裡。
- **勿在正式環境記錄承載資料（Payload）。** 請關閉 `logRequestPayload`，或針對機敏呼叫使用 `skipServices` / `skipMethods`。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md) — 包含 `retry` / `maxRetries` 在內的 `HttpClient` 選項
- [驗證](./auth.md) — `AuthenticationClient`、權杖傳輸與 Cookie 模式
- [錯誤處理](./errors.md) — 錯誤型別與錯誤代碼
- [傳輸層](./transports.md) — 中介軟體所包裝的底層機制
