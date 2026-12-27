---
sidebar_position: 2
id: "ja/titan/errors/hierarchy"
slug: "/ja/docs/titan/errors/hierarchy"
title: "エラー階層"
description: "フレームワークがエクスポートするクラスと、それらの種別を分類するコードについて説明します。"
locale: "ja"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "f50ef04bfcdaf503"
---

# エラー階層 {#error-hierarchy}

Titan では、**クラス**（`instanceof` で判定できる JavaScript の型）と**コード**（根本的なエラーを分類する `ErrorCode` 列挙型の値）を区別しています。ほとんどのエラーは特定の `ErrorCode` を持つ `TitanError` のインスタンスですが、一部のエラーには専用のサブクラスが用意されています。

## クラス階層 {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

これがクラスツリーの全体像です。

「not found」（404）、「conflict」（409）、「validation」（422）のようなエラーは個別のクラス**ではなく**、`code: ErrorCode.NOT_FOUND`、`ErrorCode.CONFLICT`、`ErrorCode.VALIDATION_ERROR` を持つ `TitanError` のインスタンスです。スローするには `Errors` 名前空間を使用し、クライアント側で判別するには `e.code === ErrorCode.X` を使用します。

## 限定的なサブクラス — クラスの識別が重要な場合 {#the-narrow-subclasses--when-class-identity-matters}

3つのサブクラスは、`TitanError` が持つ以上の追加フィールドを必要とするため、専用として用意されています。

### `AuthError` (401) {#autherror-401}

認証エラーです。認証固有のコンテキスト（プロバイダー、理由、再認証方法に関するクライアント向けのヒント）を保持します。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

ログイン画面へのリダイレクトなど、認証固有の処理を行いたい場合は `instanceof AuthError` で捕捉します。第 3 引数の `options` は、`WWW-Authenticate` ヘッダー用の `{ authType, realm }` を保持します。

### `PermissionError` (403) {#permissionerror-403}

認可エラーです。呼び出し元は特定されているものの、適切なスコープやロールが不足している場合に発生します。診断用に不足している権限（capability）情報を保持します。

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

レート制限（スロットリング）エラーです。再試行までの待機時間のヒントを保持します。

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` は `{ limit, remaining, resetTime, retryAfter }` を受け取り、`getRateLimitHeaders()` は対応する `X-RateLimit-*` / `Retry-After` レスポンスヘッダーを生成します。

### `AggregateError` {#aggregateerror}

複数のエラーを 1 つにまとめたエラーです。バッチ処理が部分的に失敗した場合に便利です。

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

まとめられたエラーは `.errors` で参照でき、1 行の概要は `.summary` で取得できます。`TitanError.aggregate(errors, opts?)` は同等の静的ショートカットです。

### `DomainError` {#domainerror}

プロジェクト固有のエラークラスの基底クラスです。`defineDomainCodes` ヘルパーを使って型付きのコード名前空間を宣言し、そこからエラーを生成します。

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

フレームワークには、より豊かな型付けのために `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` ヘルパーが用意されています。最新のシグネチャについてはソースコードを参照してください。

## `ErrorCode` の幅広い活用 {#the-wide-use-of-errorcode}

上記のクラスツリーに含まれない*すべて*のケースでは、適切な `ErrorCode` を使用してください。

| ステータス | コード | スロー方法 |
| ------ | -------------------------- | ---------------------------------- |
| 400 | `BAD_REQUEST` | `Errors.badRequest(...)` |
| 401 | `UNAUTHORIZED` | `Errors.unauthorized(...)` または `new AuthError(...)` |
| 403 | `FORBIDDEN` | `Errors.forbidden(...)` または `new PermissionError(...)` |
| 404 | `NOT_FOUND` | `Errors.notFound(resource, id?)` |
| 409 | `CONFLICT` | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422 | `VALIDATION_ERROR` | `Errors.validation(fields, opts?)` |
| 429 | `TOO_MANY_REQUESTS` | `Errors.tooManyRequests(retryAfter?)` または `new RateLimitError(...)` |
| 500 | `INTERNAL_ERROR` | `Errors.internal(...)`（稀なケース。通常はフレームワークがラップします） |
| 503 | `SERVICE_UNAVAILABLE` | `Errors.unavailable(...)` |

`NetronErrors` 名前空間は、`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode` といったトランスポート固有の障害をカバーしています。これらは適切なコードを持つ対応する `NetronError` サブクラス（`ServiceNotFoundError`、`TransportError`、`RpcError` など）を生成します。

## クライアント側での判別 {#discrimination-on-the-client}

2 通りの方法があり、どちらもサポートされています。

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

サブクラスがある場合はクラスベースの分岐を使用し、多様な `TitanError` バリアントを扱う場合はコードベースの分岐を使用してください。
