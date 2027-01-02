---
sidebar_position: 2
id: "ko/titan/errors/hierarchy"
slug: "/ko/docs/titan/errors/hierarchy"
title: "오류 계층 구조"
description: "프레임워크가 내보내는 오류 클래스와 오류의 성격을 분류하는 코드 체계를 설명합니다."
locale: "ko"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "98b1b7a4a6c1240f"
---

# 오류 계층 구조 {#error-hierarchy}

Titan은 **클래스**(`instanceof`로 검사할 수 있는 JavaScript 타입)와 **코드**(기본 오류를 분류하는 `ErrorCode` 열거형 값)를 구분합니다. 대부분의 오류는 특정 `ErrorCode`를 가진 `TitanError`의 인스턴스이며, 일부 오류만 전용 서브클래스를 가집니다.

## 클래스 계층 {#class-hierarchy}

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

`NetronError`는 다음 8개의 서브클래스로 더욱 세분화됩니다: `ServiceNotFoundError`, `MethodNotFoundError`, `TransportError`, `TransportLostError`, `PeerError`, `RpcError`, `StreamError`, `SerializationError`.

"찾을 수 없음(not found)"(404)이나 "충돌(conflict)"(409)과 같은 오류는 별도의 클래스가 **아니며**, `code: ErrorCode.NOT_FOUND` 및 `ErrorCode.CONFLICT`를 가진 `TitanError` 인스턴스입니다. `Errors.validation(...)`은 `@omnitron-dev/titan/errors`의 `ValidationError`(`code: ErrorCode.VALIDATION_ERROR`, 422)를 반환합니다. 이러한 오류를 발생시킬 때는 `Errors` 네임스페이스를 사용하고, 클라이언트에서 판별할 때는 `e.code === ErrorCode.X`를 사용하세요.

:::note{title="두 종류의 `ValidationError` / `ServiceError` 클래스"}
`@omnitron-dev/titan/validation`은 `@omnitron-dev/titan/errors`의 `ValidationError` / `ServiceError`와 `instanceof` 관계를 공유하지 **않는** 자체 `ValidationError` 및 `ServiceError` 클래스를 내보냅니다. 두 진입점에 걸쳐 오류를 처리할 때는 validation 모듈의 오류에서 `.toCanonical()`을 호출하거나 `e.code`를 확인하세요.
:::

HTTP 응답에서 디코딩될 때 `TitanError.responseStatus`는 매핑된 `httpStatus`와 독립적으로 실제 HTTP 전송 상태를 기록합니다(본문 코드가 전송 상태를 위조할 수 없도록 RPC 와이어 엔벨로프에서는 제외되며, `TitanError.isRetryable()`에서 확인됩니다).

## 좁은 범위의 서브클래스 — 클래스 식별이 중요한 경우 {#the-narrow-subclasses--when-class-identity-matters}

세 가지 서브클래스는 `TitanError`가 전달하는 것 이상의 추가 필드가 필요하기 때문에 전용으로 제공됩니다:

### `AuthError` (401) {#autherror-401}

인증 실패입니다. 인증별 컨텍스트(제공자, 사유, 재인증 방법에 대한 클라이언트용 힌트)를 포함합니다.

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

인증별 처리(예: 로그인 페이지로 리디렉션)를 원할 때는 `instanceof AuthError`로 catch하세요. 세 번째 `options` 인수는 `WWW-Authenticate` 헤더를 위한 `{ authType, realm }`을 전달합니다.

### `PermissionError` (403) {#permissionerror-403}

권한 부여 실패 — 호출자는 식별되었으나 적절한 스코프나 역할이 부족한 경우입니다. 진단을 위해 누락된 권한(capability)을 포함합니다.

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

요청 속도 제한(Throttling)입니다. 재시도 대기 시간(retry-after) 힌트를 포함합니다:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options`는 `{ limit, remaining, resetTime, retryAfter }`를 허용하며, `getRateLimitHeaders()`는 이에 해당하는 `X-RateLimit-*` / `Retry-After` 응답 헤더를 생성합니다. HTTP `429` 및 `503` 응답에서 `parseHttpError` / `decodeHttpError`는 `Retry-After` 헤더와 `details.retryAfter` 중 더 긴 값을 보존하며, `TitanError.getRetryStrategy()`는 해당 하한선을 준수하되 필요한 지연 시간이 유효하지 않거나 `2_147_483_647` ms를 초과하면 `shouldRetry: false`를 반환합니다.

### `AggregateError` {#aggregateerror}

여러 오류를 하나로 묶은 것입니다. 배치 작업이 부분적으로 실패할 때 유용합니다:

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

묶인 오류들은 `.errors`에, 한 줄 요약은 `.summary`에 노출됩니다. `TitanError.aggregate(errors, opts?)`는 동일한 동작을 하는 정적 단축 메서드입니다.

### `DomainError` {#domainerror}

프로젝트별 오류 클래스의 기본 클래스입니다. `defineDomainCodes` 헬퍼를 사용하여 타입이 지정된 코드 네임스페이스를 선언한 다음, 이를 기반으로 오류를 생성하세요:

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

프레임워크는 더 풍부한 타이핑을 위해 `createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`, `isDomainError`, `getDomainCode` 헬퍼를 제공합니다 — 최신 시그니처는 소스 코드를 참조하세요.

## `ErrorCode`의 광범위한 사용 {#the-wide-use-of-errorcode}

위 클래스 트리에 포함되지 *않는* 모든 오류에는 적절한 `ErrorCode`를 사용하세요:

| 상태 | 코드 | 발생 방법 |
| ------ | -------------------------- | ---------------------------------- |
| 400 | `BAD_REQUEST` | `Errors.badRequest(...)` |
| 401 | `UNAUTHORIZED` | `Errors.unauthorized(...)` 또는 `new AuthError(...)` |
| 403 | `FORBIDDEN` | `Errors.forbidden(...)` 또는 `new PermissionError(...)` |
| 404 | `NOT_FOUND` | `Errors.notFound(resource, id?)` |
| 409 | `CONFLICT` | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422 | `VALIDATION_ERROR` | `Errors.validation(fields, opts?)` |
| 429 | `TOO_MANY_REQUESTS` | `Errors.tooManyRequests(retryAfter?)` 또는 `new RateLimitError(...)` |
| 500 | `INTERNAL_ERROR` | `Errors.internal(...)` (드물게 사용; 보통 프레임워크가 래핑) |
| 503 | `SERVICE_UNAVAILABLE` | `Errors.unavailable(...)` |

`NetronErrors` 네임스페이스는 전송 계층별 실패를 다룹니다: `serviceNotFound`, `methodNotFound`, `connectionFailed`, `connectionTimeout`, `connectionClosed`, `transportLost`, `peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`, `serializeEncode`/`serializeDecode`. 이들은 적절한 코드를 가진 해당 `NetronError` 서브클래스(`ServiceNotFoundError`, `TransportError`, `RpcError` 등)를 생성합니다.

## 클라이언트에서의 판별 {#discrimination-on-the-client}

Netron 바이너리 전송 계층 및 `@omnitron-dev/netron-browser` 전반에서 원격 오류는 `code`, `httpStatus`, `details`가 그대로 유지된 `TitanError`로 역직렬화됩니다(Node HTTP의 `parseHttpError`만 `401`에 대해 `AuthError`를, `429`에 대해 `RateLimitError`를 추가로 재구성하며, `PermissionError`, `DomainError`, `AggregateError`는 원격 클라이언트에서 재구성되지 않습니다). 원격 클라이언트에서는 `e instanceof TitanError` + `e.code`(도메인 코드의 경우 `getDomainCode(e)`)로 판별하고, 서브클래스 `instanceof` 검사는 인프로세스 catch 구문에서만 사용하세요:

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

`e instanceof TitanError` + `e.code` / `getDomainCode(e)`를 확인하는 방식은 인프로세스 환경과 모든 Netron 전송 계층 모두에서 일관되게 작동합니다.
