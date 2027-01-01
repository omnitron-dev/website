---
sidebar_position: 3
id: "ko/titan/validation/error-handling"
slug: "/ko/docs/titan/validation/error-handling"
title: "유효성 검사 오류 처리"
description: "유효성 검사 실패 시 클라이언트가 받는 오류 형태와 이를 원하는 형식으로 구성하는 방법입니다."
locale: "ko"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# 유효성 검사 오류 처리 {#validation-error-handling}

유효성 검사 실패는 어느 계층이 실행되었는지에 따라 두 가지 오류 형태 중 하나를 반환합니다:

- **자동 Netron RPC `@Contract` 입력 유효성 검사(`validateMethodInput`)**는 `code: ErrorCode.INVALID_ARGUMENT` (`400`), `message: 'Input validation failed'`를 가진 `TitanError`를 던지며, `NODE_ENV === 'development'`일 때만 `details.fields`가 채워집니다(프로덕션에서는 스키마 노출을 방지하기 위해 최소한의 정보만 제공합니다).
- **`ValidationEngine` / `ValidationMiddleware`(`@Validate` 또는 `@Contract`를 명시적으로 래핑)**는 필드별 구조화된 오류가 포함된 `ValidationError`(상태 코드 `422`)를 던집니다.

이 문서에서는 두 가지 오류 형태와 클라이언트 측에 노출되는 유효성 검사 메시지를 사용자 정의하는 방법을 다룹니다.

## 기본 오류 형태 {#default-error-shape}

### 자동 Netron RPC `@Contract` 실패 (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Netron의 내장 RPC 디스패처가 잘못된 `@Contract` `input` 인수를 거부하면, 클라이언트는 `ValidationError` (`422`) 대신 `TitanError` (`400`)를 받습니다:

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `@omnitron-dev/titan/errors` 및 `ValidationMiddleware`의 `ValidationError` (`422`) {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

`@omnitron-dev/titan/errors`의 표준 `ValidationError`는 `TitanError`를 상속하므로 다른 오류와 마찬가지로 `code` / `httpStatus` / `details`를 가집니다. 유효성 검사 이슈는 `details.errors`에 저장되며, 각 이슈의 위치는 **점(`.`)으로 구분된 문자열 `path`**입니다:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> `@omnitron-dev/titan/validation`의 경량 `ValidationError`(`ValidationEngine`에서 사용)는 다릅니다. 이 경우 `code`는 문자열 `'VALIDATION_ERROR'`이고 `statusCode`는 `422`이며, `toJSON()`은 `{ code, message, errors }`를 반환합니다. 두 클래스 모두 `fields`가 아닌 `errors` 배열 아래에 이슈를 노출합니다.

상태 코드 `422`는 "구문적으로는 유효하지만 의미적으로 올바르지 않음"을 나타내는 REST 관례를 따릅니다. 파싱 자체가 실패한 요청(잘못된 형식의 msgpack, 알 수 없는 서비스 등)에 대해서는 프레임워크가 `400`을 사용합니다.

## 클라이언트 측 처리 {#on-the-client-side}

서비스가 표준 `ValidationError`를 던지거나 `ValidationMiddleware`로 래핑한 경우의 `ValidationError` (`422`)와, Netron의 자동 `@Contract` 입력 검사가 호출을 거부한 경우의 `ErrorCode.INVALID_ARGUMENT` (`400`)를 모두 확인하세요:

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

서비스가 `@omnitron-dev/titan/errors`의 표준 `ValidationError`(또는 Netron의 자동 `@Contract` 검사에서 발생한 `TitanError`)를 던지면, Netron은 `TitanError`를 직렬화하여 바이너리 피어에서 재구성(rehydrate)하고(HTTP에서는 HTTP 상태 코드와 JSON 본문으로 매핑), `code`, `httpStatus`, `details`를 그대로 보존합니다.

:::caution{title="프로세스 내 이중 클래스 함정"}
`ValidationEngine` 또는 `ValidationMiddleware`(`@Validate` / `@Contract` 래핑)에서 발생한 유효성 검사 오류를 **프로세스 내(in-process)**에서 잡을 때, 던져지는 객체는 `@omnitron-dev/titan/errors`의 `TitanError` 하위 클래스가 **아니라** `@omnitron-dev/titan/validation`의 경량 `ValidationError`입니다. 프로세스 내에서 `/errors` 클래스로 `e instanceof ValidationError`를 검사하면 `false`가 반환됩니다. `@omnitron-dev/titan/validation`에서 일치하는 `ValidationError`를 가져오거나 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`로 확인하세요.
:::

## 구조화된 필드 오류 {#structured-field-errors}

`validationErrors`(`details.errors`에 동일하게 반영됨)의 각 항목은 다음과 같습니다:

| 필드 | 타입 | 의미 |
| ---- | ---- | ---- |
| `path` | `string` | 잘못된 필드에 대한 점 구분 경로 (`'address.zip'`) |
| `message` | `string` | 사람이 읽을 수 있는 메시지 (Zod 기본 메시지 또는 재정의 메시지) |
| `code` | `string` | Zod 이슈 코드 (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | 기대한 값 (해당하는 경우) |
| `received` | `unknown?` | 실제로 받은 값 (해당하는 경우) |

`path`는 Zod 이슈 경로를 `.`으로 연결하여 생성되므로 중첩 필드는 `'address.zip'`과 같이 표현됩니다. 프론트엔드 폼에서 이를 바로 활용할 수 있습니다:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 오류 메시지 사용자 정의 {#customising-messages}

Zod를 통해 필드별로 메시지를 지정할 수 있습니다:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

또는 커스텀 오류 맵을 통해 전역으로 설정할 수도 있습니다:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## 클라이언트 형식으로 변환하기 {#translating-to-client-formats}

표준 `ValidationError`는 일반적인 출력 형식과 필드별 조회를 위한 헬퍼 메서드를 제공합니다:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat`은 API 응답 본문에 넣기에도 적합합니다.)

## 유효성 검사 오류 vs 도메인 오류 {#validation-vs-domain-errors}

다음 두 가지 오류 범주는 혼동하기 쉽습니다:

- **`ValidationError`** — 입력이 스키마와 일치하지 않습니다. 상태 코드는 422입니다. 클라이언트는 입력을 수정해야 합니다.
- **충돌 / 도메인 오류** — 입력이 스키마와는 일치하지만 적용할 수 없습니다(예: 이미 사용 중인 이메일, 이미 배송된 주문). 상태 코드는 409이며, `Errors.conflict(...)`(`ErrorCode.CONFLICT`를 가진 `TitanError`) 또는 `DomainError`를 통해 던져집니다. 클라이언트는 다른 입력으로 다시 시도하거나 도메인 메시지를 표시해야 합니다.

상황에 맞는 오류를 사용하세요. "이미 사용 중인 이메일"에 대해 `ValidationError`를 던지면 클라이언트에 "이메일 형식이 잘못되었다"고 알리는 셈이 되어 적절하지 않습니다.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## 안티패턴 {#anti-patterns}

- **`ValidationError`를 잡아서 일반 `Error`로 다시 던지기.** 구조화된 세부 정보가 사라지며 클라이언트는 불명확한 500 오류를 받게 됩니다.
- **메서드 본문에서 수동으로 유효성 검사하기.** 사전 컴파일된 유효성 검사기의 성능 이점을 무효화하고 스키마를 중복 작성하게 됩니다. `@Validate` 또는 `@Contract`를 사용하세요.
- **유효성 검사 오류를 성공 응답 값으로 반환하기.** `errors` 배열이 포함된 200 응답은 클라이언트가 HTTP 상태 코드와 본문을 모두 확인해야 하게 만듭니다. 오류를 던져서 프레임워크가 실패를 알리도록 하세요.

→ [유효성 검사 개요](./overview.md)로 돌아가기.

## 거부된 HTTP 업로드 {#rejected-http-uploads}

네이티브 Node HTTP 전송 계층은 선언된 길이 또는 스트리밍된 본문이 `maxRequestSize`를 초과하면 서비스를 호출하기 전에 상관된 `413` 응답을 반환합니다. 이때 나머지 입력은 청크를 메모리에 유지하지 않고 폐기합니다. 거부 응답을 보낸 직후 소켓을 즉시 닫으면 아직 전송 중인 업로드가 리셋되어 클라이언트가 HTTP 결과 대신 `EPIPE` 또는 `ECONNRESET`을 겪을 수 있습니다. 따라서 전송 계층은 요청된 종료 전에 응답과 요청 방향이 모두 마무리될 수 있도록 허용합니다.

거부된 업로드는 계속해서 `requestTimeout`의 제한을 받습니다. 일반 요청 실행에서 해당 타임아웃을 명시적으로 비활성화한 경우에도, 거부된 본문 처리는 기본 30초 제한을 따릅니다. 업로드를 끝까지 완료하지 않는 클라이언트가 거부된 요청을 무한정 유지할 수는 없습니다. 허용 크기 제한(admission limits)과 서비스 유효성 검사는 서로 독립적으로 동작합니다.
