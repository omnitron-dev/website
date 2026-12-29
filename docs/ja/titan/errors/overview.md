---
sidebar_position: 1
id: "ja/titan/errors/overview"
slug: "/ja/docs/titan/errors/overview"
title: "エラー"
description: "TitanError、HTTP ステータスコード、および ErrorCode 駆動のファクトリを基盤とした型付きエラーシステム。"
locale: "ja"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# エラー {#errors}

Titan におけるエラーは**値（value）**です。コード、HTTP 形式のステータス、メッセージ、および構造化された `details` オブジェクトを持つ `TitanError`（またはその具象サブクラス）のインスタンスとして表現され、Netron 経由でシリアライズされてもその同一性が保持されます。

このページはエラー機能の入口です。詳細は以下を参照してください。

- [階層構造](./hierarchy.md) — すべてのエラークラス一覧。
- [ファクトリ](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 名前空間。
- [分類](./classification.md) — テレメトリやレジリエンスのためのエラー区分。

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

ネイティブの `Error` を継承している理由は次の 3 点です。

- `instanceof Error` が成立するため、サードパーティ製ツールと問題なく連携できます。
- `stack` プロパティが保持されます。
- モダンな Node 環境における非同期スタックトレースが自然に付与されます。

該当するファクトリがない場合は、直接コンストラクタを呼び出して生成します。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 共通語彙 {#errorcode--the-universal-vocabulary}

`ErrorCode` はフレームワークがエラーを分類するために使用する列挙型（enum）です。各コードは次の情報に対応付けられています。

- HTTP ステータス（400、401、404、422、429、500、503 など）。
- `ErrorCategory`（クライアントエラー、サーバーエラー、一時的エラーの区分）。
- デフォルトのメッセージ。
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

エラーを送出する慣用的な方法は、`Errors` 名前空間の短いファクトリメソッドを使って適切な型付きの `TitanError` を生成することです。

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

`Errors` 名前空間には、一般的なユースケースごとにメソッドが用意されています。

| ファクトリ                           | ステータス | コード                |
| ------------------------------------ | ---------- | --------------------- |
| `Errors.badRequest(msg, …)`          | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`           | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`              | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`     | 404        | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`            | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409       | `CONFLICT`            |
| `Errors.validation(fields, opts?)`   | 422        | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429       | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`          | 500        | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`            | 503        | `SERVICE_UNAVAILABLE` |

その他の名前空間は次のとおりです。

- **`NetronErrors`** — トランスポート固有のエラー（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` など）。
- **`HttpErrors`** — 特に `HttpError` サブクラスが必要な場合に使用します。
- **`AuthErrors`** — `AuthError` および `PermissionError` サブクラス向けです（`RateLimitError` には `Errors.tooManyRequests` または `HttpErrors.tooManyRequests` を使用してください）。

全メソッドの一覧は [ファクトリ](./factories.md) を参照してください。

## HTTP ステータスコードの共通性 {#the-http-status-code-is-universal}

ステータスコードは、あらゆるトランスポートとあらゆるフレームワークをつなぐ架け橋です。WebSocket 経由で配信する場合であっても、エラーは HTTP 形式のステータスコードを保持しているため、クライアント（または任意のミドルウェア）はそれに基づいて処理を分岐できます。

## クライアント側での扱い {#on-the-client}

Netron は通信経路を通じてエラーコード、ステータス、および詳細情報を保持します。クライアントは同じペイロードを持つ `TitanError`（または対応するサブクラス）を受け取ります。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

クラスベースの判別を行う場合は、より狭義のエラークラス（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）で判定してください。詳細は [階層構造](./hierarchy.md) を参照してください。

## 内部エラーとドメインエラー {#internal-vs-domain-errors}

フレームワークは次の 2 つのカテゴリを区別します。

- **ドメインエラー** — ビジネスロジックから送出される `TitanError`（またはそのサブクラス）のインスタンスです。クライアントに公開され、クライアントはコード、ステータス、詳細がそのまま保持された型付きエラーを受け取ります。
- **ネイティブ / サードパーティ製エラー** — `toTitanError(error)` を通じて次のように変換されます。
  - Zod のバリデーションエラーは、構造化された `issues` を持つ `400 BAD_REQUEST` になります。
  - PostgreSQL の `SQLSTATE` `22xxx` は `400` に、`23xxx` は `409` に変換されます（クライアント向けに安全なマスク済みメッセージが付与されます）。
  - `.status` または `.statusCode` を持つエラーは、その HTTP ステータスとメッセージを保持します。
  - プログラム上の障害（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、システムエラー（`errno` / `syscall` / `ERR_*`）、およびその他のデータベース障害は、内部実装やスタックトレースが漏洩しないよう、汎用的な `500 INTERNAL_ERROR` レスポンスとしてマスクされます。
  - 上記のマーカーを持たない素の `new Error('...')` は、そのメッセージを保持したまま `500 INTERNAL_ERROR` になります（したがって、機密情報や内部パスを素の `Error` メッセージに埋め込まないでください）。

**クライアントに公開する失敗については、必ずファクトリ経由で `TitanError` を送出してください。** 単に `throw new Error('user not found')` とすると、呼び出し元には構造化されていない 500 エラーとして返され、クライアント側で適切な分岐処理ができなくなります。

## ライフサイクルフック内のエラー {#errors-in-lifecycle-hooks}

ライフサイクルフックがエラーを送出すると、対応するフェーズが中断されます。そのエラーは失敗したプロバイダー名またはモジュール名とともに記録され、`Application.start()`（プロバイダーの `onInit`、またはモジュール / アプリの `onStart` の場合）から再送出されるか、ログ出力のみを行って隔離されます（モジュール / アプリの `onStop`、またはプロバイダーの `onDestroy` の場合）。

モジュールの `onStart`（または `app.onStart`）でリトライ可能な条件を扱う場合は、`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを独自のリトライループと組み合わせて使用してください。一時的な障害によって起動処理全体がクラッシュしないようにしてください。

## ヘルパー関数 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` から `TitanError` を構築します。
- `isErrorCode(error, code)` — `error` が指定された `code` を持っているかどうかを確認し、単純な `boolean` を返します（TypeScript の型ガードとして `error` の型を絞り込むものではありません）。
- `ensureError(value)` — 送出された任意の値を `TitanError` に強制変換します。unknown 型の値を捕捉するアダプターで便利です。
- `toTitanError(error)` — ネイティブの `Error`（または他のエラークラス）を `TitanError` に変換します。
- `assert(condition, errorOrMessage)` — 条件が falsy な場合に `TitanError` を送出します。値の型を絞り込みます。

RPC レスポンス以外での、構造化され認証情報がマスキングされた運用向けエラーレポートについては、`@omnitron-dev/titan/diagnostics` が `DiagnosticEvent` / `DiagnosticSink` コントラクトとともに `describeError`、`redactDiagnosticText`、`sanitizeDiagnostic` をエクスポートしています。詳細は [運用診断](../../omnitron/diagnostics.md#one-transport-independent-contract) を参照してください。
