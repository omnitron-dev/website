---
sidebar_position: 1
id: "ko/titan/errors/overview"
slug: "/ko/docs/titan/errors/overview"
title: "오류"
description: "TitanError, HTTP 상태 코드 및 ErrorCode 기반 팩토리 위에 구축된 타입 기반 오류 시스템입니다."
locale: "ko"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# 오류 {#errors}

Titan에서 오류는 **값(value)**입니다. 즉, 코드, HTTP 스타일 상태, 메시지, 그리고 구조화된 `details` 객체를 담고 있는 `TitanError`(또는 그 하위 클래스 중 하나)의 인스턴스입니다. 오류는 Netron 전반에 걸쳐 직렬화되면서도 고유한 정체성을 유지합니다.

이 페이지는 시작 지점입니다. 자세한 내용은 다음 문서를 참고하세요:

- [계층 구조](./hierarchy.md) — 모든 오류 클래스.
- [팩토리](./factories.md) — `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors` 네임스페이스.
- [분류](./classification.md) — 텔레메트리와 복원력을 위한 오류 구분.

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

- `instanceof Error`가 유지되어 서드파티 도구들과 호환됩니다.
- `stack` 속성이 보존됩니다.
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

`ErrorCode`는 프레임워크가 오류를 분류할 때 사용하는 열거형(enum)입니다. 각 코드는 다음 항목에 매핑됩니다:

- HTTP 상태 코드(400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory`(클라이언트 오류 vs 서버 오류 vs 일시적 오류).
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

## 올바른 오류 던지기 {#throwing-the-right-error}

오류를 던지는 관용적인 방법은 `Errors` 네임스페이스를 사용하는 것입니다. 올바른 타입의 `TitanError`를 생성하는 간결한 팩토리 메서드를 제공합니다:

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

`Errors` 네임스페이스에는 모든 일반적인 사례에 대응하는 메서드가 있습니다:

| 팩토리                                | 상태 코드 | 코드                  |
| ------------------------------------- | --------- | --------------------- |
| `Errors.badRequest(msg, …)`           | 400       | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`            | 401       | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`               | 403       | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`      | 404       | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`             | 409       | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409       | `CONFLICT`            |
| `Errors.validation(fields, opts?)`    | 422       | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429       | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`           | 500       | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`             | 503       | `SERVICE_UNAVAILABLE` |

기타 네임스페이스:

- **`NetronErrors`** — 전송 계층 전용(`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — `HttpError` 하위 클래스가 명시적으로 필요한 경우 사용합니다.
- **`AuthErrors`** — `AuthError` 및 `PermissionError` 하위 클래스용입니다(`RateLimitError`에는 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`를 사용하세요).

전체 API는 [팩토리](./factories.md)를 참고하세요.

## HTTP 상태 코드의 범용성 {#the-http-status-code-is-universal}

상태 코드는 모든 전송 계층과 모든 프레임워크를 잇는 다리 역할을 합니다. WebSocket으로 서비스를 제공하더라도 오류는 HTTP 스타일 상태 코드를 포함하므로, 클라이언트(또는 모든 미들웨어)가 이를 기준으로 라우팅을 처리할 수 있습니다.

## 클라이언트에서의 처리 {#on-the-client}

Netron은 네트워크 전송 전반에 걸쳐 오류의 `code`, `httpStatus`, `message`, `details`를 보존합니다. 원격 클라이언트는 해당 페이로드가 그대로 유지된 `TitanError`를 수신합니다(바이너리 전송과 `@omnitron-dev/netron-browser`에서는 역직렬화된 오류가 `TitanError`로 도착하며, Node HTTP의 `parseHttpError`만 예외적으로 `401`에 대해 `AuthError`를, `429`에 대해 `RateLimitError`를 추가로 복원합니다. `PermissionError`, `DomainError`, `AggregateError`는 원격 클라이언트에서 하위 클래스로 복원되지 않습니다):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

원격 클라이언트에서는 항상 `e instanceof TitanError`와 함께 `e.code`(또는 도메인 전용 코드의 경우 `getDomainCode(e)`)로 판별하세요. 더 좁은 하위 클래스에 대한 `instanceof` 검사(`AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`)는 인프로세스 예외 처리(또는 Node HTTP `401` / `429`)용으로만 사용하세요. 자세한 내용은 [계층 구조](./hierarchy.md)를 참고하세요.

## 내부 오류 vs 도메인 오류 {#internal-vs-domain-errors}

프레임워크는 오류를 다음 두 가지 범주로 구분합니다:

- **도메인 오류** — 비즈니스 로직에서 던져진 `TitanError`(또는 그 하위 클래스) 인스턴스입니다. 클라이언트에 노출되며, 클라이언트는 코드, 상태, 상세 정보가 온전히 유지된 타입화된 오류를 수신합니다.
- **네이티브 / 서드파티 오류** — `toTitanError(error)`를 통해 변환됩니다:
  - Zod 유효성 검사 오류는 구조화된 `issues`를 포함한 `400 BAD_REQUEST`로 변환됩니다.
  - PostgreSQL `SQLSTATE` `22xxx`는 `400`으로, `23xxx`는 `409`로 변환됩니다(클라이언트에 안전한 마스킹된 메시지와 함께).
  - `.status` / `.statusCode`를 가진 오류는 해당 HTTP 상태 코드와 메시지를 유지합니다.
  - 프로그래밍 결함(`TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`), 시스템 오류(`errno` / `syscall` / `ERR_*`), 기타 데이터베이스 결함은 내부 구현과 스택 트레이스가 유출되지 않도록 일반적인 `500 INTERNAL_ERROR` 응답으로 마스킹됩니다.
  - 이러한 표식이 없는 일반 `new Error('...')`는 메시지를 유지한 채 `500 INTERNAL_ERROR`로 변환됩니다(따라서 일반 `Error` 메시지에는 비밀 정보나 내부 경로를 절대 보간하지 마세요).

**클라이언트에 노출되어야 하는 실패에는 항상(팩토리를 통해) `TitanError`를 던지세요.** 단순한 `throw new Error('user not found')`는 호출자에게 500 오류로 전달되며, 호출자가 활용할 수 있는 구조화된 정보도 남지 않습니다.

## 생명주기 훅에서의 오류 {#errors-in-lifecycle-hooks}

실패 처리는 실행 단계에 따라 달라집니다:

- **즉시 초기화(Eager) 프로바이더의 `onInit()` / `@PostConstruct`** — `eagerlyInitialize()` 중 `Application.create()`를 거부(reject)합니다(`start()` 끝에서 `container.initialize()`에 의해 일괄 실행되는 나머지 훅은 시작을 중단하지 않고 오류만 로깅합니다).
- **모듈 또는 앱의 `onStart`** — 실패한 모듈/훅을 로깅하고, 이미 시작된 모듈을 역순으로 롤백한 뒤 컨테이너를 정리(dispose)하고 `Application.start()`에서 오류를 다시 던집니다.
- **앱 `onStop`** — `app.stop({ force: true })`가 전달되지 않는 한 오류를 다시 던집니다.
- **모듈 `onStop` 및 프로바이더 `onDestroy`** — 우아한 종료(graceful shutdown) 중에는 나머지 정리 훅이 계속 실행될 수 있도록 로깅 후 격리됩니다(`force: true` 없이 `app.stop({ graceful: false })`를 호출하면 모듈 `onStop` 오류가 다시 던져집니다).

모듈 `onStart`(또는 `app.onStart`)에서 재시도 가능한 상황의 경우, `@omnitron-dev/titan/utils`의 `computeBackoff` 헬퍼와 자체 재시도 루프를 사용하세요. 일시적인 실패로 인해 전체 부팅이 중단되지 않도록 해야 합니다.

## 헬퍼 함수 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }`로부터 `TitanError`를 생성합니다.
- `isErrorCode(error, code)` — `error`가 해당 `code`를 가지고 있는지 확인하여 일반 `boolean` 값을 반환합니다(TypeScript 타입 가드로서 `error`의 타입을 좁히지는 않습니다).
- `ensureError(value)` — 던져진 임의의 값을 `TitanError`로 강제 변환합니다. 알 수 없는 값을 포착하는 어댑터에 유용합니다.
- `toTitanError(error)` — 네이티브 `Error`(또는 다른 오류 클래스)를 `TitanError`로 변환합니다.
- `assert(condition, errorOrMessage)` — 조건이 falsy이면 `TitanError`를 던집니다. 값의 타입을 좁힙니다.

RPC 응답 외부에서 자격 증명이 마스킹(redacted)된 구조화된 운영 오류 보고를 수행하려면, `@omnitron-dev/titan/diagnostics`가 `DiagnosticEvent` / `DiagnosticSink` 계약과 함께 내보내는 `describeError`, `redactDiagnosticText`, `sanitizeDiagnostic`를 사용하세요. 자세한 내용은 [운영 진단](../../omnitron/diagnostics.md#one-transport-independent-contract)을 참고하세요.
