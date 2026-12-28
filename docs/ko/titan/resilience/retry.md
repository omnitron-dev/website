---
sidebar_position: 2
id: "ko/titan/resilience/retry"
slug: "/ko/docs/titan/resilience/retry"
title: "재시도"
description: "retry() 함수, @Retry 데코레이터, 그리고 백오프 헬퍼를 설명합니다."
locale: "ko"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# 재시도 {#retry}

가장 단순한 방식부터 가장 유연한 방식까지 세 가지 재시도 인터페이스를 제공합니다.

## `@Retry` 데코레이터 (가장 단순한 방식) {#the-retry-decorator-simplest}

메서드에 고정 지연 재시도를 적용합니다. 기본값으로 총 3회 시도하며, 시도 사이에 1000 ms를 대기합니다.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 옵션       | 기본값 | 동작                             |
| ---------- | ------- | -------------------------------- |
| `attempts` | `3`     | 총 시도 횟수 (첫 시도 포함)      |
| `delay`    | `1000`  | 시도 간 대기 시간 (ms)           |

`@Retry`는 던져진 **모든** 오류에 대해 재시도하며, 데코레이터 자체에는 오류 분류기(classifier)가 없습니다. 특정(일시적) 오류에 대해서만 재시도해야 한다면 아래에 설명된 `retry()` 함수로 작업을 직접 감싸서 사용하십시오.

## `retry()` 함수 (유연한 방식) {#the-retry-function-flexible}

`@omnitron-dev/titan/utils`에서 가져와 사용합니다:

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

`RetryOptions`의 실제 형태는 `utils/resilience.ts`에 정의되어 있습니다. 주요 설정 항목은 다음과 같습니다(정확한 필드명에 유의하십시오):

- `maxRetries` — 최대 재시도 횟수(첫 시도 제외). 기본값은 `3`입니다.
- `initialDelay` / `maxDelay` — 지연 시간 범위(ms). 기본값은 각각 `100` / `30_000`입니다.
- `backoffMultiplier` — 지수 백오프 배수. 기본값은 `2`입니다.
- `jitterFactor` — 지연 시간에 적용되는 `0..1` 범위의 무작위 분산(지터) 계수. 기본값은 `0.1`입니다.
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`. 기본값은 `.Exponential`입니다.
- `shouldRetry(error, attempt)` — 재시도 여부를 결정하는 분류 조건자(predicate)이며, 기본값은 모든 오류를 재시도합니다.
- `onRetry(error, attempt, delay)` — 각 시도마다 호출되는 콜백입니다.

## `computeBackoff` 헬퍼 {#the-computebackoff-helper}

`retry()`가 맞지 않는 커스텀 재시도 루프를 작성할 때 사용합니다:

```typescript
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    if (++attempt >= 3) throw e;
    const delayMs = computeBackoff({
      attempt,            // 0-indexed
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction, additive by default
    });
    await sleep(delayMs);
  }
}
```

`IBackoffOptions`는 지터(jitter)가 적용된 지수 백오프를 다루며, 이는 `retry()`가 내부적으로 사용하는 계산 방식과 동일합니다.

## 재시도 전략 레지스트리 {#retry-strategies-registry}

`utils/retry.ts`는 이름이 지정된 더 다양한 전략을 제공합니다:

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies`는 이름 기반 지연 함수(exponential, linear, fixed, fibonacci, custom)의 레지스트리입니다. 설정에서 전략 이름을 지정해 연결하고 싶을 때 사용합니다.

## 재시도하지 말아야 할 경우 {#when-not-to-retry}

- **유효성 검사 실패.** 재시도하더라도 동일하게 실패합니다.
- **인증 및 권한 실패 (401, 403).** 재시도해도 결과가 바뀌지 않습니다.
- **멱등성(idempotency)이 보장되지 않는 작업.** 리소스를 생성하는 POST 요청은 멱등성 키(idempotency key)가 없는 한 재시도해서는 안 됩니다.

기본적으로 `retry()`는 `shouldRetry = () => true`로 설정되어 있으므로 조건자를 전달하지 않으면 던져진 **모든** 오류에 대해 재시도합니다. 유효성 검사 및 인증 실패 시 즉시 중단되도록 항상 `shouldRetry: isOperationalError`(`@omnitron-dev/titan/utils` 제공)를 전달하고, 멱등성에 민감한 쓰기 작업은 백엔드에서 지원하는 멱등성 키로 감싸서 처리하십시오.

## 서킷 브레이커와 조합하기 {#compose-with-a-circuit-breaker}

서킷 브레이커 없이 재시도만 사용하면 장애가 발생한 백엔드에 과부하를 줄 수 있습니다:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

서킷이 열려(open) 있으면 재시도는 즉시 실패(fail fast)합니다. 백엔드를 호출하지 않으므로 요청이 지수적으로 누적되지 않습니다.

## 안티패턴 {#anti-patterns}

- **무제한 재시도.** 항상 `maxRetries`로 상한을 지정하십시오.
- **모든 오류에 대한 재시도.** 내장 기본값은 모든 오류를 재시도하므로 항상 `shouldRetry` 조건자를 지정하십시오(`isOperationalError` 사용을 권장합니다).
- **백오프 없는 재시도.** 즉시 재시도는 썬더링 허드(thundering herd) 문제를 유발합니다. 제공되는 명명된 전략 중 하나를 사용하십시오.
- **지터(jitter) 없는 재시도.** 여러 클라이언트의 동기화된 재시도는 트래픽 급증을 만듭니다. 0이 아닌 `jitterFactor`(예: `0.3`)를 설정하거나 `BackoffStrategy.ExponentialWithJitter`를 사용하십시오.
