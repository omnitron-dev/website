---
sidebar_position: 1
id: "ko/titan/errors/overview"
slug: "/ko/docs/titan/errors/overview"
title: "오류"
description: "TitanError, HTTP 상태 코드, ErrorCode 기반 팩토리로 구성된 타입 기반 오류 시스템입니다."
locale: "ko"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# 오류 {#errors}

Titan에서 오류는 **값(value)**입니다. 즉, 코드, HTTP 스타일 상태 코드, 메시지, 그리고 구조화된 `details` 객체를 담고 있는 `TitanError`(또는 그 하위 클래스 중 하나)의 인스턴스입니다. 이러한 오류는 고유성을 유지한 채 Netron을 통해 직렬화됩니다.

이 페이지는 개요를 다루는 시작점입니다. 자세한 내용은 다음 문서를 참고하세요:

- [계층 구조](./hierarchy.md) — 모든 오류 클래스를 설명합니다.
- [팩토리](./factories.md) — `Errors`, `NetronErrors`, `HttpErrors`, `AuthErrors` 네임스페이스를 다룹니다.
- [오류 분류](./classification.md) — 원격 측정 및 복원력을 위한 오류 분류 방식을 설명합니다.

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

네이티브 `Error`를 상속하는 세 가지 이유는 다음과 같습니다:

- `instanceof Error` 검사를 통해 서드파티 도구와 원활하게 호환됩니다.
- `stack` 프로퍼티가 그대로 보존됩니다.
- 최신 Node 환경에서 비동기 스택 트레이스가 자연스럽게 연결됩니다.

적합한 팩토리가 없을 때는 다음과 같이 직접 생성합니다:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 공통 오류 어휘 {#errorcode--the-universal-vocabulary}

`ErrorCode`는 프레임워크가 오류를 분류할 때 사용하는 열거형(enum)입니다. 각 코드는 다음 항목에 매핑됩니다:

- HTTP 상태 코드 (400, 401, 404, 422, 429, 500, 503 등)
- `ErrorCategory` (클라이언트 오류, 서버 오류 또는 일시적 오류)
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

## 적절한 오류 발생시키기 {#throwing-the-right-error}

관용적으로 오류를 발생시키는 방법은 `Errors` 네임스페이스를 사용하는 것입니다. 이 네임스페이스는 올바른 타입의 `TitanError`를 생성하는 간결한 팩토리 메서드를 제공합니다:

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

`Errors` 네임스페이스에는 자주 발생하는 모든 상황에 대한 메서드가 포함되어 있습니다:

| 팩토리                       | 상태 코드 | 코드                  |
| ---------------------------- | --------- | --------------------- |
| `Errors.badRequest(msg, …)`  | 400       | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401       | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403       | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404   | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`    | 409       | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`          |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500       | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503       | `SERVICE_UNAVAILABLE` |

그 외 네임스페이스:

- **`NetronErrors`** — 전송 계층 전용 오류입니다 (`serviceNotFound`, `methodNotFound`, `connectionFailed`, `rpcTimeout` 등).
- **`HttpErrors`** — 특정 `HttpError` 하위 클래스가 필요할 때 사용합니다.
- **`AuthErrors`** — `AuthError` / `PermissionError` / `RateLimitError` 하위 클래스용입니다.

전체 목록은 [팩토리](./factories.md) 문서를 참고하세요.

## 범용적으로 사용되는 HTTP 상태 코드 {#the-http-status-code-is-universal}

상태 코드는 모든 전송 계층과 모든 프레임워크를 이어주는 다리 역할을 합니다. WebSocket을 통해 서비스를 제공하더라도 오류에는 HTTP 스타일의 상태 코드가 포함되므로, 클라이언트나 미들웨어가 이를 기준으로 라우팅을 처리할 수 있습니다.

## 클라이언트 측에서의 처리 {#on-the-client}

Netron은 네트워크를 통해 전달되는 동안 오류 코드, 상태 코드, 상세 정보를 그대로 보존합니다. 클라이언트는 동일한 페이로드를 가진 `TitanError`(또는 일치하는 하위 클래스)를 수신합니다:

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

클래스 기반으로 오류를 구분하려면 더 구체적인 하위 오류 클래스(`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`)를 대상으로 확인하세요. 자세한 내용은 [계층 구조](./hierarchy.md)를 참고하세요.

## 내부 오류와 도메인 오류 {#internal-vs-domain-errors}

프레임워크는 오류를 다음 두 가지 범주로 구분합니다:

- **도메인 오류** — 비즈니스 로직에서 발생시킨 `TitanError`(또는 그 하위 클래스) 인스턴스입니다. 클라이언트에 노출되며, 클라이언트는 코드, 상태 코드, 상세 정보가 온전히 유지된 타입화된 오류를 전달받습니다.
- **내부 오류** — 서비스 코드 외부로 전파된 네이티브 `Error` 인스턴스입니다. 프레임워크는 이를 `INTERNAL_ERROR`(상태 코드 500)로 래핑하고, 원본 오류와 전체 스택을 로그에 기록한 뒤 클라이언트에는 일반적인 메시지만 전송합니다. 클라이언트는 스택 트레이스나 내부 클래스 이름을 절대 볼 수 없습니다.

**클라이언트에 노출되어야 하는 실패 상황에서는 항상 (팩토리를 통해) `TitanError`를 발생시키세요.** 단순한 `throw new Error('user not found')`는 호출자에게 500 오류로 전달되며, 호출자가 활용할 수 있는 구조화된 정보를 제공하지 못합니다.

## 생명주기 훅에서의 오류 {#errors-in-lifecycle-hooks}

생명주기 훅에서 오류가 발생하면 해당 단계가 중단됩니다. 오류는 실패한 프로바이더의 이름과 함께 로그에 기록되며, `onInit` / `onStart`의 경우 `Application.start()`에서 다시 발생(re-throw)하고, `onStop` / `onDestroy`의 경우 로그에 기록된 후 격리됩니다.

`onStart`에서 재시도가 가능한 조건을 처리할 때는 직접 작성한 재시도 루프와 함께 `@omnitron-dev/titan/utils`의 `computeBackoff` 헬퍼를 사용하세요. 일시적인 장애로 전체 부팅 과정이 중단되지 않도록 주의해야 합니다.

## 헬퍼 함수 {#helper-functions}

- `createError(options)` — `{ code, message, details, ... }` 객체로부터 `TitanError`를 생성합니다.
- `isErrorCode(error, code)` — 특정 코드에 대한 타입 좁히기(type-narrow) 검사를 수행합니다.
- `ensureError(value)` — 던져진 임의의 값을 `TitanError`로 강제 변환합니다. 알 수 없는 값을 포착하는 어댑터에 유용합니다.
- `toTitanError(error)` — 네이티브 `Error`(또는 다른 오류 클래스)를 `TitanError`로 변환합니다.
- `assert(condition, errorOrMessage)` — 조건이 falsy일 경우 `TitanError`를 발생시킵니다. 값의 타입을 좁혀줍니다(type-narrow).

RPC 응답 외부에서 자격 증명이 마스킹된 구조화된 운영 오류 보고를 위해, `@omnitron-dev/titan/diagnostics`는 `DiagnosticEvent` / `DiagnosticSink` 계약과 함께 `describeError`, `redactDiagnosticText`, `sanitizeDiagnostic`를 내보냅니다. 자세한 내용은 [운영 진단](../../omnitron/diagnostics.md#one-transport-independent-contract)을 참고하세요.
