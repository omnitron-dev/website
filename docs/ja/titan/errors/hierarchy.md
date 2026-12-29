---
sidebar_position: 2
id: "ja/titan/errors/hierarchy"
slug: "/ja/docs/titan/errors/hierarchy"
title: "エラー階層"
description: "フレームワークがエクスポートするクラスと、エラーの種別を分類するコードについて説明します。"
locale: "ja"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# エラー階層 {#error-hierarchy}

Titan では、**クラス**（`instanceof` で判定できる JavaScript の型）と**コード**（根本的なエラーを分類する `ErrorCode` 列挙型の値）を区別します。ほとんどのエラーは特定の `ErrorCode` を持つ `TitanError` のインスタンスですが、一部のエラーには専用のサブクラスが用意されています。

## クラス階層 {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- ValidationError
  TitanError <|-- ServiceError
  TitanError <|-- ContractError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError
  TitanError <|-- NetronError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class ValidationError { 422 }
  class ServiceError { service faults }
  class ContractError { schema/contract }
  class AggregateError { +errors }
  class DomainError { +domainCode }
  class NetronError { 8 RPC/transport subclasses }
```

`NetronError` はさらに 8 つのサブクラス（`ServiceNotFoundError`、`MethodNotFoundError`、`TransportError`、`TransportLostError`、`PeerError`、`RpcError`、`StreamError`、`SerializationError`）へと細分化されます。

「not found」（404）や「conflict」（409）などのエラーは独立したクラス**ではなく**、`code: ErrorCode.NOT_FOUND` や `ErrorCode.CONFLICT` を持つ `TitanError` のインスタンスです。`Errors.validation(...)` は `@omnitron-dev/titan/errors` の `ValidationError`（`code: ErrorCode.VALIDATION_ERROR`、422）を返します。エラーをスローする際は `Errors` 名前空間を使用し、クライアント側で判別する際は `e.code === ErrorCode.X` を使用してください。

:::note{title="2 つの `ValidationError` / `ServiceError` クラス"}
`@omnitron-dev/titan/validation` は独自の `ValidationError` および `ServiceError` クラスをエクスポートしており、これらは `@omnitron-dev/titan/errors` の `ValidationError` / `ServiceError` と `instanceof` 関係を共有**しません**。両方のエントリーポイントをまたいでエラーを処理する場合は、バリデーションモジュールのエラーに対して `.toCanonical()` を呼び出すか、`e.code` を確認してください。
:::

HTTP レスポンスからデコードされる際、`TitanError.responseStatus` はマッピングされた `httpStatus` とは独立して実際の HTTP トランスポートステータスを記録します（ボディ内のコードによってトランスポートステータスが偽装されるのを防ぐため RPC ワイヤエンベロープからは除外され、`TitanError.isRetryable()` によって参照されます）。

## 限られた専用サブクラス — クラスの識別が重要な場合 {#the-narrow-subclasses--when-class-identity-matters}

3 つの専用サブクラスは、`TitanError` が保持する情報以上の追加フィールドを必要とするために用意されています。

### `AuthError` (401) {#autherror-401}

認証の失敗を表します。認証固有のコンテキスト（プロバイダー、理由、クライアントが再認証する方法に関するヒント）を保持します。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

ログインページへのリダイレクトなど、認証固有の処理を行いたい場合は `instanceof AuthError` でキャッチしてください。第 3 引数の `options` には、`WWW-Authenticate` ヘッダー用の `{ authType, realm }` を指定します。

### `PermissionError` (403) {#permissionerror-403}

認可の失敗を表します。呼び出し元は特定されているものの、適切なスコープやロールが不足している状態です。診断用に不足しているケイパビリティ情報を保持します。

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

スロットリングを表します。リトライ待機時間のヒントを保持します。

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` には `{ limit, remaining, resetTime, retryAfter }` を指定でき、`getRateLimitHeaders()` は対応する `X-RateLimit-*` / `Retry-After` レスポンスヘッダーを生成します。HTTP `429` および `503` レスポンスでは、`parseHttpError` / `decodeHttpError` が `Retry-After` ヘッダーと `details.retryAfter` のうち長い方の値を保持し、`TitanError.getRetryStrategy()` はその下限値を尊重しつつ、必要な遅延時間が無効であるか `2_147_483_647` ms を超える場合には `shouldRetry: false` を返します。

### `AggregateError` {#aggregateerror}

複数のエラーを 1 つにまとめたものです。バッチ操作が部分的に失敗した場合に便利です。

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

まとめられたエラー群は `.errors` で参照でき、1 行の要約は `.summary` で取得できます。`TitanError.aggregate(errors, opts?)` は同等の静的ショートカットメソッドです。

### `DomainError` {#domainerror}

プロジェクト固有のエラークラスの基底クラスです。`defineDomainCodes` ヘルパーを使って型付きコードの名前空間を宣言し、そこからエラーを作成します。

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

フレームワークでは、より豊かな型付けのために `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` といったヘルパーも提供しています。現在のシグネチャについてはソースコードを参照してください。

## `ErrorCode` の幅広い活用 {#the-wide-use-of-errorcode}

上記のクラス階層に含まれ**ない**すべてのエラーには、適切な `ErrorCode` を使用してください。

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

`NetronErrors` 名前空間は、トランスポート固有の障害をカバーしています。`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode` / `serializeDecode` が含まれます。これらは適切なコードを持つ対応する `NetronError` サブクラス（`ServiceNotFoundError`、`TransportError`、`RpcError` など）を生成します。

## クライアント側での判別 {#discrimination-on-the-client}

2 つの方法があり、どちらもサポートされています。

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

サブクラスがある場合はクラスベースの分岐を使用し、それ以外の多様な `TitanError` のバリエーションにはコードベースの分岐を使用してください。
