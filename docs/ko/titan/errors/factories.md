---
sidebar_position: 3
id: "ko/titan/errors/factories"
slug: "/ko/docs/titan/errors/factories"
title: "에러 팩토리"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 네임스페이스."
locale: "ko"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# 에러 팩토리 {#error-factories}

팩토리는 일반적인 패턴에 맞는 올바른 타입의 `TitanError`를 생성하는 함수입니다. Titan은 팩토리를 네 가지 네임스페이스로 분류합니다.

## `Errors` — 일반 네임스페이스 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 팩토리                                           | 상태 | 코드                  |
| ------------------------------------------------ | ---- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400  | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401  | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403  | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404  | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409  | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409  | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422  | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429  | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408  | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500  | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501  | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503  | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401  | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403  | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | 가변 | 임의 코드             |

`Errors.validation(fields, options?)`는 메시지 문자열이 아니라 `{ field, message, code? }` 배열을 인자로 받습니다(내부적으로 `ValidationError.fromFieldErrors`에 위임합니다). `Errors.tooManyRequests`는 `RateLimitError` 서브클래스를 반환합니다.

이 목록에는 전체 항목이 정리되어 있지만, 최신 메서드는 소스를 확인하세요. 전용 팩토리가 없는 코드에는 `Errors.create(code, message, details)`를 사용하세요.

## `NetronErrors` — RPC 전용 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

전송 계층의 실패를 감쌉니다. Netron 내부에서 사용되며, 일반적으로 서버에서 직접 발생시키기보다 클라이언트 측에서 예외를 잡아 처리합니다.

| 팩토리                                                                                     | 설명                                           |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                                  | 해당 서비스가 없음                             |
| `NetronErrors.methodNotFound(serviceId, method)`                                           | 서비스에 해당 메서드가 없음                    |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                | 연결을 수립할 수 없음                          |
| `NetronErrors.connectionTimeout(transport, address)`                                       | 연결 시도 시간 초과                            |
| `NetronErrors.connectionClosed(transport, reason?)`                                        | 연결 종료 (정상 종료)                          |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                        | RPC 수행 도중 연결 유실 (결과 알 수 없음)      |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                    | RPC 호출 제한 시간 초과                        |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                   | 잘못된 형식의 RPC 요청 또는 응답               |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`    | 피어(Peer) 수준의 실패                         |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | 스트림(Stream) 수준의 실패                |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                     | 직렬화/역직렬화 실패                           |

각 팩토리는 이에 대응하는 `NetronError` 서브클래스(`ServiceNotFoundError`, `TransportError`, `TransportLostError`, `RpcError`, `PeerError`, `StreamError`, `SerializationError`)를 반환합니다.

## `HttpErrors` — `HttpError` 서브클래스가 필요할 때 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors`와 유사하지만 `HttpError` 인스턴스(또는 그 서브클래스)를 생성하므로 `instanceof HttpError` 검사가 동작합니다:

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

`HttpErrors`는 `HttpErrors.fromStatus(status, message?, details?)`와 `HttpErrors.tooManyRequests(retryAfter?)`(`RateLimitError` 반환)도 제공합니다.

## `AuthErrors` — 인증 전용 서브클래스 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`AuthError`를 생성하는 `bearerTokenRequired`, `invalidToken`, `tokenExpired`와 `PermissionError`를 생성하는 `insufficientPermissions`를 제공합니다. `RateLimitError`의 경우 `Errors.tooManyRequests` 또는 `HttpErrors.tooManyRequests`를 사용하세요.

## 변환 헬퍼 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

던져진 모든 값(네이티브 `Error`, 문자열, 객체 등)을 `TitanError`로 변환합니다. Zod 에러(`400`), PostgreSQL `SQLSTATE` `22xxx`(`400`) / `23xxx`(`409`), HTTP 상태 에러(`.status` / `.statusCode`)를 분류하며, 프로그래밍 오류, 시스템 오류 및 기타 데이터베이스 장애는 일반적인 `500` 에러로 마스킹합니다:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

무엇이 던져질지 제어할 수 없는 경계 지점에서 유용합니다.

### `ensureError(value)` {#ensureerrorvalue}

값을 `TitanError`로 강제 변환합니다. `toTitanError`와 달리 `ensureError`는 일반 `Error`를 Zod/SQLSTATE 매핑이나 장애 마스킹 없이 항상 원본 메시지 그대로 `500 INTERNAL_ERROR`로 감쌉니다.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

조건이 falsy인 경우 `TitanError`를 던집니다(일반 문자열 메시지를 전달하면 `500 INTERNAL_ERROR`가 발생하며, 특정 상태 코드를 지정하려면 `TitanError` 인스턴스를 전달하세요). truthy 분기에서는 타입 좁히기(type-narrowing)가 적용됩니다:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

null/undefined 확인에 특화된 `assert`입니다. 이 함수는 `404`가 아니라 `500 INTERNAL_ERROR`를 던지므로, 클라이언트 측 404 응답이 필요한 경우에는 `if (!user) throw Errors.notFound(...)` 또는 `assert(user != null, Errors.notFound('user', id))`를 사용하세요:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

타입 술어(type predicate)를 사용하는 특화된 `assert`입니다(타입이 일치하지 않으면 `400 BAD_REQUEST`를 던집니다).

`@omnitron-dev/titan/errors`에서 내보내는 추가 에러 처리 유틸리티로는 `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`, `createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher`, `documentContractErrors` 등이 있습니다. (참고로 `@omnitron-dev/titan/errors`는 `@omnitron-dev/titan/utils`에 있는 전체 이벤트 발행 기능의 `CircuitBreaker`와는 별개인 경량 `CircuitBreaker<T>` 클래스도 내보냅니다.)

## 커스텀 프로젝트 팩토리 {#custom-project-factories}

여러 모듈에 걸쳐 반복적으로 발생하는 도메인 특화 에러의 경우, 범용 팩토리를 도메인별 헬퍼로 감싸서 사용하세요:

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

동일한 에러가 여러 메서드에서 반복적으로 나타날 때 유용합니다.
