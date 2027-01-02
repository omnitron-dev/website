---
sidebar_position: 5
id: "zh-tw/frontend/netron/middleware"
slug: "/zh-tw/docs/frontend/netron/middleware"
title: "中介軟體"
description: "三階段中介軟體管線、內建功能與自訂中介軟體。"
locale: "zh-tw"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# 中介軟體 {#middleware}

中介軟體管線會圍繞每次 RPC 呼叫執行——負責驗證、記錄、計時、錯誤轉換、CSRF 防護與自訂勾點（hook）。整體分為三個階段，並在每個階段內依優先順序執行。

`@omnitron-dev/netron-browser` 中的中介軟體是**回傳 `MiddlewareFunction` 的工廠函式**——沒有中介軟體類別。你可以將它們註冊在 `HttpClient` 或 `WebSocketClient` 上（而非 `NetronClient` 上——請參閱[註冊中介軟體](#registering-middleware)）。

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
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | 傳輸呼叫前 | 附加驗證標頭、附加 CSRF 權杖、開始計時 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | 傳輸呼叫成功後 | 記錄/測量回應、讀取回應標頭 |
| `error` | `MiddlewareStage.ERROR` | 傳輸拋出錯誤後 | 重新整理權杖並重試（驗證）、轉換錯誤 |

在同一階段內，較小的 `priority` 會先執行（預設為 `100`）。`HttpClient` 與 `WebSocketClient` 會將 `PRE_REQUEST`、傳輸呼叫、`POST_RESPONSE` 以及 `ERROR` 作為**彼此獨立**的管線流程執行——`PRE_REQUEST` 中介軟體不會以 `try { await next(); } catch` 包裹網路請求，而在 `ERROR` 階段中，`ctx.error` 已預先填入且 `next()` 不會拋出錯誤（在 `ERROR` 中介軟體內部拋出的例外會由 `HttpClient` 攔截，以保留原始的傳輸錯誤）。在 HTTP 傳輸上，當 `ERROR` 階段的中介軟體發出驗證重試訊號時，僅會在 `auth:revision` 工作階段未變更，**且**伺服器回傳明確的 pre-RPC Titan 401 信封（不含 `id`、`success` 或 `data`）或該呼叫已標記為 `idempotent: true` 的情況下，觸發最多**一次**重新傳送請求。空的 HTTP 401 回應或 RPC 失敗則必須具備 `idempotent: true`，且 `POST_RESPONSE` 中介軟體中拋出的錯誤絕不會重播已成功的 RPC（請參閱 [`createAuthErrorMiddleware`](#createautherrormiddleware)）。

> 重試、快取與斷路器（circuit-breaking）在此套件中**不屬於**中介軟體——請參閱[非屬中介軟體的功能](#not-middleware)。

## 中介軟體形式 {#middleware-shape}

中介軟體是一個單純的函式：`(ctx, next) => …`。呼叫 `await next()` 即可執行鏈中剩餘的項目。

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

上下文（`ClientMiddlewareContext`）：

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

傳入 `client.use(mw, config?, stage?)` 的單一中介軟體設定為 `Partial<MiddlewareConfig>`（包含 `name` 在內的所有欄位皆為選填）：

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

`client.use(middleware, config?, stage?)` 會註冊一個中介軟體並回傳 `this`（可鏈式呼叫）。此方法可用於 `HttpClient` 與 `WebSocketClient`。`stage` 預設為 `MiddlewareStage.PRE_REQUEST`。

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

或者預先建立一條管線並傳入。`middleware` 選項是**單一**的 `IMiddlewareManager`（即 `MiddlewarePipeline` 執行個體）——**而非陣列**：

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

**`createClient()` / `NetronClient` 沒有 middleware 選項。** 高階的 `createClient()` / `NetronClient` API **未**公開 `middleware` 選項。若要註冊中介軟體，請直接建構 `HttpClient` 或 `WebSocketClient`，並使用 `.use(...)`（或使用上方的 `middleware` 管線選項）。

## 內建中介軟體 {#built-in-middleware}

大多數工廠函式皆可從套件根路徑（`@omnitron-dev/netron-browser`）匯入。兩個驗證**錯誤**輔助函式僅位於 `/middleware` 子路徑上——下方會行內標註。

### `createAuthMiddleware` {#createauthmiddleware}

在 **pre-request** 階段將驗證權杖附加到連出請求。`tokenProvider` 為必填；其餘項目皆為選填。可為 T#176 Cookie 模式提供 `transport` 策略（bearer / cookie / hybrid）；若省略，系統會依據舊版的 `headerName` / `tokenPrefix` 選項合成一個 bearer 傳輸策略。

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
| `transport` | bearer（合成） | `IClientTokenTransport` 策略；cookie/hybrid 會設定 `credentials: 'include'` |
| `headerName` | `'Authorization'` | 僅適用於舊版 bearer；提供 `transport` 時將忽略此項 |
| `tokenPrefix` | `'Bearer '` | 僅適用於舊版 bearer；提供 `transport` 時將忽略此項 |
| `skipServices` | `[]` | 要略過的服務名稱 |
| `skipMethods` | `[]` | 要略過的 `service.method` 配對 |

權杖提供者輔助函式：

- `SimpleTokenProvider(token | () => string | null)` —— 包裝靜態字串或 getter 函式。
- `StorageTokenProvider(storage, key)` —— 從 `localStorage` / `sessionStorage` 讀取。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> 請從 **`/middleware` 子路徑**（`@omnitron-dev/netron-browser/middleware`）匯入。這兩個輔助函式不會從套件根路徑重新匯出。

一個處理驗證失敗的 **error** 階段中介軟體：在收到 401 時，它會在執行 `refreshToken()` 前後皆驗證 `auth:revision` 是否仍與 `authClient.getSessionRevision()` 相符（使來自較早工作階段的過時 401 絕不會清除或重試進入較新的工作階段），並發出重試訊號。HTTP 傳輸層僅在失敗屬於明確的 pre-RPC Titan 401 信封，或呼叫帶有 `idempotent: true` 時，才會重新傳送一次（空的 HTTP 401 回應與 RPC 錯誤都需要 `idempotent: true`，且 `POST_RESPONSE` 失敗絕不會重播已提交的呼叫）。403 會呼叫 `onAccessDenied`，而 429 會呼叫 `onRateLimited`（讀取以秒為單位的 `error.details?.retryAfter` 或 `ctx.response?.headers?.['retry-after']`，預設為 `60` 秒；它不會在 `503` 時觸發，也不會讀取 `error.retryAfterMs`）。請將它註冊於 `ERROR` 階段。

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
| `onAccessDenied` | — | 在 403 時以 `{ service, method, userId?, requiredPermissions?, details? }` 呼叫 |
| `onRateLimited` | — | 在 429 時以 `retryAfter` 秒數呼叫 |
| `maxRetries` | `1` | 最大重新整理並重試次數 |
| `retryStatusCodes` | `[401]` | 觸發重新整理與重試的狀態碼 |
| `emitEvents` | `true` | 在驗證用戶端上發出事件 |

另外也提供簡寫形式：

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

`/middleware` 子路徑亦匯出分類輔助函式 `errorStatus(error)`（會先檢查 `TitanError.responseStatus`，再檢查對應的 `httpStatus`）、`isAuthError(error)` 與 `isRateLimitError(error)`（`errorStatus` 與 `isAuthError` 也會從 `@omnitron-dev/prism/netron` 重新匯出），以及在 `emitEvents: true` 時所發出的 `AuthErrorEvents` 事件名稱常數。

### `createLoggingMiddleware` {#createloggingmiddleware}

透過包裹 `next()`（`try { await next(); } catch ...`）來記錄請求中繼資料與回應。由於 `PRE_REQUEST`、傳輸分派、`POST_RESPONSE` 與 `ERROR` 是作為彼此獨立的管線流程執行，將它註冊於 `PRE_REQUEST` 會在傳輸前進行記錄（且不會涵蓋傳輸延遲時間），且僅會攔截同一流程中下游中介軟體所拋出的錯誤——它永遠不會讀取 `ctx.error`。若要在 `MiddlewareStage.ERROR` 中記錄傳輸或 RPC 失敗，請註冊一個直接檢查 `ctx.error` 的自訂錯誤中介軟體。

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
| `logRequestPayload` | `false` | 包含 `ctx.args` —— 建議在正式環境避免啟用 |
| `logResponsePayload` | `false` | 包含 `ctx.response.data` |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出的項目：`Logger` 介面、`ConsoleLogger` 類別，以及 `LogLevel` 型別。

### `createTimingMiddleware` {#createtimingmiddleware}

透過 `performance` API 測量中介軟體階段的執行時間、寫入收集器（collector），並可標記執行過慢的耗時。由於傳輸執行是介於 `PRE_REQUEST` 與 `POST_RESPONSE` 流程之間，而非位於 `PRE_REQUEST` 的 `next()` 內部，測量端對端傳輸延遲時，請在 `POST_RESPONSE` 處理常式中使用 `ctx.timing.start`。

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
| `collector` | — | `MetricsCollector`；套件提供 `InMemoryMetricsCollector` |
| `onMeasure` | — | 每次呼叫時執行的 `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 觸發慢速呼叫回呼的毫秒門檻值 |
| `onSlowRequest` | console.warn | 當 `duration > slowThreshold` 時呼叫 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出的項目：`MetricsCollector` / `PerformanceMetrics` 型別與 `InMemoryMetricsCollector`（位於套件根路徑）。若要觀察所發出的 `performance.measure` 項目，還可使用 `createPerformanceObserver(cb)`，該函式僅從 `/middleware` 子路徑（`@omnitron-dev/netron-browser/middleware`）匯出，而未包含於套件根路徑。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

一個包裝器風格的輔助函式，會在 `try { return await next(); } catch (error)` 內將拋出的錯誤正規化為一致的 `NormalizedError` 形式，並（視需要）將錯誤碼對應至面向使用者的訊息。

:::warning{title="僅適用於包裝器風格的管線"}
`createErrorTransformMiddleware` 會攔截由 `next()` 拋出的錯誤，但**不會**讀取 `ctx.error`。由於 `HttpClient` 與 `WebSocketClient` 會將 `MiddlewareStage.ERROR` 作為獨立流程執行，且執行時 `ctx.error` 已填入（並會捨棄 `ERROR` 處理常式拋出的錯誤而重新拋出原始傳輸錯誤），因此將 `createErrorTransformMiddleware` 註冊在 `HttpClient` 或 `WebSocketClient` 上不會產生任何效果。在這類用戶端上，請撰寫一個直接讀取 `ctx.error` 的 `MiddlewareStage.ERROR` 處理常式（例如用於回報至 Sentry），並呼叫 `defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })`。
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| 選項 | 預設值 | 說明 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 傳入正規化後的錯誤並呼叫 |
| `includeStack` | `true` | 包含 `error.stack` |
| `includeContext` | `true` | 包含 `service` / `method` |
| `errorMessages` | `{}` | 錯誤碼對應至訊息的對照表 |
| `skipServices` / `skipMethods` | `[]` | 略過清單 |

同時匯出的項目：`defaultErrorTransformer`、`CommonErrorMessages`，以及型別守衛函式 `isRetryableError`、`isClientError`、`isServerError`。

### `createCsrfMiddleware` {#createcsrfmiddleware}

用於 Cookie 模式驗證（T#176）的 pre-request 中介軟體。會讀取 CSRF Cookie 並將其回傳於 `X-CSRF-Token` 標頭中（雙重提交檢查）。在瀏覽器環境之外或尚未設定該 Cookie 前不執行任何動作。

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
| `headerName` | `'X-CSRF-Token'` | 要帶入該值的標頭名稱 |
| `skipMethods` | `[]` | 伺服器端已豁免的 `service.method` 配對 |

使用 Cookie 權杖傳輸策略時，請將此項目與 `createAuthMiddleware` 一併註冊；Bearer 模式則不需要它。

## 自訂中介軟體 {#custom-middleware}

任何 `(ctx, next)` 函式皆可運作。在 `next()` 之前讀寫 `ctx.request.headers`；在之後檢查 `ctx.response` / `ctx.error`。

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

**快取命中時略過傳輸**（設定 `skipRemaining` 並填入 `ctx.response`）：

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

**為 Sentry 標記錯誤**（註冊於 `ERROR` 階段並直接檢查 `ctx.error` —— 傳輸錯誤是透過 `ctx.error` 傳遞，而非由 `next()` 拋出）：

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

在同一階段中，`priority` 較小者會先執行（預設為 `100`）。服務層級與方法層級的中介軟體會與全域中介軟體合併，並將整組依優先順序重新排序。常見的排序如下：

| 階段 | 優先順序 | 中介軟體 | 原因 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | 驗證（Auth） | 在傳輸前附加權杖 |
| pre-request | 20 | CSRF | 附加 CSRF 標頭（Cookie 模式） |
| pre-request | 30 | 計時（開始） | 包夾呼叫以計算耗時 |
| pre-request | 50 | 租戶 / 上下文 | 其他請求屬性 |
| post-response | 30 | 記錄（Logging） | 最終日誌 |
| post-response | 50 | 計時（記錄） | 記錄延遲時間 |
| error | 10 | 驗證錯誤處理器 | 遇到 401 時重新整理並重試 |
| error | 100 | 錯誤轉換 | 正規化拋出的錯誤 |
| error | 200 | Sentry | 回報後重新拋出 |

## 非中介軟體項目 {#not-middleware}

某些*看起來*像中介軟體的功能實際上是在此套件的其他位置設定的——請勿尋找它們的中介軟體工廠函式。

### 重試 — `HttpClient` 選項 {#retry--an-httpclient-option}

請求重試**不是**中介軟體。它是內建的 `HttpClient` 選項：設定 `retry: true` 與 `maxRetries`，並為每個可重試的呼叫標記 `{ idempotent: true }`（`HttpClient` 永遠不會自動重試非冪等的呼叫）。`HttpClient` **僅針對網路層級的 `fetch()` 失敗**以指數退避（`Math.min(2 ** attempt * 1000, 30_000)` ms）進行重試；它不會重試 HTTP `429`/`503` 回應，也不會讀取 `retryAfterMs`。若需支援狀態碼感知的 `429`/`503` 重試與 `Retry-After`（`retryAfterMs`）下限，請使用下方的流暢式 HTTP 介面（`RetryManager` / `.retry({ ... })`）。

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

斷路器與回應快取位於**進階流暢式 HTTP 介面**（`HttpRemotePeer` / `FluentInterface`，與 `@omnitron-dev/netron-http-core` 為相同介面層），而非中介軟體管線中：

- **快取** — `HttpCacheManager`、`CacheOptions`（以及針對單次呼叫的 `.cache({ ... })` 流暢式建構器）。
- **斷路器** — `CircuitBreakerOptions`。
- **流暢式重試** — 帶有 `attempts` 欄位的 `RetryOptions`（例如 `.retry({ attempts: 3 })`）。請注意，此 `attempts` 欄位為*流暢式*重試選項——它與上述 `HttpClient` 的 `retry`/`maxRetries` 選項無關，且此處並不存在重試中介軟體。

這些項目會從套件根目錄匯出以供進階使用（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。它們的文件位於流暢式介面章節，而非此處。

## 最佳實務 {#best-practices}

- **務必 `await next()`。** 射後不理（fire-and-forget）會破壞執行順序並遺失回應或錯誤。
- **寫入前先初始化 `ctx.request.headers`。** 兩者皆可能為 `undefined`（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **在 `MiddlewareStage.ERROR` 中僅觀察 `ctx.error`，不要預期能取代原本的錯誤。** `HttpClient` 與 `WebSocketClient` 會捨棄 `ERROR` 中介軟體所拋出的錯誤，並在該階段完成後重新拋出原始的傳輸錯誤。
- **為中介軟體命名。** `config.name` 會顯示在管線中各個中介軟體的指標（`getMetrics()`）裡。
- **不要在正式環境記錄酬載（payload）。** 請關閉 `logRequestPayload`，或對敏感呼叫使用 `skipServices` / `skipMethods`。

## 延伸閱讀 {#see-also}

- [瀏覽器用戶端](./browser.md) — `HttpClient` 選項，包含 `retry` / `maxRetries`
- [驗證](./auth.md) — `AuthenticationClient`、權杖傳輸方式、Cookie 模式
- [錯誤處理](./errors.md) — 錯誤型別與錯誤代碼
- [傳輸層](./transports.md) — 中介軟體所包裝的底層對象
