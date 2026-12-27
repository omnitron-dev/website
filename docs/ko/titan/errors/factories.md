---
sidebar_position: 3
id: "ko/titan/errors/factories"
slug: "/ko/docs/titan/errors/factories"
title: "에러 팩토리"
description: "Errors / NetronErrors / HttpErrors / AuthErrors 네임스페이스 안내."
locale: "ko"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# 에러 팩토리 {#error-factories}

팩토리는 일반적인 패턴에 맞는 올바른 타입의 `TitanError`를 생성하는 함수입니다. Titan은 팩토리를 네 가지 네임스페이스로 묶어 제공합니다.

## `Errors` — 일반 네임스페이스 {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| 팩토리                                          | 상태 코드 | 에러 코드               |
| ------------------------------------------------ | --------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400       | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401       | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403       | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404       | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409       | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409       | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422       | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429       | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408       | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500       | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501       | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503       | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401       | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403       | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | 가변      | 임의                  |

`Errors.validation(fields, options?)`는 메시지 문자열이 아니라
`{ field, message, code? }` 배열을 받습니다(`ValidationError.fromFieldErrors`로 위임).
`Errors.tooManyRequests`는 `RateLimitError` 하위 클래스를 반환합니다.

이 목록은 전체를 나열한 것은 아니므로 최신 메서드는 소스를 확인하세요.
전용 팩토리가 없는 코드에는 `Errors.create(code, message, details)`를 사용합니다.

## `NetronErrors` — RPC 전용 {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

전송 계층의 실패를 감쌉니다. Netron 내부에서 사용되며, 보통 서버에서 직접 던지기보다 클라이언트 측에서 예외를 잡아 처리할 때 마주칩니다.

| 팩토리                                                               | 의미                                  |
| -------------------------------------------------------------------- | ------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                            | 해당 서비스가 없음                    |
| `NetronErrors.methodNotFound(serviceId, method)`                     | 서비스에 해당 메서드가 없음           |
| `NetronErrors.connectionFailed(transport, address, cause?)`          | 연결을 수립할 수 없음                 |
| `NetronErrors.connectionTimeout(transport, address)`                 | 연결 시도 시간 초과                   |
| `NetronErrors.connectionClosed(transport, reason?)`                  | 연결 종료(정상 종료)                  |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`  | RPC 도중 연결 유실(결과 알 수 없음)   |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`              | RPC 호출 제한 시간 초과               |
| `NetronErrors.invalidRequest(reason, details?)`                      | 잘못된 형식의 RPC 요청                |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`        | 피어 수준 실패                        |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | 스트림 수준 실패                  |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | 직렬화/역직렬화 실패                |

각 메서드는 대응하는 `NetronError` 하위 클래스(`ServiceNotFoundError`, `TransportError`, `TransportLostError`, `RpcError`, `PeerError`, `StreamError`, `SerializationError`)를 반환합니다.

## `HttpErrors` — `HttpError` 하위 클래스가 필요할 때 {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

`Errors`와 비슷하지만 `HttpError` 인스턴스(또는 그 하위 클래스)를 생성하므로 `instanceof HttpError` 검사가 동작합니다.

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

## `AuthErrors` — 인증 전용 하위 클래스 {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

`AuthError`, `PermissionError` 또는 `RateLimitError` 인스턴스를 생성합니다. 클라이언트에서 클래스 기반 분기 처리가 중요할 때 사용합니다.

## 변환 헬퍼 {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

던져진 임의의 값(네이티브 `Error`, 문자열, 객체 등)을 `TitanError`로 변환합니다.

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

어떤 값이 던져질지 제어할 수 없는 경계 지점에서 유용합니다.

### `ensureError(value)` {#ensureerrorvalue}

값을 `TitanError`로 강제 변환합니다. `toTitanError`와 동일하지만 에러가 아닌 입력에 대한 처리 정책이 약간 다릅니다.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

조건이 거짓(falsy)이면 `TitanError`를 던집니다. 참(truthy) 분기에서는 타입을 좁혀 줍니다.

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

null/undefined 검사에 특화된 `assert`입니다.

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

타입 서술어(type predicate)와 함께 사용하는 특화된 `assert`입니다.

## 커스텀 프로젝트 팩토리 {#custom-project-factories}

여러 모듈에 걸쳐 반복적으로 나타나는 도메인별 에러의 경우, 범용 팩토리를 도메인별 헬퍼로 감싸서 사용하세요.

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

여러 메서드에서 동일한 에러가 반복될 때 유용합니다.
