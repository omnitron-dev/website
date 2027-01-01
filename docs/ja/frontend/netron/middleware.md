---
sidebar_position: 5
id: "ja/frontend/netron/middleware"
slug: "/ja/docs/frontend/netron/middleware"
title: "ミドルウェア"
description: "3段階のミドルウェアパイプライン、組み込みミドルウェア、カスタムミドルウェアについて解説します。"
locale: "ja"
canonicalId: "frontend/netron/middleware"
canonicalSha256: "01f93642297bb9e7"
---

# ミドルウェア {#middleware}

ミドルウェアパイプラインは、認証、ロギング、計測、エラー変換、CSRF、カスタムフックなど、すべての RPC 呼び出しの前後で実行されます。パイプラインは 3 つのステージで構成され、各ステージ内で優先度順に処理されます。

`@omnitron-dev/netron-browser` のミドルウェアは**`MiddlewareFunction` を返すファクトリ関数**であり、ミドルウェアクラスは存在しません。ミドルウェアは `HttpClient` または `WebSocketClient` に登録します（`NetronClient` には登録できません — [ミドルウェアの登録](#registering-middleware)を参照してください）。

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
| `error` | `MiddlewareStage.ERROR` | トランスポートがエラーをスローした後 | トークンのリフレッシュとリトライ（認証）、エラー変換 |

各ステージ内では、`priority` の値が小さいものから先に実行されます（デフォルトは `100`）。`HttpClient` と `WebSocketClient` は、`PRE_REQUEST`、トランスポート呼び出し、`POST_RESPONSE`、`ERROR` を**独立した**パイプラインパスとして実行します。そのため、`PRE_REQUEST` ミドルウェアはネットワークリクエストを `try { await next(); } catch` でラップせず、`ERROR` ステージでは `ctx.error` がすでに設定された状態になり、`next()` は例外をスローしません（`ERROR` ミドルウェア内でスローされた例外は、元のトランスポートエラーを保持するために `HttpClient` によって捕捉されます）。HTTP トランスポートでは、認証リトライを通知する `ERROR` ステージのミドルウェアは、`auth:revision` セッションが変更されておらず、**かつ**サーバーが明示的な RPC 前 Titan 401 エンベロープ（`id`、`success`、`data` を含まないもの）を返したか、呼び出しに `idempotent: true` が指定されている場合に限り、リクエストを最大 **1 回**だけ再送信します。空の HTTP 401 や RPC の失敗では `idempotent: true` が必須となり、`POST_RESPONSE` ミドルウェアでスローされたエラーによって成功済みの RPC が再実行されることはありません（[`createAuthErrorMiddleware`](#createautherrormiddleware) を参照してください）。

> リトライ、キャッシュ、サーキットブレーカーは、このパッケージではミドルウェア**ではありません**。詳しくは[ミドルウェアではない機能](#not-middleware)を参照してください。

## ミドルウェアの形式 {#middleware-shape}

ミドルウェアは `(ctx, next) => …` というプレーンな関数です。チェーンの残りの処理を実行するには `await next()` を呼び出します。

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

`client.use(mw, config?, stage?)` に渡すミドルウェアごとの設定は `Partial<MiddlewareConfig>` です（`name` を含むすべてのフィールドが省略可能です）。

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

`client.use(middleware, config?, stage?)` はミドルウェアを登録し、`this` を返します（メソッドチェーン可能）。`HttpClient` と `WebSocketClient` で利用でき、`stage` のデフォルトは `MiddlewareStage.PRE_REQUEST` です。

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

あるいは、あらかじめパイプラインを構築して渡すこともできます。`middleware` オプションは**配列ではなく**、**単一の** `IMiddlewareManager`（`MiddlewarePipeline` インスタンス）を受け取ります。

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

**`createClient()` / `NetronClient` には `middleware` オプションがありません。** 高レベルの `createClient()` / `NetronClient` API にはミドルウェア用のオプションが公開されていません。ミドルウェアを登録するには、`HttpClient` または `WebSocketClient` を直接構築し、`.use(...)`（または上記の `middleware` パイプラインオプション）を使用してください。

## 組み込みミドルウェア {#built-in-middleware}

ほとんどのファクトリはパッケージルート（`@omnitron-dev/netron-browser`）からインポートできます。2 つの認証**エラー**用ヘルパーのみ `/middleware` サブパスに配置されており、該当箇所にその旨を記載しています。

### `createAuthMiddleware` {#createauthmiddleware}

**pre-request** ステージで送信リクエストに認証トークンを付与します。`tokenProvider` のみが必須で、その他はすべてオプションです。T#176 の Cookie モード向けに `transport` ストラテジー（bearer / cookie / hybrid）を指定できます。省略した場合は、従来の `headerName` / `tokenPrefix` オプションから bearer トランスポートが自動生成されます。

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
| `transport` | bearer（自動生成） | `IClientTokenTransport` ストラテジー。cookie / hybrid では `credentials: 'include'` を設定します |
| `headerName` | `'Authorization'` | 従来の bearer 専用オプション。`transport` 指定時は無視されます |
| `tokenPrefix` | `'Bearer '` | 従来の bearer 専用オプション。`transport` 指定時は無視されます |
| `skipServices` | `[]` | スキップするサービス名のリスト |
| `skipMethods` | `[]` | スキップする `service.method` ペアのリスト |

トークンプロバイダー用ヘルパー:

- `SimpleTokenProvider(token | () => string | null)` — 固定の文字列またはゲッター関数をラップします。
- `StorageTokenProvider(storage, key)` — `localStorage` / `sessionStorage` から読み取ります。

### `createAuthErrorMiddleware` {#createautherrormiddleware}

> **`/middleware` サブパス**（`@omnitron-dev/netron-browser/middleware`）からインポートしてください。これら 2 つのヘルパーはパッケージルートからは再エクスポートされません。

認証エラーを処理する **error** ステージのミドルウェアです。401 発生時には、`refreshToken()` の前後両方で `auth:revision` が依然として `authClient.getSessionRevision()` と一致していることを検証し（これにより、以前のセッションからの古い 401 によって新しいセッションがクリアされたり、新しいセッションに対してリトライされたりすることを防ぎます）、リトライを通知します。HTTP トランスポートは、失敗が明示的な RPC 前 Titan 401 エンベロープであった場合、または呼び出しに `idempotent: true` が付いている場合に限り 1 回だけ再送信を行います（空の HTTP 401 レスポンスや RPC エラーには `idempotent: true` が必要であり、`POST_RESPONSE` の失敗によってコミット済みの呼び出しが再実行されることはありません）。403 では `onAccessDenied` が呼び出され、429 では `onRateLimited` が呼び出されます（秒単位の `error.details?.retryAfter` または `ctx.response?.headers?.['retry-after']` を読み取り、デフォルトは `60` 秒です。`503` では発火せず、`error.retryAfterMs` も読み取りません）。`ERROR` ステージに登録して使用します。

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
| `onSessionExpired` | — | 401 発生時にリフレッシュが失敗したときに呼び出されます |
| `onAccessDenied` | — | 403 発生時に `{ service, method, userId?, requiredPermissions?, details? }` を引数として呼び出されます |
| `onRateLimited` | — | 429 発生時に `retryAfter`（秒）を引数として呼び出されます |
| `maxRetries` | `1` | リフレッシュ＆リトライの最大試行回数 |
| `retryStatusCodes` | `[401]` | リフレッシュ＋リトライをトリガーするステータスコード |
| `emitEvents` | `true` | 認証クライアント上でイベントを発行するかどうか |

ショートハンドも用意されています。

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

`/middleware` サブパスからは、分類用ヘルパーである `errorStatus(error)`（マッピング済みの `httpStatus` より先に `TitanError.responseStatus` を確認します）、`isAuthError(error)`、`isRateLimitError(error)`（`errorStatus` と `isAuthError` は `@omnitron-dev/prism/netron` からも再エクスポートされています）に加え、`emitEvents: true` のときに発行されるイベント名定数 `AuthErrorEvents` もエクスポートされています。

### `createLoggingMiddleware` {#createloggingmiddleware}

登録先のステージに応じて、リクエストのメタデータ、レスポンス、またはエラーをログに出力します。`PRE_REQUEST`、トランスポート送出、`POST_RESPONSE`、`ERROR` はそれぞれ独立したパイプラインパスとして実行されるため、`PRE_REQUEST` に登録すると送信前にログが出力されます（トランスポートのレイテンシは計測範囲に含まれません）。必要に応じて個別のハンドラーを登録するか、`POST_RESPONSE` / `ERROR` に渡してください。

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

このほか、`Logger` インターフェース、`ConsoleLogger` クラス、`LogLevel` 型もエクスポートされています。

### `createTimingMiddleware` {#createtimingmiddleware}

`performance` API を介してミドルウェアステージの実行時間を計測し、コレクターに記録します。また、処理時間が遅いリクエストをフラグ付けすることもできます。トランスポートの実行は `PRE_REQUEST` の `next()` 内部ではなく、`PRE_REQUEST` と `POST_RESPONSE` のパスの間で行われるため、エンドツーエンドのトランスポートレイテンシを計測する場合は `POST_RESPONSE` ハンドラー内で `ctx.timing.start` を使用してください。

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
| `collector` | — | `MetricsCollector`。組み込みの `InMemoryMetricsCollector` が提供されています |
| `onMeasure` | — | 呼び出しごとに実行される `(metrics: PerformanceMetrics) => void` |
| `slowThreshold` | — | 低速リクエスト用コールバックを発火するしきい値（ミリ秒） |
| `onSlowRequest` | console.warn | `duration > slowThreshold` のときに呼び出されます |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

このほか、`MetricsCollector` / `PerformanceMetrics` 型と `InMemoryMetricsCollector` も（パッケージルートから）エクスポートされています。発行された `performance.measure` エントリを監視するための `createPerformanceObserver(cb)` も用意されていますが、こちらはパッケージルートではなく `/middleware` サブパス（`@omnitron-dev/netron-browser/middleware`）からのみエクスポートされています。

### `createErrorTransformMiddleware` {#createerrortransformmiddleware}

`try { return await next(); } catch (error)` 内でスローされたエラーを一貫した `NormalizedError` 形式に正規化し、（オプションで）エラーコードをユーザー向けメッセージにマッピングするラッパー型のヘルパーです。

:::warning{title="ラッパー型パイプライン専用"}
`createErrorTransformMiddleware` は `next()` からスローされたエラーを捕捉するため、`ctx.error` は読み取り**ません**。`HttpClient` および `WebSocketClient` は `ctx.error` がすでに設定された状態で `MiddlewareStage.ERROR` を独立したパスとして実行し（`ERROR` ハンドラーがスローしたエラーは破棄され、元のトランスポートエラーが再スローされます）、`HttpClient` や `WebSocketClient` に `createErrorTransformMiddleware` を登録しても何も行われません（no-op になります）。これらのクライアントでは、`ctx.error` を直接読み取る（たとえば Sentry への報告などに使う）`MiddlewareStage.ERROR` ハンドラーを作成し、`defaultErrorTransformer(ctx.error, { service: ctx.service, method: ctx.method, transport: ctx.transport })` を呼び出してください。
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
| ------ | ------- | ----- |
| `transformer` | `defaultErrorTransformer` | `(error, { service, method, transport }) => NormalizedError \| Error` |
| `onError` | — | 正規化されたエラーを引数として呼び出されます |
| `includeStack` | `true` | `error.stack` を含めるかどうか |
| `includeContext` | `true` | `service` / `method` を含めるかどうか |
| `errorMessages` | `{}` | エラーコード → メッセージのマップ |
| `skipServices` / `skipMethods` | `[]` | スキップリスト |

このほか、`defaultErrorTransformer`、`CommonErrorMessages`、および型ガード関数の `isRetryableError`、`isClientError`、`isServerError` もエクスポートされています。

### `createCsrfMiddleware` {#createcsrfmiddleware}

Cookie モード認証（T#176）向けの pre-request ミドルウェアです。CSRF Cookie を読み取り、`X-CSRF-Token` ヘッダーに同じ値を転記して送信します（ダブルサブミット）。ブラウザー環境外や Cookie が設定される前は no-op になります。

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
| `headerName` | `'X-CSRF-Token'` | 値を転記するヘッダー名 |
| `skipMethods` | `[]` | サーバー側で除外対象となっている `service.method` ペア |

Cookie トークントランスポートを使用する場合は、`createAuthMiddleware` と併用して登録してください。Bearer モードでは不要です。

## カスタムミドルウェア {#custom-middleware}

`(ctx, next)` の形式を満たす関数であれば、どのようなものでも動作します。`next()` の前に `ctx.request.headers` を読み書きし、その後に `ctx.response` / `ctx.error` を参照します。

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

**キャッシュヒット時にトランスポートをスキップする**（`skipRemaining` を設定し、`ctx.response` にレスポンスをセットします）。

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

**Sentry 向けのエラータグ付け**（`ERROR` ステージに登録し、`ctx.error` を直接参照します — トランスポートエラーは `next()` からスローされるのではなく、`ctx.error` を通じて渡されます）。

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

**設定で特定のサービスやメソッドに限定する**（`methods` は `service.method` ではなく、プレフィックスなしのメソッド名 `ctx.method` に一致します）。

```typescript
client.use(myMiddleware, {
  name: 'mutations-only',
  methods: /^(create|update|delete)$/,
});
```

## 実行順序のルール {#ordering-rules}

同一ステージ内では、`priority` の値が小さいものから順に実行されます（デフォルトは `100`）。
サービススコープおよびメソッドスコープのミドルウェアはグローバルミドルウェアと統合され、全体が `priority` 順で再ソートされます。典型的な順序は次のとおりです。

| ステージ | 優先度 | ミドルウェア | 理由 |
| ----- | -------- | ---------- | --- |
| pre-request | 10 | Auth | トランスポート前にトークンを付与 |
| pre-request | 20 | CSRF | CSRF ヘッダーを付与（Cookie モード） |
| pre-request | 30 | Timing (start) | 呼び出しの計測開始 |
| pre-request | 50 | Tenant / context | その他のリクエスト属性 |
| post-response | 30 | Logging | 最終ログ出力 |
| post-response | 50 | Timing (record) | レイテンシを記録 |
| error | 10 | Auth error handler | 401 時にリフレッシュして再試行 |
| error | 100 | Error transform | スローされたエラーを正規化 |
| error | 200 | Sentry | レポート送信後に再スロー |

## ミドルウェアではない機能 {#not-middleware}

ミドルウェアのように*見える*一部の機能は、このパッケージ内の別の場所で設定されます。それらに対応するミドルウェアファクトリを探さないでください。

### リトライ — `HttpClient` のオプション {#retry--an-httpclient-option}

リクエストのリトライはミドルウェアでは**ありません**。これは `HttpClient` の組み込みオプションです。`retry: true` と `maxRetries` を設定し、リトライ可能な各呼び出しに `{ idempotent: true }` を指定してください（`HttpClient` が非べき等な呼び出しを自動的にリトライすることはありません）。`HttpClient` は指数バックオフ（`Math.min(2 ** attempt * 1000, 30_000)` ミリ秒）を用いて**ネットワークレベルの `fetch()` の失敗のみ**をリトライします。HTTP `429`/`503` レスポンスのリトライや `retryAfterMs` の読み取りは行いません。ステータスを考慮した `429`/`503` のリトライおよび `Retry-After`（`retryAfterMs`）の下限値を使用するには、後述の Fluent HTTP インターフェース（`RetryManager` / `.retry({ ... })`）を使用してください。

```typescript
const client = new HttpClient({
  url: 'https://api.example.com',
  retry: true,
  maxRetries: 3,   // default 3 when retry is enabled
});

// Only calls marked idempotent are retried on transient failures:
const items = await client.invoke('Catalog', 'list', [], { idempotent: true });
```

クライアントの全オプションについては、[ブラウザクライアント](./browser.md)を参照してください。

### サーキットブレーカーとキャッシュ — Fluent HTTP インターフェース {#circuit-breaking--caching--the-fluent-http-interface}

サーキットブレーカーとレスポンスキャッシュは、ミドルウェアパイプラインではなく**高度な Fluent HTTP インターフェース**（`HttpRemotePeer` / `FluentInterface`、`@omnitron-dev/netron-http-core` と同じサーフェス）に属します。

- **キャッシュ** — `HttpCacheManager`、`CacheOptions`（および呼び出しごとの `.cache({ ... })` Fluent ビルダー）。
- **サーキットブレーカー** — `CircuitBreakerOptions`。
- **Fluent リトライ** — `attempts` フィールドを持つ `RetryOptions`（例: `.retry({ attempts: 3 })`）。この `attempts` フィールドは *Fluent* リトライ用のオプションであり、前述の `HttpClient` の `retry`/`maxRetries` オプションとは無関係である点、およびリトライ用ミドルウェアは存在しない点にご注意ください。

これらは高度な用途向けにパッケージルートからエクスポートされています（`HttpCacheManager`、`RetryManager`、`FluentInterface`、`CircuitBreakerOptions`、`CacheOptions`、`RetryOptions`）。これらについてはここではなく、Fluent インターフェースのドキュメントで解説しています。

## ベストプラクティス {#best-practices}

- **必ず `await next()` を呼び出してください。** 呼び出しを待機しない（fire-and-forget）実装にすると、実行順序が崩れ、レスポンスやエラーが失われます。
- **書き込み前に `ctx.request.headers` を初期化してください。** どちらも `undefined` の可能性があります（`ctx.request ??= {}; ctx.request.headers ??= {}`）。
- **`MiddlewareStage.ERROR` では、エラーの置き換えを期待せずに `ctx.error` を参照してください。** `HttpClient` および `WebSocketClient` は、`ERROR` ミドルウェアがスローしたエラーを破棄し、ステージ完了後に元のトランスポートエラーを再スローします。
- **ミドルウェアに名前を付けてください。** `config.name` は、パイプラインのミドルウェア別メトリクス（`getMetrics()`）に表示されます。
- **本番環境でペイロードをログ出力しないでください。** `logRequestPayload` をオフのままにするか、機密性の高い呼び出しには `skipServices` / `skipMethods` を使用してください。

## 関連項目 {#see-also}

- [ブラウザクライアント](./browser.md) — `retry` / `maxRetries` を含む `HttpClient` のオプション
- [認証](./auth.md) — `AuthenticationClient`、トークントランスポート、Cookie モード
- [エラーハンドリング](./errors.md) — エラーの型とコード
- [トランスポート](./transports.md) — ミドルウェアがラップする対象
