---
sidebar_position: 2
id: "ko/titan/resilience/retry"
slug: "/ko/docs/titan/resilience/retry"
title: "재시도"
description: "retry() 함수, @Retry 데코레이터 및 백오프 헬퍼를 설명합니다."
locale: "ko"
canonicalId: "titan/resilience/retry"
canonicalSha256: "54a398a445cda470"
---

# 재시도 {#retry}

가장 단순한 방식부터 가장 유연한 방식까지 세 가지 재시도 인터페이스를 제공합니다.

## `@Retry` 데코레이터 (가장 단순한 방식) {#the-retry-decorator-simplest}

메서드에 고정 지연 재시도를 적용합니다. 기본값으로 총 3회 시도하며, 시도 사이에
1000 ms를 대기합니다.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 옵션       | 기본값 | 동작                         |
| ---------- | ------ | ---------------------------- |
| `attempts` | `3`    | 총 시도 횟수(최초 시도 포함) |
| `delay`    | `1000` | 시도 간 대기 시간(ms)        |

`@Retry`는 발생한 **모든** 오류에 대해 고정 지연으로 재시도합니다. 데코레이터 기반의
지수 백오프와 오류 필터링이 필요하다면 동일한 `@omnitron-dev/titan/decorators`
서브패스의 `@Retryable`을 사용하세요.

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

호출별 제어, 서킷 브레이커와의 조합 또는 재시도 콜백이 필요하다면 아래에 설명된
`retry()` 함수로 작업을 감싸세요.

## `retry()` 함수 (유연한 방식) {#the-retry-function-flexible}

`@omnitron-dev/titan/utils`에서 가져옵니다.

```typescript
import { retry, BackoffStrategy } from '@omnitron-dev/titan/utils';
import { isOperationalError } from '@omnitron-dev/titan/utils';

await retry(
  () => fetch(url),
  {
    maxRetries:       3,
    initialDelay:     100,
    maxDelay:         5_000,
    backoffMultiplier: 2,
    jitterFactor:     0.1,
    backoffStrategy:  BackoffStrategy.Exponential,
    shouldRetry:      (error) => isOperationalError(error),
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

`RetryOptions`의 실제 형태는 `utils/resilience.ts`에 정의되어 있습니다. 자주
사용하는 옵션은 다음과 같습니다(정확한 필드 이름에 유의하세요).

- `maxRetries` — 최대 재시도 횟수(최초 시도 제외). 기본값은 `3`입니다.
- `initialDelay` / `maxDelay` — 지연 시간 하한/상한(ms). 기본값은 `100` / `30_000`입니다.
- `backoffMultiplier` — 지수 백오프의 승수. 기본값은 `2`입니다.
- `jitterFactor` — 지연 시간에 적용되는 `0..1` 범위의 무작위 변동 비율. 기본값은 `0.1`입니다
  (따라서 `jitterFactor: 0`으로 설정하지 않는 한 `BackoffStrategy.Exponential`에도 이미 ±10% 지터가 적용됩니다).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. 기본값은 `.Exponential`입니다.
- `shouldRetry(error, attempt)` — 재시도 여부를 판별하는 조건 함수. 기본값은 모든 오류를 재시도합니다.
- `onRetry(error, attempt, delay)` — 각 시도마다 호출되는 콜백입니다.

## `computeBackoff` 헬퍼 {#the-computebackoff-helper}

`retry()`가 맞지 않는 커스텀 재시도 루프를 위해 제공합니다.

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions`는 `jitterMode`(`'additive' | 'centered'`), `minMs` 및 결정론적 테스트를 위한
`random`도 지원합니다.

`computeBackoff`는 `@omnitron-dev/titan-pm`과 공유하는 통합된 두 번째 오버로드도 제공합니다:
`computeBackoff(attempt: number, config?: BackoffConfig): number`
(1부터 시작하는 `attempt`를 받으며 정수 밀리초를 반환합니다. `BackoffConfig`는
`type: 'fixed' | 'linear' | 'exponential'` [기본값 `'exponential'`],
`initial` [기본값 `300` ms], `max` [기본값 `30_000` ms], `factor` [지수 방식 기본값 `2`,
선형 방식 기본값 `1`], 대칭형 `jitter` [기본값 `0`]을 받습니다).

## 재시도 전략 레지스트리 {#retry-strategies-registry}

`utils/retry.ts`는 이름 기반 전략 팩토리 모음을 제공합니다.

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies`는 `RetryStrategyConfig` 객체를 반환하는 이름 기반 팩토리 메서드(`aggressive`,
`conservative`, `immediate`, `linear`, `fibonacci`, `none`, `exponential`)를 제공합니다.
반환된 설정을 `createRetryDelayFn()` 또는 `calculateStrategyDelay()`에 전달하세요.

## 재시도하지 말아야 할 때 {#when-not-to-retry}

- **유효성 검사 실패.** 재시도해도 동일하게 실패합니다.
- **인증/인가 실패(401, 403).** 재시도해도 결과가 바뀌지 않습니다.
- **멱등성이 보장되지 않는 작업.** 리소스를 생성하는 POST 요청은 멱등성 키가
  없는 한 재시도해서는 안 됩니다.

기본적으로 `retry()`는 `shouldRetry = () => true`로 설정되어 있으므로 조건 함수를
전달하지 않으면 발생한 **모든** 오류에 대해 재시도합니다. 유효성 검사 및 인증 실패 시
즉시 중단하려면 항상 `@omnitron-dev/titan/utils`의 `shouldRetry: isOperationalError`를
전달하고, 멱등성에 민감한 쓰기 작업은 백엔드가 지원하는 멱등성 키로 감싸세요.

## 서킷 브레이커와 조합하기 {#compose-with-a-circuit-breaker}

서킷 브레이커 없는 재시도는 장애가 발생한 백엔드에 과도한 부하를 가할 수 있습니다.

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

서킷이 열리면(open) 재시도가 빠르게 실패(fail fast)하여 백엔드를 전혀 호출하지 않으므로,
지수적인 요청 적체가 발생하지 않습니다.

## 안티패턴 {#anti-patterns}

- **무제한 재시도.** 항상 `maxRetries`로 상한을 두세요.
- **모든 오류에 대한 재시도.** 기본 동작이 모든 오류를 재시도하므로 항상 `shouldRetry`
  조건 함수를 지정하세요(`isOperationalError` 사용을 권장합니다).
- **백오프 미적용.** 즉시 재시도는 쇄도 현상(thundering herd)을 유발합니다. 이름 기반
  전략 중 하나를 사용하세요.
- **지터 미적용.** 여러 클라이언트의 동기화된 재시도는 트래픽 폭증을 만듭니다.
  `0`이 아닌 `jitterFactor`(예: `0.3`)를 설정하거나
  `BackoffStrategy.ExponentialWithJitter`를 사용하세요.
