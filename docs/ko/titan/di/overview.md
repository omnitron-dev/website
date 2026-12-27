---
sidebar_position: 1
id: "ko/titan/di/overview"
slug: "/ko/docs/titan/di/overview"
title: "의존성 주입"
description: "Nexus — Titan이 관리하는 모든 객체를 소유하는 IoC 컨테이너입니다."
locale: "ko"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# 의존성 주입 {#dependency-injection}

DI 컨테이너는 Titan 애플리케이션 내 모든 객체에 대한 단일 진실 공급원(Single Source of Truth)입니다. 이름은 **Nexus**이며 `@omnitron-dev/titan/nexus` 서브패스에서 제공됩니다.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

이 페이지는 시작 안내서입니다. 세부 동작 원리는 각 레퍼런스 페이지에서 다룹니다.

## DI 컨테이너의 역할 {#what-a-di-container-does}

세 가지 핵심 역할을 수행합니다.

1. **등록(Registration)** — 컨테이너에 "이 토큰은 이 프로바이더에 매핑된다"고 알립니다.
2. **해석(Resolution)** — 컨테이너에 토큰을 요청하면, 프로바이더가 정의한 대로 인스턴스를 생성하거나 캐시된 인스턴스를 반환합니다.
3. **수명 주기(Lifetime)** — 생성된 인스턴스를 언제 재사용하고, 스코프를 지정하며, 폐기할지 컨테이너가 결정합니다.

Titan 앱에서는 `container.resolve`를 직접 호출할 일이 거의 없습니다. 생성자 의존성을 가진 클래스를 선언하면, 컨테이너가 생성자 시그니처를 순회하며 각 의존성을 해석하고 주입합니다.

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

> 실험적 기능인 Service Mesh, Distributed Tracing, DevTools 디버거 모듈은 제거되었습니다(`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING`, `DEVTOOLS`는 모두 `false`입니다). 의존성 그래프 내보내기 및 수명 주기 옵저버는 안정적인 진단 기능으로 유지됩니다 — 자세한 내용은 [DevTools](./devtools.md)를 참고하십시오.

- **멀티 토큰** — 하나의 토큰이 여러 프로바이더를 보유할 수 있습니다(`createMultiToken<T[]>('Validators')`).
- **컨텍스트 기반 주입** — `ContextManager`와 전략(`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`)을 사용하여 요청, 테넌트 또는 피처 플래그별로 서로 다른 프로바이더를 해석합니다.
- **DI 미들웨어** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware`가 해석 과정 자체를 감쌉니다.
- **크로스 플랫폼** — Node, Bun, Deno, 브라우저를 지원합니다. `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`를 통해 런타임을 감지합니다.
- **수명 주기 훅** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver` 및 기본 내장 옵저버(`AuditObserver`, `MemoryObserver`, `PerformanceObserver`)를 제공합니다.

새로운 멘탈 모델을 익힐 필요는 없습니다. Nexus는 "이미 익숙한 방식 그대로의 DI"이며, 심화 페이지에서는 기본 개념을 넘어서는 기능들을 다룹니다.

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

Titan 앱에서는 `container.register` 호출을 직접 작성하지 않습니다. `@Module`, `@Service`, `@Injectable`이 내부적으로 동일한 등록 작업으로 변환됩니다.

## 컨테이너의 보장 사항 {#what-the-container-guarantees}

| 보장 사항                                     | 설명                                                           |
| --------------------------------------------- | -------------------------------------------------------------- |
| **위상 순서 해석(Topological resolution)**    | 의존 대상 객체보다 먼저 의존성을 생성합니다                    |
| **순환 참조 감지**                            | 해석 시점에 `CircularDependencyError`를 발생시킵니다           |
| **스코프 정확성**                             | `Singleton`은 매번 동일한 인스턴스를 반환합니다                |
| **리소스 폐기(Disposal)**                     | `container.dispose()`가 수명 주기 정리(teardown) 작업을 실행합니다 |
| **타입 안전성**                               | 토큰은 타입이 지정되며, `resolve(LOGGER)`는 `ILogger`를 반환합니다 |
| **비동기 해석**                               | 비동기 프로바이더를 위해 `resolveAsync<T>(token)`을 제공합니다 |

## 제공되는 오류 타입 {#error-types-exposed}

Nexus 오류 계층 구조(`NexusError` → 특수 하위 클래스)는 다음과 같습니다.

| 오류 클래스                       | 발생 시점                                         |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | 잘못된 프로바이더 등록                            |
| `ResolutionError`                 | 일반적인 해석 실패                                |
| `DependencyNotFoundError`         | 토큰에 해당하는 프로바이더가 등록되지 않음        |
| `CircularDependencyError`         | 생성자 순환 의존성 감지                           |
| `ScopeMismatchError`              | 더 넓은 스코프에서 더 좁은 스코프를 캡처함        |
| `NotInjectableError`              | 클래스에 `@Injectable` 데코레이터가 누락됨        |
| `DuplicateRegistrationError`      | 동일한 단일 토큰에 두 개의 프로바이더가 등록됨    |
| `InvalidProviderError`            | 프로바이더 정의 형식이 잘못됨                     |
| `InitializationError`             | 프로바이더 생성 중 예외 발생                      |
| `AsyncResolutionError`            | 비동기 프로바이더에 동기 `resolve()` 호출         |
| `ContainerDisposedError`          | 컨테이너 폐기 후 해석 시도                        |
| `DisposalError`                   | 정리(teardown) 과정 중 오류 발생                  |
| `NexusAggregateError`             | 여러 오류가 일괄 발생(예: 병렬 폐기 시)           |
| `ModuleError`                     | 모듈 수준 구성 오류                               |

## 심화 문서 읽기 {#read-the-deep-pages}

| 주제                                          | 읽어야 할 시점                                            |
| --------------------------------------------- | --------------------------------------------------------- |
| [프로바이더](./providers.md)                  | 프로바이더 종류와 각 프로바이더를 사용해야 하는 경우      |
| [스코프](./scopes.md)                         | Transient / Singleton / Scoped / Request                  |
| [토큰](./tokens.md)                           | 클래스, 심볼, 멀티, 지연(lazy), 비동기, 선택적 토큰       |
| [멀티 주입](./multi-injection.md)             | 플러그인 패턴, 미들웨어 체인                              |
| [컨텍스트 기반 주입](./contextual-injection.md) | 요청별 / 테넌트별 / 환경별 주입                           |
| [미들웨어](./middleware.md)                   | 해석 과정 자체를 감싸기                                   |
| [순환 의존성](./circular-dependencies.md)     | 순환 참조 진단 및 해결                                    |
| [DevTools](./devtools.md)                     | 런타임에서 컨테이너 검사하기                              |
