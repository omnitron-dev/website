---
sidebar_position: 7
id: "ko/titan/di/middleware"
slug: "/ko/docs/titan/di/middleware"
title: "DI 미들웨어"
description: "컨테이너 해석 과정 자체를 감싸 재시도, 캐싱, 속도 제한, 서킷 브레이커, 로깅, 검증, 트랜잭션을 적용합니다."
locale: "ko"
canonicalId: "titan/di/middleware"
canonicalSha256: "264a7e3a70fa8598"
---

# DI 미들웨어 {#di-middleware}

DI 미들웨어는 **컨테이너 해석(resolution)** 자체를 감쌉니다. 메서드 호출 시점이 아니라 인스턴스 생성 시점에 실행됩니다. 프로바이더의 메서드가 호출되는 방식이 아니라 프로바이더가 생성되는 방식에 횡단 관심사(cross-cutting behaviour)를 추가할 때 사용합니다.

```typescript
import {
  type Middleware,
  type MiddlewareFunction,
  type MiddlewareNext,
  type MiddlewareResult,
  createMiddleware,
  composeMiddleware,
  MiddlewarePipeline,
  // Built-ins
  RetryMiddleware,
  LoggingMiddleware,
  CachingMiddleware,
  RateLimitMiddleware,
  ValidationMiddleware,
  TransactionMiddleware,
  CircuitBreakerMiddleware,
} from '@omnitron-dev/titan/nexus';
```

> **DI 미들웨어 ≠ Netron 미들웨어.** 이 페이지에서는 프로바이더의 해석 과정을 감싸는 방법을 다룹니다. 호출별 RPC 디스패치를 감싸는 방법은 [Netron 미들웨어](../netron/middleware.md)를 참고하세요.

## `Middleware` 인터페이스 {#the-middleware-interface}

```typescript
interface Middleware<T = unknown> {
  name:     string;
  execute:  (context: MiddlewareContext<T>, next: () => T | Promise<T>) => T | Promise<T>;
  priority?: number;
  condition?: (context: MiddlewareContext<T>) => boolean;
  onError?:   (error: Error, context: MiddlewareContext<T>) => void;
}
```

`context`는 다음 정보를 담고 있습니다.

- `token` — 현재 해석 중인 토큰입니다.
- `scope` — 현재 해석 스코프입니다.
- `parent` — 이 해석을 트리거한 상위 해석 정보입니다(깊이 및 순환 참조 추적용).

`next()`는 프로바이더를 해석합니다. 정확히 한 번만 호출하고 그 반환값을 돌려주어야 합니다.

## 내장 미들웨어 {#built-in-middleware}

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> M1[Logging]
  M1 --> M2[Retry]
  M2 --> M3[Caching]
  M3 --> M4[CircuitBreaker]
  M4 --> M5[Provider executes]
```

| 미들웨어 | 용도 |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware` | 생성 중 예외가 발생하면 재시도합니다 |
| `LoggingMiddleware` | 모든 해석 과정과 소요 시간을 로깅합니다 |
| `CachingMiddleware` | 토큰과 컨텍스트를 기준으로 해석된 인스턴스를 캐싱합니다 |
| `RateLimitMiddleware` | 임계값을 초과하는 해석 요청을 거부합니다 |
| `ValidationMiddleware` | 해석된 인스턴스를 스키마에 대해 검증합니다 |
| `TransactionMiddleware` | 해석 과정을 트랜잭션으로 감쌉니다(DB 인식 컨텍스트) |
| `CircuitBreakerMiddleware` | 연속된 해석 실패 후 서킷을 엽니다 |

내장 미들웨어는 두 가지 형태로 제공됩니다. `LoggingMiddleware`, `CachingMiddleware`, `RetryMiddleware`, `ValidationMiddleware`, `TransactionMiddleware`는 **사전 빌드된 미들웨어 객체**(`export const … = createMiddleware(…)`)이므로 그대로 추가하면 됩니다. 반면 `CircuitBreakerMiddleware`와 `RateLimitMiddleware`는 **클래스**이므로 `new`로 인스턴스화해서 사용합니다(예: `new RateLimitMiddleware(100, 60000)`).

## 미들웨어 적용하기 {#applying-middleware}

미들웨어는 `container.addMiddleware()`를 통해 하나씩 추가하며, 메서드 체이닝을 위해 컨테이너 자체를 반환합니다.

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

실행 순서는 각 미들웨어의 `priority` 필드에 의해 결정되며(높은 우선순위가 먼저 실행됨), 컨테이너가 삽입 시점에 정렬합니다. 배열 위치 기반 순서는 적용되지 않으므로 순서가 중요할 때는 `priority`를 명시적으로 설정하세요.

## `createMiddleware`로 커스텀 미들웨어 작성하기 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

const InstrumentationMiddleware = createMiddleware({
  name:    'instrumentation',
  execute: async (ctx, next) => {
    const t0 = performance.now();
    try {
      const instance = await next();
      // `ctx.token` is a ServiceIdentifier: a class, a string, a symbol or a
      // Token. Only two of those have `.name`, so use the exported helper.
      metrics.histogram('di.resolve.ms', { token: getTokenName(ctx.token) })
        .observe(performance.now() - t0);
      return instance;
    } catch (e) {
      metrics.counter('di.resolve.errors', { token: getTokenName(ctx.token) }).inc();
      throw e;
    }
  },
});

container.addMiddleware(InstrumentationMiddleware);
```

## 미들웨어 조합하기 {#composing-middleware}

`composeMiddleware(...middlewares)`는 미들웨어를 나머지 매개변수(rest arguments)로 받아 이를 연쇄 실행하는 단일 미들웨어를 생성합니다. 관련된 미들웨어들을 하나의 단위로 묶은 뒤, 한 번의 `addMiddleware()` 호출로 조합된 미들웨어를 추가할 때 유용합니다.

`MiddlewarePipeline`은 실행을 제어하는 클래스입니다. 컨테이너가 내부적으로 하나를 생성하지만, 미들웨어를 격리된 환경에서 테스트해야 하는 경우 직접 생성해서 사용할 수도 있습니다.

## 조건부 실행 {#conditional-execution}

미들웨어는 `condition`을 통해 해석 단위로 실행을 건너뛸 수 있습니다.

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)`가 false를 반환하면 해당 해석에서는 미들웨어가 건너뛰어지고 `next()`가 바로 실행됩니다.

## 토큰별 미들웨어 {#per-token-middleware}

일부 미들웨어 모음은 토큰별 적용을 지원합니다. 특정 내장 미들웨어가 `tokens` 필터를 받는지 확인하고, 프로바이더 정의에 `middleware:` 필드가 있는지 살펴보세요. 정확한 API 형태는 각 미들웨어마다 다르며 해당 미들웨어의 소스 코드에 문서화되어 있습니다.

## DI 미들웨어를 작성해야 하는 경우 {#when-to-write-di-middleware}

커스텀 DI 미들웨어를 직접 작성하는 일은 *드뭅니다*. 대부분의 경우 내장 미들웨어로 충분합니다. 다음과 같은 요구사항이 있을 때만 직접 작성하세요.

- **프로젝트 전용 텔레메트리** — 내장 미들웨어가 지원하지 않는 메트릭 백엔드로 데이터를 전송해야 하는 경우.
- **횡단 검증** — 해석된 모든 프로바이더가 특정 스키마와 일치하는지 단언(assert)해야 하는 경우.
- **트레이싱 계측** — 모든 해석 과정에 스팬(span)을 연결해야 하는 경우.
- **테스트 전용 미들웨어** — 테스트 검증(assertion)을 위해 해석 그래프를 수집해야 하는 경우.

대부분의 애플리케이션 코드에서는 DI 미들웨어가 전혀 필요하지 않습니다.

## 안티패턴 {#anti-patterns}

- **DI 미들웨어에 비즈니스 로직을 넣는 행위.** DI 미들웨어는 호출마다 실행되는 것이 아니라 생성 시점에 실행됩니다. 메서드 호출 관련 관심사는 Netron 미들웨어에 두어야 합니다.
- **미들웨어 내부의 부수 효과(side effect).** 미들웨어는 애플리케이션 상태를 변경하지 말고 관찰하거나 데코레이트하는 역할만 해야 합니다. 미들웨어가 추가 프로바이더를 등록하는 것은 잘못된 설계의 신호입니다.
- **`onStart`에 있어야 할 비동기 작업.** 무거운 초기화 작업은 프레임워크가 순서를 제어할 수 있는 라이프사이클 훅에 두어야 합니다.
