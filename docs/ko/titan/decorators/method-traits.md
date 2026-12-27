---
sidebar_position: 3
id: "ko/titan/decorators/method-traits"
slug: "/ko/docs/titan/decorators/method-traits"
title: "메서드 트레이트"
description: "단일 메서드에서 데코레이터 조합하기 — 실행 순서, 동작 방식, 대표적인 조합 패턴."
locale: "ko"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# 메서드 트레이트 {#method-traits}

"메서드 트레이트(method trait)"는 데코레이터를 통해 적용되는 횡단 관심사(cross-cutting concern)입니다.
대부분의 메서드는 트레이트를 하나만 사용하거나 사용하지 않지만, 일부 메서드는 여러 개를 중첩해 사용합니다.

## 같은 동작을 표현하는 두 가지 방법 {#two-ways-to-express-the-same-thing}

`@Public(options)`는 `@Auth`, `@RateLimit`, `@Cache`, `@Audit`가 각각 개별적으로 설정하는 것과 동일한 구성을 지원합니다. 두 방식은 서로 동등합니다.

### 인라인 방식(단일 데코레이터): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### 조합 방식(중첩 데코레이터): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

프로젝트에 맞는 스타일을 선택하세요. 인라인 방식은 더 간결하고, 조합 방식은 위에서 아래로 읽기 쉬우며 그룹화하기 편리합니다.

## 순서 규칙(조합 시) {#the-order-rule-when-composing}

데코레이터는 선언 시점에는 **바깥쪽에서 안쪽으로(outside-in)** 평가되지만, 호출 시점에는 **안쪽에서 바깥쪽으로(inside-out)** 실행됩니다.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate`가 가장 먼저 실행되고, 그다음 `@RateLimit`, `@Auth` 순으로 실행되며, 마지막으로 `@Public`이 디스패치를 마무리합니다. 이러한 런타임 순서는 잘못된 형식의 요청이 요청 제한(rate budget)을 소모하지 않도록 하는 "요청 제한 전 유효성 검사"와 같은 조합에서 매우 중요합니다.

## 대표적인 조합 패턴 {#common-stacks}

### 공개 읽기 엔드포인트 {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- 캐시는 가장 바깥쪽에 배치합니다. 캐시 히트 시 다른 모든 단계를 건너뜁니다.
- 요청 제한은 유효성 검사보다 먼저 실행됩니다.

### 인증된 쓰기 엔드포인트 {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- 요청 제한은 인증 여부와 관계없이 *모든* 호출자에게 적용됩니다.
- 인증은 특정 스코프(scope)를 강제합니다.

### 관리자 전용 엔드포인트 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

요청 제한은 두지 않습니다 — 관리자 작업은 의도적이며 빈도가 낮습니다.
캐시도 사용하지 않습니다 — 관리자 작업은 항상 실제로 실행되어야 합니다.

### 내부 메서드(RPC 아님) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

내부 메서드는 `/decorators/utility.ts`의 `@Retry`, `@Memoize`, `@Timeout` 등을 사용합니다. 반면 `@Public`, `@Auth`, `@RateLimit`는 네트워크 경계에서만 의미가 있으므로 사용하지 않습니다.

## 라이프사이클 데코레이터와 함께 사용하기 {#combining-lifecycle-decorators}

`@PostConstruct`와 `@PreDestroy`는 메서드를 라이프사이클 단계로 지정합니다.
이 데코레이터들은 메서드 트레이트와 **함께 중첩할 수 없습니다** — 지정된 메서드는 일반 호출을 감싸는 래퍼가 아니라 라이프사이클 도중에 실행되기 때문입니다.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

라이프사이클 작업에서 메모이제이션(memoisation)이 필요하다면 메모이즈된 헬퍼 메서드를 분리하세요.

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor`로 커스텀 트레이트 만들기 {#custom-traits-via-createmethodinterceptor}

내장 트레이트로 해결되지 않는 기능이 필요하다면 직접 작성할 수 있습니다.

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

커스텀 인터셉터도 내장 데코레이터와 함께 안쪽에서 바깥쪽으로 중첩되어 실행됩니다.

## 클래스 수준과 메서드 수준 비교 {#class-level-vs-method-level}

많은 트레이트는 클래스 수준 적용도 지원하며, 이 경우 클래스 내 모든 `@Public` 메서드에 적용됩니다.

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

메서드 수준 데코레이터는 해당 메서드에 한해 클래스 수준 데코레이터를 **재정의(override)**합니다.

## 안티패턴 {#anti-patterns}

- **인증이 필요한 메서드의 바깥쪽에 캐시 배치.** 캐시 히트가 발생하면 인증 검사를 건너뛰게 되어, 캐시를 채울 수 있는 사람이라면 누구나 그 내용을 읽을 수 있게 됩니다. `@Auth`를 `@Cache` 바깥쪽에 두거나, 사용자 식별자를 포함하는 `keyGenerator`로 사용자별 캐싱을 적용하세요.
- **인증 안쪽에 요청 제한 배치.** 인증되지 않은 악성 사용자가 인증 백엔드에 제한 없이 요청을 보낼 수 있습니다. 요청 제한은 인증 *이전에* 실행되도록 하거나(또는 모든 메서드를 포괄하도록 클래스 수준에 적용) 배치하세요.
- **가벼운 엔드포인트에서 요청 제한 뒤에 유효성 검사 배치.** 잘못된 형식의 요청은 요청 제한 예산을 소모하기 전에 거부되어야 하므로 `@Validate`를 안쪽(먼저 실행되도록)에 두어야 합니다.
- **유사한 데코레이터 중첩.** `@Cache`와 `@Memoize`를 함께 사용하면 동일한 호출을 두 번 캐싱하게 됩니다. 공유 캐시에는 `@Cache`, 인스턴스별 캐시에는 `@Memoize` 중 하나만 선택하세요.

→ [데코레이터](./index.md)로 돌아가기.
