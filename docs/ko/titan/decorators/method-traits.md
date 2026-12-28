---
sidebar_position: 3
id: "ko/titan/decorators/method-traits"
slug: "/ko/docs/titan/decorators/method-traits"
title: "메서드 트레이트"
description: "단일 메서드에 데코레이터 조합하기 — 순서, 의미론, 일반적인 스택 구성을 다룹니다."
locale: "ko"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# 메서드 트레이트 {#method-traits}

"메서드 트레이트(method trait)"는 데코레이터를 통해 적용되는 횡단 관심사(cross-cutting concern)입니다.
대부분의 메서드에는 트레이트가 하나 있거나 아예 없지만, 일부 메서드에는 여러 개를 겹쳐서 사용합니다.

## 같은 내용을 표현하는 두 가지 방법 {#two-ways-to-express-the-same-thing}

`@Public(options)`는 `@Auth`, `@RateLimit`, `@Cache`가 개별적으로 설정하는 것과
동일한 메타데이터를 받습니다(`@Audit` 데코레이터는 없으며, `audit`과 `prefetch`는
`@Public(options)` 내부의 메타데이터 키로만 존재합니다).

> **런타임 적용 참고:** Netron은 디스패치 과정에서 `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, `holds`를 적용합니다. `@omnitron-dev/titan/decorators`의
> `@RateLimit`, `@Cache`, `audit`, `prefetch`는 Reflect 메타데이터만 저장할 뿐,
> Netron이 이를 기반으로 속도 제한이나 응답 캐싱을 **적용하지는 않습니다**. 속도 제한은
> `TransportRequestLimiter`, HTTP 미들웨어 또는 `@omnitron-dev/titan-ratelimit`를 통해
> 적용하고, 공유 캐싱에는 `@omnitron-dev/titan-cache`를 사용하세요.

### 인라인(단일 데코레이터): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 조합(스택형 데코레이터): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

프로젝트에 맞는 스타일을 선택하세요. 인라인 방식은 더 간결하고, 조합 방식은 위에서 아래로 읽기 쉬우며 그룹화하기 좋습니다.

## 순서 규칙(조합 시) {#the-order-rule-when-composing}

메타데이터 데코레이터(`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)는
`Reflect.defineMetadata(...)`만 호출하므로, 선언 순서를 바꾸더라도 호출 시점의
실행 순서는 **바뀌지 않습니다**. 실행 순서는 Netron의 고정 요청 파이프라인(전송 수락 →
인증/인가 → 유효성 검사 → 메서드 호출)에 의해 제어됩니다.

래핑 인터셉터(`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` 및 커스텀 `createMethodInterceptor` 데코레이터)는
`descriptor.value`를 교체합니다. TypeScript는 데코레이터를 아래에서 위로 적용하므로,
가장 바깥쪽 래퍼가 호출 진입 시 **가장 먼저** 실행되고 반환 시 **가장 나중에** 실행됩니다.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## 일반적인 스택 구성 {#common-stacks}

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

- `TransportRequestLimiter` 또는 `@omnitron-dev/titan-ratelimit`로 전송 및 클라이언트별 요청량 예산을 적용합니다.
- Auth는 핸들러가 실행되기 전에 필요한 스코프(scope)를 강제합니다.

### 관리자 전용 엔드포인트 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

속도 제한 없음 — 관리자 작업은 신중하고 드물게 수행됩니다.
캐시 없음 — 관리자 작업은 항상 실제로 실행되어야 합니다.

### 내부 메서드(RPC 아님) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

내부 메서드는 RPC 경계에 적용되는 `@Public`이나 `@Auth` 대신 `@Retry`, `@Retryable`,
`@Memoize`, `@Timeout`(모두 `@omnitron-dev/titan/decorators`에서 내보냄)을 사용합니다.

## 생명주기 데코레이터와 함께 사용하기 {#combining-lifecycle-decorators}

`@PostConstruct`와 `@PreDestroy`는 생명주기 단계를 위한 메서드를 표시합니다.
이 데코레이터들은 메서드 트레이트와 함께 쌓이지 **않습니다**. 표시된 메서드는
일반 호출을 감싸는 래퍼가 아니라 생명주기 도중에 실행되기 때문입니다.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

생명주기 작업에서 메모이제이션(memoisation)이 필요하다면 메모이제이션된
헬퍼 메서드로 분리하세요:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor`를 통한 커스텀 트레이트 {#custom-traits-via-createmethodinterceptor}

내장 기능으로 다루지 못하는 트레이트가 필요하다면 직접 작성할 수 있습니다:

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

커스텀 인터셉터는 내장 인터셉터와 함께 안쪽에서 바깥쪽으로 겹쳐 적용됩니다.

## 클래스 레벨 vs 메서드 레벨 {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, `@Cache`는 **메서드 전용 데코레이터**입니다. 클래스에
적용하면 TypeScript 컴파일이 실패하고 Netron의 메서드 리더가 참조하지 않는
메타데이터가 기록됩니다. 서비스 전체 기본값은 `@Service(...)`(예: `transports`)나
Netron 미들웨어에 두고, 메서드별 인가는 각 `@Public()` 메서드에 직접 지정하세요:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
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

- **클래스에 `@Auth` 또는 `@RateLimit` 적용하기.** 두 데코레이터 모두 메서드 전용이므로
  보호되는 모든 `@Public()` 메서드에 `@Auth`를 붙이세요.
- **실제 적용을 메타데이터 전용 `@RateLimit` / `@Cache`에 의존하기.**
  둘 다 Netron 런타임에서 실행되지 않으므로 대신 `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit`와 `@omnitron-dev/titan-cache`를 사용하세요.
- **데코레이터 선언 순서가 Netron의 파이프라인 순서를 바꾼다고 가정하기.**
  메타데이터 데코레이터(`@Public`, `@Auth`, `@Validate`)는 메서드를 감싸지 않으며,
  `createMethodInterceptor` 래퍼만 순서대로 중첩됩니다.
- **인증된 주체(principal) 간에 인스턴스별 `@Memoize` 공유하기.**
  `@Memoize`는 직렬화된 인자만을 키로 사용하므로, 키에 주체 정보를 포함하지 않은 채
  호출자 신원에 따라 결과가 달라지는 메서드에는 절대 사용하지 마세요.

→ [데코레이터](./index.md)로 돌아가기.
