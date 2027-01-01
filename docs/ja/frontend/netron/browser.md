---
sidebar_position: 3
id: "ja/frontend/netron/browser"
slug: "/ja/docs/frontend/netron/browser"
title: "netron-browser クライアント"
description: "ブラウザ向けに最適化された Netron RPC クライアント — HTTP / WebSocket / マルチバックエンド対応。"
locale: "ja"
canonicalId: "frontend/netron/browser"
canonicalSha256: "793f21b5d952d238"
---

# netron-browser クライアント {#netron-browser}

`@omnitron-dev/netron-browser` は、Titan サービス向けの**フレームワーク非依存なブラウザ RPC クライアント**です。デュアルトランスポート（HTTP + WebSocket）、型安全なサービスプロキシ、ミドルウェアパイプライン（認証 / ロギング / タイミング計測 / エラー変換 / CSRF）、キャッシュ・リトライ・サーキットブレーカー用のオプションの Fluent HTTP インターフェース、タブ間同期機能を備えた `AuthenticationClient`、および複数の Netron サーバーと通信するためのマルチバックエンドプールを提供します。

> **あらゆるフロントエンドで動作します。** Vanilla JS、Vue、Svelte、Solid、
> Angular、Lit、React、Web Workers、Electron レンダラーなど、ES モジュールを `import` できる環境であればどこでも利用でき、React に依存しません。
> React 固有のフック / プロバイダー / キャッシュ連携については、本パッケージの上位に構築された**オプション**レイヤーである
> [netron-react](./react.md) をご覧ください。
>
> **サーバー側**は Titan 内の `@omnitron-dev/titan/netron` にあり、4 種類のトランスポートをすべて備えています。本クライアントはこのサーバーと組み合わせて使用してください。

`packages/netron-browser/src/` に対して検証済みです。

```bash
pnpm add @omnitron-dev/netron-browser
```

## アーキテクチャ {#architecture}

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

> キャッシュ、高度なリトライ、およびサーキットブレーカーは呼び出しパイプラインには**含まれず**、`peer.queryFluentInterface(...)` 経由でアクセスするオプションの
> [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking)に実装されています。

## クイックスタート {#quick-start}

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

## クライアントオプション {#client-options}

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

## トランスポート {#transports}

`createClient` はデフォルトで HTTP を選択します。バイナリの Netron リスナーを使用する場合は `'websocket'` を指定してください。いずれの場合も、絶対 URL のベース URL を指定する必要があります。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

ダイレクト HTTP クライアントは、クライアントでリトライが有効になっており、かつその呼び出しで `idempotent: true` が宣言されている場合にのみ、ネットワーク障害をリトライします。キャンセルおよびデッドラインの期限切れにより、呼び出しは終了します。サーバーが HTTP `429` または `503` を返した場合、`HttpClient` は相関のないゲートウェイ拒否応答（`id`/`data`/`result` を含まない `{ success: false, error: { code, message, details? } }`）を受け入れ、数値または RFC-UTC 日付形式の `Retry-After` ヘッダーを解析し、スローされる `HttpRefusalError` に `retryAfterMs?: number` を付与します（`Retry-After` が存在しないか不正な形式の場合は未設定となります）。混合 RPC エンベロープ（たとえば、Titan のフラットな `error: true` と `id`、`success`、`data`、または `result` の組み合わせ）は `InvalidResponseError` として拒否されます。`HttpClient` と `WebSocketClient` はいずれも、`PRE_REQUEST` の前に現在の `AuthenticationClient` セッションリビジョンを取得し、送信前にセッションが変更された場合は `DOMException('Session changed', 'AbortError')` で中断します。WebSocket の再接続では新しい接続が開かれ、閉じられたソケット上で保留中だった呼び出しは拒否されます。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

トランスポートのワイヤーフォーマット、ハンドシェイク、再接続イベント、およびリトライポリシーについては、[トランスポート](./transports.md)をご覧ください。リクエスト単位のキャッシュと重複排除については、[Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking)をご参照ください。

## サービスプロキシ — 型付き RPC {#service-proxies--typed-rpc}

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

プロキシは、あらゆるプロパティアクセスを指定されたサービスへの RPC 呼び出しへと解決する `Proxy` です。コード生成は不要であり、共有の `.d.ts` があれば十分です。

文字列のサービス名やジェネリクスをサーバーとクライアント間で繰り返し記述するのを避けるには、`@omnitron-dev/netron-protocol` の共有 `ServiceDescriptor.of<T>(name, version?)` を `client.service(desc)` または `client.invoke(desc, method, args)` に直接渡します。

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

### サービス記述子 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

ランタイム時にサービスを検査する汎用 UI を構築する際に便利です。

## ミドルウェアパイプライン {#middleware-pipeline}

ミドルウェアはすべての呼び出しの前後で実行されます。以下の 3 つのステージがあります。

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

各ミドルウェアには `priority` があり、同じステージ内では値が小さいものから順に実行されます。

### 組み込みミドルウェア {#built-in-middleware}

すべての組み込みミドルウェアは**ファクトリー関数**（`create*`）です。

| ミドルウェア | ステージ | 目的 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | トークンプロバイダーから `Authorization: Bearer ...` を付与 |
| `createLoggingMiddleware` | pre + post + error | 構造化されたリクエスト / レスポンスのロギング |
| `createTimingMiddleware` | pre + post | 呼び出しごとの所要時間メトリクス計測 |
| `createErrorTransformMiddleware` | error | トランスポートエラーを一貫した形式に正規化 |
| `createCsrfMiddleware` | pre | CSRF ダブルサブミットヘッダーを付与（Cookie モード） |

> リトライ、キャッシュ、またはサーキットブレーカー用のミドルウェアは**存在しません**。
> リトライは `HttpClient` のオプションであり、キャッシュとサーキットブレーカーは
> [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking)に実装されています。
> 詳細は[ミドルウェア → ミドルウェアではないもの](./middleware.md#not-middleware)をご覧ください。

> `createClient(...)` は `NetronClient` を返しますが、これには `.use()` が公開されて**いません**。
> ミドルウェアは `HttpClient` または `WebSocketClient` に直接登録してください。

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

### カスタムミドルウェア {#custom-middleware}

ミドルウェアはシンプルな `(ctx, next) => Promise<void>` 関数であり、`http.use(fn, config?, stage?)`（または `ws.use(...)`）で登録します。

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

コンテキストの完全な構造、ステージ、および登録ルールについては、[ミドルウェア](./middleware.md)をご覧ください。

## Fluent HTTP インターフェース — キャッシュ、リトライ、サーキットブレーカー {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP トランスポートの呼び出しでは、ミドルウェアパイプラインに触れることなく、呼び出し単位のキャッシュ、リトライ、重複排除、タイムアウトなどを追加できる **Fluent インターフェース**を利用できます。これは HTTP ピアの `queryFluentInterface<T>(...)` 経由でアクセスします（HTTP トランスポート専用であり、WebSocket では利用できません）。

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

チェーン可能な各メソッド（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` など）は設定可能なプロキシを返します。実行するには `.api` 経由でメソッドにアクセスするか、プロキシ上で直接呼び出します。設定はその 1 回の呼び出しにのみ適用されます。

> Fluent プリミティブ（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）はパッケージルートから再エクスポートされており、`@omnitron-dev/netron-http-core` と共有されています。

### キャッシュ {#caching}

キャッシュはミドルウェアではなく、Fluent インターフェースの `HttpCacheManager` によって提供されます。呼び出しごとに `.cache(...)` で設定してください。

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

共有の `HttpCacheManager` をピアにアタッチすると、そのピアが作成するすべての Fluent インターフェースで同じキャッシュと統計情報が使用され、さらに**タグ**による無効化が可能になります（配列形式の `invalidate()` はキーではなくタグに一致します）。

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意:** 現在、`createClient` の `http.caching` / `http.cacheTTL` オプションは機能しません — 基本の `HttpClient` はキャッシュを行いません。レスポンスのキャッシュには Fluent インターフェース（または netron-react のクエリキャッシュ — [キャッシュ](./caching.md)を参照）を使用してください。

`LRUCache`（`@omnitron-dev/netron-browser/utils`）は汎用の境界付きキャッシュユーティリティであり、リクエストキャッシュミドルウェアではありません。

### リトライとサーキットブレーカー {#retry--circuit-breaking}

Fluent の `.retry(...)` は `RetryOptions` を受け取ります（デフォルトの `shouldRetry` では、HTTP `429` および `408`、`5xx`、リセット、タイムアウトに対して `idempotent: true` が必要です。`ECONNREFUSED`/`ENOTFOUND` などの接続前エラーのみ `idempotent: true` なしでリトライされ、デコードされたコードよりも `TitanError.responseStatus` が優先されます）。`RetryManager` はサーバーの `retryAfterMs` / `details.retryAfter` ウィンドウを尊重し（必要な待機時間が `maxDelay` または `2_147_483_647` ms を超える場合は即座に失敗します）、サーキットブレーカーには単一のハーフオープンプローブを伴うローリングタイムスタンプウィンドウを使用し、リスナーのエラーによってコミット済みの呼び出しが再実行されることがないようオブザーバーの例外を分離します。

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

サーキットブレーカーは `CircuitBreakerOptions` を使って `RetryManager` に設定し、ピアにアタッチします。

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

ブレーカーが開いている（open）間は、クールダウン期間が経過するまで呼び出しは `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`、メッセージ `"Circuit breaker is open"`）で即座に失敗します。クールダウン後に 1 回のプローブが実行され、成功するとブレーカーが閉じます（close）。`CircuitOpenError` クラスは存在しないため、`e.code === ErrorCode.SERVICE_UNAVAILABLE` を確認してください。

## 認証 {#authentication}

実際のクラスは **`AuthenticationClient`**（`@omnitron-dev/netron-browser`）であり、`AuthManager` は存在しません。インスタンスを作成してトランスポートクライアントにアタッチし、`setAuth()` / `clearAuth()` / `logout()` で操作します。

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

`AuthenticationClient` の主な機能：

- **トークンストレージ** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（デフォルト） / `NoopTokenStorage`（Cookie モード）。
- **自動リフレッシュとセッション分離** — `refreshConfig` により有効期限前にリフレッシュをスケジュールします。`refreshToken()` はリフレッシュトークンごとに呼び出しを統合し、セッションが変更された場合は上書きされたリフレッシュを中断します（`getSessionRevision()`）。
- **スコープ監視** — `watchAuthScope(auth, onChange)` は、実効的な ID や権限が変更されたときにキャッシュ所有者に通知し、同一スコープ内の通常のリフレッシュは無視します。
- **タブ間同期** — あるタブでのサインイン / サインアウトが、開いているすべてのタブに伝播されます（`storage` イベント経由）。
- **非アクティブタイムアウト** — 操作がない状態が指定したミリ秒数続くと、自動的に `clearAuth()` を実行します（`inactivityConfig`）。
- **イベント** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

現在のトークンは `auth.getToken()`（同期、戻り値 `string | undefined`）で読み取り、ステータスは `auth.isAuthenticated()` で確認します。ストレージバックエンド、トークントランスポート、Cookie モードなどの完全なリファレンスについては、[認証](./auth.md)をご覧ください。

## マルチバックエンドクライアント {#multi-backend-client}

アプリケーションが複数の Netron サーバー（たとえば認証用、メディア用、分析用など）と通信する場合は、それぞれを `BackendClient` でラップしてプールします。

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

文字列パターンは glob ではなくプレフィックス（前方一致）で照合されます。それ以外の条件には `RegExp` を使用してください。どのルールにも一致しない呼び出しはエラーにならず、`defaultBackend` へ送信されます。また、`MultiBackendClient` と `BackendPool` は `getQueryScopeRevision()` および `onQueryScopeChange(listener)` を公開しており、設定された `AuthenticationClient` インスタンスを `watchAuthScope` 経由で自動的に監視し、バックエンドが更新または削除されたときにリビジョンをインクリメントします。進行中の呼び出しを完了させつつ（別のバックエンドに再ルーティングせずに）特定の名前付きバックエンドへの新規呼び出しを一時停止するには、その設定で `draining: true` を指定するか `client.setBackendDraining(name, true)` を呼び出し、`client.getBackendStatus(name)`（`BackendAdmission`: `{ draining, inFlight }`）で状態を確認します。これにより、新規呼び出し（保持されているサービスプロキシ経由を含む）は `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`）で即座に拒否され、HTTP の認証リトライおよびネットワークリトライも停止されます。

### ヘルスチェック {#health-checks}

`enableHealthChecks`（デフォルトは無効）および `healthCheckInterval`（30 秒）を設定すると、プールがバックエンドをポーリングするようになります。異常なバックエンドから他のバックエンドへ自動的に再ルーティングされることはありません — フェイルオーバーマップや `onUnhealthy` ポリシーは存在せず、ダウンしているバックエンドへの呼び出しは他の呼び出しと同様に失敗します。

ルーティング、バックエンドごとの認証、および React プロバイダーについては、[マルチバックエンド](./multi-backend.md)をご覧ください。

## エラー {#errors}

サーバー側の `TitanError` サブクラスは、クライアント側でも同じクラスとして到着します — ワイヤーフォーマットはコンストラクター名と `code` を保持します。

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

コードの完全なリファレンスについては、[Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx)をご覧ください。

## サブパス {#subpaths}

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | すべて（`AuthenticationClient`、トークンストレージおよびトランスポートヘルパー、プールされた WebSocket のライフサイクル／再接続管理用の `ConnectionManager`（`ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）、および `calculateBackoff` を含む） |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` のみ |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` のみ |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` のみ（最初の `connect()` / `invoke()` 時に、設定されたトランスポートのみを動的に読み込みます） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（必要なトランスポートのみをオンデマンドで読み込みます） |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェア |
| `@omnitron-dev/netron-browser/packet` | ワイヤーフォーマットヘルパー（直接使用されることは稀です） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層のミラー |
| `@omnitron-dev/netron-browser/utils` | URL 解析、ヘッダー正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | すべての公開型（`BackendAdmission`、`LeaderStatus` を含む） |

`/core`、`/core-tasks`、`/transport`、または `/routing` サブパスは存在しません。これらの行はパッケージにはない構成を記述したものであり、いずれかに従ったインポートは解決に失敗します。それらが指していたものはルートまたは `/client` 配下にあります。同様に、`AuthenticationClient` も `/auth` サブパスではなくルートにあります。

## パフォーマンス特性 {#performance-characteristics}

| 操作 | コスト |
| --------- | ---- |
| LAN 経由の HTTP RPC | 0.5–2 ms |
| 接続後の WebSocket RPC | 0.1–0.5 ms |
| コールド状態からの WS 再接続 | 100 ms – 1 s（バックオフに依存） |
| キャッシュされた呼び出し（LRU ヒット） | ~0.01 ms（ネットワーク通信なし） |
| 呼び出しあたりのミドルウェアのオーバーヘッド | 登録されたミドルウェアあたり ~0.05 ms |
| プロキシアクセス | プロパティ読み取りあたり ~0.01 ms |

バンドルサイズ: ルートインポートで gzip 圧縮時約 20–30 kB です。サブパスインポートを使用すると、使用するトランスポートのみをバンドルできます（HTTP のみ: 約 12 kB）。

## サンプル {#examples}

このパッケージには、以下をカバーする実行可能なサンプルが `packages/netron-browser/examples/` に同梱されています。

- 基本的な HTTP の使用法
- WebSocket サブスクリプション
- 認証フロー
- マルチバックエンドルーティング
- カスタムミドルウェア

## ベストプラクティス {#best-practices}

- **生の `invoke` ではなくサービスプロキシを使用する。** 型がそのまま伝播し、リファクタリングも安全に保たれます。
- **バックエンドごとに 1 つのクライアントを使用する。** レンダーのたびに再作成せず、クライアントを長期生存するシングルトンとして扱ってください。
- **`AuthenticationClient` の配線は一度だけ行う。** タブ間の同期では、`storage` イベントを通じて状態を共有するために単一のインスタンスが必要です。
- **書き込みではなく、べき等な読み取りをキャッシュする。** ミューテーションはキャッシュするのではなく、タグによって無効化する必要があります。
- **リトライの前にサーキットブレーカーを配置する。** `circuitBreaker` を設定した `RetryManager` は、各試行の前にブレーカーを確認するため、トリップしたブレーカーによってリトライループが停止中のバックエンドに負荷をかけ続けるのを防ぎます。
- **`timeout` を明示的に設定する。** ブラウザーの fetch のデフォルトは実質的にタイムアウトなしであるため、明確なクライアント UX のために `TimeoutError` として表面化させてください。
- **再接続の上限を設定する。** `maxReconnectAttempts` により、恒久的な障害発生後にタブが永遠に接続し続けるのを防ぎます。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存すること。** どちらか一方を選択してください。クロスサイトコンテキストでは HttpOnly Cookie の方が適しており、同一サイトアプリでは localStorage + `AuthenticationClient` の方が適しています。
- **呼び出しごとに新しいクライアントを作成すること。** キャッシュが無効になり、WS の再接続が機能しなくなり、接続が無駄になります。
- **`Error` を汎用的にキャッチすること。** 型付きの `code` が失われます。必ず `instanceof TitanError` で確認してください。
- **`HttpClient` の `retry` オプションと流暢なインターフェースの `.retry(...)` を重ねること。** 二重のリトライにより障害時の負荷が増幅されます。どちらか一方のレイヤーを選択してください。
- **`maxReconnectAttempts: Infinity` の指定。** サーバーが完全に停止している場合、すべてのタブから開かれた接続が永遠に残り続けます。

## 関連項目 {#see-also}

- [netron-react](./react.md) — このクライアント上に構築された React フック
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — 型付きエラー
- [Prism](../prism/index.md) — このクライアントと組み合わせる UI コンポーネント
