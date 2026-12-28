---
sidebar_position: 8
id: "ko/titan/di/circular-dependencies"
slug: "/ko/docs/titan/di/circular-dependencies"
title: "순환 종속성"
description: "DI 그래프에서 순환을 감지, 진단하고 해소하는 방법을 알아봅니다."
locale: "ko"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# 순환 종속성 {#circular-dependencies}

순환 종속성(Circular Dependency)은 생성자 그래프에 순환이 발생한 상태입니다. 즉, A의 생성자가 B를 필요로 하고 B의 생성자가 A를 필요로 하는 경우입니다. 컨테이너는 다른 쪽이 먼저 생성되지 않은 상태에서 어느 쪽도 생성할 수 없습니다. Nexus는 이러한 순환을 감지하고 `CircularDependencyError`를 발생시킵니다.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 오류 출력 형태 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Nexus의 실행 가능한 오류(actionable-error) 포매터가 생성하는 이 메시지에는 순환에 포함된 모든 노드가 순서대로 표시되며, 공유 서비스 추출, 지연 주입(lazy injection) 사용, 프로퍼티 주입으로 전환, 또는 `forwardRef()` 사용과 같은 해결 방법도 함께 안내됩니다.

## 순환 종속성이 문제를 일으키는 이유 {#why-cycles-are-bad}

"컨테이너가 객체를 생성할 수 없다"는 점 외에도 다음과 같은 문제가 있습니다.

- **생성 순서가 정의되지 않습니다.** A와 B를 어떤 순서로든 생성할 수 있다고 가정하더라도, 그 생성 순서가 런타임 동작에 영향을 미치게 됩니다. 결과적으로 한 순서에서는 테스트가 통과하고 다른 순서에서는 실패할 수 있습니다.
- **리팩토링에 취약합니다.** 메서드 하나를 A에서 B로 옮겼을 뿐인데 갑자기 순환 고리가 완성될 수 있습니다. 빌드가 깨지지만 아무도 원인을 쉽게 파악하지 못하게 됩니다.
- **아키텍처 설계의 문제 신호입니다.** 두 모듈이 서로를 의존한다면, 대개 양쪽 모두가 알아야 하는 공통 개념이 존재한다는 뜻입니다. 이 공통 개념을 분리해 내는 것이 거의 항상 올바른 해결책입니다.

## 순환 종속성을 해소하는 세 가지 방법 {#three-ways-to-break-a-cycle}

### 1. 공통 개념 추출 {#1-extract-the-shared-concept}

대부분의 순환 종속성 뒤에는 별도의 모듈로 분리되어야 할 제3의 개념이 숨어 있습니다.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

이는 가장 깔끔한 해결 방법입니다. 분리되는 제3의 개념은 주로 도메인의 "디렉터리(directory)", "레지스트리(registry)", "컨텍스트(context)", 또는 "코어(core)"에 해당합니다.

### 2. 종속성 역전 {#2-invert-the-dependency}

런타임에 A와 B가 실제로 서로를 필요로 한다면, 생성자 종속성이 한 방향으로만 흐르도록 구조를 재편합니다.

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. `@Lazy` 또는 `resolveLazy`를 사용한 지연 해결 {#3-lazy-resolution-with-forwardref}

`@omnitron-dev/titan/decorators`의 `@Lazy(() => Token)` **프로퍼티 데코레이터**(또는 `container.resolveLazy(token)`)를 사용하면 프로퍼티에 처음 접근할 때까지 프로바이더 해결(resolution)을 지연시킬 수 있습니다.

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()`는 모듈 `imports` 전용입니다.** Nexus에서
> `forwardRef(() => OtherModule)`는 화살표 함수 자체를 반환하며,
> `@Module({ imports: [...] })` 내부의 모듈 로더에 의해서만 언래핑됩니다.
> `forwardRef(() => AuthService)`를 `@Inject(...)`에 전달하면 해당 화살표 함수가
> 리터럴 DI 토큰으로 등록되어 런타임에 `DependencyNotFoundError`가 발생하며 실패합니다.
> 프로바이더 간 순환에는 대신 프로퍼티에 `@Lazy(() => AuthService)`를 사용하거나
> (`createLazyToken`과 함께) `container.resolveLazy(token)`를 사용하세요.

지연 해결은 꼭 필요한 경우에만 신중하게 사용해야 합니다. 공유 서비스를 추출하는 방식에 비해 연결 구조가 가려지고 종속성 그래프를 추적하기 어려워지기 때문입니다.

## 모듈 간 순환 vs 프로바이더 간 순환 {#cycles-between-modules-vs-cycles-between-providers}

| 오류 유형 | 발생 위치 | 감지 시점 |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| 모듈 임포트 순환 | `@Module({ imports: [...] })` | 모듈 탐색 단계(부팅 시점) |
| 프로바이더 생성자 순환 | 생성자 시그니처 | 컨테이너 그래프 분석 단계 |

두 경우 모두 부팅 시점에 오류를 발생시키며, 순환 경로를 명시하고, 앞서 살펴본 세 가지 해결 방법을 동일하게 적용할 수 있습니다.

## 설계 단계에서 순환 방지하기 {#avoiding-cycles-in-design}

### 모듈 계층화 {#layer-your-modules}

모듈을 core(도메인 종속성 없음), domain(core에 의존), feature(domain에 의존) 계층으로 분류하세요. 순환 종속성이 발생했다는 것은 계층 규칙이 위반되었음을 의미합니다.

| 계층 | 모듈 예시 | 종속 방향 |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain 및 Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 공유 인프라 |

상위 계층이 하위 계층을 임포트할 수는 있지만, 그 반대 방향의 임포트는 절대 허용되지 않습니다.

### 도메인 타입을 별도 모듈로 분리하기 {#domain-types-in-their-own-module}

`UsersModule`과 `OrdersModule` 모두 `User` 타입이 필요하다면, 해당 타입을 `UsersTypesModule`(또는 프로바이더 없이 타입만 내보내는 공유 `domain/users.types` 파일)에 두세요. 그러면 두 모듈이 서로의 구현에 의존하지 않고도 타입을 임포트할 수 있습니다.

## 대규모 그래프에서 순환 진단하기 {#diagnosing-a-cycle-in-a-large-graph}

순환 경로가 길어 파악하기 어렵다면 [DevTools](./devtools.md)를 사용해 전체 컨테이너 그래프를 렌더링하고 순환 지점을 시각적으로 확인하세요.
