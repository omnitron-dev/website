---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 — HTTP / WebSocket / 多後端。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser 瀏覽器用戶端 {#netron-browser}

`@omnitron-dev/netron-browser` 是專為 Titan 服務打造的**無框架相依瀏覽器 RPC 用戶端**。提供雙傳輸層（HTTP + WebSocket）、型別安全的服務代理（service proxy）、中介軟體管線（驗證 / 記錄 / 計時 / 錯誤轉換 / CSRF）、可選的流暢（fluent）HTTP 介面用於快取 / 重試 / 斷路器、具備跨分頁同步的 `AuthenticationClient`，以及在與多個 Netron 伺服器通訊時使用的多後端集區（multi-backend pool）。

> **適用於任何前端框架。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 轉譯程序 —
> 只要能 `import` ES 模組的地方皆可使用，並不綁定 React。
> 若需 React 專用的 Hook / Provider / 快取整合，請參閱
> [netron-react](./react.md) — 這是建立於本套件之上的**可選**層。
>
> **伺服器端**位於 Titan 的 `@omnitron-dev/titan/netron`（包含全部四種傳輸層）。
> 請將本用戶端與該伺服器搭配使用。

已根據 `packages/netron-browser/src/` 進行驗證。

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

> 快取、進階重試與斷路器並**不在**呼叫管線中 — 它們位於透過
> `peer.queryFluentInterface(...)` 取得的可選[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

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

## 傳輸層 {#transports}

`createClient` 預設會選擇 HTTP。若為二進位 Netron 接聽器（listener），請選擇 `'websocket'`。無論哪種情況，皆請提供絕對基底 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接呼叫的 HTTP 用戶端只有在用戶端啟用重試且該次呼叫宣告 `idempotent: true` 時，才會對網路失敗進行重試。取消作業與期限到期都會終止呼叫。當伺服器回應 HTTP `429` 或 `503` 時，`HttpClient` 會接受未關聯的閘道拒絕回應（無 `id`/`data`/`result` 的 `{ success: false, error: { code, message, details? } }`），解析數字或 RFC-UTC 日期格式的 `Retry-After` 標頭，並將 `retryAfterMs?: number` 附加至拋出的 `HttpRefusalError`（當 `Retry-After` 遺漏或格式錯誤時則不設定）；混合格式的 RPC 信封（例如 Titan 扁平結構 `error: true` 同時夾帶 `id`、`success`、`data` 或 `result`）則會被拒絕並拋出 `InvalidResponseError`。`HttpClient` 與 `WebSocketClient` 皆會在 `PRE_REQUEST` 之前擷取目前的 `AuthenticationClient` 工作階段修訂版（session revision），若工作階段在傳輸前變更，則會以 `DOMException('Session changed', 'AbortError')` 中止呼叫。WebSocket 重新連線會開啟一條新連線；在已關閉 socket 上仍處於等待中的呼叫將會被拒絕。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

關於網路傳輸格式、交握（handshake）、重連事件與重試策略，請參閱[傳輸層](./transports.md)。如需針對單次讀取進行快取與去重複（deduplication），請參閱[流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

## 服務代理 — 具型別 RPC {#service-proxies--typed-rpc}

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

此代理是一個 `Proxy`，會將任何屬性存取解析為對具名服務的 RPC `invoke(...)` 呼叫並回傳 `Promise`（它不會回傳 `AsyncIterable` — 若要透過 WebSocket 接收伺服器推送訂閱，請使用 `WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`、`WebSocketPeer` 或來自 `@omnitron-dev/netron-react` 的 `useSubscription`）。無需產生程式碼 — 共用的 `.d.ts` 即已足夠。

為避免在伺服器與用戶端重複撰寫字串服務名稱與泛型參數，可直接將來自 `@omnitron-dev/netron-protocol` 的共用 `ServiceDescriptor.of<T>(name, version?)` 傳遞給 `client.service(desc)` 或 `client.invoke(desc, method, args)`：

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

適合用於建構在執行時期檢查服務的通用 UI。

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

每個中介軟體都具有 `priority` — 數值較小者會在其所屬階段中優先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求 / 回應記錄 |
| `createTimingMiddleware` | pre + post | 單次呼叫耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸層錯誤正規化為一致的結構 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重提交（double-submit）標頭（Cookie 模式） |

> 並**沒有**重試、快取或斷路器中介軟體。
> 重試屬於 `HttpClient` 選項；快取與斷路器則位於
> [流暢 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。
> 請參閱[中介軟體 → 非中介軟體](./middleware.md#not-middleware)。

> `createClient(...)` 回傳的是 `NetronClient`，其並**不**公開 `.use()`。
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

中介軟體是一個純粹的 `(ctx, next) => Promise<void>` 函式；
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

完整的上下文結構、階段與註冊規則，請參閱[中介軟體](./middleware.md)。

## 流暢 HTTP 介面 — 快取、重試、斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸層的呼叫，您可以選擇使用**流暢介面（fluent interface）**，在不更動中介軟體管線的情況下，為單次呼叫加入快取、重試、去重複、逾時等功能。該介面可透過 HTTP peer 的 `queryFluentInterface<T>(...)` 取得（僅限 HTTP 傳輸層；WebSocket 無法使用）：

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

每個可鏈式呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` …）都會回傳一個可設定的代理；透過 `.api` 存取方法（或直接在代理上呼叫）即可執行。設定僅套用於該次呼叫。

> 這些流暢原語（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）會從套件根目錄重新匯出，並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取功能由流暢介面的 `HttpCacheManager` 提供，而非中介軟體。請使用 `.cache(...)` 為單次呼叫進行設定：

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

您可以將共用的 `HttpCacheManager` 附加至 peer，使其建立的每個流暢介面都共用相同的快取與統計資訊 — 並讓您能依據**標籤（tag）**使其失效（`invalidate()` 的陣列形式是比對標籤，而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `NetronClientOptions.http`（`createClient`）沒有內建快取選項（僅有 `{ redirect?, retry?, maxRetries? }`）；僅多後端 `HttpBackendOptions` 保留了無作用的舊版 `caching`/`cacheTTL`/`batching` 欄位。請使用流暢介面（`HttpCacheManager`）或 `netron-react` 的查詢快取（參閱[快取](./caching.md)）來進行回應快取。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個通用的有界快取公用程式 — 並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢介面的 `.retry(...)` 接受一個 `RetryOptions`（預設 `shouldRetry` 對 HTTP `429` 以及 `408`、`5xx`、連線重設與逾時皆要求 `idempotent: true`；僅預連線失敗如 `ECONNREFUSED`/`ENOTFOUND` 會在無 `idempotent: true` 時重試，且 `TitanError.responseStatus` 優先於已解碼的狀態碼）。`RetryManager` 會遵守伺服器 `retryAfterMs` / `details.retryAfter` 視窗（若所需等待時間超過 `maxDelay` 或 `2_147_483_647` 毫秒則立即失敗），針對斷路器使用包含單一半開探測（half-open probe）的滾動時間戳記視窗，並隔離觀察者例外，確保監聽器錯誤絕不會重播已提交的呼叫：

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

斷路器是透過 `CircuitBreakerOptions` 在 `RetryManager` 上設定並附加至 peer：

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

當斷路器處於開啟（open）狀態時，呼叫會立即失敗並回傳 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為 `"Circuit breaker is open"`），直到冷卻時間結束；冷卻結束後會執行一次探測，若成功則關閉斷路器。並不存在 `CircuitOpenError` 類別 — 請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 驗證 {#authentication}

實際的類別為 **`AuthenticationClient`**（來自 `@omnitron-dev/netron-browser`）— 並不存在 `AuthManager`。請建構一個實例，將其附加至傳輸層用戶端，再透過 `setAuth()` / `clearAuth()` / `logout()` 操作它：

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

`AuthenticationClient` 功能包括：

- **權杖儲存** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（預設）/ `NoopTokenStorage`（Cookie 模式）。
- **自動更新與工作階段隔離** — 透過 `refreshConfig` 在到期前排程更新；`refreshToken()` 會針對每個更新權杖合併（coalesce）呼叫，並在工作階段變更時中止已被取代的更新作業（`getSessionRevision()`）。
- **範圍監看** — `watchAuthScope(auth, onChange)` 會在有效身分或授權（grants）變更時通知快取擁有者，同時忽略同一範圍內的例行更新。
- **跨分頁同步** — 在單一分頁登入 / 登出會透過 `storage` 事件傳播至所有開啟的分頁。
- **閒置逾時** — 在 N 毫秒無活動後自動執行 `clearAuth()`（`inactivityConfig`）。
- **事件** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()`（同步，回傳 `string | undefined`）讀取目前權杖，並使用 `auth.isAuthenticated()` 檢查狀態。完整參考說明 — 包括儲存後端、權杖傳輸、Cookie 模式 — 請參閱[驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時 — 例如一個負責身分識別、一個負責媒體、一個負責分析 — 請將每個伺服器包裝在 `BackendClient` 中並建立集區：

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

字串模式是依前綴比對，而非 glob；若有更複雜的需求可使用 `RegExp`。未符合任何規則的呼叫會送往 `defaultBackend`，而非拋出錯誤。`MultiBackendClient` 與 `BackendPool` 亦公開了 `getQueryScopeRevision()` 與 `onQueryScopeChange(listener)` — 它們會透過 `watchAuthScope` 自動監看已設定的 `AuthenticationClient` 實例，並在後端更新或移除時遞增修訂版號。若要暫停對單一具名後端發送新呼叫並讓執行中的呼叫完成（絕不會重新路由至其他後端），請在其設定中設定 `draining: true` 或呼叫 `client.setBackendDraining(name, true)`，並透過 `client.getBackendStatus(name)` 檢查狀態（`BackendAdmission`：`{ draining, inFlight }`）：新呼叫（包含持有的服務代理）會立即拒絕並回傳 `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`），且停止 HTTP 驗證 / 網路重試。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設關閉）與 `healthCheckInterval`（30 秒）會讓集區輪詢其後端。它不會將流量重新路由至正常後端 — 沒有容錯移轉對映（failover map），也沒有 `onUnhealthy` 策略；對已停機後端的呼叫會如同其他任何呼叫一樣失敗。

→ 關於路由、各別後端驗證以及 React Provider，請參閱[多後端](./multi-backend.md)。

## 錯誤 {#errors}

錯誤結構取決於您使用的傳輸層：

- **預設的 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })` 以及 HTTP `MultiBackendClient`）針對伺服器拒絕會擲出型別標記為 `HttpRefusalError` 介面（`{ status?, code?, details?, retryAfterMs? }`，僅作為型別匯出，並非執行時期類別）的純 `Error`，而針對用戶端逾時與網路失敗則會擲出帶有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的純 `Error`。透過 HTTP RPC 時，`code` 會是 HTTP 狀態碼字串（`'404'`、`'401'`）或業務邏輯的 `details.errorCode`。
- **二進位 `WebSocketClient`** 與較底層的流暢介面 **`HttpRemotePeer` / `HttpConnection`** 會重建 `TitanError` 執行個體（帶有數值型 `ErrorCode`），並擲出 `NetworkError` / `TimeoutError`。

請使用來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`（或同時檢查 `(e as HttpRefusalError).status` 與 `e instanceof TitanError`），讓程式碼能在 HTTP 與 WebSocket 兩種傳輸層上運作：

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

→ 完整錯誤碼參考請參閱[錯誤處理](./errors.md)與 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑 {#subpaths}

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整內容，包含 `AuthenticationClient`、權杖儲存與傳輸輔助工具、`ConnectionManager`（用於連線池化 WebSocket 生命週期／重新連線管理的 `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）以及 `calculateBackoff` |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅包含 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅包含 `WebSocketClient` |
| `@omnitron-dev/netron-browser/client/backend` | 僅包含 `BackendClient`（僅於首次呼叫 `connect()` / `invoke()` 時動態載入所設定的傳輸層） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（僅按需載入所需的傳輸層） |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 傳輸格式（wire-format）輔助工具（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別（包含 `BackendAdmission`、`LeaderStatus`） |

套件中並不存在 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑——這些名稱描述的是本套件並不具備的結構配置，依循其中任何路徑進行匯入都會解析失敗。這些項目所對應的功能皆位於根路徑或 `/client` 之下。同樣地，`AuthenticationClient` 也位於根路徑，而非 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 耗時 |
| --------- | ---- |
| 區域網路上的 HTTP RPC | 0.5–2 ms |
| 連線後的 WebSocket RPC | 0.1–0.5 ms |
| 冷啟動下的 WS 重新連線 | 100 ms – 1 s（視退避時間而定） |
| 快取呼叫（命中 LRU） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體額外負擔 | 每個已註冊中介軟體約 ~0.05 ms |
| 代理物件存取 | 每次屬性讀取約 ~0.01 ms |

打包大小：根路徑匯入經過 gzip 壓縮後約 20–30 kB。使用子路徑匯入可以僅包含您所使用的傳輸層（僅 HTTP 約 12 kB）。

## 範例 {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` 示範了二進位 WebSocket `ReadableStream` 的取用方式；關於 HTTP、驗證與路由的實用範例，請參閱[傳輸層](./transports.md)、[驗證](./auth.md)、[多後端](./multi-backend.md)與[中介軟體](./middleware.md)。

## 最佳實務 {#best-practices}

- **使用服務代理（service proxy），而非原始 `invoke`。** 型別資訊能完整傳遞，重構時也能維持安全性。
- **每個後端只建立一個用戶端。** 請勿在每次算繪（render）時重新建立——應將用戶端視為長期存在的單例（singleton）。
- **只設定一次 `AuthenticationClient`。** 跨分頁同步需要由單一執行個體透過 `storage` 事件來共享狀態。
- **快取具冪等性的讀取，而非寫入操作。** 變更操作（mutation）應依標籤（tag）使其失效，而不是加以快取。
- **在重試之前先經過斷路器（circuit breaker）。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，因此在斷路器跳脫時能防止重試迴圈持續衝擊已失效的後端。
- **明確設定 `timeout`。** 瀏覽器 `fetch` 的預設行為形同沒有逾時限制；明確設定並呈現為 `TimeoutError`，可提供更乾淨的用戶端使用者體驗。
- **限制重新連線次數上限。** `maxReconnectAttempts` 可避免分頁在後端永久中斷後仍無止境地嘗試連線。

## 反模式 {#anti-patterns}

- **同時在 Cookie 與 localStorage 中儲存權杖。** 請擇一使用。跨站（cross-site）環境較適合使用 HttpOnly Cookie；同站（same-site）應用程式則較適合使用 localStorage 搭配 `AuthenticationClient`。
- **每次呼叫都建立新用戶端。** 這會導致快取失效、破壞 WS 重新連線機制並浪費連線資源。
- **籠統地捕捉 `Error`。** 這會遺失帶有型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與流暢介面的 `.retry(...)` 疊加使用。** 雙重重試會放大失敗時的負載；請僅擇一層設定重試。
- **`maxReconnectAttempts: Infinity`。** 若伺服器真正停機，所有分頁將會永遠維持開啟中的連線。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端之上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服器端
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 型別化錯誤
- [Prism](../prism/index.md) — 與此用戶端搭配使用的 UI 元件
