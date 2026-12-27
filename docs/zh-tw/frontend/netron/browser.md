---
sidebar_position: 3
id: "zh-tw/frontend/netron/browser"
slug: "/zh-tw/docs/frontend/netron/browser"
title: "netron-browser 瀏覽器端用戶端"
description: "專為瀏覽器最佳化的 Netron RPC 用戶端 — 支援 HTTP / WebSocket / 多後端。"
locale: "zh-tw"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` 是為 Titan 服務打造的**跨框架瀏覽器端 RPC 用戶端**。提供雙傳輸層（HTTP + WebSocket）、型別安全的服務代理（Service Proxy）、中介軟體管線（身分驗證／日誌／計時／錯誤轉換／CSRF）、用於快取／重試／斷路器的選用流暢式 HTTP 介面（Fluent HTTP Interface）、支援跨分頁同步的 `AuthenticationClient`，以及在連線至多個 Netron 伺服器時使用的多後端連線池。

> **適用於任何前端框架。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron 渲染程序 —
> 只要能 `import` ES 模組的地方皆可使用，不綁定於 React。
> 若需 React 專用的 Hook／Provider／快取整合，請參閱
> [netron-react](./react.md) — 它是建構於本套件之上的**選用**層。
>
> **伺服端**位於 Titan 的 `@omnitron-dev/titan/netron`（包含所有四種傳輸層）。請將此用戶端與該伺服端搭配使用。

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

> 快取、更豐富的重試機制與斷路器並**不在**呼叫管線中 — 它們位於透過 `peer.queryFluentInterface(...)` 存取的選用[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。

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

`createClient` 預設選擇 HTTP。若為二進位 Netron 監聽器，請選擇 `'websocket'`。無論哪種情況，皆須提供絕對基底 URL。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接使用的 HTTP 用戶端僅在用戶端啟用重試且該次呼叫宣告 `idempotent: true` 時，才會對網路失敗進行重試。取消呼叫與期限屆滿會終止該次呼叫。WebSocket 重新連線會開啟新的連線；在已關閉的 Socket 上仍處於等待狀態的呼叫將會被拒絕（reject）。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

關於連線格式、交握（handshake）、重新連線事件與重試策略，請參閱[傳輸層](./transports.md)。關於每次讀取的快取與去重複（deduplication），請參閱[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)。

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

該代理是一個 `Proxy`，會將任何屬性存取解析為對指定服務的 RPC 呼叫。無需程式碼產生 — 只要您共用的 `.d.ts` 型別定義檔即可。

### 服務描述子 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

非常適合用來建構在執行時期檢查服務的通用型 UI。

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

每個中介軟體都有一個 `priority` — 在同一階段中，數值較低者會先執行。

### 內建中介軟體 {#built-in-middleware}

所有內建中介軟體皆為**工廠函式**（`create*`）：

| 中介軟體 | 階段 | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | 從權杖提供者附加 `Authorization: Bearer ...` |
| `createLoggingMiddleware` | pre + post + error | 結構化請求／回應日誌記錄 |
| `createTimingMiddleware` | pre + post | 每次呼叫的耗時指標 |
| `createErrorTransformMiddleware` | error | 將傳輸層錯誤正規化為一致的格式 |
| `createCsrfMiddleware` | pre | 附加 CSRF 雙重提交標頭（Cookie 模式） |

> 這裡**沒有**重試、快取或斷路器中介軟體。
> 重試是 `HttpClient` 的選項；快取與斷路器則位於[流暢式 HTTP 介面](#fluent-http-interface--caching-retry-circuit-breaking)中。
> 請參閱[中介軟體 → 非中介軟體](./middleware.md#not-middleware)。

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### 自訂中介軟體 {#custom-middleware}

中介軟體是一個單純的 `(ctx, next) => Promise<void>` 函式；透過 `client.use(fn, config?, stage?)` 進行註冊：

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const start = performance.now();
  try {
    await next();
  } finally {
    console.debug(`${ctx.service}.${ctx.method}`, performance.now() - start, 'ms');
  }
};

client.use(timingMiddleware, { name: 'timing', priority: 100 }, MiddlewareStage.POST_RESPONSE);
```

關於完整的 Context 結構、階段與註冊規則，請參閱[中介軟體](./middleware.md)。

## 流暢式 HTTP 介面 — 快取、重試、斷路器 {#fluent-http-interface--caching-retry-circuit-breaking}

針對 HTTP 傳輸層的呼叫，您可以選擇使用**流暢式介面（Fluent Interface）**，在不更動中介軟體管線的情況下，為每次呼叫加上快取、重試、去重複、逾時等機制。它是透過 HTTP 對等節點（peer）的 `queryFluentInterface<T>(...)` 來存取（僅限 HTTP 傳輸層；WebSocket 無法使用）：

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

每個可鏈式呼叫的方法（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` 等）都會回傳一個可設定的代理；透過 `.api` 存取方法（或直接在代理上呼叫）即可執行。這些設定僅套用至該次呼叫。

> 流暢式介面的基礎原語（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）皆從套件根路徑重新匯出，並與 `@omnitron-dev/netron-http-core` 共用。

### 快取 {#caching}

快取是由流暢式介面的 `HttpCacheManager` 提供，而非透過中介軟體。使用 `.cache(...)` 為每次呼叫設定快取：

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

您可以將共用的 `HttpCacheManager` 附加至對等節點，使其建立的每個流暢式介面都使用相同的快取與統計資料 — 如此您便能依**標籤（tag）**使快取失效（陣列形式的 `invalidate()` 會比對標籤，而非鍵值）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意：** `createClient` 的 `http.caching` / `http.cacheTTL` 選項目前沒有作用 — 基本的 `HttpClient` 不會進行快取。若要快取回應，請使用流暢式介面（或 netron-react 的查詢快取 — 請參閱[快取](./caching.md)）。

`LRUCache`（來自 `@omnitron-dev/netron-browser/utils`）是一個通用的有界快取公用程式 — 並非請求快取中介軟體。

### 重試與斷路器 {#retry--circuit-breaking}

流暢式介面的 `.retry(...)` 接受一個 `RetryOptions`：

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

斷路器是透過 `CircuitBreakerOptions` 在 `RetryManager` 上設定，並附加至對等節點：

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

當斷路器處於開啟（open）狀態時，呼叫會立即失敗並拋出 `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`，訊息為 `"Circuit breaker is open"`），直到冷卻時間（cooldown）結束；冷卻時間結束後會執行一次探測（probe），若成功則關閉斷路器。這裡沒有 `CircuitOpenError` 類別 — 請檢查 `e.code === ErrorCode.SERVICE_UNAVAILABLE`。

## 身分驗證 {#authentication}

實際的類別是 **`AuthenticationClient`**（來自 `@omnitron-dev/netron-browser`）— 並沒有 `AuthManager`。建構一個實例，將其附加至傳輸層用戶端，接著使用 `setAuth()` / `clearAuth()` / `logout()` 來驅動它：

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

- **權杖儲存（Token storage）** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（預設）／ `NoopTokenStorage`（Cookie 模式）。
- **自動重新整理（Auto-refresh）** — 透過 `refreshConfig` 在權杖過期前排程重新整理；`refreshToken()` 會合併同時發生的並行呼叫。
- **跨分頁同步（Cross-tab sync）** — 在任一分頁登入／登出時，會同步至所有開啟的分頁（透過 `storage` 事件）。
- **閒置逾時（Inactivity timeout）** — 在無活動達 N 毫秒後自動執行 `clearAuth()`（`inactivityConfig`）。
- **事件（Events）** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

使用 `auth.getToken()`（同步方法，回傳 `string | undefined`）讀取目前的權杖，並使用 `auth.isAuthenticated()` 檢查狀態。如需完整參考 — 包括儲存後端、權杖傳輸、Cookie 模式 — 請參閱[身分驗證](./auth.md)。

## 多後端用戶端 {#multi-backend-client}

當應用程式需要與多個 Netron 伺服器通訊時 — 例如一個處理身分驗證、一個處理媒體、一個處理數據分析 — 請將每個後端封裝在 `BackendClient` 中並放入連線池：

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

字串模式是依前綴比對，而非 glob 模式；若需更複雜的比對請使用 `RegExp`。不符合任何規則的呼叫將會導向 `defaultBackend`，而不會拋出錯誤。

### 健康檢查 {#health-checks}

`enableHealthChecks`（預設為關閉）與 `healthCheckInterval`（30 秒）會讓連線池定期輪詢其後端。系統不會將流量重新導向離開不健康的後端 — 沒有容錯移轉（failover）對應表，也沒有 `onUnhealthy` 策略；對已停機後端的呼叫會像任何其他呼叫一樣失敗。

→ 關於路由規則、個別後端驗證與 React Provider，請參閱[多後端](./multi-backend.md)。

## 錯誤處理 {#errors}

伺服端的 `TitanError` 子類別在用戶端會以相同的類別呈現 — 連線格式會保留建構子名稱與 `code`：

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

→ 完整的錯誤代碼參考請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## 子路徑匯入 {#subpaths}

| 子路徑 | 內容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | 完整匯出，包含 `AuthenticationClient` 以及權杖儲存與傳輸層輔助程式 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | 僅 `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | 僅 `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | 所有內建中介軟體 |
| `@omnitron-dev/netron-browser/packet` | 連線格式輔助程式（極少直接使用） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層鏡像 |
| `@omnitron-dev/netron-browser/utils` | URL 解析、標頭正規化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | 所有公開型別 |

套件中並沒有 `/core`、`/core-tasks`、`/transport` 或 `/routing` 子路徑 — 那些項目描述的是該套件並不存在的結構，依照這些路徑匯入將會解析失敗。它們所指稱的項目皆位於根路徑或 `/client` 之下。同樣地，`AuthenticationClient` 位於根路徑，而非 `/auth` 子路徑之下。

## 效能特性 {#performance-characteristics}

| 操作 | 耗時 |
| --------- | ---- |
| 區域網路下的 HTTP RPC | 0.5–2 ms |
| 連線建立後的 WebSocket RPC | 0.1–0.5 ms |
| WebSocket 從冷啟動重新連線 | 100 ms – 1 s（視退避策略而定） |
| 快取呼叫（LRU 命中） | ~0.01 ms（無網路請求） |
| 每次呼叫的中介軟體額外負擔 | 每個已註冊的中介軟體約 ~0.05 ms |
| 代理存取 | 每次屬性讀取約 ~0.01 ms |

套件大小（Bundle）：根路徑匯入經過 gzip 壓縮後約 20–30 kB。使用子路徑匯入可僅打包您實際使用的傳輸層（僅 HTTP 時約 12 kB）。

## 範例 {#examples}

本套件在 `packages/netron-browser/examples/` 隨附了可執行的範例，涵蓋：

- 基本 HTTP 用法
- WebSocket 訂閱
- 身分驗證流程
- 多後端路由
- 自訂中介軟體

## 最佳實踐 {#best-practices}

- **使用服務代理，而非原始 `invoke`。** 型別可一路貫穿；重構也更安全。
- **每個後端建立單一用戶端。** 不要在每次渲染時重新建立 — 請將用戶端視為長生命週期的單例（singleton）。
- **僅連線設定 `AuthenticationClient` 一次。** 跨分頁同步需要單一實例透過 `storage` 事件共用狀態。
- **快取冪等的讀取操作，而非寫入操作。** 異動（Mutation）操作應依標籤使快取失效，而非進行快取。
- **斷路器優先於重試。** 設定了 `circuitBreaker` 的 `RetryManager` 會在每次嘗試前先檢查斷路器，因此已觸發跳脫的斷路器可防止重試迴圈持續衝擊已失效的後端。
- **明確設定 `timeout`。** 瀏覽器的 fetch 預設幾乎等同於無逾時限制；將逾時表面化為 `TimeoutError` 以提供乾淨的用戶端使用者體驗。
- **限制重新連線次數。** `maxReconnectAttempts` 可防止分頁在永久性服務中斷後無限期地嘗試連線。

## 反模式 {#anti-patterns}

- **同時將權杖儲存在 Cookie 與 localStorage。** 請擇一使用。跨站情境較適合使用 HttpOnly Cookie；同站應用程式則較適合使用 localStorage + `AuthenticationClient`。
- **每次呼叫都建立新的用戶端。** 這會讓快取失效、破壞 WebSocket 重新連線，並浪費網路連線資源。
- **籠統地捕捉 `Error`。** 這會遺失具型別的 `code`；請務必檢查 `instanceof TitanError`。
- **將 `HttpClient` 的 `retry` 選項與流暢式 `.retry(...)` 疊加使用。** 雙重重試會放大失敗時的負載；請只選擇其中一層。
- **`maxReconnectAttempts: Infinity`。** 若伺服器真正停機，這會導致每個分頁永遠維持開啟連線嘗試。

## 延伸閱讀 {#see-also}

- [netron-react](./react.md) — 建構於此用戶端之上的 React Hooks
- [Titan / Netron](../../titan/netron.md) — 伺服端實作
- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 具型別的錯誤定義
- [Prism](../prism/index.md) — 與此用戶端搭配使用的 UI 元件
