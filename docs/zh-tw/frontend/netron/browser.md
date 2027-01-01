---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器用戶端"
description: "針對瀏覽器最佳化的 Netron RPC 用戶端 — 支援 HTTP / WebSocket / 多後端。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser 瀏覽器用戶端 {#netron-browser}

`@omnitron-dev/netron-browser` 是專為 Titan 服務打造的**與框架無關的瀏覽器 RPC 用戶端**。支援雙傳輸協定（HTTP + WebSocket）、型別安全的服務代理（service proxy）、中介軟體管線（驗證 / 記錄 / 計時 / 錯誤轉換 / CSRF）、用於快取 / 重試 / 斷路器的選用流暢 HTTP 介面（fluent HTTP interface）、具備跨分頁同步功能的 `AuthenticationClient`，以及在連線至多個 Netron 伺服器時使用的多後端連線池。

> **適用於任何前端環境。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron 渲染器——任何支援透過 `import` 載入 ES 模組的地方都能使用，不綁定於 React。若需要 React 專用的 hooks / providers / 快取整合，請參閱 [netron-react](./react.md) —— 它是建立在此套件之上的**選用**抽象層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron`（支援所有四種傳輸協定）。請將此用戶端與該伺服器搭配使用。

已針對 `packages/netron-browser/src/` 驗證。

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

> 快取、進階重試與斷路器機制**並不**在呼叫管線內——它們位於透過 `peer.queryFluentInterface(...)` 取得的選用[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。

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

`createClient` 預設選用 HTTP。若要連線至二進位 Netron 監聽器，請選擇 `'websocket'`。兩種情況下皆須提供完整的絕對基礎 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接呼叫的 HTTP 用戶端只會在用戶端啟用重試且該次呼叫宣告 `idempotent: true` 時，才會對網路失敗進行重試。取消操作與期限到期會終止呼叫。當伺服器回應 HTTP `429` 或 `503` 時，`HttpClient` 會接受無關聯 ID 的閘道拒絕回應（即不含 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`），解析數字或 RFC-UTC 日期格式的 `Retry-After` 標頭，並將 `retryAfterMs?: number` 附加至拋出的 `HttpRefusalError`（當缺少 `Retry-After` 或格式不正確時則不設定）；混合格式的 RPC 信封（例如 Titan 扁平結構 `error: true` 同時夾帶 `id`、`success`、`data` 或 `result`）則會被拒絕並拋出 `InvalidResponseError`。`HttpClient` 與 `WebSocketClient` 皆會在 `PRE_REQUEST` 之前擷取目前的 `AuthenticationClient` 工作階段修訂版本（session revision），若在傳輸前工作階段發生變更，便會以 `DOMException('Session changed', 'AbortError')` 中止請求。WebSocket 重新連線會開啟一條新連線；在已關閉的 socket 上仍處於等待狀態的呼叫將會被拒絕。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

關於網路傳輸格式（wire format）、交握流程、重新連線事件與重試策略，請參閱[傳輸協定](./transports.md)。關於單次讀取快取與請求去重複，請參閱[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務代理 — 強型別 RPC {#service-proxies--typed-rpc}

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

此代理是一個 `Proxy` 物件，會將任何屬性存取解析為對指定服務的 RPC 呼叫。不需要產生程式碼——只要使用共用的 `.d.ts` 型別定義檔即可。

為了避免在伺服器端與用戶端之間重複撰寫字串服務名稱與泛型參數，可直接將來自 `@omnitron-dev/netron-protocol` 的共用 `ServiceDescriptor.of<T>(name, version?)` 傳遞給 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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

這對於建置會在執行時期動態檢視服務的通用 UI 非常實用。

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

每個中介軟體都具有一個 `priority`（優先順序）——在同一階段內數值越低越先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` 標頭 |
| `createLoggingMiddleware` | pre + post + error | 結構化的請求／回應記錄 |
| `createTimingMiddleware` | pre + post | 單次呼叫耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸錯誤正規化為一致的結構 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重送出標頭（Cookie 模式） |

> 系統**沒有**提供重試、快取或斷路器中介軟體。重試屬於 `HttpClient` 選項；快取與斷路器則位於[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。請參閱[中介軟體 → 非中介軟體的機制](./middleware.md#not-middleware)。

> `createClient(...)` 會回傳 `NetronClient`，該物件**並未**公開 `.use()` 方法。請直接在 `HttpClient` 或 `WebSocketClient` 上註冊中介軟體。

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

中介軟體是一個單純的 `(ctx, next) => Promise<void>` 函式；可使用 `http.use(fn, config?, stage?)`（或 `ws.use(...)`）進行註冊：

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

完整的上下文結構、階段與註冊規則請參閱[中介軟體](./middleware.md)。

## 流暢 HTTP 介面 — 快取、重試、斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸的呼叫，您可以選擇使用**流暢介面（fluent interface）**，在不更動中介軟體管線的情況下為單次呼叫加入快取、重試、去重複、逾時等能力。此介面透過 HTTP peer 的 `queryFluentInterface<T>(...)` 取得（僅限 HTTP 傳輸；WebSocket 無法使用）：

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

每個可鏈結呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都會回傳一個可設定的代理物件；透過 `.api` 存取目標方法（或直接在代理物件上呼叫）即可執行。相關設定僅套用於該次呼叫。

> 流暢介面原語（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）皆由套件根目錄重新匯出，並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取功能由流暢介面的 `HttpCacheManager` 提供，而非透過中介軟體實作。可使用 `.cache(...)` 為單次呼叫進行設定：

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

您可以將共用的 `HttpCacheManager` 附加至 peer，使它建立的每個流暢介面都共用同一份快取與統計資訊——同時您也能依**標籤（tag）**使其失效（`invalidate()` 的陣列參數形式比對的是標籤而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 的 `http.caching` / `http.cacheTTL` 選項目前為無效設定——基礎的 `HttpClient` 不具備快取功能。請改用流暢介面（或 netron-react 的查詢快取——請參閱[快取](./caching.md)）來處理回應快取。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個通用的有界快取公用程式，並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢介面的 `.retry(...)` 接受一個 `RetryOptions`（預設的 `shouldRetry` 針對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆要求 `idempotent: true`；僅有在建立連線前發生的失敗如 `ECONNREFUSED`/`ENOTFOUND` 才會在未設定 `idempotent: true` 時重試，且 `TitanError.responseStatus` 的優先順序高於解碼後的錯誤碼）。`RetryManager` 會遵循伺服器回傳的 `retryAfterMs` / `details.retryAfter` 等待視窗（若所需等待時間超過 `maxDelay` 或 `2_147_483_647` 毫秒則立即失敗），在斷路器中使用滾動時間視窗搭配單一半開（half-open）探測請求，並隔離觀察者（observer）擲出的例外狀況，確保監聽器錯誤絕不會導致已提交的呼叫重複執行：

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

斷路器是透過 `CircuitBreakerOptions` 在 `RetryManager` 上進行設定，並附加至 peer：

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

當斷路器處於開啟（open）狀態時，呼叫會立即快速失敗並拋出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為 `"Circuit breaker is open"`），直到冷卻時間結束；冷卻時間過後會執行一次探測請求，若成功則關閉（close）斷路器。系統中並沒有 `CircuitOpenError` 類別——請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 身分驗證 {#authentication}

實際提供的類別為 **`AuthenticationClient`**（來自 `@omnitron-dev/netron-browser`）——系統中並沒有 `AuthManager`。請先建立實例、將其附加至傳輸用戶端，再透過 `setAuth()` / `clearAuth()` / `logout()` 進行操作：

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

`AuthenticationClient` 具備以下功能：

- **權杖儲存（Token storage）** —— `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（預設）/ `NoopTokenStorage`（Cookie 模式）。
- **自動更新與工作階段隔離** —— 透過 `refreshConfig` 在權杖過期前排程更新；`refreshToken()` 會針對相同的更新權杖合併重複的更新呼叫，並在工作階段發生變更（`getSessionRevision()`）時中止已過時的更新作業。
- **權限範圍監看（Scope watching）** —— `watchAuthScope(auth, onChange)` 會在有效身分或授權變更時通知快取擁有者，同時忽略權限範圍不變的例行性更新。
- **跨分頁同步** —— 在單一分頁登入或登出時，狀態會同步傳遞至所有開啟的分頁（透過 `storage` 事件）。
- **閒置逾時** —— 在無任何活動達 N 毫秒後自動執行 `clearAuth()`（`inactivityConfig`）。
- **事件** —— `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()` 讀取目前的權杖（同步操作，回傳 `string | undefined`），並透過 `auth.isAuthenticated()` 檢查驗證狀態。完整參考資訊（包含儲存後端、權杖傳輸方式與 Cookie 模式）請參閱[身分驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時（例如分別負責身分驗證、媒體與分析的伺服器），請將每個伺服器封裝進 `BackendClient` 並組成連線池：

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

字串模式是以前綴（prefix）比對而非 glob 比對；若需更彈性的規則可使用 `RegExp`。不符合任何規則的呼叫會導向 `defaultBackend` 而非直接拋出錯誤。`MultiBackendClient` 與 `BackendPool` 亦公開了 `getQueryScopeRevision()` 與 `onQueryScopeChange(listener)`——它們會透過 `watchAuthScope` 自動監看所設定的 `AuthenticationClient` 實例，並在後端更新或移除時遞增修訂版本號。若要暫停對某個具名後端發起新呼叫，同時讓進行中的呼叫順利完成（絕不重新路由至其他後端），可在其設定中將 `draining: true` 設為真值或呼叫 `client.setBackendDraining(name, true)`，並透過 `client.getBackendStatus(name)`（`BackendAdmission`：`{ draining, inFlight }`）檢視狀態：新的呼叫（包含已持有的服務代理）會立即以 `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`）拒絕，並停止 HTTP 驗證或網路重試。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設為關閉）與 `healthCheckInterval`（30 秒）會讓連線池定期輪詢各個後端。健康檢查不會將流量從異常的後端重新路由出去——系統沒有容錯移轉對應表（failover map），也沒有 `onUnhealthy` 策略；對已離線後端的呼叫會像一般呼叫一樣失敗。

→ 關於路由規則、個別後端驗證與 React provider，請參閱[多後端](./multi-backend.md)。

## 錯誤處理 {#errors}

伺服器端的 `TitanError` 子類別在用戶端會以相同的類別呈現——網路傳輸格式會保留建構函式名稱與 `code`：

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

→ 完整的錯誤碼參考請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑 {#subpaths}

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整匯出，包含 `AuthenticationClient`、權杖儲存與傳輸輔助函式、`ConnectionManager`（`ConnectionManagerState`、`ManagedConnectionState`、用於連線池 WebSocket 生命週期與重連管理的 `DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 僅含 `BackendClient`（僅在首次呼叫 `connect()`／`invoke()` 時動態載入所設定的傳輸層） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（僅按需載入所需的傳輸層） |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 傳輸格式輔助函式（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別（包含 `BackendAdmission`、`LeaderStatus`） |

本套件不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑 — 這些條目描述的是此套件並不具備的結構，依照其中任何路徑匯入皆會解析失敗。它們所指稱的項目均位於根匯出或 `/client` 下。同樣地，`AuthenticationClient` 位於根匯出，而非 `/auth` 子路徑下。

## 效能特性 {#performance-characteristics}

| 操作 | 耗時 |
| --------- | ---- |
| 區域網路上的 HTTP RPC | 0.5–2 ms |
| 連線後的 WebSocket RPC | 0.1–0.5 ms |
| 從冷啟動進行 WS 重連 | 100 ms – 1 s（視退避策略而定） |
| 快取呼叫（LRU 命中） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體開銷 | 每個已註冊的中介軟體約 ~0.05 ms |
| 代理存取 | 每次屬性讀取約 ~0.01 ms |

套件大小：根匯入經 gzip 壓縮後約 20–30 kB。使用子路徑匯入可僅打包您所採用的傳輸層（僅限 HTTP 約 ~12 kB）。

## 範例 {#examples}

本套件於 `packages/netron-browser/examples/` 提供可執行的範例，涵蓋：

- 基本 HTTP 用法
- WebSocket 訂閱
- 驗證流程
- 多後端路由
- 自訂中介軟體

## 最佳實務 {#best-practices}

- **使用服務代理，而非原始 `invoke`。** 型別資訊能完整傳遞，重構時也能保持安全。
- **每個後端建立一個用戶端。** 請勿在每次渲染時重新建立 — 請將用戶端視為長生命週期的單例（singleton）。
- **只連接一次 `AuthenticationClient`。** 跨分頁同步需要由單一實例透過 `storage` 事件共享狀態。
- **快取具冪等性的讀取，而非寫入。** 變更操作應依標籤使快取失效，而非將其快取。
- **先經過斷路器再進行重試。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，因此已跳脫的斷路器能防止重試迴圈持續衝擊已失效的後端。
- **明確設定 `timeout`。** 瀏覽器 fetch 的預設行為實際上沒有逾時限制；將其呈現為 `TimeoutError` 以提供清楚的用戶端使用者體驗。
- **限制重連次數。** `maxReconnectAttempts` 可避免分頁在後端永久中斷後無止盡地嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存於 Cookie 與 localStorage。** 請擇一使用。跨站情境較適合使用 HttpOnly Cookie；同站應用程式則較適合使用 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會讓快取失效、破壞 WS 重連機制並浪費連線資源。
- **籠統地捕捉 `Error`。** 這會遺失強型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與流暢介面 `.retry(...)` 疊加使用。** 雙重重試會放大失敗負載；請僅選擇其中一層設定。
- **`maxReconnectAttempts: Infinity`。** 若伺服器真正失效，每個分頁都會永遠維持開啟的連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端之上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 強型別錯誤
- [Prism](../prism/index.md) — 與此用戶端搭配使用的 UI 元件
