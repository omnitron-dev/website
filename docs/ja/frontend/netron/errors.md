---
sidebar_position: 9
id: "ja/frontend/netron/errors"
slug: "/ja/docs/frontend/netron/errors"
title: "エラーハンドリング"
description: "ネットワーク越しの型付きエラー、リトライ分類、リカバリパターン。"
locale: "ja"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# エラーハンドリング {#error-handling}

リモートの障害は `TitanError` と安定した数値の `code` を使用します。バイナリ RPC は登録済みのコンストラクタを復元できますが、HTTP クライアントは元のサーバー側サブクラスを保証しません。コンストラクタ名やメッセージではなく、`code` に基づいて分岐してください。

## TitanError {#titanerror}

`TitanError` と `ErrorCode` はパッケージルートではなく `/errors` サブパスから提供されます。ルートからはトランスポートレベルのエラー（`NetronError`、`ConnectionError`、`TimeoutError` など）— クライアント自身が送出するもの — がエクスポートされ、`/errors` からはサーバーが送信するもの（`ErrorCode`、`Errors` ファクトリ、`toTitanError` など）が提供されます。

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

完全な `ErrorCode` 列挙型は HTTP ステータスコードに対応しています — 完全なリファレンスについては
[Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx)
を参照してください。

## HTTP エラーコントラクト {#http-error-contract}

Node およびブラウザの HTTP クライアントは `netron-protocol` 内のデコーダー
（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）を共有しています。ピア、接続、およびリクエストごとのヒントパスは、数値コード、10 進数コード文字列、および `FORBIDDEN` などの共通シンボルコードを保持します。アプリケーション固有のシンボルは `details.errorCode` に格納され、その数値カテゴリは HTTP ステータスから取得されます。
`TitanError.responseStatus` は実際の HTTP トランスポートステータスをマッピングされた `httpStatus` とは別に記録します（RPC ワイヤエンベロープからは省略されるため、HTTP 503 ペイロード内のレート制限コードが実行前の 429 拒否になりすますことはありません）。HTTP `429` および `503` レスポンスでは、`decodeHttpError` が `parseRetryAfterMs` 経由で `Retry-After` を解析し、より長いウィンドウを `details.retryAfter` にマージします。`retryDelayFloorMs(error)` は結合されたミリ秒の下限を計算し（リトライ呼び出し元が即時タイマーをスケジュールしないよう、不正な値や負の値の場合は `Infinity` を返します）、`TitanError.getRetryStrategy()` は `2_147_483_647` ms を超える遅延を拒否します。`HttpClient` はまた `HttpRefusalError`（`@omnitron-dev/netron-browser` および `/client` から）をエクスポートしており、オプションの `retryAfterMs` を伴う相関のない HTTP `429`/`503` ゲートウェイ拒否（`id`/`data`/`result` を持たない `{ success: false, error }`）を受け入れる一方で、混在した RPC エンベロープは `InvalidResponseError` として厳格に拒否します。
不正なコードは失敗カテゴリにフォールバックし、`NaN` や成功ステータスになることはありません。
`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id`、`X-Span-Id` は、認証失敗やレート制限失敗を含め、診断用にエラー上に保持されます。

パーミッション拒否は 403 のままであり、オーソリティの障害は 503 のままです。この区別は、オペレーターに表示されるメッセージと、エージェントが下せる判断の両方を制御します。
拒否されたミューテーションを再試行したり、タイムアウトをキャンセルの証明として解釈したりしないでください。
リクエストのデッドラインにはヘッダーの受信だけでなくボディの読み取りも含まれます。1 つの期限切れリクエストが同じ接続上の別のリクエストをキャンセルすることはありません。

## トランスポートレベルのエラー {#transport-level-errors}

サーバーの `TitanError` システムに由来しないエラーです：

| クラス | 発生タイミング | リカバリ可能か |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、接続拒否、ブラウザのオフライン | ✓（多くの場合） |
| `TimeoutError` | リクエストが `timeout` を超過 | ⚠（場合による） |
| `ConnectionError` | WS アップグレード失敗、HTTP 証明書が無効 | ✗ |
| `TransportError` | 汎用的なトランスポート層の障害 | ⚠ |

これらは他の Netron エラークラス（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）とともにパッケージルートからエクスポートされます。

> `CircuitOpenError` クラスは**存在しません**。fluent HTTP インターフェースのサーキットブレーカーがオープン状態のときは、`code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）を持つ `TitanError` をスローします — クラスではなくコードを確認してください。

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

## サーバー側バリデーションエラー {#server-side-validation-errors}

サーバーの `@Validate({ input: schema })` が拒否すると、エラーにはフィールドレベルの詳細情報が含まれます：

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

エラーはクライアント側のエラーとまったく同じように、対応する `<Field>` の下に表示されます — 特別な UI パスは不要です。

## リトライ分類 {#retry-classification}

fluent HTTP インターフェースのリトライ（`.retry({ ... })` 経由の `RetryOptions`）にはデフォルトの `shouldRetry` が備わっており、リクエストがサーバーに到達していないことが証明できる障害か、すでに処理された可能性がある*曖昧な*障害かによって失敗を分類します。曖昧な障害は**呼び出しを `idempotent: true` とマークした場合にのみ**リトライされるため、ミューテーションが暗黙のうちに再実行されることはありません：

| 障害 | デフォルトでリトライされるか | 理由 |
| ------- | :-----------------: | --- |
| 接続拒否 / DNS / 到達不能 | ✓ | リクエストがサーバーに到達していないことが証明できる |
| `429 TOO_MANY_REQUESTS` | `idempotent` の場合のみ | ハンドラーまたは実行後フックが書き込みをコミットした後に `429` を返すことがある。`Retry-After`（`retryDelayFloorMs`）を尊重 |
| 接続リセット / タイムアウト | `idempotent` の場合のみ | 曖昧 — 処理された可能性がある |
| `5xx`（サーバー）/ `408` | `idempotent` の場合のみ | 曖昧 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | `idempotent` の場合のみ | 曖昧 |
| その他の `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 決定論的なクライアントエラー — 再試行しても変わらない |
| `TypeError` / `ReferenceError` | ✗ | プログラミング上のバグ |
| `401 UNAUTHORIZED` | 特別扱い | 認証エラーミドルウェアがトークンを更新して 1 回再実行する（リトライとは別） |

トランスポートの `responseStatus` は（存在する場合）リトライの分類においてデコードされたエラーコードより優先され、`maxDelay` または `2_147_483_647` ms を超える `Retry-After` 遅延は無期限に待機せず即座に拒否されます。

カスタムの `shouldRetry` はゲートを完全にオーバーライドします — 判断はユーザー側が担います（シグネチャは `(error, attempt) => boolean | Promise<boolean>`）：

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

## サーキットブレーカー連携 {#circuit-breaker-integration}

サーキットブレーカーはミドルウェアでは**ありません** — `CircuitBreakerOptions` を設定した `RetryManager`（fluent HTTP インターフェース）上に存在します：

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

ブレーカーは**各試行の前に**チェックされます。オープン状態の間、呼び出しはファストフェイルし — `RetryManager` はリクエストを試行せずに `code: ErrorCode.SERVICE_UNAVAILABLE`（メッセージ `"Circuit breaker is open"`）を持つ `TitanError` をスローします。`cooldownTime` 経過後に 1 回プローブが実行され、成功するとブレーカーがクローズします。`CircuitOpenError` クラスはありません — コードで判定してください。

## エラー UI パターン {#error-ui-patterns}

### インラインフォームエラー（ミューテーション） {#inline-form-errors-mutations}

`FormAlert` はメッセージを **children** として受け取ります — `error` prop はありません。この違いは見た目以上に重要です。コンポーネントはアンマウントするのではなく空の children でレンダリングするため（条件付きスロットでもレイアウトシフトが起きません）、`role="alert"`、`aria-live="assertive"`、`aria-atomic="true"` で自身をアナウンスします。したがって、存在しない prop にエラーオブジェクトを渡すと、スクリーンリーダーが空として読み上げるアラート — 失敗が表示されるべき場所での無音 — を生み出してしまいます。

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

同期的なレンダリングエラー向け（適切なデータフェッチを行っていれば稀です）：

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

使用は控えめにしてください — ほとんどのエラーはコンテキストがより豊富な呼び出し元で処理すべきです。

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

- **`Error` を汎用的にキャッチすること。** 型付きの識別情報が失われます。必ず `instanceof TitanError` を確認してください。
- **すべてのエラーを "Something went wrong" にマッピングすること。** ユーザーが対処可能な情報を得られません。`code` を確認して適切に振り分けてください。
- **`4xx` でリトライすること。** 解決にはならず、ユーザーを待たせて苛立たせるだけです。
- **クライアント側で `TitanError` の詳細すべてをログ出力すること。** サーバーの詳細情報には機密データが含まれる場合があります。`code` と `message` をログ出力してください。
- **登録せずにカスタムエラークラスをスローすること。** ワイヤフォーマットでは受信側が認識しているクラスのみが保持されます。アプリ固有のエラーには `TitanError` を継承し、双方が同じ定義をインポートするようにしてください。
- **`useQuery` にエラー UI がないこと。** バックエンド障害時にユーザーに無限のスピナーが表示されてしまいます。必ず `isError` を処理してください。

## ベストプラクティス {#best-practices}

- **`message` ではなく `code` で分岐する。** メッセージは人間が読むためのものであり、コードが安定した識別子です。
- **フィールドレベルのエラーはフィールドの横に**、フォームレベルのエラーはフォームの上に、一時的・バックグラウンドのエラーはトーストに表示する。
- **グローバルな報告には `sentryMiddleware` を一度だけ組み込み**、UI の処理は呼び出し元に任せる。
- **リトライとサーキットブレーカーを組み合わせる。** 障害を起こしているバックエンドへのリトライで負荷を増幅させないよう、`RetryManager` に `circuitBreaker` を設定してください。
- **べき等な呼び出しには `idempotent: true` をマークする。** デフォルトの fluent リトライは、べき等な呼び出しに対してのみ曖昧な障害（`429`、`5xx`、`408`、リセット、タイムアウト）をリトライします — ミューテーションは安全に保たれます。
- **`TOO_MANY_REQUESTS` では `Retry-After` を尊重する** — fluent な `RetryManager` は自動的にこれを読み取ります。独自のリトライループを書く場合は手動で対応してください。

## 関連項目 {#see-also}

- [Titan / エラーカタログ](../../titan/modules/errors-catalog.mdx) — サーバー側エラーの完全なリファレンス
- [ブラウザクライアント / Fluent HTTP インターフェース](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — fluent なリトライとサーキットブレーキング
- [ミドルウェア / ミドルウェアではないもの](./middleware.md#not-middleware) — リトライ、キャッシュ、サーキットブレーキングがミドルウェアではない理由
- [認証 / 401 の処理](./auth.md#auto-refresh-flow)
