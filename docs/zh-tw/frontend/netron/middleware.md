---
sidebar_position: 5
id: "zh-tw/frontend/netron/middleware"
slug: "/zh-tw/docs/frontend/netron/middleware"
title: "中介軟體"
description: "三階段中介軟體管線、內建中介軟體與自訂中介軟體。"
locale: "zh-tw"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# 中介軟體 {#middleware}

中介軟體管線會在每次 RPC 呼叫前後執行——涵蓋驗證、日誌記錄、計時、錯誤轉換、CSRF 與自訂掛勾。整個管線分為三個階段，並在各階段內部依優先順序排序。

`@omnitron-dev/netron-browser` 中的中介軟體是**回傳 `MiddlewareFunction` 的工廠函式**——沒有中介軟體類別。您可以將其註冊在 `HttpClient` 或 `WebSocketClient` 上（而非 `NetronClient` 上——請參閱[註冊中介軟體](#registering-middleware)）。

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

| 階段 | 常數 | 執行時機 | 典型用途 |
| ---- | ---- | -------- | -------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 傳輸呼叫前 | 附加驗證標頭、附加 CSRF Token、開始計時 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 傳輸呼叫成功後 | 記錄/量測回應、讀取回應標頭 |
| `error` | `MiddlewareStage.ERROR` | 傳輸擲出錯誤後 | 重新整理 Token 並重試（驗證）、轉換錯誤 |

在同一階段內，較低的 `priority` 值會優先執行（預設為 `100`）。`HttpClient` 與 `WebSocketClient` 會將 `PRE_REQUEST`、傳輸呼叫、`POST_RESPONSE` 與 `ERROR` 作為**各自獨立**的管線階段執行——`PRE_REQUEST` 中介軟體不會以 `try { await next(); } catch` 包覆網路請求，而在 `ERROR` 階段中，`ctx.error` 已被填入且 `next()` 不會擲出錯誤（在 `ERROR` 中介軟體內部擲出的例外會由 `HttpClient` 攔截，以保留原始傳輸錯誤）。在 HTTP 傳輸上，發出驗證重試訊號的 `ERROR` 階段中介軟體僅會在 `auth:revision` 工作階段未變更，**且**伺服器回傳了明確的前置 RPC Titan 401 信封（不含 `id`、`success` 或 `data`）或該呼叫已標記為 `idempotent: true` 時，觸發最多**一次**請求重送。空的 HTTP 401 或 RPC 失敗都需要 `idempotent: true`，且在 `POST_RESPONSE` 中介軟體中擲出的錯誤絕不會重放已成功的 RPC（請參閱 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重試、快取與斷路器在此套件中**並非**中介軟體——請參閱[非中介軟體](#not-middleware)。

## 中介軟體形式 {#middleware-shape}

中介軟體是一個單純的函式：`(ctx, next) => …`。呼叫 `await next()` 即可執行鏈中剩餘的部分。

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

Context 物件（`ClientMiddlewareContext`）：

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

傳遞給 `client.use(mw, config?, stage?)` 的個別中介軟體設定為 `Partial<MiddlewareConfig>`（包含 `name` 在內的每個欄位皆為選用）：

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

`client.use(middleware, config?, stage?)` 會註冊一個中介軟體並回傳 `this`（可串接呼叫）。此方法可用於 `HttpClient` 與 `WebSocketClient`。`stage` 預設為 `MiddlewareStage.PRE_REQUEST`。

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

或者預先建構管線並將其傳入。`middleware` 選項是一個**單一的** `IMiddlewareManager`（`MiddlewarePipeline` 執行個體）——**而非陣列**：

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

**`createClient()` / `NetronClient` 沒有 middleware 選項。** 高階的 `createClient()` / `NetronClient` API **並未**公開 middleware 選項。若要註冊中介軟體，請直接建構 `HttpClient` 或 `WebSocketClient` 並使用 `.use(...)`（或上方的 `middleware` 管線選項）。

## 內建中介軟體 {#built-in-middleware}

大多數工廠函式皆可從套件根目錄（`@omnitron-dev/netron-browser`）匯入。兩個驗證**錯誤**輔助函式僅存在於 `/middleware` 子路徑上——文中將另外標註。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 階段將驗證 Token 附加至外發請求。`tokenProvider` 為必填；其餘選項皆為選用。可提供 `transport` 策略（bearer / cookie / hybrid）以支援 T#176 Cookie 模式；若省略，則會根據舊版 `headerName` / `tokenPrefix` 選項合成一個 bearer 傳輸策略。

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
| ---- | ------ | ---- |
| `tokenProvider` | — | **必填。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（合成） | `IClientTokenTransport` 策略；cookie/hybrid 會設定 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 舊版僅限 bearer 使用；提供 `transport` 時會被忽略 |
| `tokenPrefix` | `'Bearer '` | 舊版僅限 bearer 使用；提供 `transport` 時會被忽略 |
| `skipServices` | `[]` | 要略過的服務名稱 |
| `skipMethods` | `[]` | 要略過的 `service.method` 配對 |

Token 提供者輔助函式：

- `SimpleTokenProvider(token | () => string | null)` — 包裝靜態字串或取值函式。
- `StorageTokenProvider(storage, key)` — 從 `localStorage` / `sessionStorage` 讀取。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 請從 **`/middleware` 子路徑**（`@omnitron-dev/netron-browser/middleware`）匯入。這兩個輔助函式不會從套件根目錄重新匯出。

一個處理驗證失敗的 **error** 階段中介軟體：遇到 401 時，它會在執行 `refreshToken()` 前後皆驗證 `auth:revision` 是否仍符合 `authClient.getSessionRevision()`（使來自較早工作階段的過時 401 絕不會清除或重試進入較新的工作階段），並發出重試訊號。HTTP 傳輸僅會在失敗屬於明確的前置 RPC Titan 401 信封，或該呼叫帶有 `idempotent: true` 時重送一次（空的 HTTP 401 回應與 RPC 錯誤皆需要 `idempotent: true`，且 `POST_RESPONSE` 失敗絕不會重放已提交的呼叫）。403 與 429 會透過回呼函式呈現（在 429/503 上使用解析後的 `retryAfterMs` / `Retry-After` 時間區間）。請將其註冊於 `ERROR` 階段。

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
| ---- | ------ | ---- |
| `authClient` | — | **必填。** 用於重新整理 Token 的 `AuthenticationClient` |
| `onSessionExpired` | — | 發生 401 且重新整理失敗時呼叫 |
| `onAccessDenied` | — | 發生 403 時呼叫，傳入 `{ service, method, userId?, requiredPermissions?, details? }` |
| `onRateLimited` | — | 發生 429 時呼叫，傳入 `retryAfter` 秒數 |
| `maxRetries` | `1` | 最大重新整理並重試次數 |
| `retryStatusCodes` | `[401]` | 觸發重新整理與重試的狀態碼 |
| `emitEvents` | `true` | 在驗證用戶端上發出事件 |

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

`/middleware` 子路徑亦匯出分類輔助函式 `errorStatus(error)`（會優先檢查 `TitanError.responseStatus`，再檢查對應的 `httpStatus`）、`isAuthError(error)` 與 `isRateLimitError(error)`（`errorStatus` 與 `isAuthError` 也會從 `@omnitron-dev/prism/netron` 重新匯出），以及在 `emitEvents: true` 時發出的 `AuthErrorEvents` 事件名稱常數。

### `createLoggingMiddleware` {#createloggingmiddleware}

依據其所註冊的階段，記錄請求中繼資料、回應或錯誤。由於 `PRE_REQUEST`、傳輸分派、`POST_RESPONSE` 與 `ERROR` 是作為獨立的管線階段執行，因此註冊在 `PRE_REQUEST` 中僅會在傳輸前記錄（且不會涵蓋傳輸延遲）；請依需求分別註冊處理常式，或將其傳入 `POST_RESPONSE` / `ERROR`。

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
| ---- | ------ | ---- |
| `logger` | `new ConsoleLogger()` | 任何 `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | 包含 `ctx.args` —— 正式環境請避免開啟 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`Logger` 介面、`ConsoleLogger` 類別與 `LogLevel` 型別。

### `createTimingMiddleware` {#createtimingmiddleware}

透過 `performance` API 量測中介軟體階段的執行時間、將數據記錄至收集器，並可標記過慢的耗時。由於傳輸執行發生在 `PRE_REQUEST` 與 `POST_RESPONSE` 兩個階段之間，而非位於 `PRE_REQUEST` 的 `next()` 內部，因此若要量測端對端傳輸延遲，請在 `POST_RESPONSE` 處理常式中使用 `ctx.timing.start`。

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
| ---- | ------ | ---- |
| `collector` | — | `MetricsCollector`；套件提供 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次呼叫時觸發 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 觸發慢速呼叫回呼的毫秒門檻值 |
| `onSlowRequest` | console.warn | 當 `duration > slowThreshold` 時呼叫 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`MetricsCollector` / `PerformanceMetrics` 型別與 `InMemoryMetricsCollector`（套件根目錄）。若要觀察發出的 `performance.measure` 項目，還可使用 `createPerformanceObserver(cb)`，該函式僅從 `/middleware` 子路徑（`@omnitron-dev/netron-browser/middleware`）匯出，而非套件根目錄。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一個 **error** 階段輔助函式，可將錯誤正規化為一致的 `NormalizedError` 結構，並（選擇性地）將錯誤碼對應至面向使用者的訊息。請將其註冊於 `MiddlewareStage.ERROR`（請注意 `HttpClient` 與 `WebSocketClient` 會將 `ERROR` 作為獨立階段執行，此時 `ctx.error` 已設定完成而非由 `next()` 擲出，因此在撰寫自訂錯誤階段中介軟體時請直接檢查 `ctx.error`）：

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
| ---- | ------ | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 傳入正規化後的錯誤並呼叫 |
| `includeStack` | `true` | 是否包含 `error.stack` |
| `includeContext` | `true` | 是否包含 `service` / `method` |
| `errorMessages` | `{}` | 錯誤碼 → 訊息的對照表 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出：`defaultErrorTransformer`、`CommonErrorMessages`，以及型別守衛函式 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用於 Cookie 模式驗證（T#176）的 pre-request 中介軟體。會讀取 CSRF Cookie 並將其回寫至 `X-CSRF-Token` 標頭中（雙重送出檢查）。在瀏覽器環境之外或尚未設定該 Cookie 前為空操作（no-op）。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| 選項 | 預設值 | 說明 |
| ---- | ------ | ---- |
| `cookieName` | `'omni_csrf'` | 要讀取的 CSRF Cookie 名稱 |
| `headerName` | `'X-CSRF-Token'` | 用於回寫 Token 的標頭名稱 |
| `skipMethods` | `[]` | 伺服器已豁免的 `service.method` 配對 |

使用 Cookie Token 傳輸時請將此中介軟體與 `createAuthMiddleware` 一併註冊；bearer 模式則不需要。

## 自訂中介軟體 {#custom-middleware}

任何 `(ctx, next)` 函式皆可使用。在呼叫 `next()` 前讀寫 `ctx.request.headers`；在呼叫後檢查 `ctx.response` / `ctx.error`。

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

**在快取命中時略過傳輸**（設定 `skipRemaining` 並填入 `ctx.response`）：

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

**為 Sentry 加上錯誤標籤**（註冊於 `ERROR` 階段並直接檢查 `ctx.error`——傳輸錯誤是透過 `ctx.error` 傳遞，而非由 `next()` 擲出）：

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

**透過設定限制特定的服務/方法**（`methods` 比對的是純方法名稱 `ctx.method`，而非 `service.method`）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 排序規則 {#ordering-rules}

在同一階段內，較低的 `priority` 值會優先執行（預設為 `100`）。限定於特定服務與方法的中介軟體會與全域中介軟體合併，並將整組依 priority 重新排序。常見的排序配置如下：

| 階段 | 優先順序 | 中介軟體 | 原因 |
| ---- | -------- | -------- | ---- |
| pre-request | 10 | Auth | 在傳輸前附加 Token |
| pre-request | 20 | CSRF | 附加 CSRF 標頭（Cookie 模式） |
| pre-request | 30 | Timing (start) | 標記呼叫區間起點 |
| pre-request | 50 | Tenant / context | 其他請求屬性 |
| post-response | 30 | Logging | 記錄最終日誌 |
| post-response | 50 | Timing (record) | 記錄延遲時間 |
| error | 10 | Auth error handler | 遇到 401 時重新整理並重試 |
| error | 100 | Error transform | 正規化擲出的錯誤 |
| error | 200 | Sentry | 回報錯誤，接著重新擲出 |

## 非中介軟體 {#not-middleware}

有些*看起來*像中介軟體的功能，其實是在此套件的其他地方設定的——請勿尋找它們的中介軟體工廠。

### 重試——`HttpClient` 的選項 {#retry--an-httpclient-option}

請求重試**並非**中介軟體。它是內建的
`HttpClient` 選項：設定 `retry: true` 與 `maxRetries`，並將每個可重試的呼叫標記為 `{ idempotent: true }`（`HttpClient` 永遠不會自動重試非冪等的呼叫）。退避採指數方式（`2^n × 1000ms`），會遵循 HTTP `429` / `503` 的 `Retry-After`（`retryAfterMs`），且**僅適用於 HTTP 傳輸**。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

完整的用戶端選項請參閱[瀏覽器用戶端](./browser.md)。

### 斷路與快取——流暢式 HTTP 介面 {#circuit-breaking--caching--the-fluent-http-interface}

斷路機制與回應快取位於**進階流暢式 HTTP 介面**（`HttpRemotePeer` / `FluentInterface`，與 `@omnitron-dev/netron-http-core` 相同的介面）中，而非在中介軟體管線裡：

- **快取** — `HttpCacheManager`、`CacheOptions`（以及針對單次呼叫的 `.cache({ ... })` 流暢式建構器）。
- **斷路** — `CircuitBreakerOptions`。
- **流暢式重試** — 帶有 `attempts` 欄位的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。請注意，此 `attempts` 欄位屬於*流暢式*重試選項——它與上述 `HttpClient` 的 `retry`/`maxRetries` 選項無關，且並不存在重試中介軟體。

這些項目會從套件根目錄匯出以供進階使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它們的文件位於流暢式介面章節中，而非此處。

## 最佳實踐 {#best-practices}

- **請務必 `await next()`。** 不等待結果的呼叫（fire-and-forget）會破壞執行順序，並遺失回應或錯誤。
- **在寫入前初始化 `ctx.request.headers`。** 兩者都可能是 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在錯誤中介軟體中重新拋出錯誤**，除非你確實能從中復原——吞掉錯誤會掩蓋失敗情況。
- **為你的中介軟體命名。** `config.name` 會顯示在管線的個別中介軟體指標（`getMetrics()`）中。
- **切勿在正式環境記錄酬載（payload）。** 請保持關閉 `logRequestPayload`，或針對敏感呼叫使用 `skipServices` / `skipMethods`。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md) — `HttpClient` 選項，包含 `retry` / `maxRetries`
- [驗證](./auth.md) — `AuthenticationClient`、權杖傳輸、Cookie 模式
- [錯誤處理](./errors.md) — 錯誤類型與代碼
- [傳輸層](./transports.md) — 中介軟體所包裝的對象
