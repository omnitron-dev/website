---
sidebar_position: 1
id: "ja/titan/errors/overview"
slug: "/ja/docs/titan/errors/overview"
title: "エラー"
description: "TitanError、HTTPステータスコード、およびErrorCode駆動のファクトリを基盤とした型付きエラーシステムです。"
locale: "ja"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# エラー {#errors}

Titanにおけるエラーは**値**であり、コード、HTTP形式のステータス、メッセージ、および構造化された `details` オブジェクトを保持する `TitanError`（またはその狭いサブクラスのいずれか）のインスタンスです。これらは自身のアイデンティティを保持したままNetron越しにシリアライズされます。

このページはエントリーポイントです。詳細は以下をご覧ください。

- [階層構造](./hierarchy.md) — すべてのエラークラス。
- [ファクトリ](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 名前空間。
- [分類](./classification.md) — テレメトリやレジリエンスのためのエラーの区分け。

## 基底クラス — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

ネイティブの `Error` を継承する理由は3つあります。

- `instanceof Error` によりサードパーティ製ツールとの互換性が保たれます。
- `stack` プロパティが保持されます。
- モダンなNodeにおける非同期スタックトレースが自然にアタッチされます。

適切なファクトリがない場合は直接構築します。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 共通語彙 {#errorcode--the-universal-vocabulary}

`ErrorCode` は、フレームワークがエラーを分類するために使用するenumです。各コードは以下にマッピングされます。

- HTTPステータス（400、401、404、422、429、500、503、…）。
- `ErrorCategory`（クライアントエラー、サーバーエラー、一過性エラーの区分）。
- デフォルトメッセージ。
- リトライポリシーのヒント。

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## 適切なエラーの送出 {#throwing-the-right-error}

慣用的なエラーの送出方法は `Errors` 名前空間を使用することです。適切に型付けされた `TitanError` を生成する短いファクトリメソッドが用意されています。

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

`Errors` 名前空間には、一般的なケースすべてに対応するメソッドがあります。

| ファクトリ                      | ステータス | コード                  |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

その他の名前空間：

- **`NetronErrors`** — トランスポート固有（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout`、…）。
- **`HttpErrors`** — 特に `HttpError` サブクラスが必要な場合。
- **`AuthErrors`** — `AuthError` および `PermissionError` サブクラス用（`RateLimitError` には `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` を使用してください）。

全容については[ファクトリ](./factories.md)をご覧ください。

## HTTPステータスコードの共通性 {#the-http-status-code-is-universal}

ステータスコードは、あらゆるトランスポートとあらゆるフレームワークの間の架け橋です。WebSocket経由で配信する場合でも、エラーにはHTTP形式のステータスコードが付与されるため、クライアント（または任意のミドルウェア）はそれに基づいてルーティングできます。

## クライアント側での扱い {#on-the-client}

Netronは通信経路上でエラーの `code`、`httpStatus`、`message`、および `details` を保持します。リモートクライアントはそのペイロードが保持された `TitanError` を受け取ります（バイナリトランスポートおよび `@omnitron-dev/netron-browser` を介して、通信経路からデシリアライズされたエラーは `TitanError` として届きます。Node HTTPの `parseHttpError` のみが追加で `401` に対して `AuthError`、`429` に対して `RateLimitError` を再構築します。`PermissionError`、`DomainError`、`AggregateError` はリモートクライアント上でサブクラスとして再構築されることはありません）。

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

リモートクライアントでは、常に `e instanceof TitanError` とあわせて `e.code`（またはドメイン固有のコードの場合は `getDomainCode(e)`）で判別してください。より狭いサブクラスの `instanceof` チェック（`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）は、インプロセスでのキャッチ（またはNode HTTPの `401` / `429`）用にとっておいてください。詳細は[階層構造](./hierarchy.md)をご覧ください。

## 内部エラーとドメインエラー {#internal-vs-domain-errors}

フレームワークは次の2つのカテゴリを区別します。

- **ドメインエラー** — ビジネスロジックから送出される `TitanError`（またはそのサブクラス）のインスタンスです。クライアントに公開されます。クライアントはコード、ステータス、および詳細がそのまま保たれた型付きエラーを受け取ります。
- **ネイティブ / サードパーティ製エラー** — `toTitanError(error)` を通じて変換されます。
  - Zodのバリデーションエラーは、構造化された `issues` を持つ `400 BAD_REQUEST` になります。
  - PostgreSQLの `SQLSTATE` `22xxx` は `400` に、`23xxx` は `409` になります（クライアントに安全なマスク済みメッセージ付き）。
  - `.status` / `.statusCode` を持つエラーは、そのHTTPステータスとメッセージを保持します。
  - プログラミング上の障害（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、システムエラー（`errno` / `syscall` / `ERR_*`）、およびその他のデータベース障害は、内部情報やスタックトレースが絶対に漏洩しないよう、汎用的な `500 INTERNAL_ERROR` レスポンスとしてマスクされます。
  - これらのマーカーを持たない素の `new Error('...')` は、そのメッセージを保持したまま `500 INTERNAL_ERROR` になります（そのため、素の `Error` メッセージにシークレットや内部パスを絶対に補間しないでください）。

**クライアントに公開する失敗には、必ず（ファクトリ経由で）`TitanError` を送出してください。** 素の `throw new Error('user not found')` は呼び出し元に対して500となり、対処可能な構造を持ちません。

## ライフサイクルフック内のエラー {#errors-in-lifecycle-hooks}

失敗時の処理はフェーズによって異なります。

- **Eagerプロバイダーの `onInit()` / `@PostConstruct`** — `eagerlyInitialize()` の間に `Application.create()` をrejectします（`start()` の最後に `container.initialize()` によって一掃される残りのフックは、起動を中断せずにエラーをログに記録します）。
- **モジュールまたはアプリの `onStart`** — 失敗したモジュールまたはフックをログに記録し、起動済みのモジュールを逆順にロールバックし、コンテナを破棄して、`Application.start()` から再送出します。
- **アプリの `onStop`** — `app.stop({ force: true })` が渡されない限り再送出します。
- **モジュールの `onStop` およびプロバイダーの `onDestroy`** — 残りのティアダウンフックが引き続き実行されるよう、グレースフルシャットダウン中はログに記録されて隔離されます（`force: true` なしの `app.stop({ graceful: false })` はモジュールの `onStop` エラーを再送出します）。

モジュールの `onStart`（または `app.onStart`）でリトライ可能な条件を扱う場合は、`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを独自のリトライループと組み合わせて使用してください。一過性の失敗によって起動全体がクラッシュしないようにしてください。

## ヘルパー関数 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` から `TitanError` を構築します。
- `isErrorCode(error, code)` — `error` が `code` を保持しているかどうかを確認し、素の `boolean` を返します（TypeScriptの型ガードとして `error` の型を絞り込むことはありません）。
- `ensureError(value)` — 送出された任意の値を `TitanError` に変換します。未知の値をキャッチするアダプターに便利です。
- `toTitanError(error)` — ネイティブの `Error`（または別のエラークラス）を `TitanError` に変換します。
- `assert(condition, errorOrMessage)` — 条件がfalsyな場合に `TitanError` を送出します。値の型を絞り込みます。

RPCレスポンス以外で、認証情報をマスクした構造化運用エラーレポートを行う場合は、`@omnitron-dev/titan/diagnostics` が `DiagnosticEvent` / `DiagnosticSink` コントラクトとともに `describeError`、`redactDiagnosticText`、および `sanitizeDiagnostic` をエクスポートしています。詳細は[運用診断](../../omnitron/diagnostics.md#one-transport-independent-contract)をご覧ください。
