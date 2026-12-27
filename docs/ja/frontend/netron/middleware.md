---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3段階のミドルウェアパイプライン、組み込みミドルウェア、カスタムミドルウェア。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "18ff2a1c752fa0cf"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、計測、エラー変換、CSRF 対策、カスタムフックなど、すべての RPC 呼び出しの前後で実行されます。パイプラインは3つのステージで構成され、各ステージ内で優先度順に実行されます。

`@omnitron-dev/netron-browser` のミドルウェアは **`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスは存在しません。ミドルウェアは `HttpClient` または `WebSocketClient` に登録します（`NetronClient` には登録できません — [ミドルウェアの登録](#registering-middleware)を参照してください）。

## 3段階のパイプライン {#three-stage-pipeline}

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
| `post-response` | `MiddlewareStage.POST_RESPONSE` | トランスポート呼び出し成功後 | レスポンスのログ出力・計測、レスポンスヘッダーの読み取り |
| `error` | `MiddlewareStage.ERROR` | トランスポートが例外をスローした後 | トークンのリフレッシュと再試行（認証）、エラー変換 |

同一ステージ内では、`priority` の値が小さいものほど先に実行されます（デフォルトは `100`）。error ステージでは登録されたエラーミドルウェアが実行され、HTTP トランスポートにおいては、認証リトライを通知するミドルウェアによってリクエストが **1回だけ** 再送信されます（[`createAuthErrorMiddleware`](#createautherrormiddleware) を参照してください）。

> リトライ、キャッシュ、およびサーキットブレーカーは、このパッケージではミドルウェア**ではありません** — [ミドルウェアに含まれない機能](#not-middleware)を参照してください。

## ミドルウェアの形式 {#middleware-shape}

ミドルウェアは `(ctx, next) => …` というシンプルな関数です。残りのチェーンを実行するには `await next()` を呼び出します。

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

コンテキスト（`ClientMiddlewareContext`）の構造は次のとおりです。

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

ミドルウェアごとの設定（`MiddlewareConfig`、すべて省略可能ですが `name` のみ必須）は次のとおりです。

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

`client.use(middleware, config?, stage?)` はミドルウェアを登録し、`this` を返します（メソッドチェーン可能です）。`HttpClient` および `WebSocketClient` で利用でき、`stage` のデフォルトは `MiddlewareStage.PRE_REQUEST` です。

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

あるいは、あらかじめパイプラインを構築して渡すこともできます。`middleware` オプションに指定するのは**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）であり、**配列ではありません**。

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

**`createClient()` / `NetronClient` には `middleware` オプションがありません。** 高レベル API である `createClient()` / `NetronClient` は `middleware` オプションを公開**していません**。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接インスタンス化し、`.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリ関数はパッケージルート（`@omnitron-dev/netron-browser`）からインポートできます。2つの認証**エラー**用ヘルパーのみ `/middleware` サブパスに配置されているため、該当箇所で個別に注記しています。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` は必須で、それ以外はすべて任意です。T#176 の Cookie モード向けに `transport` ストラテジー（bearer / cookie / hybrid）を指定できます。省略した場合は、従来の `headerName` / `tokenPrefix` オプションから bearer トランスポートが合成されます。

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
| `transport` | bearer（自動合成） | `IClientTokenTransport` ストラテジー。cookie/hybrid では `credentials: 'include'` が設定されます |
| `headerName` | `'Authorization'` | 従来の bearer 専用オプション。`transport` が指定された場合は無視されます |
| `tokenPrefix` | `'Bearer '` | 従来の bearer 専用オプション。`transport` が指定された場合は無視されます |
| `skipServices` | `[]` | スキップするサービス名の一覧 |
| `skipMethods` | `[]` | スキップする `service.method` ペアの一覧 |

トークンプロバイダー用ヘルパー:

- `SimpleTokenProvider(token | () => string | null)` — 固定の文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら2つのヘルパーはパッケージルートからは再エクスポートされていません。

認証失敗を処理する **error** ステージ用ミドルウェアです。401 発生時には `AuthenticationClient` を介してトークンをリフレッシュし、リトライを通知します（HTTP トランスポートは1回だけ再送信します）。403 と 429 はコールバック経由で通知されます。`ERROR` ステージに登録して使用します。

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
| `onSessionExpired` | — | 401 でリフレッシュに失敗した際に呼び出されます |
| `onAccessDenied` | — | 403 発生時に `{ service, method, userId?, requiredPermissions?, details? }` を引数として呼び出されます |
| `onRateLimited` | — | 429 発生時に `retryAfter`（秒）を引数として呼び出されます |
| `maxRetries` | `1` | リフレッシュとリトライの最大試行回数 |
| `retryStatusCodes` | `[401]` | リフレッシュ＋リトライのトリガーとなるステータスコード |
| `emitEvents` | `true` | 認証クライアント上でイベントを発行します |

短縮形も用意されています:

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

`/middleware` サブパスからは、分類ヘルパーである `errorStatus(error)`、`isAuthError(error)`、`isRateLimitError(error)`（`errorStatus` と `isAuthError` は `@omnitron-dev/prism/netron` からも再エクスポートされています）に加え、`emitEvents: true` のときに発行されるイベント名定数 `AuthErrorEvents` もエクスポートされています。

### `createLoggingMiddleware` {#createloggingmiddleware}

リクエスト、レスポンス、およびエラーをログに出力します。`next()` の前後で3つのステージすべてをラップします。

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
| `logRequestPayload` | `false` | `ctx.args` を含めます — 本番環境では避けてください |
| `logResponsePayload` | `false` | `ctx.response.data` を含めます |
| `skipServices` / `skipMethods` | `[]` | スキップ対象のリスト |

このほか、`Logger` インターフェース、`ConsoleLogger` クラス、および `LogLevel` 型もエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を使用して呼び出し時間を計測し、コレクターに記録します。また、低速な呼び出しを検出して通知することもできます。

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
| `onMeasure` | — | 呼び出しごとに実行される `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 低速呼び出しコールバックのしきい値（ミリ秒） |
| `onSlowRequest` | console.warn | `duration > slowThreshold` の場合に呼び出されます |
| `skipServices` / `skipMethods` | `[]` | スキップ対象のリスト |

このほか、`MetricsCollector` / `PerformanceMetrics` 型および `InMemoryMetricsCollector`（パッケージルート）もエクスポートされています。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` も用意されていますが、こちらはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

スローされたエラーを一貫した `NormalizedError` 形式へ正規化し、（必要に応じて）エラーコードをユーザー向けメッセージにマッピングする **error** ステージ用ミドルウェアです。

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
| `onError` | — | 正規化されたエラーを引数として呼び出されます |
| `includeStack` | `true` | `error.stack` を含めます |
| `includeContext` | `true` | `service` / `method` を含めます |
| `errorMessages` | `{}` | エラーコードからメッセージへのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップ対象のリスト |

このほか、`defaultErrorTransformer`、`CommonErrorMessages`、および型ガードである `isRetryableError`、`isClientError`、`isServerError` もエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookie モード認証（T#176）向けの pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーに転記します（Double Submit パターン）。ブラウザー環境以外、または Cookie がまだ設定されていない場合は何もしません（no-op）。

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
| `headerName` | `'X-CSRF-Token'` | 値を設定するヘッダー名 |
| `skipMethods` | `[]` | サーバー側で免除されている `service.method` ペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併用して登録してください。bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

任意の `(ctx, next)` 関数がそのままミドルウェアとして動作します。`next()` の前に `ctx.request.headers` を読み書きし、呼び出し後に `ctx.response` / `ctx.error` を検査します。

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

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` に値を格納します）:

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

**Sentry 向けのエラータグ付け**（`ERROR` ステージに登録します）:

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

**設定で特定のサービス／メソッドに限定する**:

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /\.(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

同一ステージ内では、`priority` の値が小さいものほど先に実行されます（デフォルトは `100`）。サービス単位およびメソッド単位のミドルウェアはグローバルミドルウェアとマージされ、全体が `priority` 順に再ソートされます。典型的な実行順序は次のとおりです。

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | トランスポート呼び出し前にトークンを付与するため |
| pre-request | 20 | CSRF | CSRF ヘッダーを付与するため（Cookie モード） |
| pre-request | 30 | Timing (start) | 呼び出し全体の開始時刻を記録するため |
| pre-request | 50 | Tenant / context | その他のリクエスト属性を設定するため |
| post-response | 30 | Logging | 最終的なログを出力するため |
| post-response | 50 | Timing (record) | レイテンシを記録するため |
| error | 10 | Auth error handler | 401 発生時にリフレッシュして再試行するため |
| error | 100 | Error transform | スローされたエラーを正規化するため |
| error | 200 | Sentry | エラーを報告したうえで再スローするため |

## ミドルウェアに含まれない機能 {#not-middleware}

ミドルウェアのように*見える*機能の一部は、このパッケージ内の別の場所で設定されます — それらに対応するミドルウェアファクトリを探さないようご注意ください。

### リトライ — `HttpClient` のオプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェア**ではありません**。これは `HttpClient` の組み込みオプションであり、`retry: true` と `maxRetries` を設定して使用します。バックオフは指数関数的（`2^n × 1000ms`）であり、**HTTP トランスポートのみ**に適用されます。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});
```

クライアントの完全なオプションについては、[ブラウザー用クライアント](./browser.md)を参照してください。

### サーキットブレーカーとキャッシュ — Fluent HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーとレスポンスキャッシュは、ミドルウェアパイプラインではなく**高度な Fluent HTTP インターフェース**（`HttpRemotePeer` / `FluentInterface`、`@omnitron-dev/netron-http-core` と同じサーフェス）に属します。

- **キャッシュ** — `HttpCacheManager`、`CacheOptions`（および呼び出し単位の `.cache({ ... })` Fluent ビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **Fluent リトライ** — `attempts` フィールドを持つ `RetryOptions`（例: `.retry({ attempts: 3 })`）。なお、この `attempts` フィールドは *Fluent* リトライ用のオプションであり、上記の `HttpClient` の `retry`/`maxRetries` オプションとは無関係です。また、リトライミドルウェアは存在しません。

これらは高度な用途向けにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。詳細は本ページではなく Fluent インターフェースのドキュメントに記載されています。

## ベストプラクティス {#best-practices}

- **必ず `await next()` を呼び出す。** 呼び出し放し（fire-and-forget）にすると実行順序が崩れ、レスポンスやエラーが失われます。
- **書き込み前に `ctx.request.headers` を初期化する。** どちらも `undefined` の可能性があるため注意してください（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **エラーミドルウェアでは原則としてエラーを再スローする。** 実際に復旧できる場合を除き、エラーを握りつぶすと障害が隠蔽されてしまいます。
- **ミドルウェアに名前を付ける。** `config.name` はパイプラインのミドルウェア別メトリクス（`getMetrics()`）に表示されます。
- **本番環境ではペイロードをログ出力しない。** `logRequestPayload` はオフのままにするか、機密性の高い呼び出しに対して `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザー用クライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` のオプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラーの型とコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
