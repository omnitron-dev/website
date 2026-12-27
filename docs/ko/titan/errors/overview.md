---
sidebar_position: 1
id: "ko/titan/errors/overview"
slug: "/ko/docs/titan/errors/overview"
title: "에러"
description: "TitanError, HTTP 상태 코드 및 ErrorCode 기반 팩토리로 구축된 타입이 지정된 에러 시스템입니다."
locale: "ko"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# 에러 {#errors}

Titan의 에러는 코드, HTTP 스타일 상태, 메시지, 그리고 구조화된 `details` 객체를 담고 있는 **값**(`TitanError` 또는 그 하위 클래스의 인스턴스)입니다. Netron을 통해 직렬화될 때도 고유한 정체성을 유지합니다.

이 문서는 시작 페이지입니다. 자세한 내용은 다음 문서를 참고하세요:

- [계층 구조](./hierarchy.md) — 모든 에러 클래스.
- [팩토리](./factories.md) — `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors` 네임스페이스.
- [분류](./classification.md) — 텔레메트리와 복원력을 위한
  에러 분류.

## 기본 클래스 — `TitanError` {#the-base-class--titanerror}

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

네이티브 `Error`를 상속하는 세 가지 이유:

- `instanceof Error`가 유지되어 서드파티 도구와 원활하게 호환됩니다.
- `stack` 프로퍼티가 보존됩니다.
- 최신 Node의 비동기 스택 트레이스가 자연스럽게 연결됩니다.

적합한 팩토리가 없을 때는 직접 생성합니다:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 범용 어휘 {#errorcode--the-universal-vocabulary}

`ErrorCode`는 프레임워크가 에러를 분류할 때 사용하는 열거형(enum)입니다. 각 코드는 다음에 매핑됩니다:

- HTTP 상태(400, 401, 404, 422, 429, 500, 503 등).
- `ErrorCategory`(클라이언트 에러 vs 서버 에러 vs 일시적 에러).
- 기본 메시지.
- 재시도 정책 힌트.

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

## 올바른 에러 던지기 {#throwing-the-right-error}

관용적인 에러 발생 방식은 적절한 타입의 `TitanError`를 생성하는 짧은 팩토리 메서드 모음인 `Errors` 네임스페이스를 사용하는 것입니다:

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

`Errors` 네임스페이스는 모든 일반적인 상황에 대한 메서드를 제공합니다:

| 팩토리 | 상태 | 코드 |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

기타 네임스페이스:

- **`NetronErrors`** — 전송 계층 전용(`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout` 등).
- **`HttpErrors`** — 구체적으로 `HttpError` 하위 클래스가
  필요할 때 사용합니다.
- **`AuthErrors`** — `AuthError` / `PermissionError` /
  `RateLimitError` 하위 클래스용입니다.

전체 API 목록은 [팩토리](./factories.md)를 참고하세요.

## HTTP 상태 코드의 범용성 {#the-http-status-code-is-universal}

상태 코드는 모든 전송 계층과 모든 프레임워크를 연결하는 다리 역할을 합니다. WebSocket을 통해 서비스하더라도 에러는 HTTP 스타일 상태 코드를 포함하므로 클라이언트(또는 미들웨어)가 이를 기준으로 라우팅할 수 있습니다.

## 클라이언트 측 처리 {#on-the-client}

Netron은 네트워크 경계를 넘어 에러 코드, 상태 및 세부 정보를 보존합니다. 클라이언트는 동일한 페이로드를 가진 `TitanError`(또는 일치하는 하위 클래스)를 수신합니다:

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

클래스 기반 판별이 필요하다면 더 좁은 범위의 에러 클래스(`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`)를 확인하세요 — 자세한 내용은 [계층 구조](./hierarchy.md)를 참고하세요.

## 내부 에러 vs 도메인 에러 {#internal-vs-domain-errors}

프레임워크는 두 가지 범주를 구분합니다:

- **도메인 에러** — 비즈니스 로직에서 던져지는 `TitanError`(또는 그 하위 클래스) 인스턴스입니다. 클라이언트에 노출됩니다. 클라이언트는 코드, 상태 및 세부 정보가 그대로 유지된 타입이 지정된 에러를 수신합니다.
- **내부 에러** — 서비스 코드에서 바깥으로 전파되는 네이티브 `Error` 인스턴스입니다. 프레임워크는 이를 `INTERNAL_ERROR`(상태 500)로 래핑하고, 전체 스택과 함께 원본을 로깅한 뒤, 클라이언트에는 일반적인 메시지를 전송합니다. 클라이언트는 스택 트레이스나 내부 클래스 이름을 절대 볼 수 없습니다.

**클라이언트에 노출되어야 하는 실패에는 항상 (팩토리를 통해) `TitanError`를 던지세요.** 단순한 `throw new Error('user not found')`는 호출자에게 500 에러로 전달되어, 호출자가 대응할 수 있는 구조화된 정보를 제공하지 못합니다.

## 라이프사이클 훅에서의 에러 {#errors-in-lifecycle-hooks}

라이프사이클 훅에서 에러가 발생하면 해당 단계가 중단됩니다. 에러는 실패한 프로바이더의 이름과 함께 로깅되며, (`onInit` / `onStart`의 경우) `Application.start()`에서 다시 던져지거나 (`onStop` / `onDestroy`의 경우) 로깅 후 격리됩니다.

`onStart`에서 재시도 가능한 조건의 경우, 직접 작성한 재시도 루프와 함께 `@omnitron-dev/titan/utils/backoff`의 `computeBackoff` 헬퍼를 사용하세요. 일시적인 실패로 인해 전체 부팅이 중단되지 않도록 해야 합니다.

## 헬퍼 함수 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }`로부터
  `TitanError`를 생성합니다.
- `isErrorCode(error, code)` — 특정 코드인지 타입을 좁혀
  확인합니다.
- `ensureError(value)` — 던져진 모든 값을 `TitanError`로
  변환합니다. 알 수 없는 값을 catch하는 어댑터에 유용합니다.
- `toTitanError(error)` — 네이티브 `Error`(또는 다른
  에러 클래스)를 `TitanError`로 변환합니다.
- `assert(condition, errorOrMessage)` — 조건이 falsy이면
  `TitanError`를 던집니다. 값의 타입을 좁혀줍니다.
