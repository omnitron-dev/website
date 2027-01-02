---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 — 支援 HTTP / WebSocket / 多後端。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "433ff43a3a30ae14"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` 是為 Titan 服務打造的**跨框架瀏覽器 RPC 用戶端**。提供雙重傳輸層（HTTP + WebSocket）、型別安全的服務代理、仲介軟體管線（驗證 / 記錄 / 計時 / 錯誤轉換 / CSRF）、用於快取 / 重試 / 斷路器的選用流暢 HTTP 介面、具備跨分頁同步功能的 `AuthenticationClient`，以及在與多個 Netron 伺服器通訊時使用的多後端連線池。

> **適用於任何前端框架。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 轉譯程序 —
> 任何能 `import` ES 模組的環境皆可使用，不綁定 React。
> 如需 React 專用的 hooks / providers / 快取整合，請參閱
> [netron-react](./react.md) — 這是建立在此套件之上的**選用**層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron`（支援全部四種傳輸層）。請將此用戶端與該伺服器搭配使用。

已依據 `packages/netron-browser/src/` 驗證。

```bash
pnpm add @omnitron-dev/netron-browser
```

## 架構 {#architecture}

```mermaid
flowchart TB
  subgraph App["Your app"]
    Code["Code calls client.service(...)"]
  end

  subgraph Client["NetronClient"]
    Proxy[Service proxy]
    MW[Middleware pipeline<br/>auth / logging / timing / CSRF]
    Auth[AuthenticationClient]
    Transport{Transport selector}
  end

  subgraph Transports
    HTTP[HttpClient<br/>fetch + retry option]
    WS[WebSocketClient<br/>persistent + reconnect]
  end

  Code --> Proxy
  Proxy --> MW
  MW --> Auth
  Auth --> Transport
  Transport -- 'http' --> HTTP
  Transport -- 'websocket' --> WS

  HTTP --> Server[(Netron server<br/>HTTP transport)]
  WS --> Server2[(Netron server<br/>WS transport)]
```

> 快取、進階重試與斷路器並**不在**呼叫管線中 — 它們位於透過 `peer.queryFluentInterface(...)` 取得的選用[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 快速入門 {#quick-start}

```typescript
import { createClient, WebSocketClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'http://localhost:3000',
  transport: 'http',
});

await client.connect();

// 1. Direct invocation
const result = await client.invoke('calculator', 'add', [2, 3]);

// 2. Type-safe proxy
interface Calculator {
  add(a: number, b: number): Promise<number>;
}

const calc = client.service<Calculator>('calculator');
const sum  = await calc.add(2, 3);

// 3. Same call over WebSocket
const ws = new WebSocketClient({ url: 'wss://api.example.com/rpc', enableServiceDiscovery: true });
await ws.connect();
try {
  const liveSum = await ws.invoke('calculator@1.0.0', 'add', [2, 3]);
  console.log(liveSum);
} finally {
  await ws.disconnect();
}
```

## 用戶端選項 {#client-options}

```typescript
interface NetronClientOptions {
  url:        string;
  transport?: 'http' | 'websocket';      // default 'http'
  timeout?:   number;                     // ms
  headers?:   Record<string, string>;
  http?: {
    redirect?:   RequestRedirect;
    retry?:      boolean;
    maxRetries?: number;
  };
  websocket?: {
    protocols?:            string | string[];
    reconnect?:            boolean;
    reconnectInterval?:    number;
    maxReconnectAttempts?: number;
  };
}
```

## 傳輸層 {#transports}

`createClient` 預設選用 HTTP。若要使用二進位 Netron 監聽器，請選擇 `'websocket'`。無論哪種情況，都請提供絕對路徑的基礎 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接 HTTP 用戶端僅在用戶端啟用重試且該次呼叫宣告了 `idempotent: true` 時，才會對網路失敗進行重試。取消操作與期限到期會立即終止該次呼叫。當伺服器回應 HTTP `429` 或 `503` 時，`HttpClient` 會接受未關聯的閘道拒絕回應（不帶 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`）、解析數字或 RFC-UTC 日期格式的 `Retry-After` 標頭，並將 `retryAfterMs?: number` 附加到拋出的 `HttpRefusalError` 上（若缺乏 `Retry-After` 或格式不正確則不設定）；混合的 RPC 封套（例如將 Titan 扁平格式的 `error: true` 與 `id`、`success`、`data` 或 `result` 混用）則會以 `InvalidResponseError` 拒絕。`HttpClient` 與 `WebSocketClient` 都會在 `PRE_REQUEST` 之前擷取當前的 `AuthenticationClient` 工作階段修訂版，若工作階段在傳輸前發生變更，則會以 `DOMException('Session changed', 'AbortError')` 中止。WebSocket 重新連線會開啟新的連線；在已關閉的 socket 上仍處於等待中的呼叫將會被拒絕。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有關傳輸格式、交握、重新連線事件與重試原則，請參閱[傳輸層](./transports.md)。如需單次讀取快取與去重，請參閱[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務代理 — 型別安全 RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):      Promise<User>;
  list(filter: UserFilter):  Promise<User[]>;
  create(input: CreateUser): Promise<User>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>
```

該代理是一個 `Proxy`，會將任何屬性存取解析為針對具名服務的 RPC `invoke(...)` 呼叫，並回傳 `Promise`（它不會回傳 `AsyncIterable` — 若要透過 WebSocket 進行伺服器推送訂閱，請使用 `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`、`WebSocketPeer`，或來自 `@omnitron-dev/netron-react` 的 `useSubscription`）。無須程式碼產生 — 您共用的 `.d.ts` 檔案即已足夠。

為避免在伺服器與用戶端之間重複撰寫字串服務名稱與泛型，請將來自 `@omnitron-dev/netron-protocol` 的共用 `ServiceDescriptor.of<T>(name, version?)` 直接傳入 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { createClient } from '@omnitron-dev/netron-browser';

interface Catalog {
  read(id: string): Promise<string>;
}

const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');

export async function readCatalogItem(url: string, id: string) {
  const client = createClient({ url, transport: 'http' });
  await client.connect();
  return client.service(CatalogDesc).read(id);
}
```

### 服務描述子 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.name, desc.version, desc.methods
```

適合用於建置可在執行時期檢查服務的通用 UI。

## 仲介軟體管線 {#middleware-pipeline}

仲介軟體會在每次呼叫前後執行，分為三個階段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每個仲介軟體都具備一個 `priority` — 同一階段內數值較小者優先執行。

### 內建仲介軟體 {#built-in-middleware}

所有內建仲介軟體皆為**工廠函式**（`create*`）：

| 仲介軟體 | 階段 | 用途 |
| -------- | ---- | ---- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求／回應記錄 |
| `createTimingMiddleware` | pre + post | 單次呼叫耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸錯誤正規化為一致的格式 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重提交標頭（cookie 模式） |

> 這裡**沒有**重試、快取或斷路器仲介軟體。
> 重試屬於 `HttpClient` 的選項；快取與斷路器
> 則位於[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。
> 請參閱[仲介軟體 → 非仲介軟體項目](./middleware.md#not-middleware)。

> `createClient(...)` 回傳 `NetronClient`，其**並未**公開 `.use()`。
> 請直接在 `HttpClient` 或 `WebSocketClient` 上註冊仲介軟體。

```typescript
import {
  HttpClient,
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });
http.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
http.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 自訂仲介軟體 {#custom-middleware}

仲介軟體是一個普通的 `(ctx, next) => Promise<void>` 函式；
透過 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）加以註冊：

```typescript
import {
  HttpClient,
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const http = new HttpClient({ url: 'https://api.example.com' });

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

http.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

有關完整的 context 結構、階段與註冊規則，請參閱[仲介軟體](./middleware.md)。

## 流暢 HTTP 介面 — 快取、重試與斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

對於 HTTP 傳輸呼叫，您可以選擇啟用**流暢介面**，
在不觸及仲介軟體管線的情況下，為單次呼叫新增快取、重試、去重、逾時等功能。
可透過 HTTP peer 的 `queryFluentInterface<T>(...)` 取得（僅限
HTTP 傳輸；不適用於 WebSocket）：

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then invoke the method directly on the proxy:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .findById('u_42');
```

每個可串接的方法（`.cache()`、`.retry()`、`.timeout()`、
`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）
都會回傳一個 `ConfigurableProxy`；請直接在回傳的代理上呼叫服務方法以執行
（串接後**請勿**附加 `.api` — `.api` 僅存在於 `FluentInterface` 上
供未設定的呼叫使用；在嚴格模式的 TypeScript 中，請限縮
設定後的代理或使用 `QueryBuilder`）。該組態僅套用於該次呼叫。

> 流暢介面原語（`FluentInterface`、`HttpCacheManager`、
> `RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、
> `CacheOptions`、`RetryOptions`）皆由套件根目錄重新匯出，
> 並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取是由流暢介面的 `HttpCacheManager` 提供，
而非由仲介軟體提供。請透過 `.cache(...)` 針對單次呼叫進行設定：

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

可將共用的 `HttpCacheManager` 附加到 peer 上，使它建立的每個
流暢介面都使用相同的快取與統計資訊 — 同時讓您能
依**標籤**使快取失效（陣列形式的 `invalidate()` 比對的是標籤而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：**`NetronClientOptions.http`（`createClient`）沒有內建
> 快取選項（僅有 `{ redirect?, retry?, maxRetries? }`）；僅多後端
> `HttpBackendOptions` 保留了無作用的舊版 `caching`/`cacheTTL`/`batching` 欄位。
> 請使用流暢介面（`HttpCacheManager`）或 `netron-react` 的查詢快取
> （參閱[快取](./caching.md)）來進行回應快取。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個
通用型的有界快取公用程式 — 並非請求快取仲介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢介面的 `.retry(...)` 接受一個 `RetryOptions`（預設的 `shouldRetry`
針對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆要求 `idempotent: true`；
僅連線前的失敗如 `ECONNREFUSED`/`ENOTFOUND` 無需 `idempotent: true` 即可重試，
且 `TitanError.responseStatus` 的優先順序高於解碼後的狀態碼）。
`RetryManager` 會遵循伺服器回傳的 `retryAfterMs` /
`details.retryAfter` 時間窗口（若所需等待時間超過 `maxDelay` 或
`2_147_483_647` 毫秒則立即失敗）、使用滾動時間戳記窗口與
單一半開狀態探測進行斷路器控制，並隔離觀察者的例外狀況，
使監聽器錯誤絕不會重播已提交的呼叫：

```typescript
// RetryOptions:
//   { attempts, backoff?, initialDelay?, maxDelay?, jitter?,
//     shouldRetry?, onRetry?, attemptTimeout?, factor?, idempotent? }
const user = await users
  .retry({
    attempts:     3,
    backoff:      'exponential',         // 'exponential' | 'linear' | 'constant'
    initialDelay: 500,
    maxDelay:     8_000,
    jitter:       0.1,
    idempotent:   true,                  // allow retrying ambiguous failures
  })
  .findById('u_42');
```

斷路器是透過 `CircuitBreakerOptions` 在 `RetryManager` 上設定
並附加到 peer：

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

// CircuitBreakerOptions:
//   { threshold, windowTime, cooldownTime, successThreshold? }
const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,           // open after 5 failures…
    windowTime:   10_000,      // …within a 10s window
    cooldownTime: 30_000,      // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);
```

當斷路器處於開啟狀態時，呼叫會快速失敗並拋出 `TitanError`
（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為
`"Circuit breaker is open"`），直到冷卻時間結束；冷卻時間結束後，
斷路器會進入 `half-open` 狀態，並在連續 `successThreshold` 次
探測成功（預設為 `3`）後關閉。並沒有 `CircuitOpenError` 類別 —
請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 身份驗證 {#authentication}

實際的類別是 **`AuthenticationClient`**（來自
`@omnitron-dev/netron-browser`）— 並不存在 `AuthManager`。
請建構一個實例並將其附加到傳輸用戶端，接著透過
`setAuth()` / `clearAuth()` / `logout()` 來驅動它：

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { AuthenticationClient, LocalTokenStorage } from '@omnitron-dev/netron-browser';

const auth = new AuthenticationClient({
  storage:           new LocalTokenStorage('platform:token'),  // or Session/Memory/Noop
  refreshConfig:     { endpoint: '/auth/refresh' },
  inactivityConfig:  { timeout: 30 * 60_000 },                 // 30 min
  crossTabSync:      { enabled: true },                        // storage-event sync
});

// Attach to the transport (HttpClient / WebSocketClient accept `auth`):
const client = new HttpClient({ url: '/api', auth });

// On sign-in — pass the server's AuthResult:
auth.setAuth(result);

// On sign-out:
await auth.logout();   // POSTs logoutConfig.endpoint if set, then clears state
auth.clearAuth();      // local-only clear (no server call)
```

`AuthenticationClient` 的功能：

- **權杖儲存** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage`（預設） / `NoopTokenStorage`（cookie 模式）。
- **自動重新整理與工作階段隔離** — 透過 `refreshConfig` 在過期前排程重新整理；
  `refreshToken()` 會依重新整理權杖合併呼叫，並在工作階段變更
  （`getSessionRevision()`）時中止已被取代的重新整理作業。
- **作用域監聽** — `watchAuthScope(auth, onChange)` 會在有效身份或授權變更時
  通知快取擁有者，同時忽略例行性的同作用域重新整理。
- **跨分頁同步** — 在單一分頁中的登入／登出動作會傳播至
  所有開啟的分頁（透過 `storage` 事件）。
- **閒置逾時** — 在無活動達 N 毫秒後自動執行 `clearAuth()`
  （`inactivityConfig`）。
- **事件** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`。

透過 `auth.getToken()`（同步回傳 `string | undefined`）讀取當前權杖，
並使用 `auth.isAuthenticated()` 檢查狀態。有關完整參考資訊 —
儲存後端、權杖傳輸、cookie 模式 — 請參閱
[身份驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時 — 例如一個負責身份驗證、
一個負責媒體、一個負責分析 — 請將每個伺服器包裝在
`BackendClient` 中並建立連線池：

```typescript
import { createMultiBackendClient } from '@omnitron-dev/netron-browser';

// Backends sit behind one origin, separated by path — a gateway with
// /auth, /media, /analytics under it. One auth client and one middleware
// chain then cover all of them.
const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth' },
    media:     { path: '/media' },
    analytics: { path: '/analytics' },
  },
  defaultBackend: 'auth',
  routing: {
    // String patterns match by prefix, not as globs.
    patterns: [
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

const users = client.service<UserService>('users');
await users.findById('u_42');        // unrouted → defaultBackend, 'auth'
```

字串模式會依據前綴比對，而非 glob；若需要更複雜的比對則使用 `RegExp`。
未符合任何規則的呼叫會導向 `defaultBackend` 而非拋出錯誤。
`MultiBackendClient` 與 `BackendPool` 亦公開了 `getQueryScopeRevision()` 與
`onQueryScopeChange(listener)` — 它們會透過 `watchAuthScope`
自動監聽已設定的 `AuthenticationClient` 實例，並在後端更新或移除時
遞增修訂版號。若要暫停發往某個具名後端的新呼叫，同時讓進行中的呼叫完成
（絕不重新路由至其他後端），請在其設定中設定 `draining: true`
或呼叫 `client.setBackendDraining(name, true)`，並透過
`client.getBackendStatus(name)`（`BackendAdmission`：`{ draining, inFlight }`）檢查狀態：
新的呼叫（包含持有的服務代理）會立即以 `503`
`SERVICE_UNAVAILABLE`（`details: { draining: true }`）拒絕，並停止 HTTP 驗證／網路重試。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）
會讓連線池輪詢其後端。系統不會將流量重新導向遠離不健康的後端 —
這裡沒有容錯移轉對應表，也沒有 `onUnhealthy` 原則；
對已停機後端的呼叫會像其他呼叫一樣失敗。

→ 有關路由、各別後端驗證以及 React provider，請參閱[多後端](./multi-backend.md)。

## 錯誤 {#errors}

錯誤格式取決於您使用的傳輸層：

- **預設的 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })` 與 HTTP `MultiBackendClient`）在伺服器拒絕時，會拋出型別為介面 `HttpRefusalError`（`{ status?, code?, details?, retryAfterMs? }`，僅匯出為型別，而非執行時期類別）的純 `Error`；在用戶端逾時與網路失敗時，則會拋出帶有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的純 `Error`。透過 HTTP RPC 時，`code` 會是字串形式的 HTTP 狀態碼（`'404'`、`'401'`）或業務邏輯的 `details.errorCode`。
- **二進位 `WebSocketClient`** 與較底層的流暢介面 **`HttpRemotePeer` / `HttpConnection`** 會重建 `TitanError` 執行個體（帶有數值型的 `ErrorCode`），並拋出 `NetworkError` / `TimeoutError`。

請使用來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`（或同時檢查 `(e as HttpRefusalError).status` 與 `e instanceof TitanError`），讓程式碼能在 HTTP 與 WebSocket 傳輸層之間通用：

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById('missing');
} catch (e) {
  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ 完整錯誤代碼參考請參閱[錯誤處理](./errors.md)與 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑 {#subpaths}

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整功能，包含 `AuthenticationClient`、權杖儲存與傳輸輔助函式、`ConnectionManager`（用於管理連線池 WebSocket 生命週期／重新連線的 `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）、`LeaderStatus` 與 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 僅含 `BackendClient`（僅在首次呼叫 `connect()`/`invoke()` 時動態載入所設定的傳輸層） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（僅依需求載入所需傳輸層） |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 傳輸格式輔助函式（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別（包含 `BackendAdmission`） |

並沒有 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑——這些項目所描述的結構並不存在於此套件中，依據其中任何一個進行匯入都會解析失敗。它們所指涉的項目位於根目錄或 `/client` 之下。同樣地，`AuthenticationClient` 位於根目錄，而非 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 成本 |
| --------- | ---- |
| 區域網路上的 HTTP RPC | 0.5–2 ms |
| 連線後的 WebSocket RPC | 0.1–0.5 ms |
| WS 從冷啟動重新連線 | 100 ms – 1 s（取決於退避設定） |
| 快取呼叫（LRU 命中） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體額外負擔 | 每個已註冊的中介軟體約 ~0.05 ms |
| Proxy 存取 | 每次屬性讀取約 ~0.01 ms |

套件大小：根匯入約為 20–30 kB（經 gzip 壓縮）。透過子路徑匯入可只打包您實際使用的傳輸層（僅 HTTP 約 ~12 kB）。

## 範例 {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` 示範了二進位 WebSocket `ReadableStream` 的取用方式；關於 HTTP、驗證與路由的使用配方，請參閱[傳輸層](./transports.md)、[驗證](./auth.md)、[多後端](./multi-backend.md)與[中介軟體](./middleware.md)。

## 最佳實務 {#best-practices}

- **使用服務 Proxy，而非原始 `invoke`。** 型別可貫穿傳遞；重構也能保持安全。
- **每個後端對應一個用戶端。** 不要在每次算繪時重新建立——請將用戶端視為長生命週期的單例。
- **僅設定一次 `AuthenticationClient`。** 跨分頁同步需要單一執行個體透過 `storage` 事件來共用狀態。
- **僅快取具冪等性的讀取，不要快取寫入。** 變更操作應依標籤使快取失效，而非加以快取。
- **先檢查斷路器再重試。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，因此已跳脫的斷路器可防止重試迴圈持續衝擊已失效的後端。
- **明確設定 `timeout`。** `HttpClient` 的 `timeout` 預設為 `30_000` ms，並在傳輸遭拒時以純 `Error`（`code: 'TIMEOUT'`）或 `HttpRefusalError` 拒絕（`WebSocketClient` 與 `HttpRemotePeer` 則會重建 `TitanError` / `TimeoutError`）；請針對各端點調整逾時時間，以確保可預測的用戶端使用者體驗。
- **限制重新連線次數。** `maxReconnectAttempts` 可防止分頁在發生永久性服務中斷後無止盡地嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 Cookie 與 localStorage 中。** 請擇一使用。跨站情境較適合使用 HttpOnly Cookie；同站應用程式則較適合使用 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會導致快取失效、破壞 WS 重新連線機制，並浪費連線資源。
- **泛用捕捉 `Error`。** 遺失具型別的錯誤代碼或 HTTP 狀態會掩蓋可採取行動的失敗資訊；請檢查 `instanceof TitanError`（直接呼叫 `HttpClient` 時，則檢查 `errorStatus(e)` / `HttpRefusalError`）。
- **將 `HttpClient` 的 `retry` 選項與流暢介面的 `.retry(...)` 疊加使用。** 雙重重試會在失敗時成倍放大負載；請僅在單一層級處理重試。
- **`maxReconnectAttempts: Infinity`。** 若伺服器真的完全離線，每個分頁都會永久維持開啟的連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端之上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 具型別的錯誤
- [Prism](../prism/index.md) — 搭配此用戶端使用的 UI 元件
