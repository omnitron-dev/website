---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器端用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 — 支援 HTTP、WebSocket 與多後端架構。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "467472481e7dc56a"
---

# netron-browser 瀏覽器端用戶端 {#netron-browser}

`@omnitron-dev/netron-browser` 是專為 Titan 服務打造的**跨框架瀏覽器 RPC 用戶端**。支援雙傳輸協定（HTTP + WebSocket）、型別安全的服務代理、中介軟體管線（驗證 / 記錄 / 計時 / 錯誤轉換 / CSRF）、可選的 Fluent HTTP 介面（提供快取 / 重試 / 斷路器）、具備跨分頁同步功能的 `AuthenticationClient`，以及在連線至多台 Netron 伺服器時使用的多後端集區（multi-backend pool）。

> **適用於任何前端環境。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron 轉譯程序 — 只要能 `import` ES 模組的地方皆可使用，並不綁定於 React。
> 若需 React 專用的 hooks / providers / 快取整合，請參閱 [netron-react](./react.md) — 這是建立於本套件之上的**可選**層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron` 中（支援全部四種傳輸協定）。請將此用戶端與該伺服器搭配使用。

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

> 快取、進階重試與斷路器並**不在**呼叫管線（invocation pipeline）中 — 它們位於可選的 [Fluent HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中，可透過 `peer.queryFluentInterface(...)` 取得。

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

`createClient` 預設選擇 HTTP。若要連線至二進位 Netron 接聽器（listener），請選擇 `'websocket'`。兩種情況下皆需提供完整的絕對基礎 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 用戶端只有在用戶端啟用重試且該次呼叫宣告 `idempotent: true` 時，才會在網路失敗時重試。取消（cancellation）與期限（deadline）到期會終止該次呼叫。WebSocket 重新連線會建立新的連線；尚未完成而仍擱置於已關閉 Socket 上的呼叫將會 reject。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

有關線格式（wire format）、交握（handshake）、重連事件與重試策略，請參閱[傳輸協定](./transports.md)。有關單次讀取快取與去重（deduplication），請參閱 [Fluent HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務代理 — 型別安全 RPC {#service-proxies--typed-rpc}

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

服務代理是一個 `Proxy`，會將任何屬性存取解析為對指定服務的 RPC 呼叫。無需產生程式碼 — 僅需共用的 `.d.ts` 即可。

為避免在伺服器與用戶端之間重複撰寫字串形式的服務名稱與泛型參數，可直接將來自 `@omnitron-dev/netron-protocol` 的共用 `ServiceDescriptor.of<T>(name, version?)` 傳遞給 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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

適合用於建構會在執行時期檢查服務的通用 UI。

## 中介軟體管線 {#middleware-pipeline}

中介軟體會圍繞每次呼叫執行，分為三個階段：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

每個中介軟體都有一個 `priority` — 同一階段中數值較小者會先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求與回應記錄 |
| `createTimingMiddleware` | pre + post | 單次呼叫耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸錯誤正規化為一致的結構 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重提交標頭（Cookie 模式） |

> 並**沒有**重試、快取或斷路器中介軟體。
> 重試是 `HttpClient` 的選項；快取與斷路器則位於 [Fluent HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 請參閱[中介軟體 → 非中介軟體項目](./middleware.md#not-middleware)。

> `createClient(...)` 回傳的是 `NetronClient`，並不提供 `.use()`。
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

中介軟體是一個單純的 `(ctx, next) => Promise<void>` 函式；可透過 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）進行註冊：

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

完整的上下文（context）結構、階段與註冊規則，請參閱[中介軟體](./middleware.md)。

## Fluent HTTP 介面 — 快取、重試與斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸呼叫，您可以選擇使用 **Fluent 介面**，在不更動中介軟體管線的情況下，為單次呼叫加入快取、重試、去重、逾時等功能。可透過 HTTP peer 的 `queryFluentInterface<T>(...)` 取得（僅限 HTTP 傳輸；WebSocket 並不支援）：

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

每個可鏈式呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都會回傳一個可設定的代理；透過 `.api` 存取方法（或直接在代理上呼叫）即可執行。設定僅套用於該次呼叫。

> Fluent 原語（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）皆會從套件根目錄重新匯出，並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取由 Fluent 介面的 `HttpCacheManager` 提供，而非透過中介軟體實作。請使用 `.cache(...)` 為每次呼叫設定快取：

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

可以將共用的 `HttpCacheManager` 附加到 peer 上，讓其建立的每個 Fluent 介面都使用相同的快取與統計資訊 — 並讓您可以依**標籤（tag）**失效快取（`invalidate()` 的陣列形式是比對標籤，而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：**`createClient` 的 `http.caching` / `http.cacheTTL` 選項目前尚未啟用 — 基礎 `HttpClient` 不會進行快取。若要快取回應，請使用 Fluent 介面（或 netron-react 的查詢快取 — 請參閱[快取](./caching.md)）。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個通用的有界快取公用程式 — 並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

Fluent 的 `.retry(...)` 接受一個 `RetryOptions`：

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

斷路器可透過 `CircuitBreakerOptions` 在 `RetryManager` 上設定，並附加至 peer：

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

當斷路器處於開啟（open）狀態時，呼叫會快速失敗並拋出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為 `"Circuit breaker is open"`），直到冷卻時間（cooldown）結束；冷卻結束後會執行一次探測（probe），若成功則關閉斷路器。並沒有 `CircuitOpenError` 類別 — 請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 驗證 {#authentication}

實際的類別為 **`AuthenticationClient`**（來自 `@omnitron-dev/netron-browser`）— 並沒有 `AuthManager`。請建立一個執行個體、將其附加到傳輸用戶端，然後透過 `setAuth()` / `clearAuth()` / `logout()` 進行控制：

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

`AuthenticationClient` 功能特性：

- **權杖儲存空間** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（預設） / `NoopTokenStorage`（Cookie 模式）。
- **自動更新（Auto-refresh）** — 透過 `refreshConfig` 在到期前排程更新；`refreshToken()` 會合併同時發生的並行呼叫。
- **跨分頁同步** — 在單一分頁登入或登出時，會同步傳播至所有已開啟的分頁（透過 `storage` 事件）。
- **閒置逾時** — 在指定毫秒數無任何操作後自動執行 `clearAuth()`（`inactivityConfig`）。
- **事件** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()`（同步方法，回傳 `string | undefined`）讀取目前的權杖，並使用 `auth.isAuthenticated()` 檢查驗證狀態。完整參考資料（儲存後端、權杖傳輸方式、Cookie 模式）請參閱[驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時 — 例如一個負責身分驗證、一個負責媒體、一個負責分析 — 請將每個伺服器包裝成 `BackendClient` 並將它們放入集區中：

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

字串模式（pattern）會依前綴（prefix）比對，而非 glob；若需要更複雜的比對規則，請使用 `RegExp`。未符合任何規則的呼叫將會導向 `defaultBackend`，而不會拋出錯誤。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）會讓集區定期輪詢其後端。系統不會將流量重新導向離開不健康的後端 — 並沒有故障轉移對應表（failover map）或 `onUnhealthy` 策略；發往已停機後端的呼叫會與其他呼叫一樣失敗。

→ 關於路由、各後端驗證以及 React provider，請參閱[多後端](./multi-backend.md)。

## 錯誤處理 {#errors}

伺服器端的 `TitanError` 子類別在用戶端會以相同類別接收 — 線格式會保留建構函式名稱與 `code`：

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

→ 完整錯誤碼參考請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑 {#subpaths}

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整功能，包含 `AuthenticationClient` 以及權杖儲存與傳輸輔助工具 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅包含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅包含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 線格式輔助工具（很少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層架構鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別 |

此套件並不提供 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑 — 那些項目描述的並非本套件實際擁有的結構，引用其中任何一個都會解析失敗。這些名稱對應的功能位於根路徑或 `/client` 之下。同樣地，`AuthenticationClient` 也位於根路徑，而非 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 成本 |
| --------- | ---- |
| 區域網路（LAN）上的 HTTP RPC | 0.5–2 ms |
| 連線後的 WebSocket RPC | 0.1–0.5 ms |
| WS 冷啟動重連 | 100 ms – 1 s（視退避策略而定） |
| 已快取呼叫（LRU 命中） | 約 0.01 ms（無網路傳輸） |
| 每次呼叫的中介軟體額外負擔 | 每個已註冊的中介軟體約 0.05 ms |
| 代理存取 | 每次屬性讀取約 0.01 ms |

套件大小（Bundle）：根匯入經 gzip 壓縮後約 20–30 kB。使用子路徑匯入可僅打包您用到的傳輸協定（僅 HTTP：約 12 kB）。

## 範例 {#examples}

本套件在 `packages/netron-browser/examples/` 提供可執行的範例，涵蓋：

- 基本 HTTP 用法
- WebSocket 訂閱
- 驗證流程
- 多後端路由
- 自訂中介軟體

## 最佳實務 {#best-practices}

- **使用服務代理，而非原始 `invoke`。** 型別資訊會完整傳遞，重構時也能維持安全。
- **每個後端僅建立一個用戶端。** 不要在每次轉譯（render）時重新建立 — 請將用戶端視為長生命週期的單例（singleton）。
- **僅串接一次 `AuthenticationClient`。** 跨分頁同步需要單一執行個體透過 `storage` 事件共用狀態。
- **僅快取具冪等性（idempotent）的讀取操作，不要快取寫入操作。** 變更操作（mutation）應依標籤失效快取，而非寫入快取。
- **斷路器優先於重試。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，讓跳閘（tripped）的斷路器能防止重試迴圈持續衝擊已停機的後端。
- **明確設定 `timeout`。** 瀏覽器 `fetch` 預設幾乎等同於無逾時限制；將逾時呈現為 `TimeoutError` 能提供更清晰的用戶端使用體驗。
- **限制重連次數。** `maxReconnectAttempts` 可防止分頁在伺服器永久中斷時無限期地嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 Cookie 與 localStorage 中。** 請擇一使用。跨網站情境較適合使用 HttpOnly Cookie；同網站應用程式則較適合使用 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會讓快取失效、破壞 WS 重連機制，並浪費連線資源。
- **泛用性地捕捉 `Error`。** 這會遺失具型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與 Fluent `.retry(...)` 疊加使用。** 雙重重試會放大失敗時的負載；請僅選擇其中一層。
- **`maxReconnectAttempts: Infinity`。** 若伺服器真的停機，所有分頁將會永遠保留開啟的連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 型別化錯誤
- [Prism](../prism/index.md) — 與此用戶端搭配使用的 UI 元件
