---
sidebar_position: 2
id: "ko/titan/validation/contracts"
slug: "/ko/docs/titan/validation/contracts"
title: "컨트랙트"
description: "메서드 컨트랙트 — 입력과 출력 스키마를 하나의 선언으로 결합합니다."
locale: "ko"
canonicalId: "titan/validation/contracts"
canonicalSha256: "f54ad809f9515db2"
---

# 컨트랙트 {#contracts}

`Contract`는 전체 서비스에 대한 메서드별 입출력 스키마(및 선택적 메타데이터)를 하나로 묶습니다. `@Contract`는 이를 서비스 **클래스**에 적용하여 각 메서드 이름을 해당 `{ input, output, … }`에 매핑합니다.

## 기본 형태 {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="WebSocket / TCP / Unix에서는 데코레이터 순서가 중요합니다"}
TypeScript는 클래스 데코레이터를 아래에서 위로 실행하며, `@Contract`는
`'netron:service'` 메타데이터가 이미 존재할 때만 해당 메타데이터에 병합됩니다.
`@Contract(...)`를 `@Service(...)` **아래에** 배치하면 `@Service`가
`'netron:service'`를 `contract: undefined`로 덮어쓰게 됩니다. 이 경우 HTTP는
`'validation:contract'`로 폴백하지만, WebSocket, TCP 및 Unix(`RemotePeer`)는
`stub.definition.meta`만 읽으므로 검증을 조용히 건너뛰게 됩니다. 항상
`@Contract(...)`를 `@Service(...)` **위에** 배치하거나
`@Service({ name, version, contract })`로 전달하세요.
:::

각 `MethodContract`는 `input`, `output`, `errors`(`Record<httpStatus, ZodSchema>`),
`stream`, `options`(`ValidationOptions`), 그리고 `http` 확장
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`)을 선언할 수
있습니다. `v0.4.46`에서 런타임 적용은 두 계층으로 나뉩니다:

1. **자동 Netron RPC 입력 검증 (`validateMethodInput`).** 들어오는 모든
   HTTP, WebSocket, TCP 및 Unix RPC 호출에서 Netron은 핸들러를 호출하기 전에
   첫 번째 인수를 메서드의 `input` 스키마에 따라 파싱합니다. 실패하면
   `ErrorCode.INVALID_ARGUMENT`와 함께 `TitanError`를 발생시킵니다(상태 코드
   `400`, `NODE_ENV === 'development'`일 때만 `details.fields` 포함). Netron은
   `output`이나 `stream` 검증을 자동으로 실행하지 **않습니다**.
2. **전체 `ValidationMiddleware` 적용 (`applyToInstance` / `wrapService`).**
   `@omnitron-dev/titan/validation`의
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (또는 `wrapService(instance, UsersContract)`)로 서비스 인스턴스를 래핑하면
   `input`, `output` 및 `stream` 청크 검증이 적용되며
   (`wrapMethod(instance, method, middleware.getMethodContract(instance, method))`는
   메서드 수준의 `@Validate` 데코레이터를 적용합니다), 실패 시 `ValidationError`
   (상태 코드 `422`)를 발생시킵니다.
3. **서버 측 메타데이터 노출.** `@Contract`는 컨트랙트를 `validation:contract`에
   저장하고 서버 측 디스패치 및 HTTP OpenAPI 생성을 위해 `netron:service`에
   병합합니다. Zod 스키마는 msgpack으로 직렬화할 수 없기 때문에
   `publicServiceMetadata`는 바이너리 Netron 유선 프로토콜(wire)을 통해 서비스
   정의를 전송하기 전에 `contract`를 명시적으로 제거합니다.

## 단순 스키마가 아닌 컨트랙트를 사용하는 이유 {#why-contracts-not-just-schemas}

메서드 수준의 `@Validate(mc)`는 한 메서드에 대해 그 자리에서
`ValidationMiddleware`용 메타데이터를 기록합니다. 클래스 수준의 `@Contract`는
다음을 추가로 제공합니다:

- **자동 Netron RPC 입력 검증.** 인스턴스를 수동으로 래핑하지 않고도 HTTP,
  WebSocket, TCP 및 Unix 디스패치에 직접 연결됩니다.
- **전체 서비스를 위한 하나의 컨트랙트 객체.** 모든 메서드의
  `input`/`output`을 단일 맵에 정의하고, 가져와서 클라이언트에서 재사용할 수
  있습니다.
- **`ValidationMiddleware`를 통한 선택적 출력 검증.**
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (또는 `wrapService(instance, contract)`)로 래핑하면, 값이 서비스를
  벗어나기 전에 "`User`를 반환하기로 약속했는데 `undefined`를 반환한" 버그를
  잡아냅니다.
- **서버 측 OpenAPI 및 인트로스펙션 메타데이터.** 서버 측 서비스 정의에
  저장됩니다(Zod 스키마는 msgpack으로 직렬화할 수 없으므로 바이너리 Netron
  유선 정의에서는 제거됩니다).
- **버전 관리.** 컨트랙트는 서비스 버전과 함께 `version`을 포함한 메타데이터를
  전달합니다.
- **상태 코드별 에러 스키마.** `MethodContract`의 `errors` 맵은 메서드가
  반환할 수 있는 각 HTTP 상태 코드에 Zod 스키마를 바인딩합니다.

## 버전 관리 {#versioning}

컨트랙트의 `version`은 서비스 버전과 독립적으로 자체 메타데이터에 저장됩니다:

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

독립적으로 배포되는 리더(reader)와 프로바이더(provider) 간에 응답 스키마 변경
사항을 롤아웃하거나 롤백하기 전에, `@omnitron-dev/titan/validation`의
`checkResponseCompatibility({ current, next })`(`ResponseSamples`,
`ResponseOrder`, `ResponseCompatibility`)를 사용하여 롤아웃 순서를
확인하세요:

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

스키마가 픽스처를 변경하지 못하도록 각 샘플은 검증 전에 `structuredClone`을 통해
복제됩니다. 자체 버전의 샘플을 거부하는 스키마는 즉시 에러를 발생시킵니다.
릴리스 게이트에서 `result.rollout`과 `result.rollback`을 사용하여 리더 또는
프로바이더 중 어느 쪽을 먼저 배포해야 하는지, 아니면 변경 사항이 `blocked`
상태여서 다단계 확장이 필요한지 확인하세요.

## 사전 정의된 컨트랙트 템플릿 {#predefined-contract-templates}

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

완전히 사용자 정의된 컨트랙트를 만들려면 플루언트 API인 `contractBuilder()`도
사용할 수 있습니다:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## 상태 코드별 에러 스키마 {#per-status-error-schemas}

`MethodContract`는 각 상태 코드에 대한 에러 페이로드를 선언할 수 있습니다
(`errors` 필드는 `Record<number, ZodSchema>` — HTTP 상태 코드 → 페이로드
스키마입니다):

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

이러한 스키마는 자동 인터셉터가 아니라 *발생시키는 에러에 대한 타입이 지정된
컨트랙트*입니다. `ContractError.create(contract, method, status, payload)`로
컨트랙트 검증을 거친 에러를 발생시키세요. 이 메서드는 해당 메서드와 상태 코드에
대한 스키마를 조회하여 `payload`를 파싱하므로, 잘못된 형식의 에러 페이로드는
발생 지점에서 즉시 실패합니다:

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

`payload`의 정적 타입은 `ContractTypes.Errors`를 통해 컨트랙트에서
추론되므로, 목록에 없는 상태 코드나 스키마와 일치하지 않는 페이로드는 컴파일
타임 에러를 발생시킵니다.

## `@Validate`와 `@Contract` 사용 시점 {#when-to-use-validate-vs-contract}

두 데코레이터 모두 **동일한 `MethodContract` 형태**를 가집니다. `@Validate`는
하나의 `MethodContract`를 받고 `@Contract`는 그 맵을 받습니다. 하지만
`v0.4.46`에서는 클래스 수준의 **`@Contract`**만 Netron RPC 디스패치에 의해
자동으로 적용됩니다(`input`에 대해서만). 메서드 수준의 **`@Validate`**,
`@ValidateInput`, `@ValidateOutput` 및 `output`/`stream` 검사는
`new ValidationMiddleware(new ValidationEngine())`(`applyToInstance` /
`wrapService` / `wrapMethod`)로 래핑해야 합니다.

| `@Validate(mc)` (메서드) 사용 시점 …                 | `@Contract(c)` (클래스) 사용 시점 …                 |
| --------------------------------------------------- | --------------------------------------------------- |
| `ValidationMiddleware`로 서비스를 래핑하는 경우     | 자동 Netron RPC 입력 검증을 원하는 경우             |
| 하나의 메서드에 직접 어노테이션을 달려는 경우       | 여러 메서드를 포괄하는 하나의 컨트랙트를 원하는 경우 |
| 스키마가 해당 메서드에만 국한된 경우                | 재사용 가능하고 버전 관리되는 단일 컨트랙트를 원하는 경우 |
| `output` 또는 `stream` 검증도 필요한 경우           | 서버 측 HTTP OpenAPI 메타데이터가 필요한 경우       |

`@Validate`는 메서드별 메서드 데코레이터이며, `@Contract`는 서비스 전체에
적용되는 클래스 데코레이터입니다. `ValidationMiddleware`가 실행될 때 두
데코레이터가 모두 존재하면 해당 메서드에서는 메서드 수준의 `@Validate`가 우선
적용됩니다(미들웨어는 클래스 컨트랙트보다 먼저 `validation:method`를
확인합니다). 편의 별칭인 `@ValidateInput(schema)`와 `@ValidateOutput(schema)`는
입력 전용 / 출력 전용 케이스를 위해 `@Validate`를 래핑합니다.

## 출력 검증 {#output-validation}

`MethodContract`가 `output`을 선언하고 **동시에** 서비스가
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(또는 `wrapService(instance, contract)`)로 래핑되어 있으면 반환값이
검증됩니다(개발 및 프로덕션 환경 모두에서 동일하게 적용되며, Netron RPC
디스패치 자체는 `input`만 검증합니다). 비용은 작지만 0은 아닙니다(객체당
~1µs). 컨트랙트에는 환경별 기본 토글 필드가 내장되어 있지 않으므로, 프로파일링
결과 성능에 영향을 미친다면 직접 제어하세요(예: 개발 환경 외에서는 `output`
생략 또는 `options`를 통해 제어). 출력 검증은 유선 프로토콜 호환성이 깨진
응답으로 배포될 수 있는 버그를 사전에 잡아냅니다.

## 안티 패턴 {#anti-patterns}

- **모든 메서드에 스키마를 인라인으로 작성하기.** 스키마는 한 곳에(`schemas.ts`
  파일에) 정의하고 가져와서 사용하세요. 인라인 스키마는 서버와 클라이언트 간의
  불일치(drift)를 유발합니다.
- **모든 메서드의 출력을 검증하기.** 출력 스키마는 `@Public` 메서드에만
  사용하세요. 내부 메서드는 TypeScript로 타입이 지정되므로 런타임 검증은 이점
  없이 오버헤드만 발생시킵니다.
