---
sidebar_position: 1
id: "ko/titan/errors/overview"
slug: "/ko/docs/titan/errors/overview"
title: "오류"
description: "TitanError, HTTP 상태 코드, ErrorCode 기반 팩토리로 구성된 타입 기반 오류 시스템입니다."
locale: "ko"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# 오류 {#errors}

Titan에서 오류는 **값(value)**입니다. 즉, 코드, HTTP 스타일의 상태 코드, 메시지, 그리고 구조화된 `details` 객체를 담은 `TitanError`(또는 그 하위 클래스) 인스턴스로 표현됩니다. 이러한 오류는 Netron을 통해 직렬화되더라도 고유한 정체성을 그대로 유지합니다.

이 문서는 오류 시스템의 시작점입니다. 세부 내용은 다음 문서를 참고하세요.

- [계층 구조](./hierarchy.md) — 모든 오류 클래스 설명
- [팩토리](./factories.md) — `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors` 네임스페이스
- [분류](./classification.md) — 원격 측정 및 복원력을 위한 오류 분류 기준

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

네이티브 `Error`를 상속하는 이유는 다음 세 가지입니다.

- `instanceof Error` 검사를 통해 서드파티 도구와의 호환성을 유지합니다.
- `stack` 속성이 그대로 보존됩니다.
- 최신 Node 환경의 비동기 스택 추적이 자연스럽게 연결됩니다.

적합한 팩토리가 없을 때는 직접 생성하여 사용할 수 있습니다.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 범용 오류 어휘 {#errorcode--the-universal-vocabulary}

`ErrorCode`는 프레임워크가 오류를 분류할 때 사용하는 열거형(enum)입니다. 각 코드는 다음 항목에 매핑됩니다.

- HTTP 상태 코드(400, 401, 404, 422, 429, 500, 503 등)
- `ErrorCategory`(클라이언트 오류, 서버 오류, 일시적 오류 구분)
- 기본 메시지
- 재시도 정책 힌트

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

## 올바른 오류 발생시키기 {#throwing-the-right-error}

오류를 발생시키는 관용적인 방법은 `Errors` 네임스페이스를 사용하는 것입니다. 간결한 팩토리 메서드를 통해 적절한 타입의 `TitanError`를 생성할 수 있습니다.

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

`Errors` 네임스페이스는 일반적인 모든 상황에 대응하는 메서드를 제공합니다.

| 팩토리                                | 상태 | 코드                  |
| ------------------------------------- | ---- | --------------------- |
| `Errors.badRequest(msg, …)`           | 400  | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401  | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403  | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404  | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409  | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409  | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422  | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429  | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500  | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503  | `SERVICE_UNAVAILABLE` |

기타 네임스페이스:

- **`NetronErrors`** — 전송 계층 전용 오류(`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout` 등)
- **`HttpErrors`** — 구체적으로 `HttpError` 하위 클래스가 필요할 때 사용
- **`AuthErrors`** — `AuthError` 및 `PermissionError` 하위 클래스용(`RateLimitError`의 경우 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests` 사용)

전체 API는 [팩토리](./factories.md) 문서를 참고하세요.

## HTTP 상태 코드의 보편성 {#the-http-status-code-is-universal}

상태 코드는 모든 전송 계층과 프레임워크를 잇는 다리 역할을 합니다. WebSocket을 통해 서비스를 제공하더라도 오류는 HTTP 스타일의 상태 코드를 포함하므로, 클라이언트나 미들웨어가 이를 기준으로 요청을 라우팅하거나 처리할 수 있습니다.

## 클라이언트에서의 처리 {#on-the-client}

Netron은 네트워크 전송 과정에서도 오류 코드, 상태 코드, 세부 정보를 보존합니다. 클라이언트는 동일한 페이로드를 가진 `TitanError`(또는 일치하는 하위 클래스)를 전달받습니다.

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

클래스 기반의 분기가 필요한 경우 더 좁은 범위의 오류 클래스(`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`)를 기준으로 검사하세요. 자세한 내용은 [계층 구조](./hierarchy.md)를 참고하시기 바랍니다.

## 내부 오류와 도메인 오류 {#internal-vs-domain-errors}

프레임워크는 다음 두 가지 범주를 구분합니다.

- **도메인 오류** — 비즈니스 로직에서 발생시킨 `TitanError`(또는 하위 클래스) 인스턴스입니다. 클라이언트에 노출되며, 클라이언트는 코드, 상태, 세부 정보가 온전히 유지된 타입 기반 오류를 수신합니다.
- **네이티브 / 서드파티 오류** — `toTitanError(error)`를 통해 다음과 같이 변환됩니다.
  - Zod 유효성 검사 오류는 구조화된 `issues`를 포함한 `400 BAD_REQUEST`로 변환됩니다.
  - PostgreSQL `SQLSTATE` `22xxx`는 `400`으로, `23xxx`는 `409`로 변환됩니다(클라이언트에 안전한 마스킹된 메시지 포함).
  - `.status` / `.statusCode` 속성을 가진 오류는 해당 HTTP 상태 코드와 메시지를 유지합니다.
  - 프로그래밍 결함(`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), 시스템 오류(`errno` / `syscall` / `ERR_*`), 기타 데이터베이스 결함은 내부 정보와 스택 추적이 유출되지 않도록 일반적인 `500 INTERNAL_ERROR` 응답으로 마스킹됩니다.
  - 이러한 표시가 없는 일반 `new Error('...')`는 메시지를 유지한 채 `500 INTERNAL_ERROR`로 변환됩니다(따라서 일반 `Error` 메시지에는 비밀번호나 내부 경로를 절대 보간하지 마세요).

**클라이언트에 노출되어야 하는 실패에는 항상(팩토리를 통해) `TitanError`를 발생시키세요.** 단순한 `throw new Error('user not found')`는 호출자에게 500 오류로 전달되어, 호출자가 활용할 수 있는 구조화된 정보를 전혀 제공하지 못합니다.

## 생명주기 훅에서의 오류 {#errors-in-lifecycle-hooks}

생명주기 훅에서 오류가 발생하면 해당 단계가 중단됩니다. 오류는 실패한 프로바이더 또는 모듈 이름과 함께 기록되며, `Application.start()`(프로바이더의 `onInit` 또는 모듈/앱의 `onStart`)에서는 다시 던져지고, 종료 단계(모듈/앱의 `onStop` 또는 프로바이더의 `onDestroy`)에서는 기록 후 격리 처리됩니다.

모듈 `onStart`(또는 `app.onStart`)에서 재시도가 가능한 조건을 다룰 때는 `@omnitron-dev/titan/utils`의 `computeBackoff` 헬퍼를 자체 재시도 루프와 함께 사용하세요. 일시적인 장애로 인해 전체 부팅이 중단되지 않도록 주의해야 합니다.

## 헬퍼 함수 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` 옵션으로 `TitanError`를 생성합니다.
- `isErrorCode(error, code)` — `error`가 해당 `code`를 가지고 있는지 확인하여 일반 `boolean`을 반환합니다(TypeScript 타입 가드로 `error`의 타입을 좁히지는 않습니다).
- `ensureError(value)` — 던져진 임의의 값을 `TitanError`로 강제 변환합니다. 알 수 없는 값을 포착하는 어댑터에서 유용합니다.
- `toTitanError(error)` — 네이티브 `Error`(또는 다른 오류 클래스)를 `TitanError`로 변환합니다.
- `assert(condition, errorOrMessage)` — 조건이 거짓(falsy)이면 `TitanError`를 발생시키며, 값의 타입을 좁혀줍니다.

RPC 응답 외부에서 자격 증명이 마스킹된 구조화된 운영 오류 보고가 필요한 경우, `@omnitron-dev/titan/diagnostics`가 `DiagnosticEvent` / `DiagnosticSink` 계약과 함께 `describeError`, `redactDiagnosticText`, `sanitizeDiagnostic`을 제공합니다. 자세한 내용은 [운영 진단](../../omnitron/diagnostics.md#one-transport-independent-contract)을 참고하세요.
