---
sidebar_position: 2
id: "ko/titan/di/providers"
slug: "/ko/docs/titan/di/providers"
title: "프로바이더"
description: "Nexus가 인식하는 프로바이더 유형과 이를 생성하는 헬퍼 함수입니다."
locale: "ko"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# 프로바이더 {#providers}

프로바이더(provider)는 컨테이너에 토큰에 대한 값을 *어떻게* 생성하는지 알려 줍니다.
Nexus는 네 가지 핵심 형태와 비동기 / 조건부 / 다중(multi) 변형,
그리고 이를 생성하는 헬퍼 함수를 제공합니다.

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

기본 방식입니다. 컨테이너는 먼저 생성자 의존성을 해결(resolve)한 뒤
클래스에 대해 `new`를 호출합니다.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider`는 `condition`(컨텍스트 조건자)과 `fallback`(조건이 실패할 때
사용할 프로바이더)도 받을 수 있습니다. `async`와 `timeout`/`retry`는
`ClassProvider`가 아니라 `FactoryProvider`에 속합니다.

Titan에서는 `@Module({ providers: [ConsoleLogger] })`가 이 형태로 변환됩니다.
클래스만 단독으로 전달하는 형태는 축약 표기입니다:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

사용 시기: 값이 직접 제어하는 클래스이고 컨테이너가 이를 인스턴스화할 수 있을 때 사용합니다.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

미리 생성된 값입니다. 컨테이너는 매번 동일한 값을 반환합니다.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

또는 헬퍼 함수를 사용할 수도 있습니다. 참고로 헬퍼 함수는 토큰을 인자로 받아
`register`에 바로 전개(spread)할 수 있는 `[token, provider]` 튜플을 반환합니다:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

사용 시기: 값이 데이터, 외부 객체 또는 상수일 때 사용합니다.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

값을 생성하기 위해 (스코프당) 한 번 호출되는 함수입니다. 팩토리는
`inject`를 통해 자체 의존성을 선언할 수 있습니다.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

팩토리는 Promise를 반환할 수 있습니다. `async: true`로 선언하거나
호출 측에서 `resolveAsync`를 사용하세요:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

사용 시기: 값에 비동기 초기화, 복잡한 생성 로직 또는 런타임 결정이 필요할 때 사용합니다.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

한 토큰을 다른 토큰의 별칭(alias)으로 지정합니다. 별칭을 해결하면
대상 토큰이 해결하는 값을 그대로 반환합니다.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

사용 시기: 두 토큰이 동일한 객체를 가리키도록 하고 싶을 때 사용합니다
(예: 구현체를 선택하는 피처 플래그, 추상화 래퍼, 두 인터페이스 간의 점진적 마이그레이션).

## 5. MultiProvider — `multi: true` (또는 `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

여러 프로바이더가 동일한 멀티 토큰(multi-token)에 등록됩니다.
해결하면 배열이 반환됩니다.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

전체 패턴은 [다중 주입](./multi-injection.md)을 참고하세요.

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

`condition` 조건자는 해결 시점에 `ResolutionContext`를 대상으로 실행되며,
`false`를 반환하면 `fallback` 프로바이더가 사용됩니다. (`condition`과 `fallback`은
모든 프로바이더 형태에서 일급 필드로 지원됩니다. `types.ts`를 참고하세요.)

## 프로바이더 옵션 요약 {#provider-options-summary}

| 옵션         | 기본값               | 효과                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | 수명 주기 — [스코프](./scopes.md) 참고                      |
| `inject`     | `[]`                 | `useFactory` 인자 또는 생성자 매개변수용 토큰               |
| `multi`      | `false`              | 다중 주입 — 토큰당 여러 프로바이더 등록                     |
| `async`      | `false`              | `FactoryProvider` 전용 — 프로바이더가 Promise를 생성        |
| `condition`  | —                    | 컨텍스트 조건자; `false`일 때 `fallback`으로 대체           |
| `fallback`   | —                    | `condition`이 `false`를 반환할 때 사용되는 프로바이더       |

## 프로바이더 조건자 함수 {#provider-predicates}

내부 검사(introspection)를 위한 헬퍼 조건자 함수입니다:

| 함수                           | 확인 대상                                     |
| ------------------------------ | --------------------------------------------- |
| `isConstructor(value)`         | 값이 클래스 생성자인가?                       |
| `isAsyncProvider(provider)`    | 프로바이더가 Promise를 생성하는가?            |
| `isMultiProvider(provider)`    | `multi: true`로 등록되었는가?                 |
| `hasScope(provider)`           | 프로바이더에 명시적 스코프가 있는가?          |

## 프로바이더 유형 선택 기준 {#choosing-between-provider-types}

| 보유한 대상                                                  | 사용할 방식                      |
| ------------------------------------------------------------ | -------------------------------- |
| `new`로 직접 생성할 수 있는 클래스                           | `useClass`                       |
| 미리 생성된 객체, 리터럴 또는 상수                           | `useValue`                       |
| 값을 생성하는 함수(동기 또는 비동기)                         | `useFactory`                     |
| 다른 토큰을 그대로 미러링해야 하는 토큰                      | `useToken`                       |
| 하나의 소비자에 대한 여러 독립적인 기여 항목                 | `multi: true`                    |
| 컨텍스트 / 설정에 따른 조건부 선택                           | `createConditionalProvider`      |

## 안티패턴 {#anti-patterns}

- **단순 생성에 `useFactory` 사용.** 팩토리가 단순히
  `() => new MyClass()`라면 `useClass`를 사용하세요.
- **가변 공유 상태에 `useValue` 사용.** `useValue` 프로바이더는
  매번 *동일한 참조*를 반환합니다. 소비자가 이를 변경하면 해당 상태는
  전역적으로 영향을 받습니다. 가변 상태는 클래스로 감싸세요.
- **핫 패스(hot path)에서의 비동기 프로바이더 사용.** 비동기 해결은
  (스코프당) 호출마다 Promise를 await합니다. 가능하면 `onStart` 라이프사이클
  훅에서 사전에(eager) 비동기 초기화를 수행하는 것이 좋습니다.
