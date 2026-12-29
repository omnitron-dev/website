---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3段階のミドルウェアパイプライン、組み込みミドルウェア、カスタムミドルウェア。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "dac719923927a666"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、計測、エラー変換、CSRF、カスタムフックなど、すべてのRPC呼び出しの前後で実行されます。3つのステージに分かれており、各ステージ内で優先度順に実行されます。

`@omnitron-dev/netron-browser` のミドルウェアは、**`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスはありません。ミドルウェアは `HttpClient` または `WebSocketClient` に登録します（`NetronClient` には登録しません。[ミドルウェアの登録](#registering-middleware)を参照してください）。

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
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | トランスポート呼び出し前 | 認証ヘッダーの付与、CSRFトークンの付与、計測開始 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | トランスポート呼び出し成功後 | レスポンスのログ記録・計測、レスポンスヘッダーの読み取り |
| `error` | `MiddlewareStage.ERROR` | トランスポートがエラーをスローした後 | トークンのリフレッシュとリトライ（認証）、エラー変換 |

各ステージ内では、`priority` が小さいものほど先に実行されます（デフォルトは `100`）。`HttpClient` と `WebSocketClient` は、`PRE_REQUEST`、トランスポート呼び出し、`POST_RESPONSE`、`ERROR` を**独立した**パイプラインパスとして実行します。そのため、`PRE_REQUEST` ミドルウェアがネットワークリクエストを `try { await next(); } catch` でラップすることはなく、`ERROR` ステージでは `ctx.error` がすでに設定されており、`next()` は例外をスローしません（`ERROR` ミドルウェア内でスローされた例外は、元のトランスポートエラーを保持するために `HttpClient` によってキャッチされます）。HTTPトランスポートでは、認証リトライを通知する `ERROR` ステージのミドルウェアが実行されると、`auth:revision` セッションが変更されておらず、**かつ**サーバーが明示的なRPC前Titan 401エンベロープ（`id`、`success`、`data` を含まないもの）を返したか、呼び出しに `idempotent: true` が指定されている場合に限り、リクエストを最大**1回**だけ再送します。空のHTTP 401またはRPCの失敗では `idempotent: true` が必要となり、`POST_RESPONSE` ミドルウェアでスローされたエラーによって成功したRPCが再実行されることはありません（[`createAuthErrorMiddleware`](#createautherrormiddleware)を参照してください）。

> リトライ、キャッシング、サーキットブレーカーは、このパッケージではミドルウェア**ではありません**。[ミドルウェアではない機能](#not-middleware)を参照してください。

## ミドルウェアの形式 {#middleware-shape}

ミドルウェアは `(ctx, next) => …` というプレーンな関数です。チェーンの後続処理を実行するには `await next()` を呼び出します。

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

`client.use(mw, config?, stage?)` に渡すミドルウェアごとの設定は `Partial<MiddlewareConfig>` です（`name` を含むすべてのフィールドが省略可能です）：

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

または、事前にパイプラインを構築して渡すこともできます。`middleware` オプションは**配列ではなく**、**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）です：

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

**`createClient()` / `NetronClient` には `middleware` オプションがありません。** 高レベルAPIの `createClient()` / `NetronClient` には `middleware` オプションが公開されて**いません**。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接構築し、`.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリはパッケージルート（`@omnitron-dev/netron-browser`）からインポートできます。2つの認証**エラー**ヘルパーのみ `/middleware` サブパスに存在し、その旨をインラインで注記しています。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` は必須で、その他はすべて任意です。T#176 の Cookie モード向けに `transport` ストラテジー（bearer / cookie / hybrid）を指定できます。省略した場合は、レガシーな `headerName` / `tokenPrefix` オプションから bearer トランスポートが合成されます。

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
| ------ | ------- | ---- |
| `tokenProvider` | — | **必須。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（合成） | `IClientTokenTransport` ストラテジー。cookie/hybrid では `credentials: 'include'` を設定 |
| `headerName` | `'Authorization'` | レガシーの bearer 専用設定。`transport` 指定時は無視 |
| `tokenPrefix` | `'Bearer '` | レガシーの bearer 専用設定。`transport` 指定時は無視 |
| `skipServices` | `[]` | スキップするサービス名の配列 |
| `skipMethods` | `[]` | スキップする `service.method` ペアの配列 |

トークンプロバイダーヘルパー：

- `SimpleTokenProvider(token | () => string | null)` — 固定文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら2つのヘルパーはパッケージルートからは再エクスポートされていません。

認証失敗を処理する **error** ステージのミドルウェアです。401発生時、`refreshToken()` の実行前後両方で `auth:revision` が引き続き `authClient.getSessionRevision()` と一致していることを検証し（これにより、以前のセッションの古い401によって新しいセッションがクリアされたりリトライされたりするのを防ぎます）、リトライを通知します。HTTPトランスポートが1回だけ再送を行うのは、失敗が明示的なRPC前Titan 401エンベロープであった場合、または呼び出しに `idempotent: true` が設定されている場合のみです（空のHTTP 401レスポンスおよびRPCエラーには `idempotent: true` が必要であり、`POST_RESPONSE` の失敗によってコミット済みの呼び出しが再実行されることはありません）。403と429はコールバック経由で通知されます（429/503ではパースされた `retryAfterMs` / `Retry-After` ウィンドウを使用します）。このミドルウェアは `ERROR` ステージに登録してください。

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
| ------ | ------- | ---- |
| `authClient` | — | **必須。** リフレッシュに使用する `AuthenticationClient` |
| `onSessionExpired` | — | 401でリフレッシュに失敗したときに呼び出される |
| `onAccessDenied` | — | 403時に `{ service, method, userId?, requiredPermissions?, details? }` を引数として呼び出される |
| `onRateLimited` | — | 429時に `retryAfter`（秒）を引数として呼び出される |
| `maxRetries` | `1` | リフレッシュ＆リトライの最大試行回数 |
| `retryStatusCodes` | `[401]` | リフレッシュ＋リトライのトリガーとなるステータスコード |
| `emitEvents` | `true` | authクライアント上でイベントを発行する |

短縮形も用意されています：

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

`/middleware` サブパスからは、分類ヘルパーである `errorStatus(error)`（マッピングされた `httpStatus` より前に `TitanError.responseStatus` を検査します）、`isAuthError(error)`、`isRateLimitError(error)`（`errorStatus` と `isAuthError` は `@omnitron-dev/prism/netron` からも再エクスポートされています）に加え、`emitEvents: true` のときに発行されるイベント名定数 `AuthErrorEvents` もエクスポートされています。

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
| ------ | ------- | ---- |
| `logger` | `new ConsoleLogger()` | 任意の `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` を含める — 本番環境では非推奨 |
| `logResponsePayload` | `false` | `ctx.response.data` を含める |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他にも、`Logger` インターフェース、`ConsoleLogger` クラス、`LogLevel` 型がエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を使ってミドルウェアステージの実行時間を計測し、コレクターに記録します。また、処理時間の長いリクエストにフラグを立てることができます。トランスポートの実行は `PRE_REQUEST` の `next()` の内側ではなく、`PRE_REQUEST` パスと `POST_RESPONSE` パスの間で行われるため、エンドツーエンドのトランスポートレイテンシを計測する場合は、`POST_RESPONSE` ハンドラー内で `ctx.timing.start` を使用してください。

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
| ------ | ------- | ---- |
| `collector` | — | `MetricsCollector`。`InMemoryMetricsCollector` が提供されています |
| `onMeasure` | — | 呼び出しごとの `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | スローリクエストコールバックを発火するミリ秒しきい値 |
| `onSlowRequest` | console.warn | `duration > slowThreshold` のときに呼び出される |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他にも、`MetricsCollector` / `PerformanceMetrics` 型および `InMemoryMetricsCollector`（パッケージルート）がエクスポートされています。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` もありますが、これはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

エラーを一貫した `NormalizedError` 形式に正規化し、（任意で）エラーコードをユーザー向けメッセージにマッピングする **error** ステージ用ヘルパーです。`MiddlewareStage.ERROR` に登録してください（`HttpClient` と `WebSocketClient` は `next()` からスローするのではなく、`ctx.error` がすでに設定された状態で独立したパスとして `ERROR` を実行するため、カスタムのエラーステージミドルウェアを作成する際は `ctx.error` を直接検査してください）：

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
| ------ | ------- | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 正規化されたエラーを引数に呼び出される |
| `includeStack` | `true` | `error.stack` を含める |
| `includeContext` | `true` | `service` / `method` を含める |
| `errorMessages` | `{}` | エラーコードからメッセージへのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

その他にも、`defaultErrorTransformer`、`CommonErrorMessages`、およびガード関数 `isRetryableError`、`isClientError`、`isServerError` がエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookie モード認証（T#176）向けの pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーにエコーバックします（double-submit）。ブラウザー環境外や Cookie が未設定の場合は何もしません（no-op）。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| オプション | デフォルト | 備考 |
| ------ | ------- | ---- |
| `cookieName` | `'omni_csrf'` | 読み取る CSRF Cookie 名 |
| `headerName` | `'X-CSRF-Token'` | トークンを出力するヘッダー名 |
| `skipMethods` | `[]` | サーバー側で免除されている `service.method` ペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併せて登録してください。bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

任意の `(ctx, next)` 関数がそのまま使えます。`next()` の前に `ctx.request.headers` を読み書きし、その後に `ctx.response` / `ctx.error` を検査します。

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

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` を埋めます）：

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

**Sentry 向けのエラータグ付け**（`ERROR` ステージに登録し、`ctx.error` を直接検査します — トランスポートエラーは `next()` からスローされるのではなく、`ctx.error` 経由で渡されます）：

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

**設定で特定のサービス／メソッドに限定する**（`methods` は `service.method` ではなく、プレフィックスなしのメソッド名 `ctx.method` に一致します）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

各ステージ内では、`priority` が小さいものから順に実行されます（デフォルトは `100`）。サービススコープおよびメソッドスコープのミドルウェアはグローバルミドルウェアとマージされ、全体が `priority` で再ソートされます。典型的な順序は次のとおりです：

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | 認証（Auth） | トランスポートの前にトークンを付与するため |
| pre-request | 20 | CSRF | CSRFヘッダーを付与するため（Cookie モード） |
| pre-request | 30 | タイミング計測（開始） | 呼び出しの開始時刻を記録するため |
| pre-request | 50 | テナント / コンテキスト | その他のリクエスト属性を設定するため |
| post-response | 30 | ロギング | 最終ログを出力するため |
| post-response | 50 | タイミング計測（記録） | レイテンシを記録するため |
| error | 10 | 認証エラーハンドラー | 401時にリフレッシュ＋リトライするため |
| error | 100 | エラー変換 | スローされたエラーを正規化するため |
| error | 200 | Sentry | エラーを報告し、その後再スローするため |

## ミドルウェアではない機能 {#not-middleware}

ミドルウェアのように*見える*一部の機能は、このパッケージの別の場所で設定されます。それらの機能に対応するミドルウェアファクトリを探す必要はありません。

### リトライ — `HttpClient` オプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェアでは**ありません**。これは `HttpClient` の組み込みオプションです。`retry: true` と `maxRetries` を設定し、リトライ可能な各呼び出しに `{ idempotent: true }` を指定してください（`HttpClient` は冪等でない呼び出しを自動的にリトライすることはありません）。バックオフは指数関数的（`2^n × 1000ms`）であり、HTTP `429` / `503` の `Retry-After`（`retryAfterMs`）を尊重し、**HTTP トランスポートのみ**に適用されます。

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

### サーキットブレーカーとキャッシュ — フルエント HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーおよびレスポンスキャッシュは、ミドルウェアパイプラインではなく**高度なフルエント HTTP インターフェース**（`@omnitron-dev/netron-http-core` と同じ API サーフェスである `HttpRemotePeer` / `FluentInterface`）に配置されています。

- **キャッシュ** — `HttpCacheManager`、`CacheOptions`（および呼び出しごとの `.cache({ ... })` フルエントビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **フルエントリトライ** — `attempts` フィールドを持つ `RetryOptions`（例：`.retry({ attempts: 3 })`）。この `attempts` フィールドは*フルエント*リトライオプションであり、上記の `HttpClient` の `retry`/`maxRetries` オプションとは無関係です。また、リトライミドルウェアは存在しません。

これらは高度な用途向けにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。これらについてはここではなく、フルエントインターフェースのドキュメントで解説しています。

## ベストプラクティス {#best-practices}

- **常に `await next()` を実行してください。** Fire-and-forget（呼び出しっぱなし）にすると実行順序が崩れ、レスポンスやエラーが失われます。
- **書き込む前に `ctx.request.headers` を初期化してください。** どちらも `undefined` の可能性があります（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **エラーミドルウェアではエラーを再スローしてください。** 本当にリカバリする場合を除き、エラーを握りつぶすと障害が隠れてしまいます。
- **ミドルウェアに名前を付けてください。** `config.name` はパイプラインのミドルウェア別メトリクス（`getMetrics()`）に表示されます。
- **本番環境ではペイロードをログに記録しないでください。** `logRequestPayload` をオフのままにするか、機密性の高い呼び出しに対して `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` オプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラーの型とコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
