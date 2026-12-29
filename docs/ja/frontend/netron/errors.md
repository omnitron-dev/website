---
sidebar_position: 9
id: "ja/frontend/netron/errors"
slug: "/ja/docs/frontend/netron/errors"
title: "エラーハンドリング"
description: "ネットワーク越しに送られる型付きエラー、リトライ分類、およびリカバリパターンについて説明します。"
locale: "ja"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# エラーハンドリング {#error-handling}

リモートの失敗では `TitanError` と安定した数値 `code` を使用します。バイナリ RPC は登録済みのコンストラクタを復元できますが、HTTP クライアントはサーバー側の元のサブクラスを保持するとは限りません。分岐にはコンストラクタ名やメッセージではなく、`code` を使用してください。

## TitanError {#titanerror}

`TitanError` と `ErrorCode` はパッケージルートではなく `/errors` サブパスから提供されます。パッケージルートではトランスポートレベルのエラー（`NetronError`、`ConnectionError`、`TimeoutError` など）— つまりクライアント自身が送出するエラー — をエクスポートし、`/errors` では `ErrorCode`、`Errors` ファクトリ、`toTitanError` を含むサーバーから送信されるエラーを扱います。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

完全な `ErrorCode` 列挙型は HTTP ステータスコードに対応しています。完全なリファレンスについては、[Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx)を参照してください。

## HTTP エラーコントラクト {#http-error-contract}

Node およびブラウザの HTTP クライアントは、`netron-protocol` 内のデコーダー（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）を共有しています。ピア、接続、およびリクエストごとのヒントパスでは、数値コード、10 進数のコード文字列、および `FORBIDDEN` などの共有シンボルコードが保持されます。アプリケーション固有のシンボルは `details.errorCode` に保持され、その数値カテゴリは HTTP ステータスから決定されます。`TitanError.responseStatus` はマッピングされた `httpStatus` とは別に実際の HTTP トランスポートステータスを記録します（HTTP 503 ペイロード内のレート制限コードが実行前の 429 拒否として誤認されないよう、RPC ワイヤエンベロープからは省略されます）。HTTP `429` および `503` レスポンスでは、`decodeHttpError` が `parseRetryAfterMs` を介して `Retry-After` を解析し、より長いウィンドウを `details.retryAfter` にマージします。`retryDelayFloorMs(error)` は合算されたミリ秒単位の下限を計算し（不正な値や負の値の場合はリトライ呼び出し側が即座にタイマーをスケジュールしないよう `Infinity` を返します）、`TitanError.getRetryStrategy()` は `2_147_483_647` ms を超える遅延を拒否します。
不正なコードは失敗カテゴリにフォールバックし、`NaN` や成功ステータスになることはありません。
認証およびレート制限の失敗を含む診断のため、`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id`、`X-Span-Id` はエラー上で引き続き利用できます。

権限拒否は引き続き 403 であり、オーソリティの障害は引き続き 503 です。この区別は、オペレーターに表示されるメッセージと、エージェントが行う判断の両方を制御します。
拒否されたミューテーションを再試行したり、タイムアウトをキャンセルの証拠として解釈したりしないでください。
リクエストのデッドラインには、ヘッダーの受信だけでなくボディの読み取りも含まれます。1 つのリクエストが期限切れになっても、同じ接続上の別のリクエストはキャンセルされません。

## トランスポートレベルのエラー {#transport-level-errors}

サーバーの `TitanError` システムに由来しないエラーは以下のとおりです。

| クラス | 発生タイミング | リカバリ可能か |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解決の失敗、接続拒否、ブラウザのオフライン | ✓（多くの場合） |
| `TimeoutError` | リクエストが `timeout` を超過 | ⚠（場合による） |
| `ConnectionError` | WS アップグレードの失敗、HTTP 証明書の無効 | ✗ |
| `TransportError` | 一般的なトランスポート層の失敗 | ⚠ |

これらは、他の Netron エラークラス（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）とともにパッケージルートからエクスポートされます。

> `CircuitOpenError` クラスは**存在しません**。fluent HTTP インターフェースのサーキットブレーカーが開いている場合、`code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）の `TitanError` がスローされます。クラスではなくコードを確認してください。

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

ミューテーションの場合は次のとおりです。

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## サーバー側のバリデーションエラー {#server-side-validation-errors}

サーバーの `@Validate({ input: schema })` が拒否すると、エラーにはフィールドレベルの詳細が含まれます。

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
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

クライアント側のエラーとまったく同じように、対応する `<Field>` の下にエラーが表示されます。特別な UI パスは不要です。

## リトライ分類 {#retry-classification}

fluent HTTP インターフェースのリトライ（`.retry({ ... })` 経由の `RetryOptions`）にはデフォルトの `shouldRetry` が組み込まれており、リクエストが確実にサーバーに到達しなかった失敗と、処理された可能性がある*曖昧な*失敗を分類します。曖昧な失敗は、**呼び出しに `idempotent: true` を指定した場合にのみ**リトライされるため、ミューテーションが暗黙的に再実行されることはありません。

| 失敗の種類 | デフォルトでリトライされるか | 理由 |
| ------- | :-----------------: | --- |
| 接続拒否 / DNS / 到達不能 | ✓ | リクエストがサーバーに到達しなかったことが確実なため |
| `429 TOO_MANY_REQUESTS` | `idempotent` の場合のみ | ハンドラーまたは呼び出し後フックが書き込みをコミットした後に `429` を返す可能性があるため。`Retry-After`（`retryDelayFloorMs`）を尊重します |
| 接続リセット / タイムアウト | `idempotent` の場合のみ | 曖昧 — 処理された可能性があります |
| `5xx`（サーバー） / `408` | `idempotent` の場合のみ | 曖昧 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent` の場合のみ | 曖昧 |
| その他の `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 決定論的なクライアントエラー — リトライしても変わりません |
| `TypeError` / `ReferenceError` | ✗ | プログラミング上のバグ |
| `401 UNAUTHORIZED` | 特殊 | 認証エラーミドルウェアがトークンを更新して 1 回再呼び出しします（リトライとは別） |

リトライを分類する際、トランスポートの `responseStatus`（存在する場合）はデコードされたエラーコードよりも優先され、`maxDelay` または `2_147_483_647` ms を超える `Retry-After` 遅延は、無期限に待機するのではなく即座に拒否されます。

カスタムの `shouldRetry` を指定するとこの判定ゲートが完全に上書きされ、判断を自身で制御できます（シグネチャは `(error, attempt) => boolean | Promise<boolean>`）。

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

## サーキットブレーカーの統合 {#circuit-breaker-integration}

サーキットブレーカーはミドルウェア**ではなく**、`CircuitBreakerOptions` を設定した `RetryManager`（fluent HTTP インターフェース）上に存在します。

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

ブレーカーは**各試行の前**にチェックされます。開いている間は呼び出しがフェイルファストし、`RetryManager` はリクエストを試行せずに `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）の `TitanError` をスローします。`cooldownTime` の経過後に 1 回プローブが実行され、成功するとブレーカーが閉じます。`CircuitOpenError` クラスは存在しないため、コードで一致させてください。

## エラー UI パターン {#error-ui-patterns}

### インラインフォームエラー（ミューテーション） {#inline-form-errors-mutations}

`FormAlert` はメッセージを **children** として受け取り、`error` prop はありません。この違いは見た目以上に重要です。コンポーネントはアンマウントするのではなく空の children でレンダリングされるため（条件付きスロットによってレイアウトシフトが発生しません）、`role="alert"`、`aria-live="assertive"`、`aria-atomic="true"` を指定して自身を通知します。そのため、存在しない prop にエラーオブジェクトを渡すと、スクリーンリーダーが空として読み上げるアラートが生成され、失敗があるべき場所で無音になってしまいます。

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

### ページレベルエラー（クエリ失敗） {#page-level-error-query-failure}

```tsx
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### トースト（バックグラウンド失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**バックグラウンドイベント**（自動保存の失敗、Webhook のエラー）にはトーストを、主要コンテンツにはページレベルカードを、フォーム送信にはインラインアラートを使用してください。

## エラーバウンダリ {#error-boundaries}

同期的なレンダリングエラー（適切なデータフェッチを行っていれば稀です）の場合：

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

バウンダリは**レンダリング時**のエラーのみを捕捉します。非同期の失敗は標準の `useQuery` の `error` フローを通ります。

## グローバルエラーハンドリング {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

使用は控えめにしてください。ほとんどのエラーは、より豊富なコンテキストを持つ呼び出し元で処理すべきです。

## Sentry へのレポート {#reporting-to-sentry}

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

- **`Error` を汎用的にキャッチすること。** 型付きの識別情報が失われます。必ず `instanceof TitanError` を確認してください。
- **すべてのエラーを「Something went wrong」にマッピングすること。** ユーザーに実行可能な情報が伝わりません。`code` を確認して適切にルーティングしてください。
- **`4xx` でリトライすること。** 改善しませんし、ユーザーの忍耐をすり減らすだけです。
- **クライアント側で `TitanError` の詳細をすべてログ出力すること。** サーバーの詳細には機密情報が含まれる可能性があるため、`code` + `message` をログ出力してください。
- **登録せずにカスタムエラークラスをスローすること。** ワイヤフォーマットでは受信側が認識しているクラスのみが保持されます。アプリ固有のエラーには `TitanError` を継承し、双方が同じ定義をインポートするようにしてください。
- **`useQuery` のエラー UI を用意しないこと。** バックエンドの失敗時にユーザーに無限のスピナーが表示されてしまいます。必ず `isError` を処理してください。

## ベストプラクティス {#best-practices}

- **`message` ではなく `code` で分岐する。** メッセージは人間が読むためのものであり、コードは安定しています。
- **フィールドレベルのエラーはフィールドの横に**、フォームレベルのエラーはフォームの上に、一時的・バックグラウンドのエラーはトーストに表示する。
- **グローバルなレポートには `sentryMiddleware` を 1 度だけ接続し**、UI の処理は呼び出し元に任せる。
- **リトライとサーキットブレーカーを組み合わせる。** 不調なバックエンドへの失敗負荷をリトライが増幅させないよう、`RetryManager` に `circuitBreaker` を設定してください。
- **べき等な呼び出しには `idempotent: true` を指定する。** デフォルトの fluent リトライは、べき等な呼び出しに対してのみ曖昧な失敗（`429`、`5xx`、`408`、リセット、タイムアウト）をリトライするため、ミューテーションは安全に保たれます。
- **`TOO_MANY_REQUESTS` では `Retry-After` を尊重する。** fluent な `RetryManager` は自動的にこれを読み取りますが、独自のリトライループを書く場合は手動で対応してください。

## 関連項目 {#see-also}

- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — サーバー側エラーの完全なリファレンス
- [ブラウザクライアント / Fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent なリトライとサーキットブレーキング
- [ミドルウェア / ミドルウェアではないもの](./middleware.md#not-middleware) — リトライ / キャッシュ / サーキットブレーキングがミドルウェアではない理由
- [認証 / 401 ハンドリング](./auth.md#auto-refresh-flow)
