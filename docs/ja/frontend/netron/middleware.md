---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3段階のミドルウェアパイプライン、組み込みミドルウェア、およびカスタムミドルウェアについて説明します。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "3e036e78e9d56e14"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、タイミング計測、エラー変換、CSRF、カスタムフックなど、すべての RPC 呼び出しの前後に実行されます。パイプラインは 3 つのステージで構成され、各ステージ内で優先度順に実行されます。

`@omnitron-dev/netron-browser` のミドルウェアは、**`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスはありません。これらは `HttpClient` または `WebSocketClient` に登録します（`NetronClient` ではありません — [ミドルウェアの登録](#registering-middleware)を参照してください）。

## 3段階パイプライン {#three-stage-pipeline}

```mermaid
flowchart LR
  Inv["client.invoke(...)"] --> Pre[pre-request stage]
  Pre --> Send[transport.send]
  Send -- ok --> Post[post-response stage]
  Send -- throws --> Err[error stage]
  Post --> Out[return value]
  Err --> Out
```

| ステージ | 定数 | 実行タイミング | 主な用途 |
| ----- | -------- | ---- | ------------ |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | トランスポート呼び出し前 | 認証ヘッダーの付与、CSRF トークンの付与、計測開始 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | トランスポート呼び出し成功後 | レスポンスのログ記録・計測、レスポンスヘッダーの読み取り |
| `error` | `MiddlewareStage.ERROR` | トランスポートが例外をスローした後 | トークンのリフレッシュとリトライ（認証）、エラー変換 |

各ステージ内では、`priority` の値が小さいものが先に実行されます（デフォルトは `100`）。エラー発生時には error ステージがエラーミドルウェアを実行します。HTTP トランスポートでは、認証リトライを通知するミドルウェアによってリクエストの再送信が **1 回だけ** トリガーされます（[`createAuthErrorMiddleware`](#createautherrormiddleware) を参照してください）。

> リトライ、キャッシング、およびサーキットブレーカーは、このパッケージではミドルウェア**ではありません** — [ミドルウェアではない機能](#not-middleware)を参照してください。

## ミドルウェアの形式 {#middleware-shape}

ミドルウェアは `(ctx, next) => …` というシンプルな関数です。チェーンの残りの処理を実行するには `await next()` を呼び出します。

```typescript
import type {
  MiddlewareFunction,
  ClientMiddlewareContext,
} from '@omnitron-dev/netron-browser';

// type MiddlewareFunction =
//   (ctx: ClientMiddlewareContext, next: () => Promise<void>)
//     => Promise<void> | void;

const myMiddleware: MiddlewareFunction = async (ctx, next) => {
  // ...before
  await next();
  // ...after
};
```

コンテキスト（`ClientMiddlewareContext`）：

```typescript
interface ClientMiddlewareContext {
  service: string;
  method: string;
  args: any[];

  request?: {
    headers?: Record<string, string>;
    timeout?: number;
    metadata?: Record<string, any>;
    credentials?: RequestCredentials; // cookie/hybrid mode → 'include'
  };

  response?: {
    data?: any;
    headers?: Record<string, string>;
    metadata?: Record<string, any>;
  };

  error?: Error;                       // populated in the error stage

  timing: {
    start: number;
    end?: number;
    middlewareTimes: Map<string, number>;
  };

  metadata: Map<string, any>;          // shared state across middleware
  skipRemaining?: boolean;             // set to short-circuit the chain
  transport: 'http' | 'websocket';
}
```

ミドルウェアごとの設定（`MiddlewareConfig`、 `name` 以外はすべてオプション）：

```typescript
interface MiddlewareConfig {
  name: string;                                       // for metrics/debug
  priority?: number;                                  // default 100; lower runs first
  condition?: (ctx: ClientMiddlewareContext) => boolean;
  onError?: (error: Error, ctx: ClientMiddlewareContext) => void;
  services?: string[] | RegExp;                       // restrict to services
  methods?: string[] | RegExp;                        // restrict to methods
}
```

## ミドルウェアの登録 {#registering-middleware}

`client.use(middleware, config?, stage?)` はミドルウェアを登録し、`this` を返します（メソッドチェーン可能）。`HttpClient` および `WebSocketClient` で利用できます。`stage` のデフォルトは `MiddlewareStage.PRE_REQUEST` です。

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser/client';
import {
  createAuthMiddleware,
  createLoggingMiddleware,
  StorageTokenProvider,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const client = new HttpClient({ url: 'https://api.example.com' });

client
  .use(createAuthMiddleware({
    tokenProvider: new StorageTokenProvider(localStorage, 'token'),
  }))
  .use(createLoggingMiddleware({ logRequestPayload: true }));
```

あるいは、事前にパイプラインを構築して渡すこともできます。`middleware` オプションは**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）であり、**配列ではありません**：

```typescript
import {
  MiddlewarePipeline,
  createLoggingMiddleware,
  createTimingMiddleware,
} from '@omnitron-dev/netron-browser';

const pipeline = new MiddlewarePipeline();
pipeline.use(createLoggingMiddleware());
pipeline.use(createTimingMiddleware());

const client = new HttpClient({
  url: 'https://api.example.com',
  middleware: pipeline,
});
```

**`createClient()` / `NetronClient` には `middleware` オプションがありません。** 高レベルの `createClient()` / `NetronClient` API は `middleware` オプションを公開して**いません**。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接構築して `.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリはパッケージルート（`@omnitron-dev/netron-browser`）からインポートできます。2 つの認証**エラー**ヘルパーのみ `/middleware` サブパスに配置されており、個別に注記しています。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` は必須で、その他はすべてオプションです。T#176 の Cookie モード用に `transport` ストラテジー（bearer / cookie / hybrid）を指定できます。省略された場合、従来の `headerName` / `tokenPrefix` オプションから bearer トランスポートが合成されます。

```typescript
import {
  createAuthMiddleware,
  StorageTokenProvider,
  SimpleTokenProvider,
} from '@omnitron-dev/netron-browser';

client.use(createAuthMiddleware({
  tokenProvider: new StorageTokenProvider(localStorage, 'access_token'),
  // headerName:  'Authorization',  // default
  // tokenPrefix: 'Bearer ',        // default
  skipServices: ['public'],
  skipMethods:  ['auth@1.0.0.signin'],
}));
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `tokenProvider` | — | **必須。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（合成） | `IClientTokenTransport` ストラテジー。cookie / hybrid では `credentials: 'include'` を設定 |
| `headerName` | `'Authorization'` | 従来の bearer 専用オプション。`transport` 指定時は無視されます |
| `tokenPrefix` | `'Bearer '` | 従来の bearer 専用オプション。`transport` 指定時は無視されます |
| `skipServices` | `[]` | スキップするサービス名 |
| `skipMethods` | `[]` | スキップする `service.method` のペア |

トークンプロバイダーのヘルパー：

- `SimpleTokenProvider(token | () => string | null)` — 固定文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら 2 つのヘルパーはパッケージルートからは再エクスポートされません。

認証失敗を処理する **error** ステージのミドルウェアです。401 の場合は `AuthenticationClient` 経由でトークンをリフレッシュしてリトライを通知し（HTTP トランスポートが 1 回再送信します）、403 および 429 はコールバック経由で通知します。`ERROR` ステージに登録して使用します。

```typescript
import { AuthenticationClient } from '@omnitron-dev/netron-browser';
import {
  createAuthErrorMiddleware,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser/middleware';

const authClient = new AuthenticationClient({ autoRefresh: true });

client.use(
  createAuthErrorMiddleware({
    authClient,
    onSessionExpired: () => { window.location.href = '/login'; },
    onAccessDenied:   (details) => showNotification(details),
    onRateLimited:    (retryAfter) => warn(`Retry after ${retryAfter}s`),
    maxRetries: 1,
  }),
  { name: 'auth-error-handler', priority: 10 },
  MiddlewareStage.ERROR,
);
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `authClient` | — | **必須。** リフレッシュに使用する `AuthenticationClient` |
| `onSessionExpired` | — | 401 かつリフレッシュ失敗時に呼び出されます |
| `onAccessDenied` | — | 403 時に `{ service, method, userId?, requiredPermissions?, details? }` とともに呼び出されます |
| `onRateLimited` | — | 429 時に `retryAfter` 秒とともに呼び出されます |
| `maxRetries` | `1` | リフレッシュ＆リトライの最大試行回数 |
| `retryStatusCodes` | `[401]` | リフレッシュ＋リトライをトリガーするステータスコード |
| `emitEvents` | `true` | 認証クライアント上でイベントを発行するかどうか |

ショートハンドも用意されています：

```typescript
import { createSimpleAuthErrorMiddleware } from '@omnitron-dev/netron-browser/middleware';

client.use(
  createSimpleAuthErrorMiddleware(authClient, {
    onSessionExpired: () => { window.location.href = '/login'; },
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

### `createLoggingMiddleware` {#createloggingmiddleware}

リクエスト、レスポンス、およびエラーのログを出力します。`next()` の前後で 3 つのステージすべてをラップします。

```typescript
import {
  createLoggingMiddleware,
  ConsoleLogger,
} from '@omnitron-dev/netron-browser';

client.use(createLoggingMiddleware({
  logger: new ConsoleLogger('[netron]'),
  logRequestPayload:  true,
  logResponsePayload: false,
}));
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `logger` | `new ConsoleLogger()` | 任意の `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` を含めるか（本番環境では避けてください） |
| `logResponsePayload` | `false` | `ctx.response.data` を含めるか |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

`Logger` インターフェース、`ConsoleLogger` クラス、および `LogLevel` 型もエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を使用して呼び出し時間を計測し、コレクターに記録します。また、遅延した呼び出しを検出して通知することもできます。

```typescript
import {
  createTimingMiddleware,
  InMemoryMetricsCollector,
} from '@omnitron-dev/netron-browser';

const collector = new InMemoryMetricsCollector(1000);

client.use(createTimingMiddleware({
  collector,
  slowThreshold: 1000,
  onSlowRequest: (m) => console.warn('slow', m.service, m.method, m.duration),
  onMeasure:     (m) => analytics.record(m),
}));

collector.getAverageDuration('users', 'findById');
collector.getSlowestCalls(10);
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `collector` | — | `MetricsCollector`。`InMemoryMetricsCollector` が提供されています |
| `onMeasure` | — | 呼び出しごとの `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 遅延呼び出しコールバックを発火するミリ秒しきい値 |
| `onSlowRequest` | console.warn | `duration > slowThreshold` のときに呼び出されます |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

`MetricsCollector` / `PerformanceMetrics` 型および `InMemoryMetricsCollector`（パッケージルート）もエクスポートされています。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` もありますが、これはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

スローされたエラーを一貫した `NormalizedError` 形式に正規化し、（オプションで）エラーコードをユーザー向けメッセージにマッピングする **error** ステージのミドルウェアです。

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
} from '@omnitron-dev/netron-browser';

client.use(createErrorTransformMiddleware({
  errorMessages: CommonErrorMessages,
  includeStack:  false,
  onError: (normalized) => Sentry.captureException(normalized),
}));
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 正規化されたエラーを引数に呼び出されます |
| `includeStack` | `true` | `error.stack` を含めるか |
| `includeContext` | `true` | `service` / `method` を含めるか |
| `errorMessages` | `{}` | エラーコード → メッセージのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

`defaultErrorTransformer`、`CommonErrorMessages`、および型ガードである `isRetryableError`、`isClientError`、`isServerError` もエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookie モード認証（T#176）向けの pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーに転記します（Double Submit Cookie パターン）。ブラウザー環境外、または Cookie が設定される前は no-op（何もしない）となります。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `cookieName` | `'omni_csrf'` | 読み取る CSRF Cookie 名 |
| `headerName` | `'X-CSRF-Token'` | トークンを転記するヘッダー名 |
| `skipMethods` | `[]` | サーバー側で免除されている `service.method` のペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併用して登録してください。Bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

任意の `(ctx, next)` 関数が動作します。`next()` の前では `ctx.request.headers` を読み書きし、`next()` の後では `ctx.response` / `ctx.error` を参照します。

```typescript
import type { MiddlewareFunction } from '@omnitron-dev/netron-browser';

const tenantMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (!ctx.request) ctx.request = {};
  if (!ctx.request.headers) ctx.request.headers = {};
  ctx.request.headers['X-Tenant-ID'] = getCurrentTenant();
  await next();
};

client.use(tenantMiddleware, { name: 'tenant', priority: 50 });
```

### 実用的なパターン {#useful-patterns}

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` を格納します）：

```typescript
const cacheReadMiddleware: MiddlewareFunction = async (ctx, next) => {
  const key = `${ctx.service}.${ctx.method}:${JSON.stringify(ctx.args)}`;
  const hit = memoryCache.get(key);
  if (hit !== undefined) {
    ctx.response = { data: hit };
    ctx.skipRemaining = true;     // short-circuits the chain
    return;                        // do not call next()
  }
  await next();
};
```

**Sentry 用のエラータグ付け**（`ERROR` ステージに登録します）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(error);
    });
    throw error;                   // re-throw
  }
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

**設定によって特定のサービス／メソッドに限定する**：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

各ステージ内では、`priority` の値が小さいものが先に実行されます（デフォルトは `100`）。サービス単位およびメソッド単位にスコープ設定されたミドルウェアはグローバルミドルウェアとマージされ、全体が優先度順に再ソートされます。典型的な順序は次のとおりです：

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | トランスポート呼び出し前にトークンを付与するため |
| pre-request | 20 | CSRF | CSRF ヘッダーを付与するため（Cookie モード） |
| pre-request | 30 | Timing (start) | 呼び出し全体を計測するため |
| pre-request | 50 | Tenant / context | その他のリクエスト属性を設定するため |
| post-response | 30 | Logging | 最終的なログを出力するため |
| post-response | 50 | Timing (record) | レイテンシを記録するため |
| error | 10 | Auth error handler | 401 時にリフレッシュ＋リトライを行うため |
| error | 100 | Error transform | スローされたエラーを正規化するため |
| error | 200 | Sentry | エラーを報告してから再スローするため |

## ミドルウェアではない機能 {#not-middleware}

ミドルウェアの**ように見える**一部の機能は、このパッケージ内の別の場所で設定されます。それらのミドルウェアファクトリを探さないでください。

### リトライ — `HttpClient` のオプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェア**ではありません**。これは `HttpClient` の組み込みオプションであり、`retry: true` と `maxRetries` を設定します。バックオフは指数関数的（`2^n × 1000ms`）であり、**HTTP トランスポートのみ**に適用されます。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

すべてのクライアントオプションについては、[ブラウザークライアント](./browser.md)を参照してください。

### サーキットブレーカーとキャッシング — fluent HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーとレスポンスキャッシングは、ミドルウェアパイプラインではなく**高度な fluent HTTP インターフェース**（`HttpRemotePeer` / `FluentInterface`、`@omnitron-dev/netron-http-core` と同じサーフェス）に属しています：

- **キャッシング** — `HttpCacheManager`、`CacheOptions`（および呼び出しごとの `.cache({ ... })` fluent ビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **fluent リトライ** — `attempts` フィールドを持つ `RetryOptions`（例：`.retry({ attempts: 3 })`）。なお、この `attempts` フィールドは *fluent* リトライ用のオプションであり、上記の `HttpClient` の `retry`/`maxRetries` オプションとは無関係です。また、リトライミドルウェアは存在しません。

これらは高度な用途向けにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。ここではなく、fluent インターフェースのドキュメントで解説されています。

## ベストプラクティス {#best-practices}

- **必ず `await next()` を呼び出してください。** 呼び出し待機をしない（Fire-and-forget）実装は実行順序を壊し、レスポンスやエラーが失われます。
- **書き込む前に `ctx.request.headers` を初期化してください。** いずれも `undefined` である可能性があります（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **実際にリカバリーする場合を除き、エラーミドルウェア内でエラーを再スローしてください。** エラーを握りつぶすと障害が隠蔽されてしまいます。
- **ミドルウェアに名前を付けてください。** `config.name` はパイプラインのミドルウェア別メトリクス（`getMetrics()`）に表示されます。
- **本番環境ではペイロードをログに出力しないでください。** `logRequestPayload` はオフのままにするか、機密性の高い呼び出しに対して `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザークライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` オプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラーの型とコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
