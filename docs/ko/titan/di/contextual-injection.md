---
sidebar_position: 6
id: "ko/titan/di/contextual-injection"
slug: "/ko/docs/titan/di/contextual-injection"
title: "컨텍스트 기반 주입"
description: "현재 사용자, 환경, 피처 플래그, 테넌트 등 런타임 컨텍스트에 따라 서로 다른 프로바이더를 리졸브합니다."
locale: "ko"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "32a1087d8b426eee"
---

# 컨텍스트 기반 주입 {#contextual-injection}

컨텍스트 기반 주입(Contextual injection)을 사용하면 현재 사용자, 활성 테넌트, 실행 환경, 피처 플래그 등 런타임 컨텍스트에 따라 하나의 토큰이 **서로 다른 프로바이더**로 리졸브되도록 할 수 있습니다. 동일한 의존성에 대해 요청별 또는 스코프별로 서로 다른 구현체를 선택하는 방식입니다.

이 하위 시스템 전체는 [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/nexus/context.ts)에 구현되어 있으며, 다음 네 가지 구성 요소로 이루어집니다.

- **`ContextProvider`** — 컨텍스트 값을 담는 키/값 저장소(`get`/`set`/`has`/…)로, 부모 체인을 통한 상속을 지원합니다.
- **`ContextManager`** — 활성 `ContextProvider`(`AsyncLocalStorage`를 통해 비동기 흐름별로 격리됨)와 리졸브 전략 레지스트리를 소유합니다.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }` 형태를 가지며, 후보 프로바이더 배열과 `ResolutionContext`가 주어졌을 때 하나를 선택합니다.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }` 형태를 가지며, 리졸브 컨텍스트로부터 값을 계산해 내는 프로바이더입니다.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## 필요한 경우 {#when-you-need-it}

다음 세 가지 시나리오는 모두 "이 의존성은 누가 요청하느냐에 따라 달라진다"는 공통된 문제로 귀결됩니다.

1. **멀티테넌시(Multi-tenancy).** 테넌트 A는 테넌트 B와 다른 스토리지 백엔드를 사용합니다.
2. **피처 플래그(Feature flags).** 신규 사용자에게는 새 결제 프로세서를, 기존 사용자에게는 레거시 프로세서를 제공합니다.
3. **역할별 동작(Per-role behaviour).** 관리자에게는 감사 로그가 포함된 쿼리를, 일반 사용자에게는 일반 쿼리를 제공합니다.

컨텍스트 기반 주입이 없다면 모든 컨슈머마다 `if (tenant === 'X') { useA() } else { useB() }`와 같은 분기문을 작성해야 합니다. 컨텍스트 기반 주입은 이러한 결정 책임을 컨테이너 내부로 옮겨 줍니다.

## 리졸브 과정에서 컨텍스트가 전달되는 방식 {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

이 흐름에 대해 먼저 짚고 넘어가야 할 두 가지 사실이 있습니다.

1. **컨텍스트 값은 `ContextManager`가 아니라 `ContextProvider`에 저장됩니다.** `ContextManager.getCurrentContext()`는 활성 `ContextProvider`를 반환하며, `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`는 모두 *그 객체*(`nexus/context.ts`의 `ContextProvider` 인터페이스)의 메서드입니다.
2. **전략 선택은 명시적인 호출을 통해 이루어집니다.** 단순한 `container.resolve(token)` 호출만으로는 전략이 "자동으로" 실행되지 않습니다. 하나의 토큰에 대해 여러 후보 프로바이더를 보유한 코드가 `ContextManager.selectProvider(token, providers, resolutionContext)`를 호출하면, 등록된 전략들을 순회하며 하나의 프로바이더를 반환합니다(`ContextManager.selectProvider`). 이때 전략이 읽는 `ResolutionContext.metadata`는 `createResolutionContext`가 현재 `ContextProvider`의 `toObject()`를 호출해 일반 객체로 평탄화(flatten)하여 생성합니다(`createResolutionContext`).

네 가지 핵심 구성 요소는 다음과 같습니다.

- **`ContextProvider`** — 비동기 흐름별 키/값 저장소입니다.
- **`ContextKey<T>`** — 하나의 컨텍스트 항목에 대한 타입이 지정된 키입니다.
- **`ResolutionStrategy`** — `(후보 프로바이더 목록, 컨텍스트) → 하나의 프로바이더`로 매핑합니다.
- **`ContextAwareProvider`** — 리졸브 컨텍스트로부터 값을 계산하는 프로바이더입니다.

## 내장 전략 {#built-in-strategies}

| 전략 | 읽는 컨텍스트 정보 |
| ----------------------- | ---------------------------------- |
| `TenantStrategy` | 컨텍스트의 테넌트 ID |
| `RoleBasedStrategy` | 현재 사용자의 역할 |
| `EnvironmentStrategy` | NODE_ENV / 설정 기반 환경 |
| `FeatureFlagStrategy` | 플래그 쿼리 |

이 전략들은 `ContextManager`와 조합되어 리졸브 과정을 제어합니다.

## 컨텍스트 키 정의하기 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys`는 프레임워크가 사용하는 사전 정의된 키들의 레지스트리입니다(표준 키 목록은 소스를 참고하세요).

## 요청별로 컨텍스트 설정하기 {#setting-context-per-request}

`ContextManager`는 전략 레지스트리와 활성 컨텍스트를 소유합니다. 키/값 접근자(`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`)는 `getCurrentContext()`가 반환하는 **`ContextProvider`** 에 정의되어 있으므로, 요청 미들웨어는 매니저를 통해 컨텍스트 값을 설정합니다.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

동시 요청들이 서로의 값을 침범하지 않도록 하나의 비동기 흐름에 컨텍스트를 바인딩하려면 요청 핸들러를 `runWithContext`로 감싸야 합니다. 활성 `ContextProvider`는 `AsyncLocalStorage` 프레임에 저장되므로 콜백 내부의 모든 `getCurrentContext()` 호출(`await` 경계를 넘나드는 호출 포함)이 동일한 프로바이더를 참조합니다(`ContextManager.runWithContext`).

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container`는 자체 `ContextManager`와 루트 `ContextProvider`를 보유합니다. `container.getContext()`는 해당 프로바이더를 반환하고, `container.withContext(fn)`는 컨테이너의 컨텍스트 프레임 내부에서 `fn`을 실행합니다(`Container.getContext` / `Container.withContext`). 이는 HTTP 계층 외부에서 컨텍스트를 연결할 때 유용합니다.

## 엔드투엔드: 컨텍스트 기반 프로바이더 선택 {#end-to-end-context-driven-provider-selection}

다음은 `test/nexus/context/context.spec.ts`의 통합 테스트를 본뜬 전체 동작 흐름입니다. 요청 스코프 컨텍스트를 채우고, 그 내부에서 핸들러를 실행하며, `ResolutionContext`를 생성한 뒤, 전략이 후보 배열에서 알맞은 프로바이더를 선택하도록 합니다.

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

`ContextManager.selectProvider`의 동작을 단계별로 살펴보면 다음과 같습니다.

- 후보가 0개 또는 1개일 때는 `selectProvider`가 즉시 단락(short-circuit) 반환합니다.
- 그 외의 경우에는 **등록된 순서대로**(기본적으로 `environment`, `feature-flag`, `tenant`, `role-based` 순) 전략을 순회하며 각 전략의 `applies(token, ctx)`를 호출합니다.
- `applies`가 `true`를 반환한 첫 번째 전략이 `select(providers, ctx)`를 실행하며, 이 호출이 truthy한 프로바이더를 반환하면 해당 프로바이더가 선택됩니다. 여기서는 메타데이터에 `environment`가 있으므로 `EnvironmentStrategy.applies`가 `true`가 되고, `select`가 `provider.environment === 'production'`에 해당하는 프로바이더를 매칭합니다.
- 적용 가능한 전략이 없거나 선택된 프로바이더가 없으면 `providers[0]`으로 폴백합니다.

`environment`가 가장 먼저 등록되어 있으므로 둘 다 매칭될 수 있는 상황에서는 `tenant`보다 우선순위를 가집니다. 즉, 등록 순서가 동점자 처리(tie-break) 기준이 됩니다.

## 컨텍스트 인식 프로바이더 구현하기 {#building-a-context-aware-provider}

`createContextAwareProvider`는 `ContextAwareProvider` 인터페이스(`{ provide(context), canProvide?(context) }`)에 대한 항등(identity) 헬퍼입니다(`nexus/context.ts`의 `createContextAwareProvider`). 인자를 변경하지 않고 그대로 반환하며, 올바른 타입 형태를 제공하는 역할만 수행합니다. `provide` 콜백은 활성 `ResolutionContext`를 전달받아 값(또는 값의 Promise)을 반환하며, 선택 사항인 `canProvide`를 사용하면 프로바이더가 특정 컨텍스트를 처리하지 않도록 제외할 수 있습니다.

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

모든 분기 로직은 `provide` 내부에 위치합니다. 필요한 값은 `context.metadata`에서 읽을 수 있는데, 이는 `createResolutionContext`가 현재 `ContextProvider`에서 `toObject()`를 통해 채운 것입니다. 따라서 `ContextKeys.Tenant`(이름 `'tenant'`)로 설정한 키는 `context.metadata['tenant']`로 읽을 수 있습니다.

이는 `ResolutionStrategy`와는 **별개의** 메커니즘입니다. 컨텍스트 인식 프로바이더는 컨텍스트로부터 *하나의* 값을 계산해 내고, 전략은 미리 준비된 *여러* 프로바이더 중 하나를 선택합니다. 인라인으로 값을 계산하는 비용이 작을 때는 컨텍스트 인식 프로바이더를 사용하고, 선택할 수 있는 구체적인 구현체가 여러 개 있을 때는 전략(+ `selectProvider`)을 사용하세요.

## 스코프와의 조합 {#composition-with-scopes}

컨텍스트 기반 프로바이더는 보통 `Request` 스코프에 둡니다. 요청마다 컨텍스트가 달라지므로 리졸브 결과도 요청마다 달라져야 하기 때문입니다. `Singleton` 스코프의 컨텍스트 기반 프로바이더는 최초 한 번만 리졸브되고 결과가 캐시되어 본래 목적을 잃게 됩니다.

| 스코프 | 컨텍스트 기반 주입 시 동작 |
| ------------- | ------------------------------------------------------------- |
| `Singleton` | 최초 리졸브 시 전략이 한 번 실행되며 결과가 영구적으로 캐시됨 |
| `Request` | 요청당 전략이 한 번 실행되며 해당 요청 동안 결과가 캐시됨 |
| `Transient` | 매 리졸브마다 전략이 실행됨 |

대부분의 경우 `Request`가 올바른 선택입니다. (이는 해당 스코프에 등록된 팩토리 내부에 `selectProvider`/`provide`를 연결했다는 전제하에 동작합니다. 스코프는 그 팩토리가 얼마나 자주 재실행되는지를 결정하며, 전략이나 컨텍스트 인식 `provide`는 바로 그 팩토리 안에서 호출됩니다.)

## `@InjectContext` 데코레이터 {#injectcontext-decorator}

`@InjectContext(key)`는 생성자(또는 메서드) 매개변수에 표시하여 `ContextKey`로 식별되는 단일 컨텍스트 **값**을 주입받도록 하는 **매개변수** 데코레이터입니다. 이 데코레이터는 `ContextManager` 자체를 주입하지는 않습니다.

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

내부적으로 이 데코레이터는 메타데이터만 기록합니다. `Reflect.defineMetadata('context:inject', …)`를 통해 매개변수 인덱스를 키로 하는 `context:inject` 맵에 키를 저장합니다(`InjectContext` 데코레이터). 이를 통합하는 런타임이 해당 메타데이터를 읽어 표시된 매개변수에 `getCurrentContext().get(key)` 값을 공급합니다. (일반 `container.resolve()`는 자체적으로 `context:inject`를 해석하지 않으며, 인스턴스를 생성하는 서비스 계층에서 이를 소비합니다.)

이 기능은 꼭 필요할 때만 제한적으로 사용하세요. 비즈니스 코드 내부로 컨텍스트를 끌어들이면 컨텍스트 기반 주입이 그어 놓으려는 경계가 흐려집니다. 이상적으로는 서비스가 올바른 *구현체*를 주입받을 뿐 컨텍스트 자체를 직접 검사하지 않아야 합니다.

## 커스텀 전략 {#custom-strategies}

`ResolutionStrategy`(`{ name, applies(token, ctx), select(providers, ctx) }`)를 구현하고 `contextManager.registerStrategy(...)`로 등록합니다.

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select`는 후보 프로바이더 **배열**과 `ResolutionContext`를 전달받아 선택된 프로바이더를 반환합니다. `applies`는 주어진 토큰/컨텍스트에 대해 전략을 실행할지 여부를 제어합니다.

`registerStrategy`는 `name`을 키로 전략을 관리하므로, 내장 전략과 같은 이름으로 전략을 등록하면 기존 전략을 대체합니다. 기본 전략들과 함께 추가하려면 새로운 이름을 사용하고, 내장 전략을 제거하려면 `unregisterStrategy('environment')`를 호출하세요. 새로 등록된 전략은 뒤에 추가되므로 네 가지 기본 전략 *이후*에 평가됩니다. `applies`가 참이고 프로바이더를 반환하는 첫 번째 전략이 선택되므로 순서가 중요합니다(전략 등록 및 `selectProvider`).

## 안티패턴 {#anti-patterns}

- **정적 결정에 컨텍스트 기반 주입 사용.** "어떤 스토리지를 쓸지"가 부팅 시점에 이미 결정된다면 일반 프로바이더(또는 등록 시점의 `EnvironmentStrategy`)를 사용하세요. 컨텍스트 기반 주입은 런타임 비용이 따릅니다.
- **서비스 내부에서 컨텍스트를 수동으로 읽기.** 컨텍스트 기반 주입의 핵심은 결정 로직을 비즈니스 로직이 아니라 전략이나 컨텍스트 인식 프로바이더로 밀어 넣는 것입니다.
- **컨텍스트 설정 누락.** 컨텍스트에 전혀 설정되지 않은 `tenant`를 읽으려는 전략은 매칭할 값이 없으므로 `selectProvider`가 `providers[0]`으로 폴백하게 됩니다. 선택이 일어나기 전에 컨텍스트를 설정하는 미들웨어가 (`runWithContext` 내부에서) 실행되도록 보장하세요.
- **부수 효과를 가진 전략.** 전략은 리졸브 도중에 조회되므로 컨텍스트에 대한 순수 함수로 작성해야 합니다.
