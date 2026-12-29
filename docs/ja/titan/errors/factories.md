---
sidebar_position: 3
id: "ja/titan/errors/factories"
slug: "/ja/docs/titan/errors/factories"
title: "エラーファクトリ"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 名前空間について。"
locale: "ja"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# エラーファクトリ {#error-factories}

ファクトリは、一般的なパターンに対して適切に型付けされた `TitanError` を生成する関数です。Titan では、ファクトリを 4 つの名前空間に分類しています。

## `Errors` — 汎用名前空間 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| ファクトリ                                       | ステータス | コード                |
| ------------------------------------------------ | ---------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400        | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401        | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403        | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404        | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409        | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409        | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422        | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429        | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408        | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500        | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501        | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503        | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401        | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403        | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | 可変       | 任意                  |

`Errors.validation(fields, options?)` はメッセージ文字列ではなく、`{ field, message, code? }` の配列を受け取ります（`ValidationError.fromFieldErrors` に委譲します）。
`Errors.tooManyRequests` は `RateLimitError` サブクラスを返します。

この一覧は網羅的ではありません — 最新のメソッドについてはソースをご確認ください。専用のファクトリがないコードには、`Errors.create(code, message, details)` を使用してください。

## `NetronErrors` — RPC 固有 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

トランスポート層の障害をラップします。Netron によって内部的に使用され、通常はサーバー側でスローするのではなく、クライアント側でキャッチします。

| ファクトリ                                                    | 表現する内容                                    |
| ------------------------------------------------------------- | ----------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | 該当するサービスが存在しない                    |
| `NetronErrors.methodNotFound(serviceId, method)`              | サービスに該当するメソッドが存在しない          |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | 接続を確立できなかった                          |
| `NetronErrors.connectionTimeout(transport, address)`          | 接続の試行がタイムアウトした                    |
| `NetronErrors.connectionClosed(transport, reason?)`           | 接続が閉じられた（正常なシャットダウン）        |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | RPC の途中で接続が失われた（結果不明）      |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | RPC 呼び出しが期限を超過した                    |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | 不正な形式の RPC リクエストまたはレスポンス |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | ピアレベルの障害 |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | ストリームレベルの障害 |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | シリアライズ／デシリアライズの失敗      |

それぞれ対応する `NetronError` サブクラス（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）を返します。

## `HttpErrors` — `HttpError` サブクラスが必要な場合 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors` と同様ですが、`HttpError` インスタンス（またはそのサブクラス）を生成するため、`instanceof HttpError` が機能します。

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

`HttpErrors` は、`HttpErrors.fromStatus(status, message?, details?)` および `HttpErrors.tooManyRequests(retryAfter?)`（`RateLimitError` を返します）も提供しています。

## `AuthErrors` — 認証固有のサブクラス {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`bearerTokenRequired`、`invalidToken`、`tokenExpired`（`AuthError` を生成）、および `insufficientPermissions`（`PermissionError` を生成）を公開しています。`RateLimitError` については、`Errors.tooManyRequests` または `HttpErrors.tooManyRequests` を使用してください。

## 変換ヘルパー {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

スローされた任意の値（ネイティブの `Error`、文字列、オブジェクト）を `TitanError` に変換します。Zod エラー（`400`）、PostgreSQL の `SQLSTATE` `22xxx`（`400`）/ `23xxx`（`409`）、HTTP ステータスエラー（`.status` / `.statusCode`）を分類し、プログラミングエラー、システムエラー、その他のデータベース障害は汎用的な `500` としてマスクします。

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

何がスローされるか制御できない境界部分で便利です。

### `ensureError(value)` {#ensureerrorvalue}

値を `TitanError` に強制変換します。`toTitanError` とは異なり、`ensureError` はプレーンな `Error` を常に生のメッセージのまま `500 INTERNAL_ERROR` としてラップします（Zod / SQLSTATE のマッピングや障害のマスクは行いません）。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

条件が falsy の場合に `TitanError` をスローします（プレーンな文字列メッセージを渡すと `500 INTERNAL_ERROR` がスローされます。特定のステータスコードを指定するには `TitanError` インスタンスを渡してください）。truthy の分岐では型が絞り込まれます。

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

null / undefined 向けの特化した `assert` です。これは（`404` ではなく）`500 INTERNAL_ERROR` をスローする点に注意してください。クライアント向けの 404 を返すには、`if (!user) throw Errors.notFound(...)` または `assert(user != null, Errors.notFound('user', id))` を使用してください。

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

型述語（type predicate）を使用する特化した `assert` です（不一致の場合は `400 BAD_REQUEST` をスローします）。

`@omnitron-dev/titan/errors` からエクスポートされるその他のエラーハンドリングユーティリティには、`tryAsync`、`trySync`、`handleError`、`ErrorHandlerChain`、`createErrorBoundary`、`retryWithBackoff`、`ErrorLogger`、`ErrorMatcher`、および `documentContractErrors` があります。（なお、`@omnitron-dev/titan/errors` は軽量な `CircuitBreaker<T>` クラスもエクスポートしていますが、これは `@omnitron-dev/titan/utils` にあるイベント発行機能付きの完全な `CircuitBreaker` とは異なるものです。）

## プロジェクト独自のファクトリ {#custom-project-factories}

複数のモジュール間で繰り返し発生するドメイン固有のエラーについては、汎用ファクトリをドメインごとのヘルパーでラップしてください。

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

同じエラーが複数のメソッドに現れる場合に有効です。
