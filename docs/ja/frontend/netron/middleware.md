---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3ステージのミドルウェアパイプライン、組み込みミドルウェア、カスタムミドルウェア。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "d075576522ac8521"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、計測、エラー変換、CSRF、カスタムフックなど、すべての RPC 呼び出しの前後で実行されます。
3 つのステージで構成され、各ステージ内で優先度順に実行されます。

`@omnitron-dev/netron-browser` のミドルウェアは**`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスは存在しません。これらは `HttpClient` または `WebSocketClient` に登録します（`NetronClient` には登録しません。[ミドルウェアの登録](#registering-middleware)を参照してください）。

## 3ステージパイプライン {#three-stage-pipeline}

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
| `error` | `MiddlewareStage.ERROR` | トランスポートが例外をスローした後 | トークンのリフレッシュとリトライ（認証）、エラー変換 |

各ステージ内では、`priority` の値が小さいものから先に実行されます（デフォルトは `100`）。`HttpClient` と `WebSocketClient` は、`PRE_REQUEST`、トランスポート呼び出し、`POST_RESPONSE`、および `ERROR` を**別々の**パイプラインパスとして実行します。そのため、`PRE_REQUEST` ミドルウェアはネットワークリクエストを `try { await next(); } catch` で囲むことはなく、`ERROR` ステージでは `ctx.error` がすでに設定された状態になり、`next()` は例外をスローしません（元のトランスポートエラーを保持するため、`ERROR` ミドルウェア内でスローされた例外は `HttpClient` によって捕捉されます）。HTTP トランスポートでは、認証リトライを通知する `ERROR` ステージのミドルウェアは、`auth:revision` セッションが変更されていない場合にリクエストの再送信を**1回だけ**トリガーします（[`createAuthErrorMiddleware`](#createautherrormiddleware) を参照してください）。

> リトライ、キャッシング、およびサーキットブレーカーは、このパッケージではミドルウェア**ではありません**。[ミドルウェアではない機能](#not-middleware)を参照してください。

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

`client.use(mw, config?, stage?)` に渡すミドルウェアごとの設定は `Partial<MiddlewareConfig>` です（`name` を含むすべてのフィールドが任意です）：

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

`client.use(middleware, config?, stage?)` はミドルウェアを登録し、`this` を返します（メソッドチェーンが可能です）。`HttpClient` と `WebSocketClient` で利用できます。`stage` のデフォルトは `MiddlewareStage.PRE_REQUEST` です。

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

または、あらかじめパイプラインを構築して渡すこともできます。`middleware` オプションは**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）であり、**配列ではありません**：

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

**`createClient()` / `NetronClient` には `middleware` オプションがありません。** 高レベルな `createClient()` / `NetronClient` API は `middleware` オプションを公開**していません**。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接構築して `.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリはパッケージのルート（`@omnitron-dev/netron-browser`）からインポートできます。2 つの認証**エラー**ヘルパーのみ `/middleware` サブパスに配置されています（それぞれの説明に明記しています）。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` は必須で、それ以外はすべて任意です。T#176 Cookie モード向けに `transport` 戦略（bearer / cookie / hybrid）を指定できます。省略した場合は、従来の `headerName` / `tokenPrefix` オプションから Bearer トランスポートが自動的に構築されます。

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
| `transport` | bearer（自動生成） | `IClientTokenTransport` 戦略。cookie/hybrid では `credentials: 'include'` を設定します |
| `headerName` | `'Authorization'` | 従来の Bearer 専用オプション。`transport` 指定時は無視されます |
| `tokenPrefix` | `'Bearer '` | 従来の Bearer 専用オプション。`transport` 指定時は無視されます |
| `skipServices` | `[]` | スキップするサービス名 |
| `skipMethods` | `[]` | スキップする `service.method` のペア |

トークンプロバイダーのヘルパー：

- `SimpleTokenProvider(token | () => string | null)` — 静的な文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら 2 つのヘルパーはパッケージのルートからは再エクスポートされていません。

認証エラーを処理する **error** ステージのミドルウェアです。401 の場合、`refreshToken()` の前後両方で `auth:revision` が依然として `authClient.getSessionRevision()` と一致していることを検証し（これにより、以前のセッションからの古い 401 が新しいセッションをクリアしたりリトライしたりするのを防ぎます）、リトライを通知します（HTTP トランスポートは 1 回だけ再送信します）。403 と 429 はコールバック経由で通知されます（429/503 では解析された `retryAfterMs` / `Retry-After` ウィンドウを使用します）。`ERROR` ステージに登録してください。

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
| `onAccessDenied` | — | 403 の際に `{ service, method, userId?, requiredPermissions?, details? }` とともに呼び出されます |
| `onRateLimited` | — | 429 の際に `retryAfter`（秒）とともに呼び出されます |
| `maxRetries` | `1` | リフレッシュとリトライの最大試行回数 |
| `retryStatusCodes` | `[401]` | リフレッシュとリトライをトリガーするステータスコード |
| `emitEvents` | `true` | 認証クライアント上でイベントを発火します |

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

`/middleware` サブパスからは、分類ヘルパーである `errorStatus(error)`、`isAuthError(error)`、`isRateLimitError(error)`（`errorStatus` と `isAuthError` は `@omnitron-dev/prism/netron` からも再エクスポートされています）に加えて、`emitEvents: true` のときに発火される `AuthErrorEvents` イベント名定数もエクスポートされています。

### `createLoggingMiddleware` {#createloggingmiddleware}

登録されたステージに応じて、リクエストのメタデータ、レスポンス、またはエラーをログに出力します。`PRE_REQUEST`、トランスポートディスパッチ、`POST_RESPONSE`、`ERROR` は別々のパイプラインパスとして実行されるため、`PRE_REQUEST` に登録すると送信前にログが出力されます（トランスポートのレイテンシは計測範囲に含まれません）。必要に応じて個別のハンドラーを登録するか、`POST_RESPONSE` / `ERROR` に渡してください。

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
| `logRequestPayload` | `false` | `ctx.args` を含めます（本番環境では避けてください） |
| `logResponsePayload` | `false` | `ctx.response.data` を含めます |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他に `Logger` インターフェース、`ConsoleLogger` クラス、および `LogLevel` 型もエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を使用してミドルウェアステージの実行時間を計測し、コレクターに記録して、処理時間が長い場合に警告できます。トランスポートの実行は `PRE_REQUEST` の `next()` 内部ではなく、`PRE_REQUEST` と `POST_RESPONSE` のパスの間で行われるため、エンドツーエンドのトランスポートレイテンシを計測する場合は `POST_RESPONSE` ハンドラー内で `ctx.timing.start` を使用してください。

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
| `slowThreshold` | — | 低速呼び出しコールバックのしきい値（ms） |
| `onSlowRequest` | console.warn | `duration > slowThreshold` のときに呼び出されます |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他に `MetricsCollector` / `PerformanceMetrics` 型と `InMemoryMetricsCollector` もエクスポートされています（パッケージルート）。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` もありますが、これはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

エラーを一貫した `NormalizedError` 形式に正規化し、（必要に応じて）エラーコードをユーザー向けメッセージにマッピングする **error** ステージのヘルパーです。`MiddlewareStage.ERROR` に登録してください（`HttpClient` と `WebSocketClient` は `next()` から例外をスローするのではなく、`ctx.error` を設定した状態で `ERROR` を別パスとして実行するため、カスタムの error ステージミドルウェアを書く際は `ctx.error` を直接参照してください）：

```typescript
import {
  createErrorTransformMiddleware,
  CommonErrorMessages,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

client.use(
  createErrorTransformMiddleware({
    errorMessages: CommonErrorMessages,
    includeStack:  false,
    onError: (normalized) => Sentry.captureException(normalized),
  }),
  undefined,
  MiddlewareStage.ERROR,
);
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 正規化されたエラーとともに呼び出されます |
| `includeStack` | `true` | `error.stack` を含めます |
| `includeContext` | `true` | `service` / `method` を含めます |
| `errorMessages` | `{}` | エラーコード → メッセージのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他に `defaultErrorTransformer`、`CommonErrorMessages`、およびガード関数 `isRetryableError`、`isClientError`、`isServerError` もエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookie モード認証（T#176）向けの pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーに同じ値を設定します（Double Submit Cookie パターン）。ブラウザー外、または Cookie が設定されていない場合は何もしません（no-op）。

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
| `skipMethods` | `[]` | サーバー側で免除されている `service.method` のペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併用して登録してください。Bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

任意の `(ctx, next)` 関数が動作します。`next()` の前では `ctx.request.headers` を読み書きし、後では `ctx.response` / `ctx.error` を検査できます。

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

### 便利なパターン {#useful-patterns}

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` に値を設定します）：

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

**Sentry 向けのエラータグ付け**（`ERROR` ステージに登録し、`ctx.error` を直接検査します — トランスポートエラーは `next()` によってスローされるのではなく `ctx.error` を通じて渡されます）：

```typescript
import { MiddlewareStage } from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    Sentry.withScope((scope) => {
      scope.setTag('rpc.service', ctx.service);
      scope.setTag('rpc.method',  ctx.method);
      scope.setContext('rpc', { args: ctx.args });
      Sentry.captureException(ctx.error);
    });
  }
  await next();
};

client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

設定で**特定のサービス／メソッドに限定する**（`methods` は `service.method` ではなく、メソッド名単体の `ctx.method` に一致します）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

各ステージ内では、`priority` の値が小さいものから先に実行されます（デフォルトは `100`）。サービス単位およびメソッド単位のミドルウェアはグローバルミドルウェアと統合され、全体が優先度順に再ソートされます。典型的な順序は次のとおりです：

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | トランスポート前にトークンを付与するため |
| pre-request | 20 | CSRF | CSRF ヘッダーを付与するため（Cookie モード） |
| pre-request | 30 | Timing (start) | 呼び出しの開始を計測するため |
| pre-request | 50 | Tenant / context | その他のリクエスト属性を設定するため |
| post-response | 30 | Logging | 最終的なログを出力するため |
| post-response | 50 | Timing (record) | レイテンシを記録するため |
| error | 10 | Auth error handler | 401 時にリフレッシュ＋リトライを行うため |
| error | 100 | Error transform | スローされたエラーを正規化するため |
| error | 200 | Sentry | レポートを送信してから再スローするため |

## ミドルウェアではない機能 {#not-middleware}

ミドルウェアのように*見える*いくつかの機能は、このパッケージ内の別の場所で設定されます。これらの機能に対してミドルウェアファクトリを探さないでください。

### リトライ — `HttpClient` のオプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェア**ではありません**。これは `HttpClient` の組み込みオプションです。`retry: true` と `maxRetries` を設定し、リトライ可能な各呼び出しに `{ idempotent: true }` をマークしてください（`HttpClient` は冪等でない呼び出しを自動的にリトライすることはありません）。バックオフは指数関数的（`2^n × 1000ms`）であり、HTTP `429` / `503` の `Retry-After`（`retryAfterMs`）を尊重し、**HTTP トランスポートのみ**に適用されます。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

クライアントオプションの完全な一覧については、[ブラウザクライアント](./browser.md)を参照してください。

### サーキットブレーカーとキャッシュ — Fluent HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーとレスポンスキャッシュは、ミドルウェアパイプラインではなく、**高度な Fluent HTTP インターフェース**（`@omnitron-dev/netron-http-core` と同じ API サーフェスである `HttpRemotePeer` / `FluentInterface`）に存在します。

- **キャッシュ** — `HttpCacheManager`、`CacheOptions`（および呼び出しごとの `.cache({ ... })` Fluent ビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **Fluent リトライ** — `attempts` フィールドを持つ `RetryOptions`（例: `.retry({ attempts: 3 })`）。この `attempts` フィールドは *Fluent* リトライのオプションであり、上記の `HttpClient` の `retry`/`maxRetries` オプションとは無関係であり、リトライミドルウェアは存在しない点に注意してください。

これらは高度な用途のためにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。これらについてはここではなく、Fluent インターフェースのドキュメントで解説しています。

## ベストプラクティス {#best-practices}

- **常に `await next()` を呼び出す。** ファイアアンドフォーゲットにすると実行順序が崩れ、レスポンスやエラーが失われます。
- **書き込む前に `ctx.request.headers` を初期化する。** どちらも `undefined` の可能性があります（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **エラーミドルウェアでは再スローする。** 実際にリカバリする場合を除き、エラーを握りつぶすと障害が隠蔽されてしまいます。
- **ミドルウェアに名前を付ける。** `config.name` はパイプラインのミドルウェアごとのメトリクス（`getMetrics()`）に表示されます。
- **本番環境でペイロードをログ出力しない。** `logRequestPayload` をオフのままにするか、機密性の高い呼び出しには `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` オプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラー型とエラーコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
