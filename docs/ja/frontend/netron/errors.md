---
sidebar_position: 9
id: "ja/frontend/netron/errors"
slug: "/ja/docs/frontend/netron/errors"
title: "エラーハンドリング"
description: "ワイヤ上の型付きエラー、リトライ分類、リカバリパターン。"
locale: "ja"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# エラーハンドリング {#error-handling}

リモートのエラー形式は、デフォルトのブラウザ `HttpClient` とバイナリ／ピアトランスポートの間で異なります。

- **デフォルトの `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）は、サーバーによる拒否に対して `HttpRefusalError` インターフェース（`{ status?, code?, details?, retryAfterMs? }`、ランタイムクラスではなく**型のみ**としてエクスポート）に一致するプレーンな `Error` をスローし、文字列の `code`（`'404'` などの HTTP ステータス文字列やビジネス上の `details.errorCode`）を持ちます。タイムアウトとフェッチの失敗は、`code: 'TIMEOUT'` または `code: 'NETWORK_ERROR'` を持つプレーンな `Error` をスローします。
- **バイナリ `WebSocketClient`** および下位の **`HttpRemotePeer` / `HttpConnection`** は、（数値の `ErrorCode` を保持する）`TitanError` インスタンスを再構築し、`NetworkError` / `TimeoutError` を発生させます。

HTTP クライアント上で `instanceof TitanError` を前提とするのではなく、HTTP ステータス（`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)`）で分岐するか `code` を確認してください。

## TitanError と `errorStatus` {#titanerror}

`TitanError` と `ErrorCode` はパッケージルートではなく `/errors` サブパスから提供されます。ルートからは `WebSocketClient` および `HttpRemotePeer` が使用するトランスポートレベルのエラー（`NetronError`、`ConnectionError`、`TimeoutError`、…）がエクスポートされ、`/errors` には `TitanError`、`ErrorCode`、`Errors` ファクトリ、および `toTitanError` が含まれます。

`errorStatus(e)` を使用すると、`HttpClient`（`HttpRefusalError`）と `WebSocketClient` / `HttpRemotePeer`（`TitanError`）の両方で同じように動作します。

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

`ErrorCode` 列挙型の全一覧は HTTP ステータスコードに対応しています。完全なリファレンスについては [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) を参照してください。

## HTTP エラーコントラクト {#http-error-contract}

Node およびブラウザの HTTP クライアントは、`netron-protocol` のデコーダ（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）を共有します。ピア、接続、およびリクエストごとのヒントのパスでは、数値コード、10 進数コード文字列、`FORBIDDEN` などの共有シンボリックコードが保持されます。アプリケーション固有のシンボルは `details.errorCode` に格納され、その数値カテゴリは HTTP ステータスから取得されます。
`TitanError.responseStatus` は、マッピングされた `httpStatus` とは別に実際の HTTP トランスポートステータスを記録します（HTTP 503 ペイロード内のレート制限コードが実行前の 429 拒否になりすますことができないよう、RPC ワイヤエンベロープからは省略されます）。HTTP `429` および `503` レスポンスでは、`decodeHttpError` が `parseRetryAfterMs` 経由で `Retry-After` を解析し、より長いウィンドウを `details.retryAfter` にマージします。`retryDelayFloorMs(error)` は結合されたミリ秒単位の下限値を計算し（不正な値や負の値に対してはリトライ呼び出し側が即座にタイマーをスケジュールしないよう `Infinity` を返します）、`TitanError.getRetryStrategy()` は `2_147_483_647` ms を超える遅延を拒否します。`HttpClient` はまた、`HttpRefusalError` TypeScript インターフェース（`@omnitron-dev/netron-browser` および `/client` から）をエクスポートし、相関のない HTTP `429`/`503` ゲートウェイ拒否（`id`/`data`/`result` を持たない `{ success: false, error }`）を含むプレーンな `Error` 拒否をオプションの `retryAfterMs` とともに表現しつつ、混在した RPC エンベロープを `InvalidResponseError` で厳格に拒否します。
不正なコードは失敗カテゴリにフォールバックし、`NaN` や成功ステータスにはなりません。
`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id`、および `X-Span-Id` は、認証失敗やレート制限失敗を含め、診断用にエラー上で引き続き利用可能です。

権限拒否は 403 のまま、オーソリティの障害は 503 のまま維持されます。この区別により、オペレーターに表示されるメッセージとエージェントが下せる判断の両方が制御されます。拒否されたミューテーションを繰り返したり、タイムアウトをキャンセルの証拠と解釈したりしないでください。リクエストのデッドラインにはヘッダーの受信だけでなくボディの読み取りも含まれ、期限切れになった 1 つのリクエストが同じ接続上の別のリクエストをキャンセルすることはありません。

## トランスポートレベルのエラー {#transport-level-errors}

サーバーの `TitanError` システムに由来しないエラーです。

| クラス | 発生タイミング | リカバリ可能か？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、接続拒否、ブラウザオフライン | ✓（多くの場合） |
| `TimeoutError` | リクエストが `timeout` を超過 | ⚠（場合による） |
| `ConnectionError` | WS アップグレード失敗、HTTP 証明書無効 | ✗ |
| `TransportError` | 汎用的なトランスポート層の失敗 | ⚠ |

これらは他の Netron エラークラス（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）とともにパッケージルートからエクスポートされます。

> `CircuitOpenError` クラスは**存在しません**。fluent HTTP インターフェースのサーキットブレーカーが開いている場合、これは `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）を持つ `TitanError` をスローします。クラスではなくコードを確認してください。

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## `useQuery` / `useMutation` におけるエラー {#errors-in-usequery--usemutation}

エラーは `error` に格納されます。

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

ミューテーションの場合は次のとおりです。

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## サーバー側バリデーションエラー {#server-side-validation-errors}

`ValidationMiddleware` でラップされたサービスが `ValidationError`（`422`）で拒否すると、エラーは `details.errors` 配下にフィールド単位の詳細を保持します（なお、`ValidationMiddleware` なしの組み込み Netron `@Contract` 入力バリデーションは、最小限のメッセージとともに `400 INVALID_ARGUMENT` を返します。[Titan / バリデーション](../../titan/validation/overview.md) を参照してください）。

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

これらをフォームフィールドにマッピングします。

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

エラーはクライアント側のエラーとまったく同じように、対応する `<Field>` の下に表示されます。特別な UI パスは不要です。

## リトライ分類 {#retry-classification}

fluent HTTP インターフェースのリトライ（`.retry({ ... })` 経由の `RetryOptions`）には、リクエストがサーバーに到達していないことが証明できる失敗と、処理された可能性がある*曖昧（ambiguous）*な失敗とによって分類するデフォルトの `shouldRetry` が備わっています。曖昧な失敗は、**呼び出しを `idempotent: true` とマークした場合にのみ**リトライされるため、ミューテーションが暗黙のうちに再実行されることはありません。

| 失敗 | デフォルトでリトライされるか？ | 理由 |
| ------- | :-----------------: | --- |
| 接続拒否 / DNS / 到達不能 | ✓ | リクエストがサーバーに到達していないことが証明できる |
| `429 TOO_MANY_REQUESTS` | `idempotent` の場合のみ | ハンドラーまたは呼び出し後フックが書き込みをコミットした後に `429` を返すことがある。`Retry-After`（`retryDelayFloorMs`）を尊重する |
| 接続リセット / タイムアウト | `idempotent` の場合のみ | 曖昧 — すでに処理された可能性がある |
| `5xx`（サーバー）/ `408` | `idempotent` の場合のみ | 曖昧 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent` の場合のみ | 曖昧 |
| その他の `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 決定論的なクライアントエラー — 変化しない |
| `TypeError` / `ReferenceError` | ✗ | プログラミング上のバグ |
| `401 UNAUTHORIZED` | 特殊扱い | 認証エラーミドルウェアがトークンを更新して 1 回再呼び出しする（リトライとは別扱い） |

（存在する場合）トランスポートの `responseStatus` はリトライの分類時にデコードされたエラーコードよりも優先され、`maxDelay` または `2_147_483_647` ms を超える `Retry-After` 遅延は、無期限に待機するのではなく即座に拒否されます。

カスタムの `shouldRetry` はゲートを完全にオーバーライドし、判断を完全に委ねます（シグネチャは `(error, attempt) => boolean | Promise<boolean>` です）。

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## サーキットブレーカー統合 {#circuit-breaker-integration}

サーキットブレーカーはミドルウェアでは**ありません**。`CircuitBreakerOptions` を設定した `RetryManager`（fluent HTTP インターフェース）上に配置されます。

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

ブレーカーは**各試行の前**にチェックされます。開いている間、呼び出しはフェイルファストし、`RetryManager` はリクエストを試行せずに `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）を持つ `TitanError` をスローします。`cooldownTime` の経過後に 1 回のプローブが実行され、成功するとブレーカーが閉じます。`CircuitOpenError` クラスはありません — コードで一致判定を行ってください。

## エラー UI パターン {#error-ui-patterns}

### インラインフォームエラー（ミューテーション） {#inline-form-errors-mutations}

`FormAlert` はメッセージを **children** として受け取り、`error` プロパティは存在しません。この違いは見た目以上に重要です。コンポーネントはアンマウントするのではなく空の children でレンダリングされ（そのため条件付きスロットによるレイアウトシフトが発生しません）、`role="alert"`、`aria-live="assertive"`、および `aria-atomic="true"` によって自身を通知します。したがって、存在しないプロパティにエラーオブジェクトを渡すと、スクリーンリーダーが空として読み上げるアラートが生成され、失敗が表示されるべき場所で無音になってしまいます。

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### ページレベルのエラー（クエリ失敗） {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### トースト（バックグラウンドの失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

**バックグラウンドイベント**（自動保存の失敗、Webhook エラー）にはトーストを、主要コンテンツにはページレベルのカードを、フォーム送信にはインラインアラートを使用してください。

## エラーバウンダリ {#error-boundaries}

同期的なレンダリングエラー向けです（適切なデータフェッチを行っていれば稀です）。

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

バウンダリが捕捉するのは**レンダリング時**のエラーのみです。非同期の失敗は標準の `useQuery` の `error` フローを通ります。

## グローバルエラーハンドリング {#global-error-handling}

`NetronClient` と `HttpClient` は `.on('error', ...)` リスナーを公開していません（また、`WebSocketClient` / `NetronReactClient` は RPC コンテキストを持たないソケット接続エラーに対してのみ `'error'` を発行します）。すべての呼び出しにわたって RPC の失敗をグローバルに監視するには、`MiddlewareStage.ERROR` ハンドラー（または 401/403/429 ハンドリング用の `createAuthErrorMiddleware`）を登録してください。

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

使用は控えめにしてください — ほとんどのエラーは、より豊富なコンテキストがある呼び出し元で処理されるべきです。

## Sentry への報告 {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

ノイズをフィルタリングしてください — `NOT_FOUND` や `UNAUTHORIZED` はバグではないため報告しないでください。

## アンチパターン {#anti-patterns}

- **ステータス／コードを確認せずに `Error` を汎用的にキャッチすること。** 401/403/404/422/503 が正確にルーティングされるよう、`errorStatus(e)` を使用してください（またはバイナリ／ピアトランスポートでは `e instanceof TitanError` を、HttpClient では `(e as HttpRefusalError).status` を確認してください）。
- **すべてのエラーを「問題が発生しました」にマッピングすること。** ユーザーに実行可能な情報が伝わらないため、`code` を確認して適切にルーティングしてください。
- **`4xx` でリトライすること。** 効果がなく、ユーザーを待たせて苛立たせるだけです。
- **クライアント側で `TitanError` の詳細すべてをログ出力すること。** サーバー側の詳細には機密情報が含まれる可能性があるため、`code` + `message` をログ出力してください。
- **登録せずにカスタムエラークラスをスローすること。** ワイヤフォーマットは受信側が認識しているクラスのみを保持します。アプリ固有のエラーについては `TitanError` を継承し、双方が同じ定義をインポートするようにしてください。
- **`useQuery` にエラー UI を用意しないこと。** バックエンド障害時にユーザーに無限スピナーが表示されてしまいます。常に `isError` を処理してください。

## ベストプラクティス {#best-practices}

- **`message` ではなく `code` で分岐する。** メッセージは人間が読むためのものであり、コードは安定しています。
- **フィールド単位のエラーはフィールドの隣に**、フォーム単位のエラーはフォームの上に、一時的／バックグラウンドのエラーはトーストに表示する。
- **グローバルな報告のために `sentryMiddleware` を一度だけ組み込み**、UI の処理は呼び出し元に任せる。
- **リトライとサーキットブレーカーを組み合わせる。** 障害中のバックエンドに対してリトライが負荷を増幅させないよう、`RetryManager` に `circuitBreaker` を設定してください。
- **冪等な呼び出しには `idempotent: true` をマークする。** デフォルトの fluent リトライは、曖昧な失敗（`429`、`5xx`、`408`、リセット、タイムアウト）を冪等な呼び出しに対してのみリトライするため、ミューテーションは安全に保たれます。
- **`TOO_MANY_REQUESTS` では `Retry-After` を尊重する。** fluent `RetryManager` はこれを自動的に読み取りますが、独自のリトライループを書く場合は手動で対応してください。

## 関連項目 {#see-also}

- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — サーバー側エラーの完全なリファレンス
- [ブラウザクライアント / fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent リトライとサーキットブレーキング
- [ミドルウェア / ミドルウェアではないもの](./middleware.md#not-middleware) — リトライ／キャッシュ／サーキットブレーキングがミドルウェアではない理由
- [認証 / 401 ハンドリング](./auth.md#auto-refresh-flow)
