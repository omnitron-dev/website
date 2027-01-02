---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3段階のミドルウェアパイプライン、組み込みミドルウェア、カスタムミドルウェア。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "763816b799882ae3"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、タイミング計測、エラー変換、CSRF、カスタムフックなど、すべてのRPC呼び出しの前後で実行されます。パイプラインは3つのステージで構成され、各ステージ内で優先度によって順序付けられます。

`@omnitron-dev/netron-browser` のミドルウェアは **`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスは存在しません。登録は `NetronClient` ではなく `HttpClient` または `WebSocketClient` に対して行います（[ミドルウェアの登録](#registering-middleware)を参照）。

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
| -------- | ---- | -------------- | -------- |
| `pre-request` | `MiddlewareStage.PRE_REQUEST` | トランスポート呼び出し前 | 認証ヘッダーの付与、CSRFトークンの付与、タイミング計測の開始 |
| `post-response` | `MiddlewareStage.POST_RESPONSE` | トランスポート呼び出し成功後 | レスポンスのログ出力・計測、レスポンスヘッダーの読み取り |
| `error` | `MiddlewareStage.ERROR` | トランスポートが例外をスローした後 | トークンのリフレッシュとリトライ（認証）、エラーの変換 |

各ステージ内では、`priority` の値が小さいものから先に実行されます（デフォルトは `100`）。`HttpClient` および `WebSocketClient` は、`PRE_REQUEST`、トランスポート呼び出し、`POST_RESPONSE`、`ERROR` を**個別の**パイプラインパスとして実行します。そのため、`PRE_REQUEST` ミドルウェアはネットワークリクエストを `try { await next(); } catch` でラップするわけではなく、`ERROR` ステージではすでに `ctx.error` が設定された状態で実行され、`next()` は例外をスローしません（元のトランスポートエラーを保持するため、`ERROR` ミドルウェア内でスローされた例外は `HttpClient` によってキャッチされます）。HTTPトランスポートにおいて、認証リトライを通知する `ERROR` ステージのミドルウェアは、`auth:revision` セッションが変更されておらず、**かつ**サーバーが明示的なRPC前の Titan 401 エンベロープ（`id`、`success`、`data` を含まないもの）を返したか、呼び出しに `idempotent: true` が指定されている場合に限り、リクエストの再送信を最大**1回**だけトリガーします。空のHTTP 401レスポンスやRPCの失敗には `idempotent: true` が必要であり、`POST_RESPONSE` ミドルウェアでスローされたエラーによって成功済みのRPCがリプレイされることはありません（[`createAuthErrorMiddleware`](#createautherrormiddleware) を参照）。

> リトライ、キャッシング、サーキットブレーキングは、このパッケージではミドルウェア**ではありません** — [ミドルウェアではない機能](#not-middleware)を参照してください。

## ミドルウェアの構造 {#middleware-shape}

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

あるいは、事前にパイプラインを構築してから渡すこともできます。`middleware` オプションには**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）を指定します — **配列ではありません**：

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

**`createClient()` / `NetronClient` にはミドルウェアオプションがありません。** 高レベルな `createClient()` / `NetronClient` API はミドルウェアオプションを**公開していません**。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接構築し、`.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリ関数はパッケージルート（`@omnitron-dev/netron-browser`）からインポートできます。2つの認証**エラー**ヘルパーのみ `/middleware` サブパスに配置されており、該当箇所でその旨を注記しています。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` は必須で、それ以外はすべて任意です。T#176 Cookieモード用に `transport` ストラテジー（bearer / cookie / hybrid）を指定できます。省略した場合は、従来の `headerName` / `tokenPrefix` オプションから Bearer トランスポートが自動的に合成されます。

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
| ---------- | ---------- | ---- |
| `tokenProvider` | — | **必須。** `{ getToken(): string \| null \| Promise<string \| null>; getTokenType?(): string }` |
| `transport` | bearer（自動合成） | `IClientTokenTransport` ストラテジー。cookie/hybrid では `credentials: 'include'` を設定 |
| `headerName` | `'Authorization'` | 従来の Bearer 専用設定。`transport` 指定時は無視されます |
| `tokenPrefix` | `'Bearer '` | 従来の Bearer 専用設定。`transport` 指定時は無視されます |
| `skipServices` | `[]` | スキップするサービス名のリスト |
| `skipMethods` | `[]` | スキップする `service.method` ペアのリスト |

トークンプロバイダーのヘルパー：

- `SimpleTokenProvider(token | () => string | null)` — 静的な文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら2つのヘルパーはパッケージルートからは再エクスポートされていません。

認証失敗を処理する **error** ステージのミドルウェアです。401 エラーが発生すると、`refreshToken()` の前後両方で `auth:revision` が `authClient.getSessionRevision()` と一致していることを検証し（これにより、以前のセッションからの古い401エラーが新しいセッションをクリアしたりリトライしたりするのを防ぎます）、リトライを通知します。HTTPトランスポートが再送信を1回だけ行うのは、失敗が明示的なRPC前の Titan 401 エンベロープであった場合、または呼び出しに `idempotent: true` が設定されている場合のみです（空のHTTP 401レスポンスおよびRPCエラーには `idempotent: true` が必要であり、`POST_RESPONSE` の失敗によって確定済みの呼び出しがリプレイされることはありません）。403 では `onAccessDenied` が呼び出され、429 では `onRateLimited` が呼び出されます（秒単位の `error.details?.retryAfter` または `ctx.response?.headers?.['retry-after']` を読み取り、デフォルトは `60` 秒です。`503` では発火せず、`error.retryAfterMs` は読み取りません）。登録は `ERROR` ステージに行ってください。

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
| ---------- | ---------- | ---- |
| `authClient` | — | **必須。** リフレッシュに使用する `AuthenticationClient` |
| `onSessionExpired` | — | 401 発生時にリフレッシュが失敗した場合に呼び出されます |
| `onAccessDenied` | — | 403 発生時に `{ service, method, userId?, requiredPermissions?, details? }` を引数として呼び出されます |
| `onRateLimited` | — | 429 発生時に `retryAfter`（秒）を引数として呼び出されます |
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

`/middleware` サブパスでは、分類ヘルパーの `errorStatus(error)`（マッピングされた `httpStatus` より先に `TitanError.responseStatus` を検査します）、`isAuthError(error)`、`isRateLimitError(error)`（`errorStatus` と `isAuthError` は `@omnitron-dev/prism/netron` からも再エクスポートされています）に加え、`emitEvents: true` のときに発行されるイベント名定数 `AuthErrorEvents` もエクスポートされています。

### `createLoggingMiddleware` {#createloggingmiddleware}

`next()` をラップして（`try { await next(); } catch ...`）、リクエストメタデータとレスポンスをログに記録します。`PRE_REQUEST`、トランスポート送信、`POST_RESPONSE`、`ERROR` は個別のパイプラインパスとして実行されるため、これを `PRE_REQUEST` に登録すると送信前にログが記録され（トランスポートのレイテンシは計測範囲に含まれません）、同じパス内の下流ミドルウェアがスローしたエラーのみをキャッチします — `ctx.error` は一切読み取りません。`MiddlewareStage.ERROR` でトランスポートやRPCの失敗をログに記録するには、`ctx.error` を直接検査するカスタムエラーミドルウェアを登録してください。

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
| ---------- | ---------- | ---- |
| `logger` | `new ConsoleLogger()` | 任意の `Logger`（`debug`/`info`/`warn`/`error`） |
| `requestLogLevel` | `'info'` | `LogLevel` |
| `responseLogLevel` | `'info'` | `LogLevel` |
| `errorLogLevel` | `'error'` | `LogLevel` |
| `logRequestPayload` | `false` | `ctx.args` を含めるか — 本番環境では避けてください |
| `logResponsePayload` | `false` | `ctx.response.data` を含めるか |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

あわせて、`Logger` インターフェース、`ConsoleLogger` クラス、`LogLevel` 型もエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を使用してミドルウェアステージの実行時間を計測し、コレクターに記録します。また、遅延した処理時間にフラグを立てることもできます。トランスポートの実行は `PRE_REQUEST` の `next()` 内ではなく、`PRE_REQUEST` パスと `POST_RESPONSE` パスの間で行われるため、エンドツーエンドのトランスポートレイテンシを計測する場合は、`POST_RESPONSE` ハンドラー内で `ctx.timing.start` を使用してください。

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
| ---------- | ---------- | ---- |
| `collector` | — | `MetricsCollector`（`InMemoryMetricsCollector` を提供） |
| `onMeasure` | — | 呼び出しごとの `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 低速呼び出しコールバックを発火するしきい値（ms） |
| `onSlowRequest` | console.warn | `duration > slowThreshold` のときに呼び出されます |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

`MetricsCollector` / `PerformanceMetrics` 型および `InMemoryMetricsCollector` もパッケージルートからエクスポートされています。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` も用意されていますが、これはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

`try { return await next(); } catch (error)` 内でスローされたエラーを一貫した `NormalizedError` 形式に正規化し、（オプションで）エラーコードをユーザー向けメッセージにマッピングするラッパー形式のヘルパーです。

:::warning{title="ラッパー形式のパイプライン専用"}
`createErrorTransformMiddleware` は `next()` によってスローされたエラーをキャッチし、`ctx.error` は**読み取りません**。`HttpClient` と `WebSocketClient` はすでに `ctx.error` が設定された状態で `MiddlewareStage.ERROR` を別パスとして実行するため（`ERROR` ハンドラーがスローしたエラーは破棄され、元のトランスポートエラーが再スローされます）、`HttpClient` や `WebSocketClient` に `createErrorTransformMiddleware` を登録しても何も行われません（no-op）。これらのクライアントでは、`ctx.error` を直接読み取る `MiddlewareStage.ERROR` ハンドラーを記述し（例：Sentry への報告）、`defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })` を呼び出してください。
:::

```typescript
import {
  defaultErrorTransformer,
  CommonErrorMessages,
  MiddlewareStage,
  type MiddlewareFunction,
} from '@omnitron-dev/netron-browser';

const reportNormalizedError: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error) {
    const normalized = defaultErrorTransformer(ctx.error, {
      service: ctx.service,
      method: ctx.method,
      transport: ctx.transport,
    });
    Sentry.captureException(normalized);
  }
  await next();
};

client.use(reportNormalizedError, { name: 'error-report', priority: 100 }, MiddlewareStage.ERROR);
```

| オプション | デフォルト | 備考 |
| ---------- | ---------- | ---- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 正規化されたエラーを引数に呼び出されます |
| `includeStack` | `true` | `error.stack` を含めるか |
| `includeContext` | `true` | `service` / `method` を含めるか |
| `errorMessages` | `{}` | エラーコード → メッセージのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

あわせて、`defaultErrorTransformer`、`CommonErrorMessages`、および型ガードの `isRetryableError`、`isClientError`、`isServerError` もエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookieモード認証（T#176）用の pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーに同じ値を設定して送信します（double-submit）。ブラウザー環境以外、または Cookie がまだ設定されていない場合は何も行いません（no-op）。

```typescript
import { createCsrfMiddleware } from '@omnitron-dev/netron-browser';

client.use(createCsrfMiddleware({
  // cookieName: 'omni_csrf',   // default
  // headerName: 'X-CSRF-Token', // default
  skipMethods: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
}));
```

| オプション | デフォルト | 備考 |
| ---------- | ---------- | ---- |
| `cookieName` | `'omni_csrf'` | 読み取る CSRF Cookie 名 |
| `headerName` | `'X-CSRF-Token'` | 値をエコーバックするヘッダー名 |
| `skipMethods` | `[]` | サーバー側で免除された `service.method` ペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併用して登録してください。Bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

任意の `(ctx, next)` 関数が動作します。`next()` の前では `ctx.request.headers` を読み書きし、後では `ctx.response` / `ctx.error` を検査します。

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

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` に値を格納します）：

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

**Sentry 向けのエラータグ付け**（`ERROR` ステージに登録し、`ctx.error` を直接検査します — トランスポートエラーは `next()` からスローされるのではなく `ctx.error` 経由で渡されます）：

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

**設定によって特定のサービス/メソッドに限定する**（`methods` は `service.method` ではなく、メソッド名単体の `ctx.method` にマッチします）：

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

各ステージ内では、より小さい `priority` の値が先に実行されます（デフォルトは `100` です）。サービススコープおよびメソッドスコープのミドルウェアはグローバルミドルウェアとマージされ、全体が優先度順に再ソートされます。典型的な実行順序は次のとおりです。

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | トランスポート送信前にトークンを付与する |
| pre-request | 20 | CSRF | CSRF ヘッダーを付与する（Cookie モード） |
| pre-request | 30 | Timing（開始） | 呼び出しの計測開始を囲む |
| pre-request | 50 | Tenant / context | その他のリクエスト属性を設定する |
| post-response | 30 | Logging | 最終ログを出力する |
| post-response | 50 | Timing（記録） | レイテンシを記録する |
| error | 10 | Auth error handler | 401 時にトークンを更新してリトライする |
| error | 100 | Error transform | スローされたエラーを正規化する |
| error | 200 | Sentry | レポートを送信してから再スローする |

## ミドルウェアではない機能 {#not-middleware}

ミドルウェアのように*見える*機能の中には、このパッケージの別の場所で設定されるものがあります。これらについてはミドルウェアファクトリを探さないでください。

### リトライ — `HttpClient` のオプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェア**ではありません**。これは `HttpClient` の組み込みオプションです。`retry: true` と `maxRetries` を設定し、リトライ可能な各呼び出しに `{ idempotent: true }` を指定してください（`HttpClient` は非べき等の呼び出しを自動的にリトライすることはありません）。`HttpClient` は**ネットワークレベルの `fetch()` 失敗のみ**を指数バックオフ（`Math.min(2 ** attempt * 1000, 30_000)` ミリ秒）でリトライします。HTTP `429`/`503` レスポンスのリトライや `retryAfterMs` の読み取りは行いません。ステータスを考慮した `429`/`503` リトライや `Retry-After`（`retryAfterMs`）による下限指定が必要な場合は、下記の Fluent HTTP インターフェース（`RetryManager` / `.retry({ ... })`）を使用してください。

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

### サーキットブレーカーとキャッシング — Fluent HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーとレスポンスキャッシングは、ミドルウェアパイプラインではなく、**高度な Fluent HTTP インターフェース**（`HttpRemotePeer` / `FluentInterface`、`@omnitron-dev/netron-http-core` と同じ API サーフェス）に属します。

- **キャッシング** — `HttpCacheManager`、`CacheOptions`（および呼び出しごとの `.cache({ ... })` Fluent ビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **Fluent リトライ** — `attempts` フィールドを持つ `RetryOptions`（例：`.retry({ attempts: 3 })`）。なお、この `attempts` フィールドは *Fluent* リトライ用のオプションであり、上記の `HttpClient` の `retry`/`maxRetries` オプションとは無関係です。また、リトライ用のミドルウェアは存在しません。

これらは高度な用途向けにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。これらについてはここではなく、Fluent インターフェースのドキュメントで解説しています。

## ベストプラクティス {#best-practices}

- **常に `await next()` を呼び出す。** 呼び出しを待機しない（fire-and-forget）と実行順序が崩れ、レスポンスやエラーが失われます。
- **書き込む前に `ctx.request.headers` を初期化する。** いずれも `undefined` の可能性があります（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **`MiddlewareStage.ERROR` では置き換えを期待せずに `ctx.error` を観測する。** `HttpClient` および `WebSocketClient` は `ERROR` ミドルウェアがスローしたエラーを破棄し、ステージ完了後に元のトランスポートエラーを再スローします。
- **ミドルウェアに名前を付ける。** `config.name` はパイプラインのミドルウェア別メトリクス（`getMetrics()`）に表示されます。
- **本番環境ではペイロードをログ出力しない。** `logRequestPayload` をオフのままにするか、機密性の高い呼び出しに対して `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` オプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラーの型とコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
