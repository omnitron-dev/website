---
sidebar_position: 1
id: "ko/titan/di/overview"
slug: "/ko/docs/titan/di/overview"
title: "의존성 주입"
description: "Nexus — Titan이 관리하는 모든 객체를 소유하는 IoC 컨테이너입니다."
locale: "ko"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# 의존성 주입 {#dependency-injection}

DI 컨테이너는 Titan 애플리케이션의 모든 객체에 대한 단일 진실 공급원(Single Source of Truth)입니다. 컨테이너의 이름은 **Nexus**이며, `@omnitron-dev/titan/nexus` 서브패스에서 제공됩니다.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

이 페이지는 시작점입니다. 세부 동작 원리는 각 레퍼런스 페이지에서 다룹니다.

## DI 컨테이너의 역할 {#what-a-di-container-does}

DI 컨테이너는 다음 세 가지 역할을 수행합니다.

1. **등록(Registration)** — "이 토큰은 이 프로바이더에 매핑됩니다"라고 컨테이너에 알립니다.
2. **해결(Resolution)** — 컨테이너에 토큰을 요청하면, 프로바이더가 지정한 대상을 생성하거나 캐시된 인스턴스를 반환합니다.
3. **수명 주기(Lifetime)** — 생성된 인스턴스를 언제 재사용하고, 스코프로 제한하며, 폐기(dispose)할지 결정합니다.

Titan 앱에서는 `container.resolve`를 직접 호출하는 경우가 거의 없습니다.
생성자 의존성을 가진 클래스를 선언하면, 컨테이너가 생성자 시그니처를 순회하여 각 의존성을 해결한 뒤 자동으로 주입합니다.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## 기본 DI 컨테이너를 넘어선 Nexus의 기능 {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> 실험적 기능이었던 서비스 메시(Service Mesh), 분산 추적(Distributed Tracing), DevTools 디버거 모듈은 제거되었습니다(`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING`, `DEVTOOLS`는 모두 `false`입니다). 의존성 그래프 내보내기와 라이프사이클 옵저버는 안정화된 진단 기능으로 유지되며, 자세한 내용은 [DevTools](./devtools.md)를 참고하시기 바랍니다.

- **멀티 토큰(Multi-tokens)** — 단일 토큰에 여러 프로바이더를 등록할 수 있습니다(`createMultiToken<T>('Validators')`, `resolveAll` 또는 `@InjectAll`로 해결).
- **컨텍스트 기반 주입(Contextual injection)** — `ContextManager`와 전략(`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`)을 통해 요청, 테넌트, 피처 플래그별로 서로 다른 프로바이더를 해결합니다.
- **DI 미들웨어** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware`가 해결 과정 자체를 감쌉니다.
- **크로스 플랫폼** — Node, Bun, Deno, 브라우저를 모두 지원합니다. `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`를 통해 런타임을 감지할 수 있습니다.
- **라이프사이클 훅(Lifecycle hooks)** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver`와 함께 내장 옵저버(`AuditObserver`, `MemoryObserver`, `PerformanceObserver`)를 제공합니다.

새로운 멘탈 모델을 익힐 필요는 없습니다. Nexus는 "이미 익숙한 방식의 DI"를 제공하며, 심화 페이지에서는 기본 기능을 넘어서는 고급 기능들을 다룹니다.

## 전체 예제 {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

Titan 앱에서는 `container.register` 호출을 직접 작성하지 않습니다.
`@Module`, `@Service`, `@Injectable` 데코레이터가 내부적으로 동일한 등록 작업으로 변환됩니다.

## 컨테이너가 보장하는 항목 {#what-the-container-guarantees}

| 보장 항목 | 설명 |
| --------------------------------------------- | -------------------------------------------------------------- |
| **위상 정렬 기반 해결** | 의존하는 객체보다 의존성 대상이 먼저 생성됩니다 |
| **순환 참조 감지** | 해결 시점에 `CircularDependencyError`를 발생시킵니다 |
| **스코프 정확성** | `Singleton`은 매번 동일한 인스턴스를 반환합니다 |
| **폐기(Disposal)** | `container.dispose()`가 라이프사이클 정리(teardown)를 실행합니다 |
| **타입 안전성** | 토큰에 타입이 지정되어 `resolve(LOGGER)`는 `ILogger`를 반환합니다 |
| **비동기 해결** | 비동기 프로바이더를 위해 `resolveAsync<T>(token)`을 제공합니다 |

## 제공되는 오류 타입 {#error-types-exposed}

Nexus 오류 계층 구조(`NexusError` → 세분화된 하위 클래스):

| 오류 클래스 | 발생 시점 |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError` | 잘못된 프로바이더 등록 시 |
| `ResolutionError` | 일반적인 의존성 해결 실패 시 |
| `DependencyNotFoundError` | 토큰에 해당하는 프로바이더가 등록되지 않은 경우 |
| `CircularDependencyError` | 생성자 순환 의존성이 감지된 경우 |
| `ScopeMismatchError` | 더 넓은 스코프가 더 좁은 스코프를 캡처한 경우 |
| `NotInjectableError` | 클래스에 `@Injectable` 데코레이터가 누락된 경우 |
| `DuplicateRegistrationError` | 동일한 단일 토큰에 두 개의 프로바이더가 등록된 경우 |
| `InvalidProviderError` | 프로바이더 정의 형식이 올바르지 않은 경우 |
| `InitializationError` | 프로바이더 생성 과정에서 예외가 발생한 경우 |
| `AsyncResolutionError` | 비동기 프로바이더에 동기 `resolve()`를 호출한 경우 |
| `ContainerDisposedError` | 컨테이너가 폐기(dispose)된 후 해결을 시도한 경우 |
| `DisposalError` | 정리(teardown) 과정에서 오류가 발생한 경우 |
| `NexusAggregateError` | 여러 오류가 일괄 발생한 경우(예: 병렬 폐기 시) |
| `ModuleError` | 모듈 수준 설정 오류 시 |

## 심화 페이지 살펴보기 {#read-the-deep-pages}

| 주제 | 읽어야 할 시점 |
| --------------------------------------------- | --------------------------------------------------------- |
| [프로바이더](./providers.md) | 프로바이더 유형과 각 유형의 사용 시점 |
| [스코프](./scopes.md) | Transient / Singleton / Scoped / Request |
| [토큰](./tokens.md) | 클래스, 심볼, 멀티, 지연(lazy), 비동기, 선택적 토큰 |
| [다중 주입](./multi-injection.md) | 플러그인 패턴, 미들웨어 체인 |
| [컨텍스트 기반 주입](./contextual-injection.md) | 요청별 / 테넌트별 / 환경별 주입 |
| [미들웨어](./middleware.md) | 해결 과정 자체를 감싸는 방법 |
| [순환 의존성](./circular-dependencies.md) | 순환 참조 진단 및 해결 방법 |
| [DevTools](./devtools.md) | 런타임에서 컨테이너 검사하기 |
