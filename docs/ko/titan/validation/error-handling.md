---
sidebar_position: 3
id: "ko/titan/validation/error-handling"
slug: "/ko/docs/titan/validation/error-handling"
title: "유효성 검증 오류 처리"
description: "유효성 검증에 실패했을 때 클라이언트가 받는 오류의 형태와 이를 원하는 형식으로 구성하는 방법을 설명합니다."
locale: "ko"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# 유효성 검증 오류 처리 {#validation-error-handling}

유효성 검증에 실패하면 프레임워크는 `ValidationError`를 발생시킵니다.
클라이언트는 네트워크를 통해 동일한 페이로드를 담은 동일한 클래스의 오류를 전달받습니다.
이 페이지에서는 해당 오류에 어떤 정보가 담기는지, 그리고 클라이언트에 노출되는 형태를 어떻게 커스터마이징할 수 있는지 살펴봅니다.

## 기본 오류 형태 {#default-error-shape}

표준 `ValidationError`(`@omnitron-dev/titan/errors`에서 제공)는 `TitanError`를 상속하므로 다른 오류와 마찬가지로 `code` / `httpStatus` / `details` 속성을 가집니다. 유효성 검증 문제는 `details.errors`에 저장되며, 각 문제의 위치는 **점(`.`)으로 구분된 문자열 `path`**로 표현됩니다.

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

> `@omnitron-dev/titan/validation`에서 제공하는 경량 `ValidationError`(`ValidationEngine`에서 사용)는 이와 다릅니다. 이 경우 `code`는 문자열 `'VALIDATION_ERROR'`이고 `statusCode`는 `422`이며, `toJSON()`은 `{ code, message, errors }`를 반환합니다. 두 클래스 모두 문제 목록을 `fields`가 아닌 `errors` 배열로 노출합니다.

상태 코드 `422`는 "구문적으로는 유효하지만 의미적으로 잘못됨"을 뜻하는 REST 관례를 따릅니다. 파싱 자체가 불가능한 요청(잘못된 형식의 msgpack, 알 수 없는 서비스 등)에 대해서는 프레임워크가 `400`을 사용합니다.

## 클라이언트 측 처리 {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

오류는 네트워크 전송 중에도 그대로 보존됩니다. Netron이 `TitanError`를 직렬화하고 동일한 클래스로 역직렬화하여 복원하므로(오류 계층 구조는 `@omnitron-dev/netron-protocol`을 통해 공유됨) `code`, `httpStatus`, `details`가 손실 없이 유지됩니다.

## 구조화된 필드 오류 {#structured-field-errors}

`validationErrors`의 각 항목(`details.errors`에도 동일하게 반영됨)은 다음과 같습니다:

| 필드 | 타입 | 의미 |
| ---------- | ---------- | --------------------------------------------- |
| `path`     | `string`   | 오류가 발생한 필드의 점 구분 경로 (`'address.zip'`) |
| `message`  | `string`   | 사람이 읽을 수 있는 메시지 (Zod 기본값 또는 재정의 메시지) |
| `code`     | `string`   | Zod 이슈 코드 (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | 기대한 값 (해당하는 경우) |
| `received` | `unknown?` | 실제로 전달받은 값 (해당하는 경우) |

`path`는 Zod 이슈 경로를 `.`으로 연결해 생성되므로, 중첩된 필드는 `'address.zip'`과 같은 형태가 됩니다. 프론트엔드 폼에서는 이 값을 그대로 활용할 수 있습니다:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 오류 메시지 커스터마이징 {#customising-messages}

Zod를 통해 필드별 메시지를 지정할 수 있습니다:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

또는 커스텀 에러 맵을 통해 전역으로 설정할 수 있습니다:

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

표준 `ValidationError`는 자주 쓰이는 형식 변환과 필드별 조회를 위한 헬퍼 메서드를 제공합니다:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` 역시 API 응답 본문에 그대로 담아 반환하기에 적합합니다.)

## 유효성 검증 오류와 도메인 오류 비교 {#validation-vs-domain-errors}

혼동하기 쉬운 두 가지 오류 범주가 있습니다:

- **`ValidationError`** — 입력값이 스키마와 일치하지 않는 경우입니다. 상태 코드는 422이며, 클라이언트가 입력값을 수정해야 합니다.
- **충돌 / 도메인 오류** — 입력값은 스키마와 일치하지만 비즈니스 로직상 적용할 수 없는 경우입니다(예: 이미 사용 중인 이메일, 이미 발송된 주문). 상태 코드는 409이며, `Errors.conflict(...)`(`ErrorCode.CONFLICT`를 가진 `TitanError`) 또는 `DomainError`를 통해 발생시킵니다. 클라이언트는 다른 입력값으로 재시도하거나 도메인 오류 메시지를 표시해야 합니다.

상황에 맞는 오류를 사용해야 합니다. "이미 사용 중인 이메일" 상황에서 `ValidationError`를 발생시키면 클라이언트에 "이메일 형식이 잘못되었다"고 알리는 셈이 되므로 적절하지 않습니다.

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

- **`ValidationError`를 잡아서 일반 `Error`로 다시 던지기.** 구조화된 상세 정보가 모두 사라지며, 클라이언트는 원인을 알 수 없는 500 오류를 받게 됩니다.
- **메서드 본문에서 수동으로 유효성 검증 수행하기.** 사전 컴파일된 검증기의 성능 이점을 무력화하고 스키마를 중복 정의하게 됩니다. `@Validate` 또는 `@Contract`를 사용하십시오.
- **유효성 검증 오류를 성공 응답 값으로 반환하기.** `errors` 배열이 담긴 200 응답을 반환하면 클라이언트가 HTTP 상태 코드와 응답 본문을 모두 확인해야 합니다. 오류는 그대로 던지고, 실패 전달은 프레임워크에 맡기십시오.

→ [유효성 검증 개요](./overview.md)로 돌아가기.

## 거부된 HTTP 업로드 {#rejected-http-uploads}

네이티브 Node HTTP 전송 계층은 선언된 길이 또는 스트리밍된 본문이 `maxRequestSize`를 초과할 경우, 서비스를 호출하기 전에 요청과 연관된 `413` 응답을 반환합니다. 이때 나머지 입력 데이터는 청크를 보관하지 않고 즉시 폐기합니다. 거부 응답을 보낸 직후 소켓을 바로 닫으면 아직 전송 중인 업로드가 리셋되어 클라이언트가 HTTP 응답 대신 `EPIPE` 또는 `ECONNRESET` 오류를 겪을 수 있습니다. 따라서 전송 계층은 요청된 소켓 종료를 수행하기 전에 응답 및 요청 방향의 스트림이 모두 마무리될 수 있도록 합니다.

거부된 업로드에도 여전히 `requestTimeout` 제한이 적용됩니다. 일반 요청 실행에서 이 타임아웃을 명시적으로 비활성화한 경우라도, 거부된 본문 폐기에는 기본값인 30초 제한이 그대로 적용됩니다. 따라서 업로드를 끝까지 완료하지 않는 클라이언트가 거부된 요청을 무기한 유지시킬 수는 없습니다. 진입 제한(admission limits)과 서비스 유효성 검증은 서로 독립적으로 동작합니다.
