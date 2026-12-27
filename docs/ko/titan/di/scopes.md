---
sidebar_position: 3
id: "ko/titan/di/scopes"
slug: "/ko/docs/titan/di/scopes"
title: "스코프"
description: "Transient, Singleton, Scoped, Request — Nexus가 인스턴스 재사용 시점을 결정하는 방식을 알아봅니다."
locale: "ko"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# 스코프 {#scopes}

스코프는 "새 인스턴스를 언제 생성할 것인가?"라는 질문에 대한 컨테이너의 기준입니다. Nexus에는 네 가지 스코프가 있습니다.

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| 스코프 | 새 인스턴스 생성 기준 | 주요 용도 |
| ------ | --------------------- | --------- |
| `Singleton` | 컨테이너 단위 (애플리케이션 전체에서 1개) | 상태를 갖지 않는 서비스, 인프라(로거, DB 풀) |
| `Transient` | `resolve()` 호출마다 (매번 새로 생성) | 가벼운 값 객체, 빌더 |
| `Scoped` | 자식 컨테이너 스코프 단위 | 기능별 상태, 요청을 인식하는 팩토리 |
| `Request` | 요청 스코프 단위 | 요청별 데이터 — 현재 사용자, 요청 ID |

기본값은 `Singleton`입니다.

## Singleton 스코프 {#singleton}

컨테이너의 전체 수명 동안 단 하나의 인스턴스만 유지합니다. 컨테이너는 첫 번째 `resolve()` 호출 결과를 캐시하고, 이후 모든 호출에서 동일한 인스턴스를 반환합니다.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**적합한 경우**: 상태를 갖지 않는(stateless) 서비스, 공유 인프라(풀, 클라이언트, 레지스트리)를 보유한 서비스, 생성 비용이 큰 서비스.

**피해야 할 경우**: 요청별 상태(현재 사용자, 트랜잭션 핸들 등)를 보유하는 서비스. 이런 경우에는 대신 `Request` 스코프를 사용하세요.

## Transient 스코프 {#transient}

컨테이너가 토큰을 해석(resolve)할 때마다 매번 새 인스턴스를 생성합니다.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**적합한 경우**: 인스턴스 생성 비용이 저렴한 가벼운 값 객체(빌더, 포매터, 단기 계산기 등).

**피해야 할 경우**: 리소스(파일 핸들, 소켓, 대용량 캐시)를 할당하는 서비스. 명시적으로 해제(dispose)하지 않으면 각 인스턴스가 리소스 누수를 일으킵니다.

## Scoped 스코프 {#scoped}

자식 컨테이너 스코프당 하나의 인스턴스를 생성합니다. 특정 기능이나 요청 핸들러의 상태를 격리할 때 사용합니다.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

일상적인 Titan 코드에서는 `Scoped`가 모듈 수준 캡슐화와 역할이 겹치는 경우가 많습니다. 일반적으로 해당 스코프를 소유한 모듈에 프로바이더를 선언하고 외부로 내보내지(export) 않는 것만으로도 동일한 격리 효과를 얻을 수 있습니다.

## Request 스코프 {#request}

요청 스코프당 하나의 인스턴스를 생성합니다. 컨테이너는 요청마다(일반적으로 Netron 호출마다) 자식 스코프를 생성하며, `Request` 스코프에 속한 프로바이더는 해당 스코프가 유지되는 동안만 존재합니다.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**적합한 경우**:
- 현재 사용자 정보 유지(인증 미들웨어에서 설정하고 비즈니스 로직에서 읽는 경우)
- 단일 요청 내의 여러 핸들러 간에 트레이스 컨텍스트 전달
- DB 모듈의 요청별 트랜잭션 핸들

**피해야 할 경우**: 공유 인프라. 데이터베이스 풀을 `Request` 스코프로 지정하면 요청마다 새 연결을 생성하게 되며, 이는 풀을 사용하는 본래 목적에 정면으로 어긋납니다.

## 스코프 혼합 — "좁은 스코프에서 넓은 스코프로" 규칙 {#mixing-scopes--the-narrower-into-wider-rule}

더 넓은 스코프의 프로바이더는 더 좁은 스코프의 프로바이더에 의존해서는 **안 됩니다**. 이를 위반하면 `ScopeMismatchError`가 발생합니다:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

이유: 싱글톤은 애플리케이션 전체 수명 동안 살아 있습니다. 싱글톤이 요청 스코프 객체를 참조해 붙잡아 두면, 해당 객체가 자신의 스코프를 벗어나 계속 살아남게 됩니다. 그 결과 이후의 요청들이 이전 요청의 오래된(stale) 데이터를 보게 됩니다.

해결 방법: 필요할 때마다 더 좁은 스코프를 해석하는 *팩토리*를 주입하거나 `Lazy`를 사용하세요([토큰](./tokens.md) 참고).

## 스코프별 수명 주기 {#lifetime-by-scope}

| 스코프 | 생성 시점 | 해제 시점 |
| ------ | --------- | --------- |
| `Singleton` | 첫 번째 resolve 시 | `container.dispose()` 호출 시 |
| `Transient` | 매 resolve 시 | 자동 해제 안 됨(호출자 책임) |
| `Scoped` | 스코프 내 첫 번째 resolve 시 | 자식 스코프 해제 시 |
| `Request` | 요청 내 첫 번째 resolve 시 | 요청 종료 시 |

`Transient` 인스턴스는 컨테이너가 추적하지 않습니다. 따라서 리소스를 보유하고 있다면 호출자가 직접 해제해야 합니다.

## 안티패턴 {#anti-patterns}

- **요청별 상태에 `Singleton` 사용.** 흔히 저지르기 쉬운 실수입니다. 보통 상태를 감싸는 서비스에서 `Request` 스코프 컨텍스트를 주입받도록 변경하여 해결합니다.
- **리소스를 보유하는 서비스에 `Transient` 사용.** 인스턴스마다 리소스가 누수됩니다. `Singleton`이나 명시적인 풀링을 사용하세요.
- **상태를 갖지 않는 계산기에 `Request` 사용.** 아무런 이점 없이 요청마다 새 인스턴스를 생성하므로 자원이 낭비됩니다.
