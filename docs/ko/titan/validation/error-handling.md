---
sidebar_position: 3
id: "ko/titan/validation/error-handling"
slug: "/ko/docs/titan/validation/error-handling"
title: "유효성 검사 오류 처리"
description: "유효성 검사가 실패할 때 클라이언트에 전달되는 내용과 이를 원하는 형태로 구성하는 방법을 설명합니다."
locale: "ko"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# 유효성 검사 오류 처리 {#validation-error-handling}

유효성 검사가 실패하면 프레임워크는 `ValidationError`를 발생시킵니다. 클라이언트는 네트워크를 통해 동일한 페이로드를 가진 동일한 클래스를 수신합니다. 이 페이지에서는 오류에 포함된 내용과 클라이언트에 노출되는 형태를 커스터마이징하는 방법을 다룹니다.

## 기본 오류 형태 {#default-error-shape}

표준 `ValidationError`(`@omnitron-dev/titan/errors`에서 제공)는 `TitanError`를 확장하므로 다른 오류와 마찬가지로 `code` / `httpStatus` / `details`를 포함합니다. 유효성 검사 문제는 `details.errors`에 위치하며, 각 문제의 위치는 **점으로 구분된 문자열 `path`**입니다.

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

> `@omnitron-dev/titan/validation`의 경량 `ValidationError`(`ValidationEngine`에서 사용)는 다릅니다. 이 경우 `code`는 문자열 `'VALIDATION_ERROR'`이고 `statusCode`는 `422`이며, `toJSON()`은 `{ code, message, errors }`를 반환합니다. 두 클래스 모두 문제를 `fields`가 아닌 `errors` 배열 아래에 노출합니다.

상태 코드 `422`는 "구문적으로는 유효하지만 의미적으로 잘못됨"을 나타내는 REST 관례를 따릅니다. 파싱 자체가 실패한 요청(잘못된 형식의 msgpack, 알 수 없는 서비스)에 대해서는 프레임워크가 `400`을 사용합니다.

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

오류는 네트워크 전송 과정에서도 그대로 유지됩니다. Netron이 `TitanError`를 직렬화하고 동일한 클래스로 다시 복원하므로(`@omnitron-dev/netron-protocol`을 통해 계층 구조가 공유됨), `code`, `httpStatus`, `details`가 손상 없이 보존됩니다.

:::caution{title="인프로세스 이중 클래스 함정"}
(Netron 네트워크 역직렬화 외에) **인프로세스(in-process)**에서 유효성 검사 오류를 catch할 때, `ValidationEngine`, `@Validate`, `@Contract`는 `@omnitron-dev/titan/errors`의 `TitanError` 하위 클래스가 **아니라** `@omnitron-dev/titan/validation`의 경량 `ValidationError`를 발생시킵니다. 인프로세스에서 `/errors` 클래스를 대상으로 `e instanceof ValidationError`를 검사하면 `false`가 반환됩니다. `@omnitron-dev/titan/validation`에서 일치하는 `ValidationError`를 임포트하거나 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`로 확인하세요.
:::

## 구조화된 필드 오류 {#structured-field-errors}

`validationErrors`(`details.errors`에도 동일하게 반영됨)의 각 항목은 다음과 같습니다:

| 필드 | 타입 | 의미 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 잘못된 필드까지의 점으로 구분된 경로(`'address.zip'`) |
| `message` | `string` | 사람이 읽을 수 있는 메시지(Zod 기본값 또는 재정의된 값) |
| `code` | `string` | Zod 이슈 코드(`invalid_format`, `too_small`) |
| `expected` | `unknown?` | 예상된 값(해당하는 경우) |
| `received` | `unknown?` | 수신된 값(해당하는 경우) |

`path`는 Zod 이슈 경로를 `.`으로 연결해 생성되므로 중첩 필드는 `'address.zip'`처럼 표현됩니다. 프론트엔드 폼에서 이를 바로 활용할 수 있습니다:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 메시지 커스터마이징 {#customising-messages}

Zod를 통한 필드별 메시지 설정:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

또는 커스텀 오류 맵을 통한 전역 설정:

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

표준 `ValidationError`에는 일반적인 형식 변환과 필드별 조회를 위한 헬퍼 메서드가 있습니다:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat`은 API 응답 본문에 넣기에도 적합한 형식입니다.)

## 유효성 검사 오류 vs 도메인 오류 {#validation-vs-domain-errors}

혼동하기 쉬운 두 가지 오류 범주가 있습니다:

- **`ValidationError`** — 입력이 스키마와 일치하지 않는 경우입니다. 상태 코드는 422이며, 클라이언트가 입력을 수정해야 합니다.
- **충돌 / 도메인 오류** — 입력이 스키마와 일치하지만 적용할 수 없는 경우입니다(이미 사용 중인 이메일, 이미 발송된 주문 등). 상태 코드는 409이며, `Errors.conflict(...)`(`ErrorCode.CONFLICT`를 가진 `TitanError`) 또는 `DomainError`를 통해 발생시킵니다. 클라이언트는 다른 입력으로 재시도하거나 도메인 메시지를 표시해야 합니다.

상황에 맞는 올바른 오류를 사용하세요. "이미 사용 중인 이메일"에 대해 `ValidationError`를 발생시키면 클라이언트에게 "이메일 형식이 잘못되었다"고 알리는 셈이 되어 적절하지 않습니다.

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

- **`ValidationError`를 catch한 뒤 `Error`로 다시 발생시키는 것.** 구조화된 세부 정보가 제거되어 클라이언트는 불명확한 500 오류를 보게 됩니다.
- **메서드 본문에서 수동으로 유효성 검사를 수행하는 것.** 사전 컴파일된 유효성 검사기의 성능 이점을 무효화하고 스키마를 중복 정의하게 됩니다. `@Validate` 또는 `@Contract`를 사용하세요.
- **유효성 검사 오류를 성공 값으로 반환하는 것.** `errors` 배열이 포함된 200 응답은 클라이언트가 HTTP 상태와 본문을 모두 확인하게 만듭니다. 오류를 throw하여 프레임워크가 실패를 알리도록 하세요.

→ [유효성 검사 개요](./overview.md)로 돌아가기.

## 거부된 HTTP 업로드 {#rejected-http-uploads}

네이티브 Node HTTP 전송 계층은 선언된 길이 또는 스트리밍된 본문이 `maxRequestSize`를 초과하는 경우, 서비스를 호출하기 전에 상관관계가 연결된 `413` 응답을 반환합니다. 이때 나머지 입력은 청크를 보관하지 않고 폐기합니다. 거부 응답을 보낸 직후 소켓을 닫으면 아직 전송 중인 업로드가 초기화되어 클라이언트가 HTTP 결과 대신 `EPIPE` 또는 `ECONNRESET`을 겪을 수 있습니다. 따라서 전송 계층은 요청된 닫기(close)를 수행하기 전에 응답 및 요청 방향이 모두 완료되도록 허용합니다.

거부된 업로드는 여전히 `requestTimeout`의 제한을 받으며, 일반 요청 실행에서 해당 타임아웃을 명시적으로 비활성화한 경우에도 기본 30초 제한이 거부된 본문의 폐기 시간을 제한합니다. 업로드를 끝까지 완료하지 않는 클라이언트가 거부된 요청을 무기한 유지할 수는 없습니다. 수락 제한(admission limits)과 서비스 유효성 검사는 서로 독립적으로 유지됩니다.
