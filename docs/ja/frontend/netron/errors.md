---
sidebar_position: 9
id: "ja/frontend/netron/errors"
slug: "/ja/docs/frontend/netron/errors"
title: "エラーハンドリング"
description: "ネットワーク越しの型付きエラー、リトライの分類、およびリカバリパターンについて説明します。"
locale: "ja"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# エラーハンドリング {#error-handling}

リモートの失敗では、`TitanError` と安定した数値の `code` が使用されます。バイナリ RPC は登録済みのコンストラクタを復元できますが、HTTP クライアントでは元のサーバー側サブクラスが維持されることは保証されません。コンストラクタ名やメッセージではなく、`code` に基づいて分岐してください。

## TitanError {#titanerror}

`TitanError` および `ErrorCode` はパッケージルートではなく `/errors` サブパスから提供されます。パッケージルートはクライアント自身によって送出されるトランスポートレベルのエラー（`NetronError`、`ConnectionError`、`TimeoutError` など）をエクスポートし、`/errors` は `ErrorCode`、`Errors` ファクトリ、`toTitanError` を含むサーバーから送信されたエラーを扱います。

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

`ErrorCode` 列挙型の完全な定義は HTTP ステータスコードに対応しています。完全なリファレンスについては [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) を参照してください。

## HTTP エラー規約 {#http-error-contract}

Node およびブラウザの HTTP クライアントは `netron-protocol` のデコーダを共有します。ピア、接続、およびリクエストごとのヒント経路では、数値コード、10 進数コード文字列、および `FORBIDDEN` のような共通のシンボルコードが保持されます。アプリケーション固有のシンボルは `details.errorCode` に保持され、その数値カテゴリは HTTP ステータスから決定されます。不正なコードは失敗カテゴリにフォールバックされ、`NaN` や成功ステータスになることはありません。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id`、および `X-Span-Id` は、認証失敗やレート制限失敗を含め、診断用にエラーオブジェクト上で引き続き参照可能です。

権限拒否は 403 のまま、オーソリティの障害は 503 のまま維持されます。この区別は、オペレーターに表示されるメッセージと、エージェントが下せる判断の両方を制御します。拒否されたミューテーションを再実行したり、タイムアウトをキャンセルの証明として解釈したりしないでください。リクエストのデッドラインにはヘッダーの受信だけでなくボディの読み取りも含まれます。期限切れになった 1 つのリクエストが、同じ接続上の別のリクエストをキャンセルすることはありません。

## トランスポートレベルのエラー {#transport-level-errors}

サーバーの `TitanError` システムに由来しないエラーです：

| クラス | 発生タイミング | リカバリ可能か |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、接続拒否、ブラウザのオフライン状態 | ✓ (多くの場合) |
| `TimeoutError` | リクエストが `timeout` を超過 | ⚠ (状況による) |
| `ConnectionError` | WS アップグレード失敗、HTTP 証明書無効 | ✗ |
| `TransportError` | 汎用的なトランスポート層の失敗 | ⚠ |

これらは、他の Netron エラークラス（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）とともにパッケージルートからエクスポートされます。

> `CircuitOpenError` クラスは**存在しません**。Fluent HTTP インターフェースのサーキットブレーカーがオープン状態のときは、`code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）の `TitanError` がスローされます。クラスではなくコードを確認してください。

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

エラーは `error` に格納されます：

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

ミューテーションの場合：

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

## サーバーサイドのバリデーションエラー {#server-side-validation-errors}

サーバーの `@Validate({ input: schema })` がリクエストを拒否すると、エラーにはフィールド単位の詳細情報が含まれます：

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

これらをフォームフィールドにマッピングします：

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

エラーはクライアントサイドのエラーとまったく同じように対応する `<Field>` の下に表示されるため、特別な UI パスは不要です。

## リトライの分類 {#retry-classification}

Fluent HTTP インターフェースのリトライ（`.retry({ ... })` 経由の `RetryOptions`）には、リクエストがサーバーに到達しなかったことが確実に証明できる失敗か、あるいは処理された可能性がある*曖昧な（ambiguous）*失敗かによって分類するデフォルトの `shouldRetry` が組み込まれています。曖昧な失敗は**呼び出しに `idempotent: true` を指定した場合にのみ**リトライされるため、ミューテーションが意図せず再実行されることはありません：

| 失敗の種類 | デフォルトでリトライされるか | 理由 |
| ------- | :-----------------: | --- |
| 接続拒否 / DNS / 到達不能 | ✓ | リクエストがサーバーに到達しなかったことが確実であるため |
| `429 TOO_MANY_REQUESTS` | ✓ | サーバーが処理せずに拒否したため；`Retry-After` を尊重します |
| 接続リセット / タイムアウト | `idempotent` の場合のみ | 曖昧 — すでに処理された可能性があります |
| `5xx`（サーバー）/ `408` | `idempotent` の場合のみ | 曖昧 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent` の場合のみ | 曖昧 |
| その他の `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 決定論的なクライアントエラー — 結果は変わりません |
| `TypeError` / `ReferenceError` | ✗ | プログラミング上のバグ |
| `401 UNAUTHORIZED` | 特殊扱い | 認証エラーミドルウェアがトークンを更新して 1 回だけ再呼び出しします（リトライとは別機構） |

カスタムの `shouldRetry` を指定するとこのゲートが完全に上書きされ、開発者側で判断を制御できます（シグネチャは `(error, attempt) => boolean | Promise<boolean>`）：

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

サーキットブレーカーはミドルウェア**ではありません** — `CircuitBreakerOptions` で設定された `RetryManager`（Fluent HTTP インターフェース）上に存在します：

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

ブレーカーは**各試行の前に**チェックされます。オープン状態の間、呼び出しは即座に失敗（fail fast）し、`RetryManager` はリクエストを試行せずに `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）の `TitanError` をスローします。`cooldownTime` の経過後に 1 回のプローブが実行され、成功するとブレーカーがクローズされます。`CircuitOpenError` クラスは存在しないため、コードで一致判定を行ってください。

## エラー UI パターン {#error-ui-patterns}

### インラインフォームエラー（ミューテーション） {#inline-form-errors-mutations}

`FormAlert` はメッセージを **children** として受け取ります — `error` prop は存在しません。この違いは見た目以上に重要です。このコンポーネントはアンマウントするのではなく空の children でレンダリングされ（そのため条件付きスロットによるレイアウトシフトが発生しません）、`role="alert"`、`aria-live="assertive"`、および `aria-atomic="true"` で自身を通知します。したがって、存在しない prop にエラーオブジェクトを渡すと、スクリーンリーダーが空のアラートとして読み上げてしまい、失敗が表示されるべき箇所が無音になってしまいます。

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

### トースト（バックグラウンドでの失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**バックグラウンドイベント**（自動保存の失敗、Webhook エラー）にはトーストを、主要コンテンツにはページレベルのカードを、フォーム送信にはインラインアラートを使用してください。

## エラーバウンダリ {#error-boundaries}

同期的なレンダリングエラー向け（適切なデータフェッチを行っている場合はまれです）：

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

バウンダリは**レンダリング時**のエラーのみを捕捉します — 非同期の失敗は標準の `useQuery` の `error` フローを通ります。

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

使用は最小限にとどめてください — ほとんどのエラーは、より豊富なコンテキストが得られる呼び出し元で処理すべきです。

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

- **汎用的な `Error` をそのままキャッチすること。** 型付きエラーの識別情報が失われます。必ず `instanceof TitanError` を確認してください。
- **すべてのエラーを「問題が発生しました」にマッピングすること。** ユーザーに実行可能な情報が伝わりません。`code` を確認して適切に振り分けてください。
- **`4xx` でリトライすること。** 状況は改善せず、ユーザーの忍耐をすり減らすだけです。
- **クライアント側で `TitanError` の詳細全体をログ出力すること。** サーバーの詳細情報には機密データが含まれる可能性があります。`code` と `message` のみをログに出力してください。
- **登録せずにカスタムエラークラスをスローすること。** ワイヤフォーマットでは受信側が認識しているクラスのみが保持されます。アプリ固有のエラーには `TitanError` を継承し、双方が同じ定義をインポートするようにしてください。
- **`useQuery` に対するエラー UI がないこと。** バックエンド障害時にユーザーに無限のスピナーが表示され続けます。必ず `isError` を処理してください。

## ベストプラクティス {#best-practices}

- **`message` ではなく `code` で分岐してください。** メッセージは人間が読むためのものであり、コードが安定した識別子です。
- **フィールド単位のエラーはフィールドの隣に表示**し、フォーム全体のエラーはフォームの上部に、一時的またはバックグラウンドのエラーはトーストで表示してください。
- **グローバルな報告のために `sentryMiddleware` を一度だけ組み込み**、UI の制御は呼び出し元に任せてください。
- **リトライとサーキットブレーカーを組み合わせてください。** 不調なバックエンドへの障害負荷をリトライが増幅しないよう、`RetryManager` に `circuitBreaker` を設定してください。
- **べき等な呼び出しには `idempotent: true` を指定してください。** デフォルトの Fluent リトライは、曖昧な失敗（5xx / リセット / タイムアウト）についてべき等な呼び出しのみをリトライするため、ミューテーションの安全性が保たれます。
- **`TOO_MANY_REQUESTS` の `Retry-After` を尊重してください。** Fluent な `RetryManager` はこれを自動的に読み取りますが、独自のリトライループを書く場合は手動で対応してください。

## 関連項目 {#see-also}

- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — サーバー側エラーの完全なリファレンス
- [ブラウザクライアント / Fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — Fluent リトライとサーキットブレーキング
- [ミドルウェア / ミドルウェアではないもの](./middleware.md#not-middleware) — リトライ、キャッシュ、サーキットブレーキングがミドルウェアではない理由
- [認証 / 401 ハンドリング](./auth.md#auto-refresh-flow)
