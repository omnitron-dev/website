---
sidebar_position: 3
id: "ja/frontend/netron/browser"
slug: "/ja/docs/frontend/netron/browser"
title: "netron-browser クライアント"
description: "HTTP / WebSocket / マルチバックエンドに対応したブラウザ最適化版 Netron RPC クライアントです。"
locale: "ja"
canonicalId: "frontend/netron/browser"
canonicalSha256: "532689123ac67d99"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` は、Titan サービス向けの **フレームワーク非依存ブラウザ RPC クライアント** です。デュアルトランスポート（HTTP + WebSocket）、型安全なサービスプロキシ、ミドルウェアパイプライン（認証 / ロギング / 計測 / エラー変換 / CSRF）、キャッシュ・リトライ・サーキットブレーキング用のオプションの Fluent HTTP インターフェース、タブ間同期を備えた `AuthenticationClient`、および複数の Netron サーバーと通信する際のマルチバックエンドプールを提供します。

> **あらゆるフロントエンドで動作します。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron レンダラーなど、ES モジュールを `import` できる場所であればどこでも使用できます。React に依存しません。React 固有のフック / プロバイダー / キャッシュ統合については、本パッケージの上位に構築された **オプション** のレイヤーである [netron-react](./react.md) をご覧ください。
>
> **サーバー側** は Titan 内の `@omnitron-dev/titan/netron` にあります（4 つのトランスポートすべてに対応）。このクライアントをそのサーバーと組み合わせて使用してください。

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

> キャッシュ、高度なリトライ、およびサーキットブレーキングは呼び出しパイプラインには**含まれません**。これらは `peer.queryFluentInterface(...)` 経由で利用するオプションの [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) に配置されています。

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

`createClient` はデフォルトで HTTP を選択します。バイナリの Netron リスナーを使用する場合は `'websocket'` を選択してください。いずれの場合も絶対ベース URL を指定してください。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接利用する HTTP クライアントがネットワーク障害をリトライするのは、クライアントでリトライが有効になっており、かつその呼び出しで `idempotent: true` が宣言されている場合のみです。キャンセルまたはデッドラインの期限切れにより呼び出しは終了します。サーバーが HTTP `429` または `503` で応答した場合、`HttpClient` は相関のないゲートウェイ拒否応答（`id`/`data`/`result` を含まない `{ success: false, error: { code, message, details? } }`）を受け入れ、数値または RFC UTC 日付形式の `Retry-After` ヘッダーを解析し、スローされる `HttpRefusalError` に `retryAfterMs?: number` を付与します（`Retry-After` がないか不正な形式の場合は未設定となります）。混在した RPC エンベロープ（たとえば Titan のフラットな `error: true` と `id`、`success`、`data`、または `result` の組み合わせ）は `InvalidResponseError` で拒否されます。`HttpClient` と `WebSocketClient` のどちらも、`PRE_REQUEST` の前に現在の `AuthenticationClient` セッションリビジョンを取得し、送信前にセッションが変更された場合は `DOMException('Session changed', 'AbortError')` で中断します。WebSocket の再接続時は新しい接続が開かれ、閉じられたソケット上で保留中だった呼び出しは拒否されます。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

ワイヤーフォーマット、ハンドシェイク、再接続イベント、およびリトライポリシーについては [トランスポート](./transports.md) を参照してください。読み取りごとのキャッシュと重複排除については [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) を参照してください。

## サービスプロキシ — 型付き RPC {#service-proxies--typed-rpc}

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

このプロキシは、任意のプロパティアクセスを指定されたサービスに対する `Promise` を返す RPC `invoke(...)` 呼び出しへと解決する `Proxy` です（`AsyncIterable` は返しません。WebSocket 経由のサーバープッシュ型サブスクリプションには、`WebSocketClient.runTask(CORE_TASK_SUBSCRIBE, ...)`、`WebSocketPeer`、または `@omnitron-dev/netron-react` の `useSubscription` を使用してください）。コード生成は不要で、共有の `.d.ts` だけで十分です。

サーバーとクライアント間で文字列のサービス名やジェネリクスを繰り返し記述するのを避けるには、`@omnitron-dev/netron-protocol` の共有 `ServiceDescriptor.of<T>(name, version?)` を `client.service(desc)` または `client.invoke(desc, method, args)` に直接渡してください：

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
// desc.name, desc.version, desc.methods
```

実行時にサービスを検査する汎用 UI を構築する際に便利です。

## ミドルウェアパイプライン {#middleware-pipeline}

ミドルウェアはすべての呼び出しの前後で実行されます。3 つのステージがあります：

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

各ミドルウェアには `priority` があり、同じステージ内では値が小さいものから先に実行されます。

### 組み込みミドルウェア {#built-in-middleware}

組み込みミドルウェアはすべて **ファクトリ関数**（`create*`）です：

| ミドルウェア | ステージ | 目的 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | トークンプロバイダーから `Authorization: Bearer ...` を付与します |
| `createLoggingMiddleware` | pre + post + error | 構造化されたリクエスト／レスポンスのロギングを行います |
| `createTimingMiddleware` | pre + post | 呼び出しごとの所要時間メトリクスを計測します |
| `createErrorTransformMiddleware` | error | トランスポートエラーを一貫した形式に正規化します |
| `createCsrfMiddleware` | pre | CSRF ダブルサブミットヘッダーを付与します（Cookie モード） |

> リトライ、キャッシュ、またはサーキットブレーカー用のミドルウェアは **存在しません**。リトライは `HttpClient` のオプションであり、キャッシュとサーキットブレーキングは [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) に配置されています。[ミドルウェア → ミドルウェアではないもの](./middleware.md#not-middleware) を参照してください。

> `createClient(...)` が返す `NetronClient` には `.use()` が公開されて**いません**。ミドルウェアは `HttpClient` または `WebSocketClient` に直接登録してください。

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

ミドルウェアはプレーンな `(ctx, next) => Promise<void>` 関数であり、`http.use(fn, config?, stage?)`（または `ws.use(...)`）で登録します：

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

コンテキストの完全な構造、ステージ、および登録ルールについては [ミドルウェア](./middleware.md) を参照してください。

## Fluent HTTP インターフェース — キャッシュ・リトライ・サーキットブレーキング {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP トランスポートの呼び出しでは、ミドルウェアパイプラインに触れることなく、呼び出しごとのキャッシュ、リトライ、重複排除、タイムアウトなどを追加できる **Fluent インターフェース** をオプトインで利用できます。HTTP ピアの `queryFluentInterface<T>(...)` を通じて利用します（HTTP トランスポート専用であり、WebSocket 経由では利用できません）：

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

チェーン可能な各メソッド（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` など）は設定可能なプロキシを返します。実行するには `.api` 経由でメソッドにアクセスするか、プロキシ上で直接呼び出してください。設定はその 1 回の呼び出しにのみ適用されます。

> Fluent プリミティブ（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）はパッケージルートから再エクスポートされており、`@omnitron-dev/netron-http-core` と共有されています。

### キャッシュ {#caching}

キャッシュはミドルウェアではなく、Fluent インターフェースの `HttpCacheManager` によって提供されます。呼び出しごとに `.cache(...)` で設定してください：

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

共有の `HttpCacheManager` をピアにアタッチすることで、ピアが生成するすべての Fluent インターフェースが同じキャッシュと統計情報を使用し、さらに**タグ**による無効化を行えるようになります（配列形式の `invalidate()` はキーではなくタグに一致します）：

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注:** `NetronClientOptions.http`（`createClient`）には組み込みのキャッシュオプションはありません（`{ redirect?, retry?, maxRetries? }` のみです）。マルチバックエンドの `HttpBackendOptions` のみが、機能しないレガシーフィールド `caching`/`cacheTTL`/`batching` を保持しています。レスポンスのキャッシュには Fluent インターフェース（`HttpCacheManager`）または `netron-react` のクエリキャッシュ（[キャッシュ](./caching.md) を参照）を使用してください。

`LRUCache`（`@omnitron-dev/netron-browser/utils`）は汎用の容量制限付きキャッシュユーティリティであり、リクエストキャッシュミドルウェアではありません。

### リトライとサーキットブレーキング {#retry--circuit-breaking}

Fluent の `.retry(...)` は `RetryOptions` を受け取ります（デフォルトの `shouldRetry` は HTTP `429` に加えて `408`、`5xx`、リセット、およびタイムアウトに対して `idempotent: true` を要求します。`ECONNREFUSED`/`ENOTFOUND` のような接続前の障害のみが `idempotent: true` なしでリトライされ、デコードされたコードよりも `TitanError.responseStatus` が優先されます）。`RetryManager` はサーバーの `retryAfterMs` / `details.retryAfter` 待機時間を尊重し（必要な待機時間が `maxDelay` または `2_147_483_647` ms を超える場合は即座に失敗します）、サーキットブレーキングには単一のハーフオープンプローブを伴うローリングタイムスタンプウィンドウを使用し、オブザーバーの例外を分離してリスナーエラーによって確定済みの呼び出しが再実行されないようにします：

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

サーキットブレーキングは `CircuitBreakerOptions` を介して `RetryManager` 上に設定し、ピアにアタッチします：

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

ブレーカーがオープンの場合、クールダウンが経過するまで呼び出しは `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`、メッセージ `"Circuit breaker is open"`）で即座に失敗します。クールダウン後には 1 回のプローブが実行され、成功するとブレーカーがクローズします。`CircuitOpenError` クラスは存在しないため、`e.code === ErrorCode.SERVICE_UNAVAILABLE` を確認してください。

## 認証 {#authentication}

実際のクラスは **`AuthenticationClient`**（`@omnitron-dev/netron-browser`）であり、`AuthManager` は存在しません。インスタンスを生成してトランスポートクライアントにアタッチし、`setAuth()` / `clearAuth()` / `logout()` で制御します：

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

`AuthenticationClient` の機能：

- **トークンストレージ** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（デフォルト）/ `NoopTokenStorage`（Cookie モード）。
- **自動リフレッシュとセッション分離** — `refreshConfig` を介して有効期限前にリフレッシュをスケジュールします。`refreshToken()` はリフレッシュトークンごとに呼び出しを統合し、セッションが変更された場合（`getSessionRevision()`）には置き換えられたリフレッシュを中断します。
- **スコープ監視** — `watchAuthScope(auth, onChange)` は、同じスコープ内の通常のリフレッシュを無視しつつ、実効的な ID や権限が変更された際にキャッシュ所有者に通知します。
- **タブ間同期** — 1 つのタブでのサインイン / サインアウトが、開いているすべてのタブに伝播します（`storage` イベント経由）。
- **非アクティブタイムアウト** — 一定時間（N ms）アクティビティがない場合に自動的に `clearAuth()` を実行します（`inactivityConfig`）。
- **イベント** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

現在のトークンは `auth.getToken()`（同期、`string | undefined`）で読み取り、状態は `auth.isAuthenticated()` で確認します。ストレージバックエンド、トークントランスポート、Cookie モードなどの完全なリファレンスについては [認証](./auth.md) を参照してください。

## マルチバックエンドクライアント {#multi-backend-client}

アプリが複数の Netron サーバー（たとえば、ID 管理用、メディア用、アナリティクス用など）と通信する場合は、それぞれを `BackendClient` でラップしてプール化します：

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

文字列パターンは glob ではなくプレフィックスで一致判定を行います。それ以外の条件には `RegExp` を使用してください。どのルールにも一致しない呼び出しはエラーをスローせず、`defaultBackend` へルーティングされます。`MultiBackendClient` および `BackendPool` は `getQueryScopeRevision()` と `onQueryScopeChange(listener)` も公開しており、設定された `AuthenticationClient` インスタンスを `watchAuthScope` 経由で自動的に監視し、バックエンドが更新または削除されるとリビジョンをインクリメントします。特定の名前付きバックエンドへの新規呼び出しを一時停止しつつ、実行中の呼び出しを完了させる（別のバックエンドへ再ルーティングしない）には、その設定で `draining: true` を設定するか `client.setBackendDraining(name, true)` を呼び出し、`client.getBackendStatus(name)`（`BackendAdmission`: `{ draining, inFlight }`）を確認してください。新規呼び出し（保持されているサービスプロキシを含む）は `503` `SERVICE_UNAVAILABLE`（`details: { draining: true }`）で即座に拒否され、HTTP 認証およびネットワークのリトライも停止されます。

### ヘルスチェック {#health-checks}

`enableHealthChecks`（デフォルトはオフ）および `healthCheckInterval`（30 秒）を指定すると、プールが各バックエンドをポーリングします。異常なバックエンドから別のバックエンドへ再ルーティングされることはありません（フェイルオーバーマップや `onUnhealthy` ポリシーは存在しません）。停止しているバックエンドへの呼び出しは、他の通常の呼び出しと同様に失敗します。

→ ルーティング、バックエンドごとの認証、および React プロバイダーについては [マルチバックエンド](./multi-backend.md) を参照してください。

## エラー {#errors}

エラーの形式は、使用するトランスポート層によって異なります。

- **デフォルトの `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、および HTTP `MultiBackendClient`）は、サーバーによる拒否に対しては `HttpRefusalError` インターフェース（`{ status?, code?, details?, retryAfterMs? }`、型としてのみエクスポートされ、ランタイムクラスではありません）として型付けされたプレーンな `Error` をスローし、クライアントのタイムアウトおよびネットワーク障害に対しては `code: 'TIMEOUT'` または `code: 'NETWORK_ERROR'` を持つプレーンな `Error` をスローします。HTTP RPC では、`code` は HTTP ステータス文字列（`'404'`、`'401'`）またはビジネス上の `details.errorCode` のいずれかになります。
- **バイナリ `WebSocketClient`** およびより低レベルのフルーエント **`HttpRemotePeer` / `HttpConnection`** は、（数値の `ErrorCode` を持つ）`TitanError` インスタンスを再構築し、`NetworkError` / `TimeoutError` をスローします。

HTTP と WebSocket の両方のトランスポートでコードが動作するように、`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)` を使用してください（または `e instanceof TitanError` と併せて `(e as HttpRefusalError).status` を確認してください）。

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

→ 完全なコードリファレンスについては、[エラーハンドリング](./errors.md)および [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx)を参照してください。

## サブパス {#subpaths}

| サブパス | 内容 |
| ------- | ---- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient`、トークンストレージおよびトランスポートヘルパー、`ConnectionManager`（プールされた WebSocket のライフサイクルおよび再接続管理用の `ConnectionManagerState`、`ManagedConnectionState`、`DEFAULT_CONNECTION_MANAGER_CONFIG`）、および `calculateBackoff` を含むすべて |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`HttpRefusalError`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` のみ |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` のみ |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` のみ（初回の `connect()` / `invoke()` 時に設定されたトランスポートのみを動的に読み込みます） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（必要なトランスポートのみをオンデマンドで読み込みます） |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェア |
| `@omnitron-dev/netron-browser/packet` | ワイヤーフォーマットヘルパー（直接使用することはまれです） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層のミラー |
| `@omnitron-dev/netron-browser/utils` | URL 解析、ヘッダーの正規化、`LRUCache`、`calculateBackoff(attempt, baseDelay?, maxDelay?)` |
| `@omnitron-dev/netron-browser/types` | すべての公開型（`BackendAdmission`、`LeaderStatus` を含む） |

`/core`、`/core-tasks`、`/transport`、`/routing` といったサブパスは存在しません。それらの行はパッケージには存在しないレイアウトを説明していたものであり、いずれかに従ったインポートは解決に失敗します。それらが指していたものはルートまたは `/client` 配下にあります。同様に、`AuthenticationClient` も `/auth` サブパスではなくルートにあります。

## パフォーマンス特性 {#performance-characteristics}

| 操作 | コスト |
| ---- | ------ |
| LAN 経由の HTTP RPC | 0.5–2 ms |
| 接続後の WebSocket RPC | 0.1–0.5 ms |
| コールド状態からの WS 再接続 | 100 ms – 1 s（バックオフに依存） |
| キャッシュされた呼び出し（LRU ヒット） | 約 0.01 ms（ネットワーク通信なし） |
| 呼び出しごとのミドルウェアオーバーヘッド | 登録済みミドルウェアあたり約 0.05 ms |
| プロキシアクセス | プロパティ読み取りあたり約 0.01 ms |

バンドルサイズ: ルートインポートで gzip 圧縮時約 20–30 kB です。サブパスインポートを使用すると、使用するトランスポートのみを配信できます（HTTP のみ: 約 12 kB）。

## 使用例 {#examples}

`packages/netron-browser/examples/readable-stream-example.ts` はバイナリ WebSocket の `ReadableStream` の利用方法を示しています。HTTP、認証、およびルーティングのレシピについては、[トランスポート](./transports.md)、[認証](./auth.md)、[マルチバックエンド](./multi-backend.md)、および[ミドルウェア](./middleware.md)を参照してください。

## ベストプラクティス {#best-practices}

- **生の `invoke` ではなくサービスプロキシを使用してください。** 型情報がそのまま伝播し、リファクタリングの安全性が保たれます。
- **バックエンドごとに 1 つのクライアントを使用してください。** レンダリングごとに再作成せず、クライアントは長寿命のシングルトンとして扱ってください。
- **`AuthenticationClient` の接続は 1 回だけ行ってください。** タブ間同期では、`storage` イベントを通じて状態を共有するために単一のインスタンスが必要です。
- **書き込みではなく、べき等な読み取りをキャッシュしてください。** ミューテーションはキャッシュするのではなく、タグによってキャッシュを無効化する必要があります。
- **リトライの前にサーキットブレーカーを配置してください。** `circuitBreaker` を設定した `RetryManager` は、各試行の前にブレーカーを確認するため、ブレーカーがトリップした際にリトライループが停止したバックエンドに過剰な負荷をかけるのを防ぎます。
- **`timeout` を明示的に設定してください。** ブラウザーの fetch のデフォルトは事実上タイムアウトなしであるため、クリーンなクライアント UX のために `TimeoutError` として表面化させてください。
- **再接続回数に上限を設けてください。** `maxReconnectAttempts` により、恒久的な障害発生後にタブが永遠に接続を試み続けるのを防げます。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存すること。** どちらか一方を選択してください。クロスサイトコンテキストには HttpOnly Cookie が適しており、同一サイトアプリには localStorage と `AuthenticationClient` の組み合わせが適しています。
- **呼び出しごとに新しいクライアントを作成すること。** キャッシュが無効になり、WS の再接続が機能せず、接続が無駄に消費されます。
- **`Error` を汎用的にキャッチすること。** 型付けされた `code` が失われます。常に `instanceof TitanError` を確認してください。
- **`HttpClient` の `retry` オプションとフルーエントな `.retry(...)` を重ねて使用すること。** 二重のリトライは障害時の負荷を増幅させるため、どちらか一方のレイヤーを選択してください。
- **`maxReconnectAttempts: Infinity` を指定すること。** サーバーが完全に停止している場合、すべてのタブから開かれた接続が永遠に残り続けます。

## 関連項目 {#see-also}

- [netron-react](./react.md) — このクライアント上に構築された React フック
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — 型付きエラー
- [Prism](../prism/index.md) — このクライアントと組み合わせて使用する UI コンポーネント
