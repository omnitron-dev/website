---
sidebar_position: 1
id: "ja/titan/errors/overview"
slug: "/ja/docs/titan/errors/overview"
title: "エラー"
description: "TitanError、HTTP ステータスコード、および ErrorCode 駆動のファクトリを基盤とした型付きエラーシステムです。"
locale: "ja"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# エラー {#errors}

Titan のエラーは、コード、HTTP 形式のステータス、メッセージ、および構造化された `details` オブジェクトを保持する**値**（`TitanError` またはその限定的なサブクラスのインスタンス）です。これらは自身の識別情報を保持したまま Netron 経由でシリアライズされます。

このページはエントリーポイントです。詳細は以下を参照してください。

- [階層](./hierarchy.md) — すべてのエラークラス。
- [ファクトリ](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 名前空間。
- [分類](./classification.md) — テレメトリやレジリエンスのためのエラー分類。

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

ネイティブの `Error` を継承している理由は 3 つあります。

- `instanceof Error` が成立するため、サードパーティ製ツールと問題なく連携できます。
- `stack` プロパティが保持されます。
- 最新の Node における非同期スタックトレースが自然に付与されます。

適切なファクトリがない場合は、直接コンストラクタから生成します。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 共通の語彙 {#errorcode--the-universal-vocabulary}

`ErrorCode` は、フレームワークがエラーを分類するために使用する列挙型です。各コードは以下にマッピングされます。

- HTTP ステータス（400、401、404、422、429、500、503 など）。
- `ErrorCategory`（クライアントエラー、サーバーエラー、一時的エラー）。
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

## 適切なエラーのスロー {#throwing-the-right-error}

慣用的なスロー方法は、`Errors` 名前空間を使用することです。適切な型を持つ `TitanError` を生成する短いファクトリメソッドが用意されています。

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

`Errors` 名前空間には、一般的なあらゆるケースに対応するメソッドが揃っています。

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

その他の名前空間：

- **`NetronErrors`** — トランスポート固有のエラー（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` など）。
- **`HttpErrors`** — `HttpError` サブクラスが明示的に必要な場合に使用します。
- **`AuthErrors`** — `AuthError` / `PermissionError` / `RateLimitError` サブクラス用です。

全一覧については[ファクトリ](./factories.md)を参照してください。

## 汎用的な HTTP ステータスコード {#the-http-status-code-is-universal}

ステータスコードは、あらゆるトランスポートとあらゆるフレームワークをつなぐ架け橋です。WebSocket 経由でサービスを提供している場合でも、エラーには HTTP 形式のステータスコードが付与されるため、クライアント（または任意のミドルウェア）はそれに基づいてルーティングできます。

## クライアント側での扱い {#on-the-client}

Netron は通信経路を通じてエラーコード、ステータス、詳細情報を保持します。クライアントは同じペイロードを持つ `TitanError`（または対応するサブクラス）を受け取ります。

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

クラスベースで判別する場合は、より限定的なエラークラス（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）に対してチェックしてください。詳細は[階層](./hierarchy.md)を参照してください。

## 内部エラーとドメインエラー {#internal-vs-domain-errors}

フレームワークは次の 2 つのカテゴリを区別します。

- **ドメインエラー** — ビジネスロジックからスローされる `TitanError`（またはそのサブクラス）のインスタンスです。クライアントに公開され、クライアントはコード、ステータス、詳細情報がそのまま保たれた型付きエラーを受け取ります。
- **内部エラー** — サービスコードから上位へ送出されるネイティブの `Error` インスタンスです。フレームワークはこれを `INTERNAL_ERROR`（ステータス 500）としてラップし、元のエラーを完全なスタックとともにログへ記録したうえで、クライアントには一般的なメッセージを返します。スタックトレースや内部クラス名がクライアントに露出することはありません。

**クライアントへ公開すべき失敗には、必ず（ファクトリ経由で）`TitanError` をスローしてください。** 単なる `throw new Error('user not found')` は呼び出し元に対して 500 になり、クライアントが対処できる構造化情報が含まれません。

## ライフサイクルフック内のエラー {#errors-in-lifecycle-hooks}

ライフサイクルフックがエラーをスローすると、対応するフェーズが中断されます。エラーは失敗したプロバイダー名とともにログに記録され、`onInit` / `onStart` の場合は `Application.start()` から再スローされ、`onStop` / `onDestroy` の場合はログに記録されたうえで分離されます。

`onStart` におけるリトライ可能な状況では、`@omnitron-dev/titan/utils/backoff` の `computeBackoff` ヘルパーを独自のリトライループと組み合わせて使用してください。一時的な障害によって起動全体がクラッシュしないように注意してください。

## ヘルパー関数 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` から `TitanError` を構築します。
- `isErrorCode(error, code)` — 特定のコードに対する型絞り込みチェックを行います。
- `ensureError(value)` — スローされた任意の値を `TitanError` に変換します。未知の値をキャッチするアダプターで便利です。
- `toTitanError(error)` — ネイティブの `Error`（または他のエラークラス）を `TitanError` に変換します。
- `assert(condition, errorOrMessage)` — 条件が falsy の場合に `TitanError` をスローします。値の型を絞り込みます。
