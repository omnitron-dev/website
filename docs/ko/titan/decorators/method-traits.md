---
sidebar_position: 3
id: "ko/titan/decorators/method-traits"
slug: "/ko/docs/titan/decorators/method-traits"
title: "메서드 특성"
description: "단일 메서드에 데코레이터 조합하기 — 실행 순서, 의미론, 일반적인 조합 스택"
locale: "ko"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# 메서드 특성 {#method-traits}

"메서드 특성(method trait)"은 데코레이터를 통해 적용되는 횡단 관심사(cross-cutting concern)입니다.
대부분의 메서드는 하나의 특성만 가지거나 아무런 특성도 가지지 않지만, 여러 특성을 중첩하여 적용하는 경우도 있습니다.

## 동일한 구성을 표현하는 두 가지 방법 {#two-ways-to-express-the-same-thing}

`@Public(options)`는 `@Auth`, `@RateLimit`, 그리고 `@Cache`가 개별적으로 설정하는 것과
동일한 메타데이터를 받습니다(`@Audit` 데코레이터는 별도로 존재하지 않으며,
`audit`과 `prefetch`는 `@Public(options)` 내부의 메타데이터 키로만 존재합니다).

> **런타임 적용 참고 사항:** Netron은 디스패치 과정에서 `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, `holds`를 실제로 적용합니다. 반면
> `@omnitron-dev/titan/decorators`의 `@RateLimit`, `@Cache`, `audit`, `prefetch`는
> Reflect 메타데이터만 저장하며, Netron은 이를 기반으로 속도 제한(rate limit)이나
> 응답 캐싱을 **수행하지 않습니다**. 속도 제한은 `TransportRequestLimiter`,
> HTTP 미들웨어 또는 `@omnitron-dev/titan-ratelimit`를 통해 적용하고,
> 공유 캐싱에는 `@omnitron-dev/titan-cache`를 사용하세요.

### 인라인 방식 (단일 데코레이터): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 조합 방식 (중첩 데코레이터): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

프로젝트 성향에 맞는 스타일을 선택하세요. 인라인 방식은 더 간결하며, 조합 방식은 위에서 아래로 읽기 쉽고 그룹화하기 편합니다.

## 조합 시 순서 규칙 {#the-order-rule-when-composing}

메타데이터 데코레이터(`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)는
`Reflect.defineMetadata(...)`만 호출하므로, 선언 순서를 바꾸더라도 호출 시점의
실행 순서는 **변경되지 않습니다**. 실행 순서는 Netron의 고정된 요청 파이프라인
(전송 수락 → 인증/인가 → 클래스 수준의 `@Contract` 입력 검증 → 메서드 호출)에 의해
제어됩니다. `@Validate`는 `new ValidationMiddleware(new ValidationEngine())`로 래핑된 경우에만
실행된다는 점에 유의하세요. Netron RPC에서 자동 입력 검증을 수행하려면 `@Service` 위에
클래스 수준의 `@Contract`를 연결해야 합니다.

래핑 인터셉터(`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` 및 커스텀 `createMethodInterceptor` 데코레이터)는
`descriptor.value`를 교체합니다. TypeScript는 데코레이터를 아래에서 위로 적용하므로,
가장 바깥쪽 래퍼가 호출 진입 시 **가장 먼저** 실행되고 반환 시 **가장 마지막**에 실행됩니다.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## 일반적인 데코레이터 조합 {#common-stacks}

### 공개 읽기 엔드포인트 {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### 인증된 쓰기 엔드포인트 {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- `TransportRequestLimiter` 또는 `@omnitron-dev/titan-ratelimit`를 사용하여 전송/클라이언트별 속도 제한 예산을 적용합니다.
- Auth는 핸들러가 실행되기 전에 필요한 스코프(scope)를 검증하고 적용합니다.

### 관리자 전용 엔드포인트 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

속도 제한 없음 — 관리자 작업은 신중하고 드물게 수행됩니다.
캐시 없음 — 관리자 작업은 항상 실제로 실행되어야 합니다.

### 내부 메서드 (RPC 아님) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

내부 메서드는 RPC 경계에 적용되는 `@Public`이나 `@Auth` 대신
`@Retry`, `@Retryable`, `@Memoize`, `@Timeout`(모두 `@omnitron-dev/titan/decorators`에서 내보냄)을
사용합니다.

## 라이프사이클 데코레이터와 함께 사용하기 {#combining-lifecycle-decorators}

`@PostConstruct`와 `@PreDestroy`는 메서드를 라이프사이클 단계로 지정합니다.
이들은 메서드 특성과 **함께 중첩되지 않습니다**. 지정된 메서드는 일반 호출을 위한
래퍼가 아니라 라이프사이클 도중에 실행되기 때문입니다.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

라이프사이클 작업에서 메모이제이션(memoisation)이 필요하다면, 메모이즈된 헬퍼 메서드로 분리하세요:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor`를 통한 커스텀 특성 구현 {#custom-traits-via-createmethodinterceptor}

기본 제공 데코레이터가 다루지 않는 특성이 필요하다면 직접 작성할 수 있습니다:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

사용 예:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

커스텀 인터셉터는 기본 제공 인터셉터들과 안쪽에서 바깥쪽 순서로 중첩됩니다.

## 클래스 수준과 메서드 수준의 차이 {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, `@Cache`는 **메서드 전용 데코레이터**입니다. 이를 클래스에 적용하면
TypeScript 컴파일이 실패하며 Netron의 메서드 리더가 참조하지 않는 메타데이터를 기록하게 됩니다.
서비스 전반의 기본 설정은 `@Service(...)`(예: `transports` 또는 `contract`)나 Netron 미들웨어에 두고,
메서드별 인가는 각 `@Public()` 메서드에 직접 지정해야 합니다.

> **Transport 옵션 타입 차이:** `@Service({ transports })`는 `ITransport[]` **인스턴스**를
> 받지만(문자열을 전달하면 클래스 데코레이션 시점에 `BadRequest`가 발생함),
> `@Public({ transports })`는 전송 계층 이름인 `string[]`을 받습니다.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## 안티패턴 {#anti-patterns}

- **클래스에 `@Auth` 또는 `@RateLimit` 적용하기.** 두 데코레이터 모두 메서드 전용이므로, 보호가 필요한 모든 `@Public()` 메서드에 `@Auth`를 지정하세요.
- **메타데이터 전용인 `@RateLimit` / `@Cache`에 의존해 런타임 적용을 기대하기.** Netron에서는 두 데코레이터 모두 런타임에 실행되지 않으므로, 대신 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`와 `@omnitron-dev/titan-cache`를 사용하세요.
- **데코레이터 선언 순서가 Netron의 파이프라인 순서를 바꿀 것이라고 가정하기.** 메타데이터 데코레이터(`@Public`, `@Auth`, `@Validate`)는 메서드를 래핑하지 않으며, 오직 `createMethodInterceptor` 래퍼만 선언 순서에 따라 중첩됩니다.
- **인증된 주체(principal) 간에 인스턴스별 `@Memoize` 공유하기.** `@Memoize`는 직렬화된 인자만을 키로 사용하므로, 키에 주체 정보를 포함하지 않은 채 호출자 신원에 따라 결과가 달라지는 메서드에 사용해서는 안 됩니다.

→ [데코레이터](./index.md)로 돌아가기.
