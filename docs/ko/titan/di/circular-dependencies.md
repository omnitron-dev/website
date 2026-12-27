---
sidebar_position: 8
id: "ko/titan/di/circular-dependencies"
slug: "/ko/docs/titan/di/circular-dependencies"
title: "순환 의존성"
description: "DI 그래프에서 순환 의존성을 탐지하고, 진단하며, 해결하는 방법을 알아봅니다."
locale: "ko"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# 순환 의존성 {#circular-dependencies}

순환 의존성(circular dependency)은 생성자 그래프에 순환이 발생한 상태를 말합니다. 예를 들어 A의 생성자가 B를 필요로 하고, B의 생성자가 A를 필요로 하는 경우입니다. 컨테이너는 어느 한쪽이 이미 생성되지 않은 상태에서는 다른 한쪽을 생성할 수 없습니다. Nexus는 이러한 상황을 탐지하고 `CircularDependencyError`를 발생시킵니다.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 표시되는 오류 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Nexus의 실행 가능한 오류 포매터(actionable-error formatter)가 생성한 이 메시지는 순환에 포함된 모든 노드를 순서대로 나열하고, 공통 서비스 추출, 지연 주입(lazy injection) 사용, 프로퍼티 주입(property injection)으로 전환 또는 `forwardRef()` 사용과 같은 해결 방법을 제시합니다.

## 순환 의존성이 문제가 되는 이유 {#why-cycles-are-bad}

단순히 "컨테이너가 제 역할을 수행할 수 없다"는 이유 외에도 다음과 같은 문제가 발생합니다.

- **생성 순서가 정의되지 않습니다.** 만약 A와 B를 어떤 순서로든 생성할 수 있다 하더라도, 그 생성 순서가 런타임 동작 방식에 영향을 미치게 됩니다. 어떤 순서에서는 테스트가 통과하고 다른 순서에서는 실패할 수 있습니다.
- **리팩터링이 취약해집니다.** 메서드 하나를 A에서 B로 옮겼을 뿐인데 갑자기 순환이 형성될 수 있습니다. 빌드가 깨졌는데도 아무도 그 이유를 파악하지 못하게 됩니다.
- **아키텍처상 좋지 않은 신호(smell)입니다.** 상호 의존하는 두 모듈에는 대개 양쪽 모두가 알아야 하는 공통 개념이 존재합니다. 이 개념을 분리해 추출하는 것이 거의 항상 올바른 해결책입니다.

## 순환을 해결하는 세 가지 방법 {#three-ways-to-break-a-cycle}

### 1. 공통 개념 추출하기 {#1-extract-the-shared-concept}

대부분의 순환 뒤에는 독립된 모듈로 분리되어야 할 세 번째 개념이 숨어 있습니다.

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

이 방법이 가장 깔끔한 해결책입니다. 분리되는 세 번째 개념은 보통 해당 도메인의 "디렉터리(directory)", "레지스트리(registry)", "컨텍스트(context)" 또는 "코어(core)" 역할을 합니다.

### 2. 의존성 역전시키기 {#2-invert-the-dependency}

런타임에 A와 B가 실제로 서로를 필요로 한다면, 생성자 의존성이 한쪽 방향으로만 흐르도록 구조를 재구성하세요.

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

### 3. `forwardRef`를 사용한 지연 해결 {#3-lazy-resolution-with-forwardref}

`forwardRef`는 처음 사용될 때까지 참조 해결을 지연시켜 생성 시점의 순환을 끊습니다.

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

컨테이너는 `UsersService`가 생성될 때가 아니라 해당 필드에 처음 *접근할 때* `AuthService`를 해결합니다. 하지만 연결 구조가 숨겨져 추후 코드를 읽는 사람이 그래프를 추적하기 어려워지므로 꼭 필요한 경우에만 신중하게 사용하세요.

지연 토큰(`createLazyToken`)도 다른 API 형태로 동일한 목적을 수행합니다.

## 모듈 간 순환과 프로바이더 간 순환 {#cycles-between-modules-vs-cycles-between-providers}

| 오류 | 위치 | 탐지 시점 |
| --- | --- | --- |
| 모듈 임포트 순환 | `@Module({ imports: [...] })` | 모듈 탐색 (부트 타임) |
| 프로바이더 생성자 순환 | 생성자 시그니처 | 컨테이너 그래프 분석 |

두 경우 모두 부팅 시점에 오류를 발생시키고 순환 경로를 명시하며, 앞에서 다룬 세 가지 해결 방법을 동일하게 적용할 수 있습니다.

## 설계 단계에서 순환 방지하기 {#avoiding-cycles-in-design}

### 모듈 계층화하기 {#layer-your-modules}

모듈을 코어(도메인 의존성 없음), 도메인(코어에 의존), 기능(도메인에 의존) 계층으로 구분하세요. 순환이 발생했다는 것은 계층 규칙을 위반했음을 의미합니다.

| 계층 | 예시 모듈 | 의존성 방향 |
| --- | --- | --- |
| 기능(Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | 도메인 및 코어 |
| 도메인(Domain) | `AuthModule` | 코어 |
| 코어(Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 공유 인프라 |

상위 계층은 하위 계층을 임포트할 수 있지만, 그 반대는 절대 허용되지 않습니다.

### 도메인 타입을 별도 모듈로 분리하기 {#domain-types-in-their-own-module}

`UsersModule`과 `OrdersModule` 모두에 `User` 타입이 필요하다면, 해당 타입을 `UsersTypesModule`(또는 프로바이더 없이 타입만 내보내는 공유 `domain/users.types` 파일)에 배치하세요. 그러면 두 모듈 모두 구현에 의존하지 않고 타입을 임포트할 수 있습니다.

## 대규모 그래프에서 순환 진단하기 {#diagnosing-a-cycle-in-a-large-graph}

순환 경로가 길다면 [DevTools](./devtools.md)를 사용하여 전체 컨테이너 그래프를 렌더링하고 순환 위치를 시각적으로 찾아보세요.
