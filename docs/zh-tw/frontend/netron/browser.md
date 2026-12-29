---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 — 支援 HTTP / WebSocket / 多後端架構。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "77feb15a449c9a08"
---

# netron-browser 瀏覽器用戶端 {#netron-browser}

`@omnitron-dev/netron-browser` 是適用於 Titan 服務的**與框架無關之瀏覽器 RPC 用戶端**。它提供雙重傳輸協定（HTTP + WebSocket）、型別安全的服務代理、中介軟體管線（驗證／記錄／計時／錯誤轉換／CSRF）、用於快取／重試／斷路器的選用流暢 HTTP 介面、具備跨分頁同步功能的 `AuthenticationClient`，以及在與多個 Netron 伺服器通訊時使用的多後端集區。

> **適用於任何前端環境。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 算繪程序 —
> 任何可以 `import` ES 模組的地方皆可使用，並不綁定於 React。
> 如需 React 專用的 hooks／providers／快取整合，請參閱
> [netron-react](./react.md) — 這是建立在此套件之上的**選用**層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron`（包含所有四種傳輸協定）。
> 請將此用戶端與該伺服器搭配使用。

已根據 `packages/netron-browser/src/` 驗證。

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

> 快取、更豐富的重試機制與斷路器並**不在**呼叫管線中 —
> 它們位於選用的[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中，
> 可透過 `peer.queryFluentInterface(...)` 取得。

## 快速開始 {#quick-start}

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

## 傳輸協定 {#transports}

`createClient` 預設選擇 HTTP。若連線至二進位 Netron 接聽器，
請選擇 `'websocket'`。無論哪種情況，都請提供絕對路徑的基礎 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接 HTTP 用戶端僅在用戶端啟用重試且該次呼叫宣告了 `idempotent: true` 時，
才會對網路失敗進行重試。取消操作與期限到期將會終止呼叫。
當伺服器回應 HTTP `429` 或 `503` 時，`HttpClient` 會解析數值或
RFC-UTC 日期格式的 `Retry-After` 標頭，並將 `retryAfterMs?: number`
附加至擲出的 `RefusalError`。`HttpClient` 與 `WebSocketClient` 都會在
`PRE_REQUEST` 之前擷取目前的 `AuthenticationClient` 工作階段修訂版本，
若在傳輸前工作階段發生變更，便會以 `DOMException('Session changed', 'AbortError')`
中止呼叫。WebSocket 重新連線會開啟新的連線；在已關閉的 socket 上
仍處於待處理狀態的呼叫將會被拒絕。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有關傳輸格式、交握、重新連線事件與重試原則，請參閱[傳輸協定](./transports.md)。
有關每次讀取的快取與去重複，請參閱[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務代理 — 具型別的 RPC {#service-proxies--typed-rpc}

```typescript
interface UserService {
  findById(id: string):                    Promise<User>;
  list(filter: UserFilter):                Promise<User[]>;
  create(input: CreateUser):               Promise<User>;
  subscribe(filter: UserFilter):           AsyncIterable<UserEvent>;
}

const users = client.service<UserService>('users');

await users.findById('u_42');           // Promise<User>
await users.create({ email: '...' });   // Promise<User>

for await (const evt of users.subscribe({ tier: 'pro' })) {
  console.log(evt);                       // streamed over WS
}
```

此代理是一個 `Proxy`，會將任何屬性存取解析為針對指定服務的
RPC 呼叫。無需產生程式碼 — 只要您共用的 `.d.ts` 型別定義檔就足夠了。

為了避免在伺服器端與用戶端之間重複撰寫字串服務名稱與泛型，
請直接將來自 `@omnitron-dev/netron-protocol` 的共用 `ServiceDescriptor.of<T>(name, version?)`
傳遞給 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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
// desc.methods, desc.subscriptions, desc.types, ...
```

這對於建置可在執行時期檢查服務的通用 UI 非常實用。

## 中介軟體管線 {#middleware-pipeline}

中介軟體會在每次呼叫前後執行，分為三個階段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每個中介軟體都有一個 `priority` 屬性 — 在同一個階段中，數值越低者越優先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| -------- | ---- | ---- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求／回應記錄 |
| `createTimingMiddleware` | pre + post | 每次呼叫的耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸錯誤正規化為一致的格式 |
| `createCsrfMiddleware` | pre | 附加 CSRF double-submit 標頭（cookie 模式） |

> 這裡**沒有**重試、快取或斷路器中介軟體。
> 重試屬於 `HttpClient` 的選項；快取與斷路器則位於
> [流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 請參閱[中介軟體 → 非中介軟體項目](./middleware.md#not-middleware)。

> `createClient(...)` 回傳的 `NetronClient` 並**不會**公開 `.use()`。
> 請直接在 `HttpClient` 或 `WebSocketClient` 上註冊中介軟體。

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

### 自訂中介軟體 {#custom-middleware}

中介軟體只是一個單純的 `(ctx, next) => Promise<void>` 函式；
請使用 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）進行註冊：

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

有關完整的 context 結構、階段與註冊規則，請參閱[中介軟體](./middleware.md)。

## 流暢 HTTP 介面 — 快取、重試、斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸的呼叫，您可以選擇啟用**流暢介面**，
在不修改中介軟體管線的情況下，為每次呼叫加入快取、重試、
去重複、逾時等功能。該介面可透過 HTTP 對等端點的
`queryFluentInterface<T>(...)` 取得（僅限 HTTP 傳輸；
不支援透過 WebSocket 使用）：

```typescript
import { HttpRemotePeer } from '@omnitron-dev/netron-browser';

// `peer` is the HttpRemotePeer for an HTTP connection.
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

// Chainable per-call configuration, then call the method:
const user = await users
  .cache(60_000)              // cache for 60s (number → { maxAge })
  .retry({ attempts: 5 })     // fluent RetryOptions
  .timeout(3_000)
  .api.findById('u_42');
```

每個可串聯呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、
`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）
都會回傳一個可設定的代理；透過 `.api` 存取方法
（或直接在代理上呼叫）即可執行。這些設定僅套用於該次呼叫。

> 流暢介面基礎元件（`FluentInterface`、`HttpCacheManager`、
> `RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、
> `CacheOptions`、`RetryOptions`）皆從套件根目錄重新匯出，
> 並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取是由流暢介面的 `HttpCacheManager` 所提供，
而非由中介軟體提供。請透過 `.cache(...)` 為每次呼叫進行設定：

```typescript
// CacheOptions:
//   { maxAge, staleWhileRevalidate?, tags?, cacheOnError?, key? }
const user = await users
  .cache({
    maxAge:               60_000,
    staleWhileRevalidate: 10_000,        // serve stale up to 10s while refreshing
    tags:                 ['user:u_42', 'tier:pro'],
  })
  .api.findById('u_42');

// Invalidate by cache-key pattern (string = exact/prefix, or a RegExp):
users.invalidate('user:u_42*');
users.clearCache();
```

您可以將共用的 `HttpCacheManager` 附加到對等端點上，
使其建立的每個流暢介面都使用相同的快取與統計資訊，
同時也能依據**標籤（tag）**進行失效處理（陣列形式的
`invalidate()` 比對的是標籤而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 中的 `http.caching` / `http.cacheTTL`
> 選項目前不會產生作用 — 基礎的 `HttpClient` 並不進行快取。
> 若需快取回應，請使用流暢介面（或 netron-react 的查詢快取 —
> 請參閱[快取](./caching.md)）。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個
通用的有界快取公用程式，並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢介面的 `.retry(...)` 接受一個 `RetryOptions` 參數（預設的 `shouldRetry`
針對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆需要 `idempotent: true`；
僅有如 `ECONNREFUSED`/`ENOTFOUND` 等連線前失敗才會在沒有 `idempotent: true`
的情況下重試，且 `TitanError.responseStatus` 優先於解碼後的狀態碼）。
`RetryManager` 會遵守伺服器的 `retryAfterMs` / `details.retryAfter` 等待視窗
（若所需等待時間超過 `maxDelay` 或 `2_147_483_647` ms 則立即失敗），
在斷路器中使用帶有單一半開探測的滾動時間戳記視窗，
並隔離觀察者的例外狀況，確保監聽器錯誤絕不會重播已提交的呼叫：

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
  .api.findById('u_42');
```

斷路器是透過 `CircuitBreakerOptions` 在 `RetryManager` 上
進行設定，並附加至對等端點：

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

當斷路器處於開啟狀態時，呼叫會快速失敗並回傳 `TitanError`
（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為
`"Circuit breaker is open"`），直到冷卻時間結束；
冷卻時間過後會執行一次探測，若成功則關閉斷路器。
系統中並沒有 `CircuitOpenError` 類別 — 請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 身分驗證 {#authentication}

實際的類別為 **`AuthenticationClient`**（來自
`@omnitron-dev/netron-browser`）— 並沒有 `AuthManager`。
請建立一個執行個體並附加到傳輸用戶端，然後透過
`setAuth()` / `clearAuth()` / `logout()` 操作它：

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

`AuthenticationClient` 功能特色：

- **權杖儲存** — `LocalTokenStorage` / `SessionTokenStorage`
  / `MemoryTokenStorage`（預設）/ `NoopTokenStorage`（cookie
  模式）。
- **自動更新與工作階段隔離** — 透過 `refreshConfig` 在權杖過期前排程更新；
  `refreshToken()` 會依更新權杖合併呼叫，並在工作階段變更時
  中止已被取代的更新請求（`getSessionRevision()`）。
- **範圍監看** — `watchAuthScope(auth, onChange)` 會在有效身分或授權變更時
  通知快取擁有者，同時忽略例行性的同範圍更新。
- **跨分頁同步** — 在單一分頁登入／登出會透過 `storage` 事件
  同步至所有已開啟的分頁。
- **閒置逾時** — 在持續 N 毫秒無操作後自動呼叫
  `clearAuth()`（`inactivityConfig`）。
- **事件** — `auth.on('authenticated' | 'token-refreshed' |
  'unauthenticated' | 'error' | 'inactivity', cb)`。

可使用 `auth.getToken()`（同步方法，回傳 `string | undefined`）
讀取目前的權杖，並使用 `auth.isAuthenticated()` 檢查狀態。
如需完整參考資訊（儲存後端、權杖傳輸、cookie 模式），
請參閱[身分驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時（例如分別負責
身分驗證、媒體與分析的伺服器），請將每個伺服器包裝在
`BackendClient` 中並組成集區：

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

字串模式是以字首進行比對，而非 glob；若有更複雜的需求可使用
`RegExp`。未符合任何規則的呼叫會導向 `defaultBackend`，
而不會擲出錯誤。`MultiBackendClient` 與 `BackendPool`
也公開了 `getQueryScopeRevision()` 與 `onQueryScopeChange(listener)` —
它們會透過 `watchAuthScope` 自動監看已設定的 `AuthenticationClient`
執行個體，並在後端更新或移除時遞增修訂版本號。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設關閉）與 `healthCheckInterval`
（30 秒）會讓集區定期輪詢各個後端。系統不會將流量從不健康的後端
重新路由 — 這裡沒有容錯移轉對應表，也沒有 `onUnhealthy` 原則；
對已停機後端發出的呼叫會像其他一般呼叫一樣失敗。

→ 請參閱[多後端](./multi-backend.md)以了解路由、個別後端驗證以及 React provider。

## 錯誤處理 {#errors}

伺服器端的 `TitanError` 子類別在傳送到用戶端時仍會維持為
相同的類別 — 傳輸格式會保留建構函式名稱與 `code`：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:        return null;
    case ErrorCode.UNAUTHORIZED:     return triggerReauth();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    default:                          throw e;
  }
}
```

→ 完整錯誤代碼參考請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑匯入 {#subpaths}

| 子路徑 | 內容 |
| ------ | ---- |
| `@omnitron-dev/netron-browser` | 完整匯出內容，包含 `AuthenticationClient`、權杖儲存與傳輸輔助工具、`ConnectionManager`（`ConnectionManagerState`、`ManagedConnectionState`、用於集區化 WebSocket 生命週期／重連管理的 `DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅包含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅包含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 僅包含 `BackendClient`（僅在首次 `connect()`／`invoke()` 時動態載入已設定的傳輸協定） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（僅按需載入所需的傳輸協定） |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 傳輸格式輔助函式（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別 |

本套件並不提供 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑 —
這些路徑描述的是套件中並不存在的結構，若依此匯入將會導致解析失敗。
它們所指稱的項目皆位於套件根目錄或 `/client` 之下。
同樣地，`AuthenticationClient` 也位於根目錄，而非在 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 開銷 |
| ---- | ---- |
| 區域網路上的 HTTP RPC | 0.5–2 ms |
| 連線後的 WebSocket RPC | 0.1–0.5 ms |
| 冷啟動後的 WS 重新連線 | 100 ms – 1 s（視退避策略而定） |
| 快取呼叫（LRU 命中） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體開銷 | 每個已註冊的中介軟體約 ~0.05 ms |
| Proxy 存取 | 每次屬性讀取約 ~0.01 ms |

套件大小：根匯入約 ~20–30 kB（gzip 壓縮後）。使用子路徑匯入可僅打包您需要的傳輸方式（僅含 HTTP：約 ~12 kB）。

## 範例 {#examples}

本套件於 `packages/netron-browser/examples/` 隨附可執行的範例，涵蓋以下內容：

- 基本 HTTP 用法
- WebSocket 訂閱
- 驗證流程
- 多後端路由
- 自訂中介軟體

## 最佳實務 {#best-practices}

- **使用服務 Proxy，而非直接呼叫原始 `invoke`。** 型別能完整傳遞，重構時也能維持安全性。
- **每個後端對應一個用戶端。** 請勿在每次渲染時重建，應將用戶端視為長期存在的單例。
- **僅設定一次 `AuthenticationClient`。** 跨分頁同步需要透過單一執行個體來經由 `storage` 事件共享狀態。
- **僅快取具冪等性的讀取，勿快取寫入操作。** 異動操作應透過標籤使快取失效，而非進行快取。
- **在重試之前先經過斷路器。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前檢查斷路器，因此已觸發的斷路器能防止重試迴圈持續衝擊已失效的後端。
- **明確設定 `timeout`。** 瀏覽器的 fetch 預設幾乎沒有逾時限制；將其呈現為 `TimeoutError` 可提供更清晰的用戶端體驗。
- **設定重新連線上限。** `maxReconnectAttempts` 可防止分頁在永久中斷後無止境地嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存於 Cookie 與 localStorage。** 請擇一使用。跨站情境較適合使用 HttpOnly Cookie；同站應用程式則較適合使用 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會使快取失效、破壞 WS 重新連線機制，並浪費連線資源。
- **泛泛地捕捉 `Error`。** 這會遺失具型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與流暢介面 `.retry(...)` 疊加使用。** 雙重重試會放大失敗時的負載，請選擇其中一層即可。
- **`maxReconnectAttempts: Infinity`。** 若伺服器確實已停機，每個分頁都會永久維持開啟的連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建置於此用戶端之上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 具型別的錯誤
- [Prism](../prism/index.md) — 搭配此用戶端使用的 UI 元件
