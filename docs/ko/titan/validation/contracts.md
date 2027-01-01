---
sidebar_position: 2
id: "ko/titan/validation/contracts"
slug: "/ko/docs/titan/validation/contracts"
title: "계약"
description: "메서드 계약 — 입력과 출력 스키마를 단일 선언으로 바인딩합니다."
locale: "ko"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# 계약 {#contracts}

`Contract`는 전체 서비스에 대한 메서드별 입출력 스키마(및 선택적 메타데이터)를 하나로 묶습니다. `@Contract`는 이를 서비스 **클래스**에 적용하여 각 메서드 이름을 해당 메서드의 `{ input, output, … }`에 매핑합니다.

## 기본 형태 {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

각 `MethodContract`는 `input`, `output`, `errors`(`Record<httpStatus, ZodSchema>`), `stream`, `options`(`ValidationOptions`), 그리고 `http` 확장(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`)을 선언할 수 있습니다. 계약이 적용되면 `ValidationMiddleware`가 `input` 또는 `output`이 선언된 각 메서드를 감쌉니다(`src/validation/validation-middleware.ts`):

1. **입력 검증.** 메서드 본문이 실행되기 전에 첫 번째 인수를 메서드의 `input`에 대해 파싱합니다. 실패하면 `ValidationError`(상태 코드 422)를 발생시킵니다.
2. **출력 검증.** 메서드 본문이 실행된 후 반환값을 `output`에 대해 파싱합니다. 실패하면 동일한 `ValidationError`를 발생시킵니다. 출력 검증은 입력 검증과 동일한 `validateAsync` 경로를 통해 실행됩니다. `stream` 메서드의 경우 `yield`되는 각 항목을 `output`에 대해 검증합니다.
3. **메타데이터 노출.** 데코레이터는 계약을 리플렉션 메타데이터(`validation:contract`)에 저장하고 서비스의 `netron:service` 메타데이터에 병합하여, 클라이언트(및 Omnitron 콘솔)가 이를 인트로스펙션(introspection)할 수 있게 합니다.

## 단순 스키마가 아닌 계약을 사용하는 이유 {#why-contracts-not-just-schemas}

메서드 수준의 `@Validate(mc)`는 한 메서드를 해당 위치에서 바로 검증합니다. 클래스 수준의 `@Contract`는 다음 기능을 추가로 제공합니다:

- **서비스 전체를 아우르는 단일 계약 객체.** 모든 메서드의 `input`/`output`을 하나의 맵에 정의하고, 임포트하여 클라이언트에서도 재사용할 수 있습니다.
- **경계에서의 출력 검증.** `User`를 반환하기로 약속해 놓고 `undefined`를 반환하는 등의 버그를 값이 서비스를 벗어나기 전에 잡아냅니다. (개발 및 프로덕션 환경 모두에서 동일하게 실행됩니다 — 아래 참조.)
- **와이어 포맷(wire-format) 인트로스펙션.** 계약이 서비스의 메타데이터에 저장되므로 Omnitron 콘솔이 등록된 모든 서비스에 대해 계약을 렌더링할 수 있습니다.
- **버전 관리.** 계약은 서비스 버전과는 별도로 `version`을 포함한 메타데이터를 함께 지닙니다.
- **상태 코드별 오류 스키마.** `MethodContract`의 `errors` 맵은 메서드가 반환할 수 있는 각 HTTP 상태 코드에 Zod 스키마를 바인딩합니다.

## 버전 관리 {#versioning}

계약의 `version`은 서비스 버전과 독립적으로 계약의 메타데이터에 위치합니다:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## 응답 롤아웃 호환성 (`checkResponseCompatibility`) {#response-rollout-compatibility}

독립적으로 배포되는 리더(reader)와 프로바이더(provider) 전반에 걸쳐 응답 스키마 변경을 롤아웃하거나 롤백하기 전에, `@omnitron-dev/titan/validation`의 `checkResponseCompatibility({ current, next })`(`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`)로 롤아웃 순서를 확인하세요:

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

각 샘플은 스키마가 픽스처(fixture)를 변경하지 못하도록 검증 전에 `structuredClone`으로 복제되며, 자기 자신 버전의 샘플을 거부하는 스키마는 즉시 오류를 발생시킵니다. 릴리스 게이트에서 `result.rollout`과 `result.rollback`을 사용하여 리더와 프로바이더 중 어느 쪽을 먼저 배포해야 하는지, 혹은 변경이 `blocked` 상태여서 다단계 확장이 필요한지 확인하세요.

## 사전 정의된 계약 템플릿 {#predefined-contract-templates}

`Contracts` 네임스페이스는 바로 사용할 수 있는 기본 형태들을 제공합니다:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

완전히 커스텀 계약을 작성하려면 플루언트 API인 `contractBuilder()`를 사용할 수도 있습니다: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## 상태 코드별 오류 스키마 {#per-status-error-schemas}

`MethodContract`는 각 상태 코드에 대한 오류 페이로드를 선언할 수 있습니다(`errors` 필드는 `Record<number, ZodSchema>` — HTTP 상태 코드 → 페이로드 스키마):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

이 스키마들은 자동 인터셉터가 아니라 *발생시키는 오류에 대한 타입이 지정된 계약*입니다. 계약으로 검증된 오류를 발생시키려면 `ContractError.create(contract, method, status, payload)`를 사용하세요. 이 함수는 해당 메서드와 상태 코드에 맞는 스키마를 조회하여 `payload`를 파싱하므로, 잘못된 형식의 오류 페이로드는 발생 지점에서 빠르게 실패(fail fast)합니다:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

`payload`의 정적 타입은 `ContractTypes.Errors`를 통해 계약으로부터 추론되므로, 목록에 없는 상태 코드나 스키마와 일치하지 않는 페이로드는 컴파일 타임 오류가 됩니다.

## `@Validate`와 `@Contract` 선택 기준 {#when-to-use-validate-vs-contract}

두 데코레이터는 **동일한 `MethodContract` 형태**를 사용합니다 — `@Validate`는 하나의 `MethodContract`를 받고, `@Contract`는 그 맵(map)을 받습니다. 따라서 선택의 기준은 *어떤 검증 기능을 얻는가*(둘 다 `input`, `output`, `errors`, `stream`, `options`를 지원)가 아니라, *스키마가 어디에 위치하는가*와 이름이 지정되고 버전 관리가 되며 인트로스펙션 가능한 단일 계약 객체를 원하는지 여부입니다.

| 다음과 같은 경우 `@Validate(mc)` (메서드) 사용 … | 다음과 같은 경우 `@Contract(c)` (클래스) 사용 … |
| --------------------------------------------------- | ----------------------------------------------- |
| 하나의 메서드에 인라인으로 어노테이션을 달고 싶을 때 | 여러 메서드를 포괄하는 하나의 계약을 원할 때    |
| 스키마가 해당 메서드에만 국한될 때                  | 재사용 가능한 단일 계약 객체를 원할 때          |
| 이름이 지정되거나 버전 관리되는 계약이 필요 없을 때 | 계약이 안정적이며 버전 관리할 가치가 있을 때    |
| 계약 범위가 작거나 임시적일 때                      | 클라이언트/콘솔이 전체 API를 인트로스펙션해야 할 때 |

`@Validate`는 메서드별 메서드 데코레이터이고, `@Contract`는 서비스 전체에 적용되는 클래스 데코레이터입니다. 둘 다 존재할 경우 해당 메서드에서는 메서드 수준의 `@Validate`가 우선합니다(미들웨어가 클래스 계약보다 먼저 `validation:method`를 확인함). 편의 별칭인 `@ValidateInput(schema)`와 `@ValidateOutput(schema)`는 입력 전용 / 출력 전용 사례를 위해 `@Validate`를 감쌉니다.

## 출력 검증 {#output-validation}

`MethodContract`에 `output`이 선언되면 (개발 및 프로덕션 환경 모두에서) 반환값이 검증됩니다. 비용은 작지만 0은 아닙니다(객체당 약 1µs). 계약 자체에 내장된 환경별 토글 필드는 없으므로, 프로파일링 결과 성능에 영향을 준다면 직접 제어하세요(예: 개발 환경 외에서는 `output` 생략 또는 `options` 활용). 출력 검증은 와이어 호환성(wire-incompatible)이 깨진 응답이 그대로 배포되는 버그를 사전에 차단합니다.

## 안티패턴 {#anti-patterns}

- **모든 메서드에 스키마를 인라인으로 작성하기.** 스키마는 한 곳에(`schemas.ts` 파일 등) 정의하고 임포트해서 사용하세요. 인라인 스키마는 서버와 클라이언트 간의 불일치(drift)를 유발합니다.
- **모든 메서드의 출력을 검증하기.** 출력 스키마는 `@Public` 메서드에만 사용하세요. 내부 메서드는 TypeScript로 타입이 보장되므로, 런타임 검증은 이점 없이 오버헤드만 추가합니다.
