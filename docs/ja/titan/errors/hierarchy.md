---
sidebar_position: 2
id: "ja/titan/errors/hierarchy"
slug: "/ja/docs/titan/errors/hierarchy"
title: "エラー階層"
description: "フレームワークがエクスポートするクラスと、エラーの種類を分類するコードについて解説します。"
locale: "ja"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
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

`NetronError` はさらに 8 つのサブクラスに特化しています：`ServiceNotFoundError`、`MethodNotFoundError`、`TransportError`、`TransportLostError`、`PeerError`、`RpcError`、`StreamError`、および `SerializationError` です。

「not found」（404）や「conflict」（409）のようなエラーは別々のクラス**ではなく**、`code: ErrorCode.NOT_FOUND` や `ErrorCode.CONFLICT` を持つ `TitanError` のインスタンスです。`Errors.validation(...)` は `@omnitron-dev/titan/errors` の `ValidationError`（`code: ErrorCode.VALIDATION_ERROR`、422）を返します。これらを送出する際は `Errors` 名前空間を使用し、クライアント側で判別する際は `e.code === ErrorCode.X` を使用してください。

:::note{title="2種類の `ValidationError` / `ServiceError` クラス"}
`@omnitron-dev/titan/validation` は独自の `ValidationError` および `ServiceError` クラスをエクスポートしており、これらは `@omnitron-dev/titan/errors` の `ValidationError` / `ServiceError` と `instanceof` を共有**しません**。両方のエントリーポイントをまたいでエラーを処理する場合は、バリデーションモジュールのエラーに対して `.toCanonical()` を呼び出すか、`e.code` を確認してください。
:::

HTTP レスポンスからデコードされる際、`TitanError.responseStatus` はマッピングされた `httpStatus` とは独立して実際の HTTP トランスポートステータスを記録します（ボディ内のコードによってトランスポートステータスが偽装されるのを防ぐため RPC ワイヤーエンベロープからは除外され、`TitanError.isRetryable()` によってチェックされます）。

## 特定用途のサブクラス — クラス型が重要になる場面 {#the-narrow-subclasses--when-class-identity-matters}

3 つのサブクラスは、`TitanError` が保持する情報以上の追加フィールドを必要とするため、専用クラスとして定義されています：

### `AuthError` (401) {#autherror-401}

認証の失敗を表します。認証固有のコンテキスト（プロバイダー、理由、再認証方法に関するクライアント向けのヒント）を保持します。

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

認証固有の処理（ログイン画面へのリダイレクトなど）を行いたい場合は、`instanceof AuthError` でキャッチします。第 3 引数の `options` には、`WWW-Authenticate` ヘッダー用の `{ authType, realm }` を指定できます。

### `PermissionError` (403) {#permissionerror-403}

認可の失敗を表します。呼び出し元は特定されていますが、適切なスコープまたはロールが不足している状態です。診断用に不足しているケイパビリティを保持します。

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

レート制限（スロットリング）を表します。リトライ待機時間のヒントを保持します：

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` には `{ limit, remaining, resetTime, retryAfter }` を指定でき、`getRateLimitHeaders()` は対応する `X-RateLimit-*` / `Retry-After` レスポンスヘッダーを生成します。HTTP `429` および `503` レスポンスでは、`parseHttpError` / `decodeHttpError` が `Retry-After` ヘッダーと `details.retryAfter` のうち長い方の値を保持し、`TitanError.getRetryStrategy()` はその下限値を尊重しつつ、必要な遅延時間が無効であるか `2_147_483_647` ms を超える場合は `shouldRetry: false` を返します。

### `AggregateError` {#aggregateerror}

複数のエラーを 1 つにまとめたものです。バッチ処理が部分的に失敗した場合に便利です：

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

まとめられたエラーは `.errors` で参照でき、1 行の概要は `.summary` で取得できます。`TitanError.aggregate(errors, opts?)` は同等の静的ショートカットメソッドです。

### `DomainError` {#domainerror}

プロジェクト固有のエラークラスの基底クラスです。`defineDomainCodes` ヘルパーを使用して型付きのコード名前空間を宣言し、そこからエラーを作成します：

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

より高度な型付けのために、フレームワークは `createDomainErrorFactory`、`createSimpleDomainFactory`、`isDomainCode`、`isDomainError`、`getDomainCode` ヘルパーを提供しています。現在のシグネチャについてはソースコードを参照してください。

## `ErrorCode` の幅広い活用 {#the-wide-use-of-errorcode}

上記のクラスツリーに該当*しない*すべてのケースでは、適切な `ErrorCode` を使用してください：

| ステータス | コード                     | 送出方法                           |
| ---------- | -------------------------- | ---------------------------------- |
| 400        | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401        | `UNAUTHORIZED`             | `Errors.unauthorized(...)` または `new AuthError(...)` |
| 403        | `FORBIDDEN`                | `Errors.forbidden(...)` または `new PermissionError(...)` |
| 404        | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409        | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422        | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429        | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` または `new RateLimitError(...)` |
| 500        | `INTERNAL_ERROR`           | `Errors.internal(...)` （まれに使用；通常はフレームワークがラップします） |
| 503        | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

`NetronErrors` 名前空間はトランスポート固有の障害をカバーしています：`serviceNotFound`、`methodNotFound`、`connectionFailed`、`connectionTimeout`、`connectionClosed`、`transportLost`、`peerNotFound`、`rpcTimeout`、`invalidRequest`、`streamClosed`、`serializeEncode`/`serializeDecode`。これらは適切なコードを持つ対応する `NetronError` サブクラス（`ServiceNotFoundError`、`TransportError`、`RpcError` など）を生成します。

## クライアント側での判別 {#discrimination-on-the-client}

Netron バイナリトランスポートおよび `@omnitron-dev/netron-browser` 全体を通じて、リモートエラーは `code`、`httpStatus`、`details` を保持したまま `TitanError` としてデシリアライズされます（Node HTTP の `parseHttpError` のみが追加で `401` に対して `AuthError`、`429` に対して `RateLimitError` を再構築します；`PermissionError`、`DomainError`、`AggregateError` はリモートクライアント上では再構築されません）。リモートクライアントでは `e instanceof TitanError` と `e.code`（ドメインコードの場合は `getDomainCode(e)`）の組み合わせで判別し、サブクラスによる `instanceof` チェックは同一プロセス内でのキャッチに限定して使用してください：

```typescript
import { TitanError, ErrorCode, getDomainCode }
  from '@omnitron-dev/titan/errors';

catch (e) {
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.UNAUTHORIZED:     return redirectToLogin();
      case ErrorCode.FORBIDDEN:        return showForbiddenScreen();
      case ErrorCode.TOO_MANY_REQUESTS: return backoff(e.details?.retryAfter);
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
      default: {
        const domainCode = getDomainCode(e);
        if (domainCode) return handleDomainError(domainCode, e.details);
      }
    }
  }

  // Unknown — re-throw
  throw e;
}
```

`e instanceof TitanError` と `e.code` / `getDomainCode(e)` によるチェックは、同一プロセス内でもすべての Netron トランスポート経由でも一貫して機能します。
