---
sidebar_position: 3
id: "ja/titan/errors/factories"
slug: "/ja/docs/titan/errors/factories"
title: "エラーファクトリ"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 名前空間について説明します。"
locale: "ja"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# エラーファクトリ {#error-factories}

ファクトリとは、一般的なパターン向けに適切に型付けされた `TitanError` を生成する関数です。Titan はファクトリを 4 つの名前空間に分類しています。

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

`Errors.validation(fields, options?)` はメッセージ文字列ではなく、`{ field, message, code? }` の配列を受け取ります（内部で `ValidationError.fromFieldErrors` に委譲されます）。`Errors.tooManyRequests` は `RateLimitError` サブクラスを返します。

このカタログは網羅的ですが、最新のメソッドについてはソースコードをご確認ください。専用のファクトリが用意されていないコードには `Errors.create(code, message, details)` を使用します。

## `NetronErrors` — RPC 固有 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

トランスポート層の障害をラップします。Netron 内部で使用されるもので、通常はサーバー側でスローするのではなく、クライアント側でキャッチします。

| ファクトリ                                                            | 表す内容                                      |
| --------------------------------------------------------------------- | --------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                             | 該当するサービスが存在しない                  |
| `NetronErrors.methodNotFound(serviceId, method)`                      | サービス上に該当するメソッドが存在しない      |
| `NetronErrors.connectionFailed(transport, address, cause?)`           | 接続を確立できなかった                        |
| `NetronErrors.connectionTimeout(transport, address)`                  | 接続の試行がタイムアウトした                  |
| `NetronErrors.connectionClosed(transport, reason?)`                   | 接続が閉じられた（正常なシャットダウン）      |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`   | RPC の途中で接続が失われた（結果不明）        |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`               | RPC 呼び出しが期限を超過した                  |
| `NetronErrors.invalidRequest(reason, details?)`                       | 不正な形式の RPC リクエスト                   |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`         | ピアレベルの障害                              |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | ストリームレベルの障害                   |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | シリアライズ／デシリアライズの障害           |

それぞれ対応する `NetronError` サブクラス（`ServiceNotFoundError`、`TransportError`、`TransportLostError`、`RpcError`、`PeerError`、`StreamError`、`SerializationError`）を返します。

## `HttpErrors` — `HttpError` サブクラスが必要な場合 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors` と同様ですが、`HttpError` インスタンス（またはそのサブクラス）を生成するため、`instanceof HttpError` による判定が機能します。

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

## `AuthErrors` — 認証固有のサブクラス {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`AuthError`、`PermissionError`、または `RateLimitError` インスタンスを生成します。クライアント側でクラスベースのディスパッチが重要な場合に使用します。

## 変換ヘルパー {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

スローされた任意の値（ネイティブの `Error`、文字列、オブジェクトなど）を `TitanError` に変換します。

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

どのような値がスローされるかを制御できない境界部分で便利です。

### `ensureError(value)` {#ensureerrorvalue}

値を `TitanError` に強制変換します。`toTitanError` と同様ですが、エラー以外の入力に対するポリシーがわずかに異なります。

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

条件が falsy の場合に `TitanError` をスローします。truthy 側の分岐では型の絞り込みが行われます。

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

null / undefined 向けの特化版 `assert` です。

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

型述語（type predicate）を用いた特化版 `assert` です。

## プロジェクト独自のファクトリ {#custom-project-factories}

モジュールをまたいで繰り返し発生するドメイン固有のエラーについては、汎用ファクトリをドメインごとのヘルパーでラップします。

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

同じエラーが複数のメソッドで現れる場合に有効です。
