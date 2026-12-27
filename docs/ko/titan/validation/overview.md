---
sidebar_position: 1
id: "ko/titan/validation/overview"
slug: "/ko/docs/titan/validation/overview"
title: "유효성 검증"
description: "서비스 경계에서의 스키마 기반 입력 유효성 검증."
locale: "ko"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# 유효성 검증 {#validation}

서비스의 역할은 입력을 신뢰하는 것입니다. 이를 위해 프레임워크는 입력이 가져야 할 *형태*를 알아야 합니다. Titan의 유효성 검증 시스템은 서비스 경계에서 Zod 스키마를 사용하며, 선언적이고 빠르며 타입 안전(type-safe)합니다.

## Titan이 검증하는 대상 {#what-titan-validates}

기본적으로 **명시적으로 요청한 항목만** 검증합니다. Titan은 모든 파라미터를 자동으로 검증하지 않습니다. 타입 시스템이 이미 보장을 제공하는 경우에도 모든 메서드에 스키마를 강제하게 되기 때문입니다.

유효성 검증이 가치를 발휘하는 지점은 다음과 같습니다:

| 경계                                                     | 검증 여부 |
| -------------------------------------------------------- | --------- |
| Netron 클라이언트에서 호출되는 `@Public` 메서드          | 예        |
| 동일 프로세스 내 다른 `@Service`에서 호출되는 내부 메서드 | 선택 사항 |
| 클래스 내부의 private 헬퍼                               | 아니요    |
| 생성자 파라미터                                          | 아니요    |

일반적인 원칙은 *신뢰 경계*에서 검증하는 것입니다. `@Public` 메서드가 대표적인 신뢰 경계입니다. 네트워크를 넘어오는 데이터는 스키마에 따라 파싱되기 전까지는 신뢰할 수 없습니다.

## 최소 예제 {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate`는 메서드의 **첫 번째 인자**를 `input` 스키마에 대해 검증합니다. 일반적인 경우를 위해 축약형 데코레이터인 `@ValidateInput(schema, options?)`와 `@ValidateOutput(schema, options?)`도 제공됩니다.

`create`의 본문은 입력이 유효성 검증을 통과한 경우에만 실행됩니다. 통과하지 못하면 호출자는 스키마의 필드별 오류 메시지가 포함된 타입이 지정된 `ValidationError`를 받게 됩니다.

## 유효성 검증 동작 방식 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

유효성 검증은 Netron 호출 디스패치의 일부로 메서드 본문 **이전**에 실행됩니다:

1. 전송 계층(Transport)이 바이트를 수신합니다.
2. msgpack이 이를 호출의 인자 객체로 디코딩합니다.
3. `@Validate({ input })`(또는 클래스 수준의 `@Contract`)가 메서드의 첫 번째 인자에 대해 스키마를 실행합니다.
4. 성공 시: 파싱된(그리고 필요에 따라 변환된) 값이 원시 입력을 대체합니다. 메서드 본문은 신뢰할 수 있는 값으로 실행됩니다.
5. 실패 시: `ValidationError`가 클라이언트로 다시 전송됩니다. 메서드 본문은 실행되지 않습니다.

스키마는 매 호출마다 컴파일되는 것이 아니라 데코레이터 평가 시점에 **사전 컴파일**됩니다. 일반적인 스키마의 호출당 검증 오버헤드는 마이크로초 수준입니다.

## 표현할 수 있는 항목 {#what-you-can-express}

Zod는 다음과 같은 모든 기능을 제공합니다:

- 원시 타입(`string`, `number`, `boolean`, `date`).
- 복합 타입(`object`, `array`, `tuple`, `union`, `intersection`).
- 세부 제약(`min`, `max`, `regex`, `email`, 사용자 정의 조건식).
- 변환(`trim`, `toLowerCase`, 사용자 정의 매핑).
- 판별 공용체(`z.discriminatedUnion`).
- 재귀 스키마(`z.lazy`).
- 브랜드 타입(`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

TypeScript 타입 `z.infer<typeof OrderSchema>`가 바로 메서드 본문에서 전달받는 타입입니다.

## 유효성 검증 결과 옵션 {#validation-result-options}

동작은 컨트랙트의 `options`(`ValidationOptions`)로 제어됩니다. `mode` 필드는 알 수 없는 키를 어떻게 처리할지 결정합니다:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

그 외의 `ValidationOptions`에는 `abortEarly`, `coerce`, `errorFormat`(`'simple' | 'detailed'`), `errorMap`, `cacheValidators`가 있습니다. 정확한 기본값은 스키마에 따라 달라집니다(일반 `z.object`는 `.strict()`나 `.passthrough()`가 적용되지 않는 한 알 수 없는 키를 제거합니다). 프로덕션 API에서는 명시적으로 지정하는 것이 좋습니다.

## 다음 문서 {#read-on}

| 페이지                            | 읽어야 할 시점                             |
| --------------------------------- | ------------------------------------------ |
| [컨트랙트](./contracts.md)        | 컨트랙트로서의 메서드별 입력 + 출력 스키마 |
| [오류 처리](./error-handling.md) | 유효성 검증 실패 시 클라이언트에 전달되는 내용 |
