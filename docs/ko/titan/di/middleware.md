---
sidebar_position: 7
id: "ko/titan/di/middleware"
slug: "/ko/docs/titan/di/middleware"
title: "DI 미들웨어"
description: "컨테이너 리졸루션 자체를 래핑하여 재시도, 캐싱, 속도 제한, 서킷 브레이커, 로깅, 유효성 검사, 트랜잭션을 처리합니다."
locale: "ko"
canonicalId: "titan/di/middleware"
canonicalSha256: "8e3aeea84facba20"
---

# DI 미들웨어 {#di-middleware}

DI 미들웨어는 **컨테이너 리졸루션(resolution)**을 래핑합니다. 호출 시점이 아니라 생성 시점에 실행됩니다. 프로바이더의 메서드가 호출되는 방식이 아니라, 프로바이더가 생성되는 방식에 횡단 관심사를 추가할 때 사용합니다.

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

> **DI 미들웨어 ≠ Netron 미들웨어.** 이 문서는 프로바이더의 리졸루션을 래핑하는 방법을 다룹니다. 호출별 RPC 디스패치를 래핑하려면 [Netron 미들웨어](../netron/middleware.md)를 확인하시기 바랍니다.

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

`context`에는 다음 속성이 포함됩니다:

- `token` — 리졸브 중인 토큰입니다.
- `scope` — 현재 리졸루션 스코프입니다.
- `parent` — 이 리졸루션을 트리거한 상위 리졸루션입니다(깊이 및 순환 참조 추적용).

`next()`는 프로바이더를 리졸브합니다. 정확히 한 번만 호출하고 그 값을 반환해야 합니다.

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

| 미들웨어                   | 용도                                                      |
| -------------------------- | --------------------------------------------------------- |
| `RetryMiddleware`          | 생성 시 예외가 발생하면 재시도합니다                      |
| `LoggingMiddleware`        | 소요 시간과 함께 모든 리졸루션을 기록합니다(`createNullLogger()`를 사용하므로 커스텀 로깅 미들웨어로 대체하지 않으면 출력이 없습니다) |
| `CachingMiddleware`        | `(container as any).__middlewareCache`에 `Map`이 연결되어 있으면 토큰 이름으로 리졸브된 인스턴스를 캐시합니다(그렇지 않으면 아무 동작도 하지 않습니다) |
| `RateLimitMiddleware`      | 임계값을 초과하는 리졸루션을 거부합니다(**비동기** — `resolveAsync()` 필요) |
| `ValidationMiddleware`     | 스키마에 대해 리졸브된 인스턴스의 유효성을 검사합니다     |
| `TransactionMiddleware`    | 리졸루션을 트랜잭션으로 래핑합니다(DB 인식 컨텍스트)      |
| `CircuitBreakerMiddleware` | 연속된 리졸루션 실패 후 서킷을 오픈합니다                 |

이 미들웨어들은 두 가지 형태로 제공됩니다. `LoggingMiddleware`, `CachingMiddleware`, `RetryMiddleware`, `ValidationMiddleware`, `TransactionMiddleware`는 **사전 빌드된 미들웨어 객체**(`export const … = createMiddleware(…)`)이므로 직접 추가하면 됩니다. `CircuitBreakerMiddleware`와 `RateLimitMiddleware`는 `new`로 인스턴스화하는 **클래스**입니다(예: `new RateLimitMiddleware(100, 60000)`).

## 미들웨어 적용하기 {#applying-middleware}

미들웨어는 `container.addMiddleware()`를 통해 한 번에 하나씩 추가되며, 이 메서드는 체이닝을 위해 컨테이너를 반환합니다:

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

> **동기 vs 비동기 미들웨어:** `execute` 함수가 `Promise`를 반환하는 모든 미들웨어(`RateLimitMiddleware` 및 모든 `async` 커스텀 미들웨어 포함)는 `await container.resolveAsync(token)`에서만 실행할 수 있습니다. 비동기 미들웨어가 등록된 상태에서 동기식 `container.resolve(token)`을 호출하면 `TitanError('Middleware async/sync mismatch: ...')`가 발생합니다. 호출자가 `container.resolve()`를 사용한다면 `execute` 함수를 동기식으로 작성해야 합니다.

실행 순서는 각 미들웨어의 `priority` 필드에 의해 결정되며(높은 우선순위가 먼저 실행됨), 컨테이너는 삽입 시 정렬합니다. 배열 위치에 따른 순서는 없으므로 순서가 중요할 때는 `priority`를 명시적으로 설정해야 합니다.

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

## 미들웨어 합성 {#composing-middleware}

`composeMiddleware(...middlewares)`는 미들웨어를 나머지 매개변수(rest arguments)로 받아 이를 체이닝하는 단일 미들웨어를 생성합니다. 관련된 미들웨어들을 하나의 단위로 묶은 다음 `addMiddleware()`를 한 번 호출하여 합성된 미들웨어를 추가할 때 유용합니다. `composeMiddleware`는 항상 **`async`** 미들웨어를 반환하므로, 컨테이너에 추가한 후에는 호출자가 `await container.resolveAsync(token)`으로 토큰을 리졸브해야 합니다(동기식 `container.resolve()`는 `Middleware async/sync mismatch` 오류를 발생시킵니다).

`MiddlewarePipeline`은 실행을 구동하는 클래스입니다. 컨테이너가 내부적으로 이 클래스를 생성하지만, 미들웨어를 격리하여 테스트해야 할 때는 직접 생성할 수도 있습니다.

## 조건부 실행 {#conditional-execution}

미들웨어는 `condition`을 통해 리졸루션별로 실행을 건너뛸 수 있습니다:

```typescript
const ExpensiveMiddleware: Middleware = {
  name: 'expensive',
  condition: (ctx) => ctx.token === MY_TOKEN,
  execute: async (ctx, next) => { /* … */ return next(); },
};
```

`condition(ctx)`가 false를 반환하면 해당 리졸루션에서는 미들웨어를 건너뛰고 `next()`가 직접 실행됩니다.

## 토큰별 미들웨어 {#per-token-middleware}

Nexus에는 미들웨어 생성자의 내장 `tokens` 필터나 프로바이더 정의의 `middleware:` 필드가 없습니다. 위에서 보여준 것처럼 `condition: (ctx) => ctx.token === MY_TOKEN`(또는 `condition: (ctx) => TARGET_TOKENS.has(ctx.token)`)을 사용하여 특정 토큰으로 미들웨어 범위를 지정하시기 바랍니다.

## DI 미들웨어를 작성해야 할 때 {#when-to-write-di-middleware}

커스텀 DI 미들웨어를 작성하는 경우는 *드뭅니다*. 대부분의 경우 내장 미들웨어로 충분합니다. 다음과 같은 기능이 필요할 때만 직접 작성하시기 바랍니다:

- **프로젝트별 텔레메트리** — 내장 미들웨어가 알지 못하는 메트릭 백엔드로 데이터를 전송합니다.
- **횡단 유효성 검사** — 리졸브된 모든 프로바이더가 스키마와 일치하는지 단언(assert)합니다.
- **트레이싱 계측** — 모든 리졸루션에 스팬(span)을 연결합니다.
- **테스트 전용 미들웨어** — 테스트 단언을 위해 리졸루션 그래프를 캡처합니다.

대부분의 애플리케이션 코드에는 DI 미들웨어가 전혀 필요하지 않습니다.

## 안티패턴 {#anti-patterns}

- **DI 미들웨어에 비즈니스 로직을 넣는 것.** DI 미들웨어는 호출 시점이 아니라 생성 시점에 실행됩니다. 메서드 호출과 관련된 관심사는 Netron 미들웨어에 속합니다.
- **미들웨어의 부수 효과(side effect).** 미들웨어는 애플리케이션을 변경하는 것이 아니라 관찰하고 데코레이트해야 합니다. 더 많은 프로바이더를 등록하는 미들웨어는 잘못된 설계 신호입니다.
- **`onStart`에 있어야 할 비동기 작업.** 무거운 초기화 작업은 프레임워크가 순서를 제어할 수 있는 생명주기 훅에 배치해야 합니다.
