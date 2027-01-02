---
sidebar_position: 1
id: "ko/titan/validation/overview"
slug: "/ko/docs/titan/validation/overview"
title: "유효성 검사"
description: "서비스 경계에서의 스키마 기반 입력 유효성 검사."
locale: "ko"
canonicalId: "titan/validation/overview"
canonicalSha256: "1b2435235b6d89b9"
---

# 유효성 검사 {#validation}

서비스의 역할은 입력을 신뢰하는 것입니다. 이를 위해 프레임워크는 입력이 어떤 *형태*를 가져야 하는지 알아야 합니다. Titan의 유효성 검사 시스템은 서비스 경계에서 Zod 스키마를 사용하며, 선언적이고 빠르며 타입 안전합니다.

## Titan이 검증하는 대상 {#what-titan-validates}

기본적으로 **명시적으로 요청한 대상만** 검증합니다. Titan은 모든 매개변수를 자동으로 검증하지 않습니다. 그렇게 하면 타입 시스템이 이미 보장을 제공하는 경우에도 모든 메서드에 스키마를 작성해야 하기 때문입니다.

유효성 검사가 효과를 발휘하는 지점:

| 경계                                                      | 검증 여부 |
| --------------------------------------------------------- | --------- |
| Netron 클라이언트에서 호출되는 `@Public` 메서드           | 예        |
| 동일 프로세스 내 다른 `@Service`에서 호출되는 내부 메서드 | 선택 사항 |
| 클래스 내부의 private 헬퍼                                | 아니요    |
| 생성자 매개변수                                           | 아니요    |

일반적인 원칙은 *신뢰 경계(trust boundary)*에서 검증하는 것입니다. `@Public` 메서드는 전형적인 신뢰 경계이며, 네트워크를 넘어오는 데이터는 스키마로 파싱되기 전까지 신뢰할 수 없습니다.

## 최소 예제 {#the-minimal-example}

자동 Netron RPC 디스패치는 `@Service(...)` **위에** 배치된 클래스 수준 `@Contract(...)`를 통해 선언된 **`input` 스키마**(또는 `@Service({ name, version, contract })`로 전달된 스키마)를 검증합니다:

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Netron RPC 호출에서 자동 `@Contract` 입력 유효성 검사에 실패하면 메서드 본문은 실행되지 않으며, Netron은 코드 `INVALID_ARGUMENT`(`400`, 스키마 노출을 방지하기 위해 필드 세부 정보는 `NODE_ENV === 'development'`일 때만 포함됨)를 가진 `TitanError`를 던집니다.

### 메서드 수준 `@Validate`와 `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

메서드 데코레이터 `@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)`, `@ValidateOutput(schema, options?)`는 메서드에 유효성 검사 메타데이터를 기록하지만, **Netron RPC 디스패치는 `v0.4.48`에서 `ValidationMiddleware`를 자동으로 호출하지 않습니다**. `@Validate`, `@ValidateInput`, `@ValidateOutput` 또는 계약의 `output` / `stream` 유효성 검사(실패 시 상태 코드 `422`인 `ValidationError` 발생)를 적용하려면, `@omnitron-dev/titan/validation`에서 `new ValidationMiddleware(new ValidationEngine())`을 생성하고 `applyToInstance(instance)` / `wrapService(instance, contract)`(또는 `@Validate`만 사용하는 메서드의 경우 `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`)를 호출합니다:

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## 유효성 검사 실행 방식 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

자동 Netron RPC 디스패치의 경우:

1. 트랜스포트가 바이트를 수신합니다.
2. msgpack이 호출의 인수 목록으로 디코딩합니다.
3. Netron이 해당 메서드의 클래스 수준 `@Contract` 항목(`validateMethodInput`)을 조회하고 첫 번째 인수를 `contract.input`에 대해 파싱합니다.
4. 성공 시: 파싱된 값이 메서드 본문에 전달됩니다.
5. 실패 시: Netron이 `TitanError`(`ErrorCode.INVALID_ARGUMENT` / `400`)를 던집니다. 메서드 본문은 실행되지 않습니다.

`@Validate` 데코레이터, `output` 스키마 또는 `stream` 청크 유효성 검사도 함께 실행하려면 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`(또는 `wrapService(instance, contract)` / `wrapMethod(...)`)로 서비스를 감쌉니다. 이 래퍼는 메서드 본문 실행 전후에 유효성 검사를 수행하고 `ValidationError`(`422`)를 던집니다. `ValidationEngine`은 컴파일된 유효성 검사기를 최초 사용 이후 무조건 캐싱합니다.

## 표현할 수 있는 항목 {#what-you-can-express}

Zod는 완전한 도구 모음을 제공합니다:

- 원시 타입(`string`, `number`, `boolean`, `date`).
- 복합 타입(`object`, `array`, `tuple`, `union`, `intersection`).
- 정제 규칙(`min`, `max`, `regex`, `email`, 사용자 정의 조건자).
- 변환(`trim`, `toLowerCase`, 사용자 정의 매핑).
- 판별 공용체(`z.discriminatedUnion`).
- 재귀 스키마(`z.lazy`).
- 브랜디드 타입(`.brand<'UserId'>`).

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

TypeScript 타입 `z.infer<typeof OrderSchema>`가 바로 메서드 본문에서 보게 되는 타입입니다.

## 유효성 검사 결과 옵션 {#validation-result-options}

동작은 계약의 `options`(`ValidationOptions`)에 의해 제어됩니다. `mode` 필드는 알 수 없는 키를 처리하는 방식을 결정합니다:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

다른 활성 `ValidationOptions` 필드에는 `abortEarly`, `coerce`, `errorFormat`(`'simple' | 'detailed'`)이 포함됩니다. `v0.4.48`에서 `cacheValidators`, `lazyCompilation`, 호출별 `errorMap`은 타입에는 존재하지만 런타임에서는 아무 작업도 수행하지 않습니다(no-op). 컴파일된 유효성 검사기는 무조건 캐싱되며, 사용자 정의 오류 맵은 `z.setErrorMap(...)`을 사용해 전역으로 등록해야 합니다. 알 수 없는 키에 대한 정확한 기본 동작은 스키마에 따라 달라지므로(일반 `z.object`는 `.strict()` / `.passthrough()`를 적용하지 않으면 알 수 없는 키를 제거함), 프로덕션 API에서는 명시적으로 지정하는 것이 좋습니다.

## 더 읽어보기 {#read-on}

| 문서                              | 읽어야 할 때                               |
| --------------------------------- | ------------------------------------------ |
| [계약(Contracts)](./contracts.md) | 계약으로서의 메서드별 입력 및 출력 스키마  |
| [오류 처리](./error-handling.md)  | 유효성 검사 실패 시 클라이언트가 받는 응답 |
