---
sidebar_position: 3
id: "ja/frontend/netron/browser"
slug: "/ja/docs/frontend/netron/browser"
title: "netron-browser クライアント"
description: "HTTP / WebSocket / マルチバックエンドに対応した、ブラウザ最適化版 Netron RPC クライアント。"
locale: "ja"
canonicalId: "frontend/netron/browser"
canonicalSha256: "dd62e7df2871113a"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` は、Titan サービス向けの**フレームワークに依存しないブラウザ用 RPC クライアント**です。デュアルトランスポート（HTTP + WebSocket）、型安全なサービスプロキシ、ミドルウェアパイプライン（認証 / ロギング / タイミング計測 / エラー変換 / CSRF）、キャッシュ / リトライ / サーキットブレーキング用のオプションの Fluent HTTP インターフェース、タブ間同期を備えた `AuthenticationClient`、および複数の Netron サーバーと通信する際のマルチバックエンドプールを提供します。

> **あらゆるフロントエンドで動作します。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron レンダラーなど、ES モジュールを `import` できる場所であればどこでも動作します。React には依存していません。React 固有のフック / プロバイダー / キャッシュ連携については、このパッケージの上位に位置する**オプション**レイヤーである [netron-react](./react.md) をご覧ください。
>
> **サーバー側**は Titan 内の `@omnitron-dev/titan/netron`（4 つのトランスポートすべてを搭載）に実装されています。このクライアントはそのサーバーと組み合わせて使用してください。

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

> キャッシュ、より高度なリトライ、およびサーキットブレーキングは呼び出しパイプラインには**含まれません**。これらは `peer.queryFluentInterface(...)` を通じてアクセスするオプションの [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) に実装されています。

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

`createClient` はデフォルトで HTTP を選択します。バイナリの Netron リスナーを使用する場合は `'websocket'` を選択してください。いずれの場合も絶対ベース URL を指定します。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

ダイレクト HTTP クライアントがネットワーク障害をリトライするのは、クライアントでリトライが有効になっており、かつその呼び出しで `idempotent: true` が宣言されている場合のみです。キャンセルまたはデッドライン期限切れが発生すると呼び出しは終了します。サーバーが HTTP `429` または `503` を返した場合、`HttpClient` は数値または RFC-UTC 日付形式の `Retry-After` ヘッダーを解析し、スローされる `RefusalError` に `retryAfterMs?: number` を付与します。`HttpClient` と `WebSocketClient` のどちらも、`PRE_REQUEST` の前に現在の `AuthenticationClient` セッションリビジョンを取得し、送信前にセッションが変更された場合は `DOMException('Session changed', 'AbortError')` で中断します。WebSocket の再接続時は新しい接続が開かれ、閉じられたソケット上で保留中のままだった呼び出しは拒否されます。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

ワイヤフォーマット、ハンドシェイク、再接続イベント、およびリトライポリシーについては [トランスポート](./transports.md) をご覧ください。呼び出しごとのキャッシュと重複排除については [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) をご覧ください。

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

サーバーとクライアント間で文字列のサービス名やジェネリクスを重複して記述するのを避けるには、`@omnitron-dev/netron-protocol` の共有 `ServiceDescriptor.of<T>(name, version?)` を `client.service(desc)` または `client.invoke(desc, method, args)` に直接渡します。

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

### サービスディスクリプタ {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

実行時にサービスを検査する汎用 UI を構築する際に便利です。

## ミドルウェアパイプライン {#middleware-pipeline}

ミドルウェアはすべての呼び出しの前後で実行されます。ステージは次の 3 つです。

```mermaid
flowchart LR
  In[Invoke] --> Pre[pre-request stage]
  Pre --> Send[send to transport]
  Send --> Post[post-response stage]
  Post --> Out[Return value]
  Send -. throws .-> Err[error stage]
  Err --> Out
```

各ミドルウェアは `priority` を持ち、同じステージ内では値が小さいほど先に実行されます。

### 組み込みミドルウェア {#built-in-middleware}

すべての組み込みミドルウェアは**ファクトリ関数**（`create*`）です。

| ミドルウェア | ステージ | 用途 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | トークンプロバイダーから取得した `Authorization: Bearer ...` を付与します |
| `createLoggingMiddleware` | pre + post + error | 構造化されたリクエスト / レスポンスのロギングを行います |
| `createTimingMiddleware` | pre + post | 呼び出しごとの所要時間メトリクスを計測します |
| `createErrorTransformMiddleware` | error | トランスポートエラーを一貫した形式に正規化します |
| `createCsrfMiddleware` | pre | CSRF ダブルサブミットヘッダー（Cookie モード）を付与します |

> リトライ、キャッシュ、またはサーキットブレーカー用のミドルウェアは**ありません**。リトライは `HttpClient` のオプションであり、キャッシュとサーキットブレーキングは [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) に実装されています。[ミドルウェア → ミドルウェアではない機能](./middleware.md#not-middleware) をご覧ください。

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

ミドルウェアはプレーンな `(ctx, next) => Promise<void>` 関数であり、`http.use(fn, config?, stage?)`（または `ws.use(...)`）で登録します。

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

コンテキストの完全な構造、ステージ、および登録ルールについては [ミドルウェア](./middleware.md) をご覧ください。

## Fluent HTTP インターフェース — キャッシュ、リトライ、サーキットブレーキング {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP トランスポートの呼び出しでは、ミドルウェアパイプラインに触れることなく、呼び出しごとのキャッシュ、リトライ、重複排除、タイムアウトなどを追加する **Fluent インターフェース**をオプトインで利用できます。HTTP ピアの `queryFluentInterface<T>(...)` を通じてアクセスします（HTTP トランスポート専用であり、WebSocket では利用できません）。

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

チェーン可能な各メソッド（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` など）は設定可能なプロキシを返します。実行するには `.api` を通じてメソッドにアクセスする（またはプロキシ上で直接呼び出す）だけです。設定はその 1 回の呼び出しにのみ適用されます。

> Fluent プリミティブ（`FluentInterface`、`HttpCacheManager`、`RetryManager`、`QueryBuilder`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）はパッケージルートから再エクスポートされており、`@omnitron-dev/netron-http-core` と共有されています。

### キャッシュ {#caching}

キャッシュはミドルウェアではなく、Fluent インターフェースの `HttpCacheManager` によって提供されます。呼び出しごとに `.cache(...)` で設定します。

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

共有の `HttpCacheManager` をピアにアタッチすると、そのピアが作成するすべての Fluent インターフェースで同じキャッシュと統計情報を共有できるようになり、さらに**タグ**による無効化も行えます（配列形式の `invalidate()` はキーではなくタグに一致します）。

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意:** `createClient` の `http.caching` / `http.cacheTTL` オプションは現在無効化されており、基本的な `HttpClient` はキャッシュを行いません。レスポンスキャッシュには Fluent インターフェース（または netron-react のクエリキャッシュ — [キャッシュ](./caching.md) を参照）を使用してください。

`LRUCache`（`@omnitron-dev/netron-browser/utils`）は汎用の有界キャッシュユーティリティであり、リクエストキャッシュ用のミドルウェアではありません。

### リトライとサーキットブレーキング {#retry--circuit-breaking}

Fluent の `.retry(...)` は `RetryOptions` を受け取ります（デフォルトの `shouldRetry` では、HTTP `429` に加えて `408`、`5xx`、リセット、およびタイムアウトに対しても `idempotent: true` が必要です。`idempotent: true` なしでリトライされるのは `ECONNREFUSED`/`ENOTFOUND` のような接続前エラーのみであり、`TitanError.responseStatus` はデコードされたコードよりも優先されます）。`RetryManager` はサーバーの `retryAfterMs` / `details.retryAfter` ウィンドウを尊重し（必要な待機時間が `maxDelay` または `2_147_483_647` ms を超える場合は即座に失敗します）、サーキットブレーキングには単一の half-open プローブを備えたローリングタイムスタンプウィンドウを使用し、さらにオブザーバーの例外を分離してリスナーエラーによって確定済みの呼び出しが再実行されないようにします。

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

サーキットブレーキングは `CircuitBreakerOptions` を通じて `RetryManager` 上で設定し、ピアにアタッチします。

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

ブレーカーが open 状態のときは、クールダウンが経過するまで呼び出しは `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`、メッセージ `"Circuit breaker is open"`）で即座に失敗します（fail fast）。クールダウン後は 1 つのプローブが実行され、成功するとブレーカーが close されます。`CircuitOpenError` クラスは存在しないため、`e.code === ErrorCode.SERVICE_UNAVAILABLE` を確認してください。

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

`AuthenticationClient` の主な機能は以下のとおりです。

- **トークンストレージ** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（デフォルト） / `NoopTokenStorage`（Cookie モード）。
- **自動リフレッシュとセッション分離** — `refreshConfig` により有効期限前にリフレッシュをスケジュールします。`refreshToken()` はリフレッシュトークンごとに呼び出しを統合し、セッションが変更された場合（`getSessionRevision()`）は古くなったリフレッシュを中断します。
- **スコープ監視** — `watchAuthScope(auth, onChange)` は、実効 ID や権限が変更された際にキャッシュ所有者に通知し、同一スコープ内の通常のリフレッシュは無視します。
- **タブ間同期** — あるタブでのサインイン / サインアウトが、開いているすべてのタブに伝播します（`storage` イベント経由）。
- **非アクティブタイムアウト** — 指定した N ms の間アクティビティがない場合に自動で `clearAuth()` を実行します（`inactivityConfig`）。
- **イベント** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

現在のトークンを読み取るには `auth.getToken()`（同期、`string | undefined`）を使用し、状態を確認するには `auth.isAuthenticated()` を使用します。ストレージバックエンド、トークントランスポート、Cookie モードなどの完全なリファレンスについては [認証](./auth.md) をご覧ください。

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

文字列パターンは glob ではなくプレフィックスで一致し、それ以外の複雑な一致には `RegExp` を使用します。どのルールにも一致しない呼び出しは、エラーをスローする代わりに `defaultBackend` へ送られます。また、`MultiBackendClient` と `BackendPool` は `getQueryScopeRevision()` と `onQueryScopeChange(listener)` を公開しており、設定された `AuthenticationClient` インスタンスを `watchAuthScope` で自動監視し、バックエンドが更新または削除された際にリビジョンをインクリメントします。

### ヘルスチェック {#health-checks}

`enableHealthChecks`（デフォルトはオフ）および `healthCheckInterval`（30 秒）を指定すると、プールが各バックエンドをポーリングします。異常なバックエンドから自動でルーティングを切り替える仕組みはありません（フェイルオーバーマップや `onUnhealthy` ポリシーは存在しません）。停止しているバックエンドへの呼び出しは、通常の呼び出しと同様に失敗します。

ルーティング、バックエンドごとの認証、および React プロバイダーについては [マルチバックエンド](./multi-backend.md) をご覧ください。

## エラー {#errors}

サーバー側の `TitanError` サブクラスは、クライアント上でも同じクラスとして到着します。ワイヤフォーマットによりコンストラクタ名と `code` が保持されます。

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

完全なエラーコードリファレンスについては [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) をご覧ください。

## サブパス {#subpaths}

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient` やトークンストレージ + トランスポートヘルパーを含むすべての機能 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` 単体 |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` 単体 |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` 単体（初回の `connect()`/`invoke()` 時に、設定されたトランスポートのみを動的に読み込みます） |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient`、`createMultiBackendClient`、`MultiBackendClientEvent`（必要なトランスポートのみをオンデマンドで読み込みます） |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェア |
| `@omnitron-dev/netron-browser/packet` | ワイヤフォーマットヘルパー（直接使用することは稀です） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層のミラー |
| `@omnitron-dev/netron-browser/utils` | URL 解析、ヘッダー正規化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | すべてのパブリック型 |

`/core`、`/core-tasks`、`/transport`、または `/routing` というサブパスは存在しません。そのような行はこのパッケージに存在しないレイアウトを示したものであり、いずれかのパスでインポートしようとしても解決に失敗します。それらで参照されていた機能はルートまたは `/client` 配下にあります。同様に、`AuthenticationClient` も `/auth` サブパスではなくルートに配置されています。

## パフォーマンス特性 {#performance-characteristics}

| 操作 | コスト |
| ---- | ------ |
| LAN 経由の HTTP RPC | 0.5–2 ms |
| 接続後の WebSocket RPC | 0.1–0.5 ms |
| コールド状態からの WS 再接続 | 100 ms – 1 s（バックオフに依存） |
| キャッシュされた呼び出し（LRU ヒット） | ~0.01 ms（ネットワーク通信なし） |
| 呼び出しあたりのミドルウェアオーバーヘッド | 登録済みミドルウェアあたり ~0.05 ms |
| プロキシアクセス | プロパティ読み取りあたり ~0.01 ms |

バンドルサイズ: ルートインポートは gzip 圧縮後で約 20–30 kB です。サブパスインポートを使用すると、利用するトランスポートのみを含められます（HTTP のみの場合: 約 12 kB）。

## サンプル {#examples}

このパッケージには、`packages/netron-browser/examples/` 配下に実行可能なサンプルが含まれており、以下の内容を網羅しています。

- 基本的な HTTP の使用例
- WebSocket サブスクリプション
- 認証フロー
- マルチバックエンドルーティング
- カスタムミドルウェア

## ベストプラクティス {#best-practices}

- **生の `invoke` ではなくサービスプロキシを使用してください。** 型情報がそのまま伝播し、リファクタリングも安全に行えます。
- **バックエンドごとにクライアントを 1 つだけ作成してください。** レンダリングごとに再生成せず、クライアントは長寿命のシングルトンとして扱ってください。
- **`AuthenticationClient` の接続は 1 回だけ行ってください。** タブ間同期では、`storage` イベントを通じて状態を共有するために単一のインスタンスが必要です。
- **書き込みではなく、べき等な読み取りをキャッシュしてください。** ミューテーションではキャッシュするのではなく、タグによってキャッシュを無効化する必要があります。
- **リトライの前にサーキットブレーカーを配置してください。** `circuitBreaker` を設定した `RetryManager` は各試行の前にブレーカーの状態を確認するため、ブレーカーが作動している場合はリトライループが停止中のバックエンドに負荷をかけ続けるのを防ぎます。
- **`timeout` を明示的に設定してください。** ブラウザの `fetch` のデフォルトは実質的にタイムアウトなしであるため、洗練されたクライアント UX のために `TimeoutError` として表面化させてください。
- **再接続回数に上限を設けてください。** `maxReconnectAttempts` を設定することで、恒久的な障害発生後にタブが永遠に接続を試み続けるのを防げます。

## アンチパターン {#anti-patterns}

- **トークンを Cookie と localStorage の両方に保存すること。** どちらか一方を選択してください。クロスサイトコンテキストでは HttpOnly Cookie の方が適しており、同一サイトアプリでは localStorage と `AuthenticationClient` の組み合わせが適しています。
- **呼び出しごとに新しいクライアントを作成すること。** キャッシュが機能しなくなり、WS の再接続が壊れ、接続が無駄に消費されます。
- **`Error` を汎用的にキャッチすること。** 型付きの `code` が失われるため、必ず `instanceof TitanError` をチェックしてください。
- **`HttpClient` の `retry` オプションと流暢な `.retry(...)` を重ねること。** 二重のリトライは障害時の負荷を増幅させるため、どちらか一方のレイヤーを選択してください。
- **`maxReconnectAttempts: Infinity` を設定すること。** 完全に停止したサーバーに対して、すべてのタブから永遠に接続が開かれ続けることになります。

## 関連項目 {#see-also}

- [netron-react](./react.md) — このクライアント上に構築された React フック
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — 型付きエラー
- [Prism](../prism/index.md) — このクライアントと組み合わせて使用する UI コンポーネント
