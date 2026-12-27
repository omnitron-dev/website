---
sidebar_position: 3
id: "ja/frontend/netron/browser"
slug: "/ja/docs/frontend/netron/browser"
title: "netron-browser（ブラウザ向けクライアント）"
description: "ブラウザに最適化された Netron RPC クライアント — HTTP / WebSocket / マルチバックエンド対応。"
locale: "ja"
canonicalId: "frontend/netron/browser"
canonicalSha256: "af0dd6a4989e9318"
---

# netron-browser {#netron-browser}

`@omnitron-dev/netron-browser` は、Titan サービス向けの**フレームワークに依存しないブラウザ用 RPC クライアント**です。デュアルトランスポート（HTTP + WebSocket）、型安全なサービスプロキシ、ミドルウェアパイプライン（認証 / ロギング / タイミング計測 / エラー変換 / CSRF）、キャッシュ・リトライ・サーキットブレーカー用のオプションの Fluent HTTP インターフェース、タブ間同期を備えた `AuthenticationClient`、および複数の Netron サーバーと通信する際のマルチバックエンドプールを備えています。

> **あらゆるフロントエンドで動作します。** Vanilla JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers、Electron レンダラーなど、ES モジュールを `import` できる環境であればどこでも利用でき、React に縛られません。React 固有のフック / プロバイダー / キャッシュ統合については、このパッケージの上位に構築された**オプション**のレイヤーである [netron-react](./react.md) を参照してください。
>
> **サーバー側**は Titan 内の `@omnitron-dev/titan/netron` にあります（4 種類のトランスポートすべてをサポート）。このクライアントをそのサーバーと組み合わせて使用してください。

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

> キャッシュ、高度なリトライ、サーキットブレーカーは呼び出しパイプラインには**含まれません**。これらは、`peer.queryFluentInterface(...)` 経由でアクセスするオプションの [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) に配置されています。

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

`createClient` はデフォルトで HTTP を選択します。バイナリの Netron リスナーを使用する場合は `'websocket'` を選択してください。いずれの場合も絶対 URL のベース URL を指定してください。

```typescript
const client = createClient({
  url: new URL('/api', window.location.origin).href,
  transport: 'http',
  http: { retry: true, maxRetries: 3 },
});

await client.connect();
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

直接の HTTP クライアントは、クライアントでリトライが有効になっており、かつその呼び出しで `idempotent: true` が宣言されている場合にのみ、ネットワーク障害をリトライします。キャンセルおよびデッドライン超過によって呼び出しは終了します。WebSocket の再接続は新しい接続を開き、閉じられたソケット上で保留中だった呼び出しは拒否（reject）されます。

```typescript
const state = client.getState();
const { requestsSent, responsesReceived, errors, avgLatency } = client.getMetrics();
```

ワイヤーフォーマット、ハンドシェイク、再接続イベント、およびリトライポリシーについては [トランスポート](./transports.md) を参照してください。読み取り単位のキャッシュと重複排除については、[Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) を参照してください。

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

プロキシは、任意のプロパティアクセスを指定されたサービスへの RPC 呼び出しへと解決する `Proxy` です。コード生成は不要であり、共有された `.d.ts` があれば十分です。

### サービス記述子 {#service-descriptor}

```typescript
const desc = await client.getServiceDescriptor('users');
// desc.methods, desc.subscriptions, desc.types, ...
```

実行時にサービスを検査する汎用的な UI を構築する際に有用です。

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

各ミドルウェアには `priority` があり、同じステージ内では値が小さいものから先に実行されます。

### 組み込みミドルウェア {#built-in-middleware}

すべての組み込みミドルウェアは**ファクトリ関数**（`create*`）です。

| ミドルウェア | ステージ | 目的 |
| ---------- | ----- | ------- |
| `createAuthMiddleware` | pre | トークンプロバイダーから `Authorization: Bearer ...` を付与 |
| `createLoggingMiddleware` | pre + post + error | 構造化されたリクエスト／レスポンスのロギング |
| `createTimingMiddleware` | pre + post | 呼び出しごとの処理時間メトリクス |
| `createErrorTransformMiddleware` | error | トランスポートエラーを一貫した形式に正規化 |
| `createCsrfMiddleware` | pre | CSRF ダブルサブミットヘッダーを付与（Cookie モード） |

> リトライ、キャッシュ、サーキットブレーカー用のミドルウェアは**存在しません**。リトライは `HttpClient` のオプションであり、キャッシュとサーキットブレーカーは [Fluent HTTP インターフェース](#fluent-http-interface--caching-retry-circuit-breaking) にあります。[ミドルウェア → ミドルウェアではない機能](./middleware.md#not-middleware) を参照してください。

```typescript
import {
  createAuthMiddleware,
  createLoggingMiddleware,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({ tokenProvider: { getToken: () => localStorage.getItem('token') } }));
client.use(createLoggingMiddleware({ logRequestPayload: false }));
```

### カスタムミドルウェア {#custom-middleware}

ミドルウェアはプレーンな `(ctx, next) => Promise<void>` 関数であり、`client.use(fn, config?, stage?)` で登録します。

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

コンテキストの完全な構造、ステージ、および登録ルールについては [ミドルウェア](./middleware.md) を参照してください。

## Fluent HTTP インターフェース — キャッシュ、リトライ、サーキットブレーカー {#fluent-http-interface--caching-retry-circuit-breaking}

HTTP トランスポートの呼び出しでは、ミドルウェアパイプラインに触れることなく、呼び出し単位のキャッシュ、リトライ、重複排除、タイムアウトなどを追加する **Fluent インターフェース**をオプトインで利用できます。これには HTTP ピアの `queryFluentInterface<T>(...)` を通じてアクセスします（HTTP トランスポート専用であり、WebSocket では利用できません）。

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

チェーン可能な各メソッド（`.cache()`、`.retry()`、`.timeout()`、`.priority()`、`.dedupe()`、`.transform()`、`.fallback()` など）は設定可能なプロキシを返します。実行するには `.api` を通じてメソッドにアクセスする（またはプロキシ上で直接呼び出す）必要があります。設定はその 1 回の呼び出しにのみ適用されます。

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

共有の `HttpCacheManager` をピアにアタッチすることで、そのピアが生成するすべての Fluent インターフェースが同じキャッシュと統計情報を共有し、さらに**タグ**による無効化が可能になります（配列形式の `invalidate()` はキーではなくタグに一致します）。

```typescript
import { HttpCacheManager } from '@omnitron-dev/netron-browser';

const cache = new HttpCacheManager({ maxEntries: 1_000 });
peer.setCacheManager(cache);

// …after a tagged .cache({ tags: ['user:u_42'] }) call:
cache.invalidate(['user:u_42']);     // invalidate everything tagged user:u_42
```

> **注意:** `createClient` の `http.caching` / `http.cacheTTL` オプションは現在機能していません（基本の `HttpClient` はキャッシュを行いません）。レスポンスキャッシュには Fluent インターフェース（または netron-react のクエリキャッシュ — [キャッシュ](./caching.md) を参照）を使用してください。

`LRUCache`（`@omnitron-dev/netron-browser/utils` からインポート）は汎用の容量制限付きキャッシュユーティリティであり、リクエストキャッシュミドルウェアではありません。

### リトライとサーキットブレーカー {#retry--circuit-breaking}

Fluent の `.retry(...)` は `RetryOptions` を受け取ります。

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

サーキットブレーカーは `CircuitBreakerOptions` を用いて `RetryManager` 上で設定し、ピアにアタッチします。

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

ブレーカーが開いている（open）間、クールダウン期間が経過するまで呼び出しは `TitanError`（`code: ErrorCode.SERVICE_UNAVAILABLE`、メッセージ `"Circuit breaker is open"`）で即座に失敗（fail fast）します。クールダウン経過後に 1 回プローブが実行され、成功するとブレーカーが閉じます（close）。`CircuitOpenError` クラスは存在しないため、`e.code === ErrorCode.SERVICE_UNAVAILABLE` を確認してください。

## 認証 {#authentication}

実際のクラスは **`AuthenticationClient`**（`@omnitron-dev/netron-browser` からインポート）であり、`AuthManager` は存在しません。インスタンスを構築してトランスポートクライアントにアタッチし、`setAuth()` / `clearAuth()` / `logout()` で操作します。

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

- **トークンストレージ** — `LocalTokenStorage` / `SessionTokenStorage` / `MemoryTokenStorage`（デフォルト） / `NoopTokenStorage`（Cookie モード）。
- **自動リフレッシュ** — `refreshConfig` を介して有効期限前にリフレッシュをスケジュールします。`refreshToken()` は並行する呼び出しを 1 つに統合（coalesce）します。
- **タブ間同期** — あるタブでのサインイン／サインアウトが、開いているすべてのタブに伝播します（`storage` イベント経由）。
- **非アクティブタイムアウト** — N ミリ秒間操作がない場合に自動で `clearAuth()` を実行します（`inactivityConfig`）。
- **イベント** — `auth.on('authenticated' | 'token-refreshed' | 'unauthenticated' | 'error' | 'inactivity', cb)`。

現在のトークンは `auth.getToken()`（同期的、`string | undefined`）で読み取り、認証状態は `auth.isAuthenticated()` で確認します。ストレージバックエンド、トークントランスポート、Cookie モードなどの完全なリファレンスについては [認証](./auth.md) を参照してください。

## マルチバックエンドクライアント {#multi-backend-client}

アプリケーションが複数の Netron サーバー（たとえば認証用、メディア用、アナリティクス用など）と通信する場合、それぞれを `BackendClient` でラップしてプールにまとめます。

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

文字列パターンは glob ではなくプレフィックス一致として照合されます。それ以上の柔軟な一致には `RegExp` を使用してください。どのルールにも一致しない呼び出しは、例外をスローする代わりに `defaultBackend` に送られます。

### ヘルスチェック {#health-checks}

`enableHealthChecks`（デフォルトはオフ）と `healthCheckInterval`（30 秒）を設定すると、プールはバックエンドへのポーリングを行います。異常なバックエンドから自動的に別へ再ルーティングされることはありません（フェイルオーバーマップや `onUnhealthy` ポリシーは存在せず、ダウンしているバックエンドへの呼び出しは通常の呼び出しと同様に失敗します）。

ルーティング、バックエンドごとの認証、および React プロバイダーについては → [マルチバックエンド](./multi-backend.md) を参照してください。

## エラー {#errors}

サーバー側の `TitanError` サブクラスはクライアント側でも同じクラスとして到着します。ワイヤーフォーマットはコンストラクタ名と `code` を保持します。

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

完全なコードリファレンスについては → [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) を参照してください。

## サブパス {#subpaths}

| サブパス | 内容 |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | `AuthenticationClient` やトークンストレージ + トランスポートヘルパーを含むすべての機能 |
| `@omnitron-dev/netron-browser/client` | `NetronClient`、`HttpClient`、`WebSocketClient`、`BackendPool` |
| `@omnitron-dev/netron-browser/client/http` | `HttpClient` のみ |
| `@omnitron-dev/netron-browser/client/websocket` | `WebSocketClient` のみ |
| `@omnitron-dev/netron-browser/middleware` | すべての組み込みミドルウェア |
| `@omnitron-dev/netron-browser/packet` | ワイヤーフォーマットヘルパー（直接使用することは稀です） |
| `@omnitron-dev/netron-browser/errors` | `TitanError` 階層のミラー |
| `@omnitron-dev/netron-browser/utils` | URL パース、ヘッダー正規化、`LRUCache` |
| `@omnitron-dev/netron-browser/types` | すべての公開型 |

`/core`、`/core-tasks`、`/transport`、`/routing` といったサブパスは存在しません。そのような記述はパッケージにないレイアウトを想定したものであり、それらに従ったインポートは解決に失敗します。それらが指していた機能はルートまたは `/client` 配下にあります。同様に `AuthenticationClient` も `/auth` サブパスではなくルートにあります。

## パフォーマンス特性 {#performance-characteristics}

| 操作 | コスト |
| --------- | ---- |
| LAN 経由の HTTP RPC | 0.5–2 ms |
| 接続後の WebSocket RPC | 0.1–0.5 ms |
| コールド状態からの WS 再接続 | 100 ms – 1 s（バックオフに依存） |
| キャッシュされた呼び出し（LRU ヒット） | ~0.01 ms（ネットワーク通信なし） |
| 呼び出しあたりのミドルウェアオーバーヘッド | 登録ミドルウェア 1 つあたり ~0.05 ms |
| プロキシアクセス | プロパティ読み取り 1 回あたり ~0.01 ms |

バンドルサイズ：ルートインポートで gzip 圧縮後 約 20–30 kB。サブパスインポートを使用すれば、利用するトランスポートのみをバンドルできます（HTTP のみ：約 12 kB）。

## サンプル {#examples}

このパッケージには `packages/netron-browser/examples/` に実行可能なサンプルが同梱されており、以下をカバーしています。

- 基本的な HTTP の使用方法
- WebSocket サブスクリプション
- 認証フロー
- マルチバックエンドルーティング
- カスタムミドルウェア

## ベストプラクティス {#best-practices}

- **生の `invoke` ではなくサービスプロキシを使用する。** 型情報がそのまま伝播し、リファクタリングの安全性が保たれます。
- **バックエンドごとに 1 つのクライアントにする。** レンダリングのたびに再生成せず、長寿命のシングルトンとして扱ってください。
- **`AuthenticationClient` の接続は一度だけ行う。** タブ間同期では、`storage` イベントを通じて状態を共有するために単一のインスタンスが必要です。
- **書き込みではなく、べき等な読み取りをキャッシュする。** ミューテーションはキャッシュするのではなく、タグでキャッシュを無効化すべきです。
- **リトライの前にサーキットブレーカーを配置する。** `circuitBreaker` を設定した `RetryManager` は各試行の前にブレーカーを確認するため、トリップしたブレーカーがダウンしているバックエンドへのリトライループによる過剰負荷を防ぎます。
- **`timeout` を明示的に設定する。** ブラウザの fetch のデフォルトは実質的にタイムアウトなしであるため、クライアント UX を整えるために `TimeoutError` として表面化させてください。
- **再接続回数に上限を設ける。** `maxReconnectAttempts` により、恒久的な障害後にタブが永遠に接続を試み続けるのを防ぎます。

## アンチパターン {#anti-patterns}

- **Cookie と localStorage の両方にトークンを保存する。** どちらか 1 つを選択してください。クロスサイト環境では HttpOnly Cookie の方が適しており、同一サイトアプリでは localStorage + `AuthenticationClient` の方が適しています。
- **呼び出しごとに新しいクライアントを生成する。** キャッシュが無効になり、WS の再接続が機能しなくなり、接続が無駄に消費されます。
- **`Error` を汎用的にキャッチする。** 型付きの `code` が失われます。常に `instanceof TitanError` で確認してください。
- **`HttpClient` の `retry` オプションと Fluent の `.retry(...)` を重ねて使用する。** 二重のリトライにより障害時の負荷が増幅します。どちらか一方のレイヤーを選択してください。
- **`maxReconnectAttempts: Infinity` にする。** サーバーが完全にダウンした際、すべてのタブから接続が開かれ続けることになります。

## 関連項目 {#see-also}

- [netron-react](./react.md) — このクライアント上に構築された React フック
- [Titan / Netron](../../titan/netron.md) — サーバー側
- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — 型付きエラー
- [Prism](../prism/index.md) — このクライアントと連携する UI コンポーネント
