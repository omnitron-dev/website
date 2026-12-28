---
sidebar_position: 7
id: "ko/titan/di/middleware"
slug: "/ko/docs/titan/di/middleware"
title: "DI 미들웨어"
description: "컨테이너 리졸루션 자체를 래핑하여 재시도, 캐싱, 속도 제한, 서킷 브레이커, 로깅, 유효성 검사, 트랜잭션을 적용합니다."
locale: "ko"
canonicalId: "titan/di/middleware"
canonicalSha256: "2c2b58316a4fa4aa"
---

# DI 미들웨어 {#di-middleware}

DI 미들웨어는 **컨테이너 리졸루션(resolution)**을 래핑합니다. 호출 시점이 아니라 생성 시점에 실행됩니다. 프로바이더의 메서드가 호출되는 방식이 아니라, 프로바이더가 생성되는 방식에 횡단 관심사(cross-cutting behaviour)를 추가할 때 사용합니다.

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

> **DI 미들웨어 ≠ Netron 미들웨어.** 이 문서는 프로바이더의 리졸루션을 래핑하는 방법을 다룹니다. 호출별 RPC 디스패치를 래핑하려면 [Netron 미들웨어](../netron/middleware.md)를 참고하세요.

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

`context`에는 다음 속성이 포함됩니다.

- `token` — 리졸브 중인 토큰입니다.
- `scope` — 현재 리졸루션 스코프입니다.
- `parent` — 이 리졸루션을 트리거한 상위 리졸루션입니다(깊이 및 순환 추적용).

`next()`는 프로바이더를 리졸브합니다. 정확히 한 번만 호출하고 그 값을 반환하세요.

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

| 미들웨어 | 목적 |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware` | 생성 중 예외가 발생하면 재시도합니다 |
| `LoggingMiddleware` | 모든 리졸루션을 소요 시간과 함께 로깅합니다(`createNullLogger()`를 사용하므로 커스텀 로깅 미들웨어로 대체하지 않으면 출력이 없습니다) |
| `CachingMiddleware` | `(container as any).__middlewareCache`에 `Map`이 연결된 경우 토큰 이름으로 리졸브된 인스턴스를 캐싱합니다(그렇지 않으면 아무 동작도 하지 않습니다) |
| `RateLimitMiddleware` | 임계값을 초과하는 리졸루션을 거부합니다(**비동기** — `resolveAsync()`가 필요합니다) |
| `ValidationMiddleware` | 스키마를 기준으로 리졸브된 인스턴스의 유효성을 검사합니다 |
| `TransactionMiddleware` | 리졸루션을 트랜잭션으로 래핑합니다(DB 인식 컨텍스트) |
| `CircuitBreakerMiddleware` | 연속적인 리졸루션 실패 후 회로를 엽니다(open) |

내장 미들웨어는 두 가지 형태로 제공됩니다. `LoggingMiddleware`, `CachingMiddleware`, `RetryMiddleware`, `ValidationMiddleware`, `TransactionMiddleware`는 **사전 빌드된 미들웨어 객체**(`export const … = createMiddleware(…)`)이므로 직접 추가할 수 있습니다. 반면 `CircuitBreakerMiddleware`와 `RateLimitMiddleware`는 `new`로 인스턴스화하는 **클래스**입니다(예: `new RateLimitMiddleware(100, 60000)`).

## 미들웨어 적용하기 {#applying-middleware}

미들웨어는 `container.addMiddleware()`를 통해 하나씩 추가하며, 이 메서드는 체이닝을 위해 컨테이너를 반환합니다.

```typescript
const container = createContainer();

container.addMiddleware(LoggingMiddleware);
container.addMiddleware(CachingMiddleware);
container.addMiddleware(new CircuitBreakerMiddleware({ threshold: 5 }));
// Note: RateLimitMiddleware is async — once added, resolve tokens with
// `await container.resolveAsync(token)` (sync `container.resolve()` throws
// `Middleware async/sync mismatch`).
container.addMiddleware(new RateLimitMiddleware(100, 60000)); // 100/min
```

> **동기 vs 비동기 미들웨어:** `execute` 함수가 `Promise`를 반환하는 모든 미들웨어(`RateLimitMiddleware` 및 모든 `async` 커스텀 미들웨어 포함)는 `await container.resolveAsync(token)`에서만 실행할 수 있습니다. 비동기 미들웨어가 등록된 상태에서 동기식 `container.resolve(token)`을 호출하면 `TitanError('Middleware async/sync mismatch: ...')`가 발생합니다. 호출자가 `container.resolve()`를 사용하는 경우 동기식 `execute` 함수를 작성하세요.

실행 순서는 각 미들웨어의 `priority` 필드에 의해 결정되며(높은 우선순위가 먼저 실행됨), 컨테이너는 삽입 시점에 이를 정렬합니다. 배열 위치 기반 순서는 지원되지 않으므로 순서가 중요한 경우 `priority`를 명시적으로 설정하세요.

## `createMiddleware`를 통한 커스텀 미들웨어 {#custom-middleware-via-createmiddleware}

```typescript
import { createMiddleware, getTokenName } from '@omnitron-dev/titan/nexus';

// Async middleware — invoke resolutions via `await container.resolveAsync(...)`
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

`composeMiddleware(...middlewares)`는 나머지 인자로 미들웨어들을 받아 이를 체이닝하는 단일 미들웨어를 생성합니다. 관련 미들웨어들을 하나의 단위로 묶은 뒤, 한 번의 `addMiddleware()` 호출로 조합된 미들웨어를 추가할 때 유용합니다.

`MiddlewarePipeline`은 실행을 주도하는 클래스입니다. 컨테이너가 내부적으로 이 클래스를 생성하지만, 미들웨어를 격리해 테스트해야 할 경우 직접 생성해 사용할 수도 있습니다.

## 조건부 실행 {#conditional-execution}

미들웨어는 `condition`을 통해 리졸루션별로 실행을 건너뛸 수 있습니다.

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)`가 `false`를 반환하면 해당 리졸루션에서 이 미들웨어는 건너뛰고 `next()`가 바로 실행됩니다.

## 토큰별 미들웨어 {#per-token-middleware}

Nexus는 미들웨어 생성자의 내장 `tokens` 필터나 프로바이더 정의의 `middleware:` 필드를 제공하지 않습니다. 위에서 보여준 것처럼 `condition: (ctx) => ctx.token === MY_TOKEN`(또는 `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`)을 사용하여 특정 토큰으로 미들웨어 범위를 지정하세요.

## DI 미들웨어를 작성해야 할 때 {#when-to-write-di-middleware}

커스텀 DI 미들웨어가 필요한 경우는 *드뭅니다*. 대부분은 내장 미들웨어로 충분합니다. 다음과 같은 경우에 직접 작성하세요.

- **프로젝트 전용 텔레메트리** — 내장 미들웨어가 지원하지 않는 메트릭 백엔드로 데이터를 전송해야 하는 경우.
- **횡단 유효성 검사** — 리졸브된 모든 프로바이더가 특정 스키마와 일치하는지 검증해야 하는 경우.
- **트레이싱 계측** — 모든 리졸루션에 스팬(span)을 연결해야 하는 경우.
- **테스트 전용 미들웨어** — 테스트 어서션을 위해 리졸루션 그래프를 캡처해야 하는 경우.

대부분의 애플리케이션 코드에는 DI 미들웨어가 전혀 필요하지 않습니다.

## 안티 패턴 {#anti-patterns}

- **DI 미들웨어에 비즈니스 로직 배치.** DI 미들웨어는 호출 시점이 아니라 생성 시점에 실행됩니다. 메서드 호출 관련 관심사는 Netron 미들웨어에 두어야 합니다.
- **미들웨어 내부의 부수 효과(side effects).** 미들웨어는 애플리케이션 상태를 변경하지 않고 관찰 및 데코레이션만 수행해야 합니다. 추가 프로바이더를 등록하는 미들웨어는 잘못된 설계의 징후입니다.
- **`onStart`에 있어야 할 비동기 작업.** 무거운 초기화 작업은 프레임워크가 순서를 제어할 수 있는 라이프사이클 훅에 두어야 합니다.
