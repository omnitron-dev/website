---
sidebar_position: 2
id: "ko/titan/di/providers"
slug: "/ko/docs/titan/di/providers"
title: "프로바이더"
description: "Nexus가 인식하는 프로바이더 유형과 이를 생성하는 헬퍼 함수입니다."
locale: "ko"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# 프로바이더 {#providers}

프로바이더(provider)는 컨테이너에 토큰에 대한 값을 *어떻게* 생성할지 알려줍니다.
Nexus는 4가지 핵심 형태와 함께 비동기 / 조건부 / 다중(multi) 변형, 그리고 이를 생성하는 헬퍼 함수를 제공합니다.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

기본 형태입니다. 컨테이너는 먼저 생성자 의존성을 해결한 뒤 클래스에 `new`를 호출합니다.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider`는 `condition`(컨텍스트 조건자)과 `fallback`(조건이 실패할 때 사용할 프로바이더)도 받을 수 있습니다. `async`와 `timeout`/`retry`는 `ClassProvider`가 아니라 `FactoryProvider`에 속합니다.

Titan에서 `@Module({ providers: [ConsoleLogger] })`는 다음과 같은 형태가 됩니다. 클래스만 단독으로 작성하는 형태는 축약 표기입니다:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

사용 시기: 사용자가 제어할 수 있고 컨테이너가 생성할 수 있는 클래스가 값인 경우.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

미리 생성된 값입니다. 컨테이너는 매번 동일한 값을 반환합니다.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

또는 헬퍼를 통해 등록할 수 있습니다. 헬퍼는 토큰을 받아 `register`에 바로 전개(spread)할 수 있는 `[token, provider]` 튜플을 반환합니다:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

사용 시기: 값이 데이터, 외부 객체 또는 상수인 경우.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

값을 생성하기 위해 (스코프당) 한 번 호출되는 함수입니다. 팩토리는 `inject`를 통해 자체 의존성을 선언할 수 있습니다.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

팩토리는 Promise를 반환할 수 있습니다. `async: true`로 선언하거나 호출 측에서 `resolveAsync`를 사용하세요:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

`resolveAsync`(또는 `resolveManyAsync`)를 사용할 때 `FactoryProvider`는 `timeout`(ms)과 `retry`도 선언할 수 있습니다:

- 양수 `timeout`은 각 팩토리 시도의 제한 시간을 정합니다. 여기에는 `async: true`가 없는 일반 함수가 Promise를 반환하는 경우도 포함됩니다(실수로 동기 `resolve()`가 호출되는 것을 방지하려면 래핑된 비동기 팩토리에 `async: true`를 설정하세요).
- 주입된 의존성은 제한 시간 타이머가 시작되기 전에 해결됩니다. 첫 번째 시도는 이러한 해결된 의존성을 재사용하여 transient 의존성이 중복 해결되지 않도록 하며, 이후 재시도는 새로운 transient 의존성을 해결합니다. 초기화는 팩토리가 성공한 후에만 실행되며, 제한 시간 타이머는 완료(settlement) 즉시 해제됩니다.
- 시간 초과는 이미 실행 중인 팩토리 본문을 **취소하지 않습니다**. 따라서 중첩 실행(overlap)되어도 안전한 팩토리에만 `retry`를 활성화하세요.
- `clearCache()`는 오래된 비동기 해결을 차단(fence)하여 진행 중인 팩토리가 정리된 캐시를 다시 채우지 못하도록 하면서 폐기 추적(disposal tracking)은 유지합니다. `destroyInstances()`와 `dispose()`는 뒤늦게 완료된 진행 중 생성을 `ContainerDisposedError`로 거부하고 뒤늦게 생성된 미청구(unclaimed) 리소스를 폐기합니다.

사용 시기: 값에 비동기 설정, 복잡한 생성 로직 또는 런타임 결정이 필요한 경우.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

한 토큰을 다른 토큰의 별칭(alias)으로 지정합니다. 별칭을 해결하면 대상 토큰이 해결하는 값을 그대로 반환합니다.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

사용 시기: 두 토큰이 동일한 객체를 가리키도록 하려는 경우 — 구현을 제어하는 기능 플래그, 추상화 래퍼, 두 인터페이스 간의 점진적 마이그레이션 등.

## 5. MultiProvider — `multi: true` (또는 `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

여러 프로바이더가 동일한 멀티 토큰(multi-token)에 등록됩니다. `resolveAll`(또는 생성자에서 `@omnitron-dev/titan/decorators`의 `@InjectAll`)을 사용하여 모든 프로바이더를 배열로 해결하세요(`container.resolve(VALIDATORS)`는 **첫 번째**로 등록된 프로바이더만 반환하며, 등록된 프로바이더가 없으면 `DependencyNotFoundError`를 던집니다):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

전체 패턴은 [다중 주입](./multi-injection.md)을 참조하세요.

## 조건부 프로바이더 — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

`condition` 조건자는 해결 시점에 `ResolutionContext`를 대상으로 실행되며, `false`를 반환하면 `fallback` 프로바이더가 사용됩니다. (`condition`과 `fallback`은 모든 프로바이더 형태에서 일급 필드입니다 — `types.ts`를 참조하세요.)

## 프로바이더 옵션 요약 {#provider-options-summary}

| 옵션 | 기본값 | 효과 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | 수명 주기 — [스코프](./scopes.md) 참조 |
| `inject` | `[]` | `useFactory` 인자 또는 생성자 매개변수를 위한 토큰 |
| `multi` | `false` | 다중 주입 — 토큰당 여러 프로바이더 |
| `async` | `false` | `FactoryProvider` 전용 — 프로바이더가 Promise를 생성함 (동기 `resolve()` 차단) |
| `timeout` | — | `FactoryProvider` 전용 — `resolveAsync` 호출 시 시도당 제한 시간(ms) (`async`가 아닌 Promise 팩토리에도 적용) |
| `retry` | — | `FactoryProvider` 전용 — `resolveAsync` 호출 시 중첩 실행이 안전한 비동기 팩토리를 위한 재시도 정책 |
| `condition` | — | 컨텍스트 조건자; `false`일 때 `fallback`으로 대체됨 |
| `fallback` | — | `condition`이 `false`를 반환할 때 사용되는 프로바이더 |

## 프로바이더 조건자 {#provider-predicates}

내부 검사(introspection)를 위한 헬퍼 조건자(predicate)입니다:

| 함수 | 확인 내용 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 값이 클래스 생성자인가? |
| `isAsyncProvider(provider)` | 프로바이더가 Promise를 생성하는가? |
| `isMultiProvider(provider)` | `multi: true`로 등록되어 있는가? |
| `hasScope(provider, scope)` | `provider`가 지정된 `Scope`를 선언하는가 (`provider.scope === scope`)? |

## 프로바이더 유형 선택 가이드 {#choosing-between-provider-types}

| 상황 | 사용할 프로바이더 |
| ------------------------------------------------------------ | -------------------------------- |
| 직접 `new`로 생성할 수 있는 클래스 | `useClass` |
| 미리 생성된 객체, 리터럴 또는 상수 | `useValue` |
| 값을 생성하는 함수(동기 또는 비동기) | `useFactory` |
| 다른 토큰을 그대로 미러링해야 하는 토큰 | `useToken` |
| 하나의 소비자에 대한 여러 독립적인 기여 | `multi: true` |
| 컨텍스트/구성에 따른 조건부 제공 | `createConditionalProvider` |

## 안티패턴 {#anti-patterns}

- **단순 생성에 `useFactory` 사용.** 팩토리가 단순히 `() => new MyClass()` 형태라면 `useClass`를 사용하세요.
- **가변 공유 상태에 `useValue` 사용.** `useValue` 프로바이더는 매번 *동일한 참조*를 반환합니다. 소비자가 이를 변경하면 해당 상태는 전역 상태가 됩니다. 가변 상태는 클래스로 감싸세요.
- **핫 패스(hot path)에서의 비동기 프로바이더.** 비동기 해결은 (스코프당) 매 호출마다 Promise를 await합니다. `onStart` 수명 주기 훅에서 미리 비동기 설정을 수행하는 것을 권장합니다.

## 폐기 및 캐시 초기화 {#disposal-and-cache-clearing}

`container.clearCache()`는 부모 `scopedInstances`를 변경하지 않고 컨테이너의 캐시된 인스턴스와 현재 진행 중인 `resolutionState.resolved` 항목을 모두 지웁니다. 동시 `container.dispose()` 호출은 `AsyncLocalStorage`를 통해 활성 폐기 그래프를 추적합니다. 독립적인 호출자는 `LifecycleEvent.ContainerDisposed`가 발생하기 전(`LifecycleManager.hasListeners(event)`로 확인 가능)에 전체 정리(teardown)가 완료될 때까지 대기하는 반면, 순환 중첩 `dispose()` 호출은 교착 상태(deadlock)에 빠지지 않고 즉시 반환됩니다.
