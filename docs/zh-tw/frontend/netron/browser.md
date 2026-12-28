---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 —— 支援 HTTP / WebSocket / 多後端。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "160e9def2ac419a2"
---

# netron-browser 瀏覽器用戶端 {#netron-browser}

`@omnitron-dev/netron-browser` 是專為 Titan 服務打造的**無框架依賴瀏覽器 RPC 用戶端**。提供雙傳輸協定（HTTP + WebSocket）、型別安全的服務 Proxy、中介軟體（middleware）管線（驗證 / 日誌 / 計時 / 錯誤轉換 / CSRF）、用於快取 / 重試 / 斷路器（circuit breaking）的選用流暢式 HTTP 介面、具備跨分頁同步功能的 `AuthenticationClient`，以及在連線多個 Netron 伺服器時使用的多後端連線池（multi-backend pool）。

> **適用於任何前端框架。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron renderer —— 任何支援 `import` ES 模組的環境皆可使用，不綁定 React。
> 若需 React 專屬的 hooks / providers / 快取整合，請參閱 [netron-react](./react.md) —— 它是建立在此套件之上的**選用**層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron`（支援全部四種傳輸協定）。請將此用戶端與該伺服器搭配使用。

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

> 快取、進階重試與斷路器機制**並不**包含在呼叫管線中 —— 它們位於選用的[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)，可透過 `peer.queryFluentInterface(...)` 取得。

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

`createClient` 預設選擇 HTTP。若連線至二進位 Netron 監聽器，請選擇 `'websocket'`。兩種情況皆須提供絕對基礎 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 用戶端只有在用戶端啟用重試且該呼叫宣告 `idempotent: true` 時，才會重試網路失敗。取消呼叫與期限（deadline）到期會結束該次呼叫。當伺服器回應 HTTP `429` 或 `503` 時，`HttpClient` 會解析數值或 RFC-UTC 日期格式的 `Retry-After` 標頭，並將 `retryAfterMs?: number` 附加至拋出的 `RefusalError`。`HttpClient` 與 `WebSocketClient` 都會在 `PRE_REQUEST` 之前擷取目前的 `AuthenticationClient` 工作階段修訂版號（session revision），若工作階段在傳輸前變更，則會以 `DOMException('Session changed', 'AbortError')` 中止。WebSocket 重新連線會開啟新的連線；仍在已關閉 socket 上等待的呼叫將會拒絕（reject）。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

如需線路格式（wire format）、交握（handshake）、重連事件與重試策略的詳細說明，請參閱[傳輸協定](./transports.md)。如需單次讀取快取與請求去重（deduplication），請參閱[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務 Proxy —— 型別化 RPC {#service-proxies--typed-rpc}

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

此 Proxy 是一個 `Proxy` 物件，會將任何屬性存取解析為對指定服務的 RPC 呼叫。無需產生程式碼 —— 只要有共用的 `.d.ts` 型別定義即可。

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

適合用於建構在執行時期檢查服務結構的通用 UI。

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

每個中介軟體皆有 `priority` —— 在同一階段中，數值較小者會先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求／回應日誌記錄 |
| `createTimingMiddleware` | pre + post | 單次呼叫耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸錯誤正規化為一致的結構 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重提交標頭（cookie 模式） |

> 系統中**沒有**重試、快取或斷路器中介軟體。重試屬於 `HttpClient` 的選項；快取與斷路器則位於[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。
> 請參閱 [Middleware → Not middleware](./middleware.md#not-middleware)。

> `createClient(...)` 回傳的 `NetronClient` **不會**公開 `.use()`。請直接在 `HttpClient` 或 `WebSocketClient` 上註冊中介軟體。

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

如需完整的 context 結構、階段與註冊規則，請參閱[中介軟體](./middleware.md)。

## 流暢式 HTTP 介面 —— 快取、重試、斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸的呼叫，您可以選擇使用**流暢式介面（fluent interface）**，在不更動中介軟體管線的情況下，加入單次呼叫層級的快取、重試、去重、逾時控制等功能。可透過 HTTP peer 的 `queryFluentInterface<T>(...)` 取得（僅限 HTTP 傳輸；WebSocket 不適用）：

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

每個可鏈式呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都會回傳一個可設定的 Proxy；透過 `.api` 存取方法（或直接在該 Proxy 上呼叫）即可執行。相關設定僅套用於該次呼叫。

> 流暢式介面的基礎元件（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）皆由套件根目錄重新匯出，並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取功能由流暢式介面的 `HttpCacheManager` 提供，而非透過中介軟體實作。可使用 `.cache(...)` 為單次呼叫進行設定：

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

您可以將共用的 `HttpCacheManager` 附加到 peer 上，使它建立的每個流暢式介面都使用同一份快取與統計資訊 —— 同時也能依**標籤（tag）**進行失效處理（`invalidate()` 的陣列形式會比對標籤，而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 的 `http.caching` / `http.cacheTTL` 選項目前不會生效 —— 基本版 `HttpClient` 並不具備快取功能。若需要回應快取，請使用流暢式介面（或 netron-react 的查詢快取 —— 請參閱[快取](./caching.md)）。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個通用的有限容量快取公用程式 —— 並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢式介面的 `.retry(...)` 接受 `RetryOptions`：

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

斷路器（circuit breaking）是透過 `CircuitBreakerOptions` 在 `RetryManager` 上設定，並附加至 peer：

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

當斷路器處於開啟（open）狀態時，呼叫會快速失敗並拋出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為 `"Circuit breaker is open"`），直到冷卻時間（cooldown）結束；冷卻時間過後會執行一次探測請求，若成功則關閉斷路器。套件中沒有 `CircuitOpenError` 類別 —— 請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 驗證 {#authentication}

實際的類別名稱為 **`AuthenticationClient`**（來自 `@omnitron-dev/netron-browser`）—— 並不存在 `AuthManager`。建立實例並附加至傳輸用戶端後，即可透過 `setAuth()` / `clearAuth()` / `logout()` 進行操作：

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

`AuthenticationClient` 的功能特性：

- **權杖儲存（Token storage）** —— `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（預設）/ `NoopTokenStorage`（cookie 模式）。
- **自動更新與工作階段隔離** —— 透過 `refreshConfig` 在權杖過期前排程更新；`refreshToken()` 會依更新權杖合併呼叫（coalesce），並在工作階段變更時（`getSessionRevision()`）中止已被取代的更新作業。
- **作用域監聽（Scope watching）** —— 當有效身分或權限變更時，`watchAuthScope(auth, onChange)` 會通知快取擁有者，同時忽略例行性的同作用域更新。
- **跨分頁同步** —— 在單一分頁登入／登出會透過 `storage` 事件同步至所有開啟的分頁。
- **閒置逾時** —— 在持續無活動達指定毫秒數後自動執行 `clearAuth()`（`inactivityConfig`）。
- **事件** —— `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

可使用 `auth.getToken()` 同步讀取目前的權杖（型別為 `string | undefined`），並透過 `auth.isAuthenticated()` 檢查驗證狀態。如需儲存後端、權杖傳輸方式與 cookie 模式的完整參考，請參閱[驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時 —— 例如一個負責身分驗證、一個負責媒體、一個負責分析 —— 可將每個伺服器封裝為 `BackendClient` 並放入連線池中：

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

字串模式會以前綴（prefix）進行比對，而非 glob 語法；若需更彈性的比對規則請使用 `RegExp`。未符合任何規則的呼叫會導向 `defaultBackend`，而不會拋出錯誤。`MultiBackendClient` 與 `BackendPool` 亦公開 `getQueryScopeRevision()` 與 `onQueryScopeChange(listener)` —— 它們會自動透過 `watchAuthScope` 監聽已設定的 `AuthenticationClient` 實例，並在後端更新或移除時遞增修訂版號。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）會讓連線池定期輪詢各個後端。健康檢查不會將流量重新導向至其他節點 —— 系統沒有容錯轉移映射（failover map）也沒有 `onUnhealthy` 策略；對已離線後端的呼叫會與一般呼叫一樣失敗。

→ 關於路由設定、個別後端驗證及 React provider，請參閱[多後端](./multi-backend.md)。

## 錯誤處理 {#errors}

伺服器端的 `TitanError` 子類別在用戶端會以相同的類別還原 —— 線路格式會保留建構函式名稱與 `code`：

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
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整功能，包含 `AuthenticationClient` 與權杖儲存及傳輸輔助工具 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅包含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅包含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 線路格式輔助工具（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別 |

套件中沒有 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑 —— 那些列項所描述的目錄結構並不存在於此套件中，依此匯入將會導致解析失敗。它們所指稱的項目皆位於套件根目錄或 `/client` 之下。同樣地，`AuthenticationClient` 也位於根目錄，而非 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 開銷 |
| --------- | ---- |
| 區域網路下的 HTTP RPC | 0.5–2 ms |
| 連線建立後的 WebSocket RPC | 0.1–0.5 ms |
| 從冷啟動重新連線 WS | 100 ms – 1 s（視退避策略而定） |
| 快取呼叫（LRU 命中） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體開銷 | 每個已註冊中介軟體 ~0.05 ms |
| Proxy 存取 | 每次屬性讀取 ~0.01 ms |

套件體積：根目錄匯入約 ~20–30 kB（gzip 後）。透過子路徑匯入可僅打包實際使用的傳輸層（僅 HTTP：約 ~12 kB）。

## 範例 {#examples}

本套件在 `packages/netron-browser/examples/` 提供可執行的範例，涵蓋：

- 基本 HTTP 用法
- WebSocket 訂閱
- 驗證流程
- 多後端路由
- 自訂中介軟體

## 最佳實務 {#best-practices}

- **使用服務代理（service proxy），而非原始 `invoke`。** 型別得以貫穿傳遞，重構也能保持安全。
- **每個後端只建立一個用戶端。** 不要在每次渲染時重新建立——請將用戶端視為長期存在的單例（singleton）。
- **只連接一次 `AuthenticationClient`。** 跨分頁同步需要單一實例才能透過 `storage` 事件共享狀態。
- **快取冪等的讀取操作，不要快取寫入操作。** 變更操作（mutation）應依標籤使快取失效，而非進行快取。
- **斷路器優先於重試。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，因此已跳脫的斷路器能防止重試迴圈持續衝擊已停擺的後端。
- **明確設定 `timeout`。** 瀏覽器 fetch 預設幾乎等於無逾時限制；應將逾時呈現為 `TimeoutError`，以提供清晰的用戶端使用者體驗。
- **設定重連上限。** `maxReconnectAttempts` 可防止分頁在永久性服務中斷後無限期嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 Cookie 與 localStorage 中。** 請擇一使用。跨站情境較適合 HttpOnly Cookie；同站應用程式則較適合 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會使快取失效、破壞 WebSocket 重新連線，並浪費連線資源。
- **泛用捕捉 `Error`。** 這會遺失帶有型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與流暢式 `.retry(...)` 疊加使用。** 雙重重試會放大失敗時的負載；請擇一層級處理即可。
- **`maxReconnectAttempts: Infinity`。** 當伺服器真正停擺時，每個分頁都會永遠維持開啟的連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端之上的 React hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 型別化錯誤
- [Prism](../prism/index.md) — 與此用戶端搭配使用的 UI 元件
