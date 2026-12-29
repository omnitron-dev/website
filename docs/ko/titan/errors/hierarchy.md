---
sidebar_position: 2
id: "ko/titan/errors/hierarchy"
slug: "/ko/docs/titan/errors/hierarchy"
title: "오류 계층 구조"
description: "프레임워크가 내보내는 클래스와 해당 오류의 성격을 분류하는 코드입니다."
locale: "ko"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "75f7118e2742da15"
---

# 오류 계층 구조 {#error-hierarchy}

Titan은 **클래스**(`instanceof`로 검사할 수 있는 JavaScript 타입)와 **코드**(근본적인 오류를 분류하는 `ErrorCode` 열거형 값)를 구분합니다. 대부분의 오류는 특정 `ErrorCode`를 가진 `TitanError`의 인스턴스이며, 일부 오류에는 전용 서브클래스가 있습니다.

## 클래스 계층 구조 {#class-hierarchy}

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

`NetronError`는 다음 8개의 서브클래스로 더욱 세분화됩니다: `ServiceNotFoundError`,
`MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`,
`RpcError`, `StreamError`, `SerializationError`.

"not found"(404)나 "conflict"(409) 같은 오류는 별도의 클래스가 **아니며**,
`code: ErrorCode.NOT_FOUND` 및 `ErrorCode.CONFLICT`를 가진 `TitanError`
인스턴스입니다. `Errors.validation(...)`은 `@omnitron-dev/titan/errors`의
`ValidationError`(`code: ErrorCode.VALIDATION_ERROR`, 422)를 반환합니다. 오류를
발생시킬 때는 `Errors` 네임스페이스를 사용하고, 클라이언트에서 구분할 때는
`e.code === ErrorCode.X`를 사용합니다.

:::note{title="두 개의 `ValidationError` / `ServiceError` 클래스"}
`@omnitron-dev/titan/validation`은 `@omnitron-dev/titan/errors`의
`ValidationError` / `ServiceError`와 `instanceof`를 공유하지 **않는**
자체 `ValidationError` 및 `ServiceError` 클래스를 내보냅니다. 두 진입점에
걸쳐 오류를 처리할 때는 검증 모듈 오류에서 `.toCanonical()`을 호출하거나
`e.code`를 확인하십시오.
:::

HTTP 응답에서 디코딩될 때, `TitanError.responseStatus`는 매핑된 `httpStatus`와는
독립적으로 실제 HTTP 전송 상태를 기록합니다(본문 코드가 전송 상태를 위조할 수
없도록 RPC 와이어 엔벨로프에서는 제외되며, `TitanError.isRetryable()`에서
확인됩니다).

## 클래스 정체성이 중요한 경우 — 세분화된 서브클래스 {#the-narrow-subclasses--when-class-identity-matters}

세 개의 서브클래스는 `TitanError`가 전달하는 정보 외에 추가 필드가 필요하기
때문에 전용으로 제공됩니다:

### `AuthError` (401) {#autherror-401}

인증 실패입니다. 인증 관련 컨텍스트(제공자, 사유, 클라이언트의 재인증 방법에
대한 힌트)를 포함합니다.

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

인증 전용 처리(예: 로그인 페이지로 리다이렉트)가 필요할 때는
`instanceof AuthError`로 포착하십시오. 세 번째 `options` 인자는
`WWW-Authenticate` 헤더를 위한 `{ authType, realm }`을 전달합니다.

### `PermissionError` (403) {#permissionerror-403}

권한 부여 실패입니다. 호출자는 식별되었으나 적절한 스코프나 역할이 부족한
경우입니다. 진단을 위해 누락된 기능(capability) 정보를 포함합니다.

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

요청 제한(스로틀링)입니다. 재시도 대기 시간(`retry-after`) 힌트를 포함합니다:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options`는 `{ limit, remaining, resetTime, retryAfter }`를 받으며,
`getRateLimitHeaders()`는 이에 해당하는 `X-RateLimit-*` / `Retry-After`
응답 헤더를 생성합니다. HTTP `429` 및 `503` 응답에서 `parseHttpError` /
`decodeHttpError`는 `Retry-After` 헤더와 `details.retryAfter` 중 더 긴
값을 유지하며, `TitanError.getRetryStrategy()`는 이 최솟값을 준수하되 필요한
지연 시간이 유효하지 않거나 `2_147_483_647` ms를 초과하면 `shouldRetry: false`를
반환합니다.

### `AggregateError` {#aggregateerror}

여러 오류를 하나로 묶은 오류입니다. 일괄 작업이 부분적으로 실패할 때 유용합니다:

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

묶인 오류 목록은 `.errors`에, 한 줄 요약은 `.summary`에 노출됩니다.
`TitanError.aggregate(errors, opts?)`는 동일한 기능을 하는 정적 단축 메서드입니다.

### `DomainError` {#domainerror}

프로젝트별 오류 클래스의 기반 클래스입니다. `defineDomainCodes` 헬퍼를
사용하여 타입이 지정된 코드 네임스페이스를 선언한 다음, 이를 기반으로 오류를
생성합니다:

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

프레임워크는 더욱 풍부한 타이핑을 위해 `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError`,
`getDomainCode` 헬퍼를 제공합니다. 최신 시그니처는 소스를 참조하십시오.

## `ErrorCode`의 폭넓은 활용 {#the-wide-use-of-errorcode}

위 클래스 트리에 포함되지 *않는* 모든 오류에는 적절한 `ErrorCode`를 사용하십시오:

| 상태 | 코드 | 발생 방법 |
| ------ | -------------------------- | ---------------------------------- |
| 400 | `BAD_REQUEST` | `Errors.badRequest(...)` |
| 401 | `UNAUTHORIZED` | `Errors.unauthorized(...)` 또는 `new AuthError(...)` |
| 403 | `FORBIDDEN` | `Errors.forbidden(...)` 또는 `new PermissionError(...)` |
| 404 | `NOT_FOUND` | `Errors.notFound(resource, id?)` |
| 409 | `CONFLICT` | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422 | `VALIDATION_ERROR` | `Errors.validation(fields, opts?)` |
| 429 | `TOO_MANY_REQUESTS` | `Errors.tooManyRequests(retryAfter?)` 또는 `new RateLimitError(...)` |
| 500 | `INTERNAL_ERROR` | `Errors.internal(...)` (드묾; 보통 프레임워크가 래핑함) |
| 503 | `SERVICE_UNAVAILABLE` | `Errors.unavailable(...)` |

`NetronErrors` 네임스페이스는 전송 계층별 실패를 다룹니다:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. 이들은 적절한 코드와 함께 일치하는
`NetronError` 서브클래스(`ServiceNotFoundError`, `TransportError`,
`RpcError` 등)를 생성합니다.

## 클라이언트에서의 오류 구분 {#discrimination-on-the-client}

두 가지 방법이 있으며, 둘 다 지원됩니다:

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

서브클래스가 있는 경우에는 클래스 기반 분기를 사용하고, 그 외 다양한 `TitanError`
변형에는 코드 기반 분기를 사용하십시오.
