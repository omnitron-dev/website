---
sidebar_position: 9
id: "ja/frontend/netron/errors"
slug: "/ja/docs/frontend/netron/errors"
title: "エラーハンドリング"
description: "通信経路上の型付きエラー、リトライの分類、リカバリパターンについて解説します。"
locale: "ja"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# エラーハンドリング {#error-handling}

リモートエラーの形状は、デフォルトのブラウザ用 `HttpClient` とバイナリ／ピアトランスポートの間で異なります。

- **デフォルトの `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）は、サーバーによる拒否時に `HttpRefusalError` インターフェース（`{ status?, code?, details?, retryAfterMs? }`、ランタイムクラスではなく**型のみ**としてエクスポート）に一致するプレーンな `Error` をスローします。`code` は文字列（`'404'` などの HTTP ステータス文字列、またはビジネス上の `details.errorCode`）となります。タイムアウトや fetch の失敗時には、`code: 'TIMEOUT'` または `code: 'NETWORK_ERROR'` を持つプレーンな `Error` をスローします。
- **バイナリの `WebSocketClient`** および下位の **`HttpRemotePeer` / `HttpConnection`** は、（数値の `ErrorCode` を保持する）`TitanError` インスタンスを再構築し、`NetworkError` / `TimeoutError` を発生させます。

HTTP クライアント上で `instanceof TitanError` を前提とするのではなく、HTTP ステータス（`@omnitron-dev/netron-browser/middleware` の `errorStatus(e)`）で分岐するか、`code` を確認してください。

## TitanError と `errorStatus` {#titanerror}

`TitanError` と `ErrorCode` はパッケージルートではなく `/errors` サブパスから提供されます。パッケージルートからは `WebSocketClient` や `HttpRemotePeer` が使用するトランスポート層のエラー（`NetronError`、`ConnectionError`、`TimeoutError` など）がエクスポートされ、`/errors` からは `TitanError`、`ErrorCode`、`Errors` ファクトリ、および `toTitanError` が提供されます。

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

Node およびブラウザ用の HTTP クライアントは、`netron-protocol` 内のデコーダー（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）を共有しています。ピア、接続、およびリクエスト単位のヒント経路では、数値コード、10 進数コード文字列、および `FORBIDDEN` のような共有シンボルコードが保持されます。アプリケーション固有のシンボルは `details.errorCode` に格納され、その数値カテゴリは HTTP ステータスから決まります。
`TitanError.responseStatus` は、マッピングされた `httpStatus` とは別に実際の HTTP トランスポートステータスを記録します（HTTP 503 ペイロード内のレート制限コードが実行前の 429 拒否になりすますのを防ぐため、RPC ワイヤーエンベロープからは省略されます）。HTTP `429` および `503` レスポンスでは、`decodeHttpError` が `parseRetryAfterMs` 経由で `Retry-After` を解析し、より長い待機ウィンドウを `details.retryAfter` にマージします。`retryDelayFloorMs(error)` は統合されたミリ秒単位の下限値を計算し（不正な値や負の値の場合はリトライ呼び出し側が即座にタイマーをスケジュールしないよう `Infinity` を返します）、`TitanError.getRetryStrategy()` は `2_147_483_647` ms を超える遅延を拒否します。また、`HttpClient` は `HttpRefusalError` TypeScript インターフェース（`@omnitron-dev/netron-browser` および `/client` からエクスポート）も提供します。これは、相関 ID のない HTTP `429`/`503` ゲートウェイ拒否（`id`/`data`/`result` を伴わない `{ success: false, error }`）に任意の `retryAfterMs` を付加したプレーンな `Error` 拒否を表す一方で、混在した RPC エンベロープは `InvalidResponseError` として厳格に拒否します。
不正なコードは失敗カテゴリにフォールバックし、`NaN` や成功ステータスにはなりません。
`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id`、および `X-Span-Id` は、認証失敗やレート制限失敗を含め、診断用にエラーオブジェクト上で引き続き参照可能です。

権限拒否は 403 のままであり、オーソリティの障害は 503 のままです。この区別は、オペレーターに表示されるメッセージと、エージェントが下せる判断の両方を左右します。
拒否されたミューテーションを繰り返したり、タイムアウトをキャンセルの証拠として解釈したりしないでください。
リクエストのデッドラインにはヘッダーの受信だけでなくボディの読み取りも含まれます。1 つのリクエストが期限切れになっても、同じ接続上の別のリクエストはキャンセルされません。

## トランスポート層のエラー {#transport-level-errors}

サーバーの `TitanError` システムに由来しないエラーです。

| クラス | 発生タイミング | リカバリ可能か？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解決失敗、接続拒否、ブラウザのオフライン | ✓（多くの場合） |
| `TimeoutError` | リクエストが `timeout` を超過 | ⚠（場合による） |
| `ConnectionError` | WS アップグレード失敗、HTTP 証明書無効 | ✗ |
| `TransportError` | 汎用的なトランスポート層の失敗 | ⚠ |

これらは、他の Netron エラークラス（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）とともにパッケージルートからエクスポートされます。

> `CircuitOpenError` というクラスは**存在しません**。fluent HTTP インターフェースのサーキットブレーカーがオープン状態のときは、`code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）を持つ `TitanError` がスローされます。クラスではなくコードを確認してください。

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

ミューテーションの場合は次のようになります。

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

## サーバー側のバリデーションエラー {#server-side-validation-errors}

`ValidationMiddleware` でラップされたサービスが `ValidationError`（`422`）で拒否した場合、エラーの `details.errors` 配下にフィールド単位の詳細が含まれます（`ValidationMiddleware` を使用しない組み込みの Netron `@Contract` 入力バリデーションでは、最小限のメッセージを含む `400 INVALID_ARGUMENT` が返される点に注意してください。詳しくは [Titan / バリデーション](../../titan/validation/overview.md) を参照してください）。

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

エラーはクライアント側のエラーとまったく同じように該当する `<Field>` の下に表示され、特別な UI パスは不要です。

## リトライの分類 {#retry-classification}

fluent HTTP インターフェースのリトライ（`.retry({ ... })` 経由の `RetryOptions`）には、リクエストがサーバーに到達していないことが確実な失敗と、処理された可能性がある*曖昧な*失敗を分類するデフォルトの `shouldRetry` が組み込まれています。曖昧な失敗は、**呼び出しを `idempotent: true` とマークした場合にのみ**リトライされるため、ミューテーションが暗黙のうちに再実行されることはありません。

| 失敗 | デフォルトでリトライされるか？ | 理由 |
| ------- | :-----------------: | --- |
| 接続拒否 / DNS / 到達不能 | ✓ | リクエストがサーバーに到達していないことが確実であるため |
| `429 TOO_MANY_REQUESTS` | `idempotent` の場合のみ | ハンドラーや呼び出し後フックが書き込みコミット後に `429` を返すことがあるため。`Retry-After`（`retryDelayFloorMs`）を尊重します |
| 接続リセット / タイムアウト | `idempotent` の場合のみ | 曖昧 — すでに処理されている可能性があるため |
| `5xx`（サーバー） / `408` | `idempotent` の場合のみ | 曖昧 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent` の場合のみ | 曖昧 |
| その他の `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 決定論的なクライアントエラー — 再試行しても結果は変わらないため |
| `TypeError` / `ReferenceError` | ✗ | プログラミング上のバグ |
| `401 UNAUTHORIZED` | 特殊 | 認証エラーミューテータ（ミドルウェア）がトークンをリフレッシュして 1 回だけ再実行します（リトライとは別機構） |

リトライの分類においては、（存在する場合）トランスポートの `responseStatus` がデコードされたエラーコードよりも優先され、`maxDelay` または `2_147_483_647` ms を超える `Retry-After` 遅延は無期限に待機せず即座に拒否されます。

カスタムの `shouldRetry` を指定するとゲート判定を完全に上書きでき、判断を自前で制御できます（シグネチャは `(error, attempt) => boolean | Promise<boolean>` です）。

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
  .findById(id);
```

## サーキットブレーカーの統合 {#circuit-breaker-integration}

サーキットブレーカーはミドルウェア**ではなく**、`CircuitBreakerOptions` で設定された `RetryManager`（fluent HTTP インターフェース）上に配置されます。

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
await users.retry({ attempts: 3 }).findById(id);
```

ブレーカーは **`execute()` が開始される前**にチェックされます（実行中のリトライでは `circuitRevision` を確認し、別の呼び出しがブレーカーをトリップさせたかどうかを検出します）。オープン状態のあいだ、呼び出しはフェイルファストし、`RetryManager` はリクエストを試行せずに `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）の `TitanError` をスローします。`cooldownTime` の経過後、ブレーカーは `half-open` に移行し、プローブが `successThreshold` 回（デフォルト `3` 回）連続で成功するとクローズします。`CircuitOpenError` クラスは存在しないため、コードで判定してください。

## エラー UI パターン {#error-ui-patterns}

### インラインフォームエラー（ミューテーション） {#inline-form-errors-mutations}

`FormAlert` はメッセージを **children** として受け取り、`error` prop は存在しません。この違いは見た目以上に重要です。コンポーネントはアンマウントするのではなく空の children のままレンダリングされるため（条件付きスロットによるレイアウトシフトが発生しません）、`role="alert"`、`aria-live="assertive"`、および `aria-atomic="true"` によって自身を通知します。そのため、存在しない prop にエラーオブジェクトを渡すと、スクリーンリーダーが空として読み上げるアラートが生成され、本来エラーを伝えるべき場面で無音になってしまいます。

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

**バックグラウンドイベント**（自動保存の失敗、Webhook のエラー）にはトーストを、主要コンテンツにはページレベルのカードを、フォーム送信にはインラインアラートを使用します。

## Error Boundary {#error-boundaries}

同期的なレンダリングエラー（適切なデータフェッチを行っていれば稀です）に対する処理です。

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

Error Boundary が捕捉するのは**レンダリング時**のエラーのみです。非同期の失敗は標準の `useQuery` の `error` フローを経由します。

## グローバルエラーハンドリング {#global-error-handling}

`NetronClient` と `HttpClient` は `.on('error', ...)` リスナーを公開していません（また、`WebSocketClient` / `NetronReactClient` は RPC コンテキストを持たないソケット接続エラーに対してのみ `'error'` を発行します）。すべての呼び出しにわたって RPC の失敗をグローバルに監視するには、`MiddlewareStage.ERROR` ハンドラー（または 401/403/429 処理用の `createAuthErrorMiddleware`）を登録します。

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

使用は控えめにしてください。ほとんどのエラーは、より豊富なコンテキストが得られる呼び出し元で処理すべきです。

## Sentry へのレポート送信 {#reporting-to-sentry}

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

ノイズをフィルタリングしてください。`NOT_FOUND` や `UNAUTHORIZED` はバグではないため、レポートしないでください。

## アンチパターン {#anti-patterns}

- **ステータス／コードを確認せずに汎用的な `Error` としてキャッチすること。** 401/403/404/422/503 を正確にルーティングできるよう、`errorStatus(e)` を使用してください（または、バイナリ／ピアトランスポートでは `e instanceof TitanError` を、`HttpClient` では `(e as HttpRefusalError).status` を確認してください）。
- **すべてのエラーを「Something went wrong」にマッピングすること。** ユーザーに実行可能な情報が得られません。`code` を確認して適切にルーティングしてください。
- **`4xx` に対してリトライすること。** 解決にはならず、ユーザーの忍耐を完全に損ないます。
- **クライアント側で `TitanError` の詳細をすべてログ出力すること。** サーバー側の詳細には機密情報が含まれる可能性があるため、`code` と `message` のみをログ出力してください。
- **登録せずにカスタムエラークラスをスローすること。** ワイヤーフォーマットでは受信側が認識しているクラスのみが保持されます。アプリ固有のエラーについては `TitanError` を継承し、双方で同じ定義をインポートするようにしてください。
- **`useQuery` にエラー UI を用意しないこと。** バックエンド障害時にユーザーに無限のスピナーが表示され続けます。常に `isError` を処理してください。

## ベストプラクティス {#best-practices}

- **`message` ではなく `code` で分岐する。** メッセージは人間が読むためのものであり、コードが安定した識別子です。
- **フィールド単位のエラーはフィールドの横に**、フォーム全体のエラーはフォームの上に、一時的／バックグラウンドのエラーはトーストに表示する。
- **グローバルなレポート送信には `sentryMiddleware` を一度だけ組み込み**、UI の制御は各呼び出し元に任せる。
- **リトライとサーキットブレーカーを組み合わせる。** 不調なバックエンドへのリトライによる障害負荷の増幅を防ぐため、`RetryManager` に `circuitBreaker` を設定してください。
- **べき等な呼び出しには `idempotent: true` をマークする。** デフォルトの fluent リトライは、べき等な呼び出しに対してのみ曖昧な失敗（`429`、`5xx`、`408`、リセット、タイムアウト）をリトライするため、ミューテーションの安全性が保たれます。
- **`TOO_MANY_REQUESTS` では `Retry-After` を尊重する。** fluent な `RetryManager` はこれを自動的に読み取りますが、独自のリトライループを記述する場合は手動で対応してください。

## 関連項目 {#see-also}

- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — サーバー側エラーの完全なリファレンス
- [ブラウザクライアント / Fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent なリトライとサーキットブレーキング
- [ミドルウェア / ミドルウェアではない機能](./middleware.md#not-middleware) — リトライ／キャッシュ／サーキットブレーキングがミドルウェアではない理由
- [認証 / 401 ハンドリング](./auth.md#auto-refresh-flow)
