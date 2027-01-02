---
id: "titan/resilience/retry"
slug: "/docs/titan/resilience/retry"
sidebar_position: 2
title: Retry
description: The retry() function, the @Retry decorator, and the backoff helpers.
---

# Retry

Three retry surfaces, from simplest to most flexible.

## The `@Retry` decorator (simplest) {#the-retry-decorator-simplest}

Fixed-delay retry on a method. Three attempts by default, 1000 ms
between them.

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| Option     | Default | Effect                                  |
| ---------- | ------- | --------------------------------------- |
| `attempts` | `3`     | Total attempts (including the first try) |
| `delay`    | `1000`  | ms between attempts                     |

`@Retry` retries on **any** thrown error with a fixed delay. For decorator-based
exponential backoff and error filtering, use `@Retryable` from the same
`@omnitron-dev/titan/decorators` subpath:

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

When you need per-call control, composition with a circuit breaker, or retry
callbacks, wrap the work with the `retry()` function described below.

## The `retry()` function (flexible) {#the-retry-function-flexible}

From `@omnitron-dev/titan/utils`:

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

Real shape of `RetryOptions` lives in `utils/resilience.ts`. Common
knobs (note the exact field names):

- `maxRetries` — maximum retry attempts (in addition to the first try). Default `3`.
- `initialDelay` / `maxDelay` — bounds (ms). Defaults `100` / `30_000`.
- `backoffMultiplier` — multiplier for exponential backoff. Default `2`.
- `jitterFactor` — `0..1` random variance applied to the delay. Default `0.1`
  (so `BackoffStrategy.Exponential` already applies ±10% jitter unless you set
  `jitterFactor: 0`).
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`. Default `.Exponential`.
- `shouldRetry(error, attempt)` — classifier predicate; default retries everything.
- `onRetry(error, attempt, delay)` — callback per attempt.

## The `computeBackoff` helper {#the-computebackoff-helper}

For custom retry loops where `retry()` doesn't fit:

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

`IBackoffOptions` also accepts `jitterMode` (`'additive' | 'centered'`),
`minMs`, and `random` (for deterministic testing).

`computeBackoff` also provides a unified second overload shared with
`@omnitron-dev/titan-pm`: `computeBackoff(attempt: number, config?: BackoffConfig): number`
(1-based `attempt`, returning whole milliseconds; `BackoffConfig` accepts
`type: 'fixed' | 'linear' | 'exponential'` [default `'exponential'`],
`initial` [default `300` ms], `max` [default `30_000` ms], `factor` [default `2`
for exponential, `1` for linear], and symmetric `jitter` [default `0`]).

## Retry strategies registry {#retry-strategies-registry}

`utils/retry.ts` exposes a family of named strategy factories:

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

`RetryStrategies` provides named factory methods (`aggressive`, `conservative`,
`immediate`, `linear`, `fibonacci`, `none`, `exponential`) that return
`RetryStrategyConfig` objects — pass the returned config to
`createRetryDelayFn()` or `calculateStrategyDelay()`.

## When NOT to retry {#when-not-to-retry}

- **Validation failures.** They will fail again on retry.
- **Auth failures (401, 403).** They won't change with retry.
- **Idempotency-unsafe operations.** A POST that creates a resource
  should not be retried unless you have an idempotency key.

By default, `retry()` sets `shouldRetry = () => true`, so it retries **every**
thrown error unless you pass a predicate. Always pass
`shouldRetry: isOperationalError` (from `@omnitron-dev/titan/utils`) to stop
immediately on validation and auth failures, and wrap idempotency-sensitive
writes with an idempotency key your backend honours.

## Compose with a circuit breaker {#compose-with-a-circuit-breaker}

A retry without a circuit breaker can hammer a failing backend:

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

When the circuit is open, retries fail fast — they never call the
backend, so no exponential pile-up.

## Anti-patterns {#anti-patterns}

- **Unlimited retries.** Always bound with `maxRetries`.
- **Retry on every error.** Always supply a `shouldRetry` predicate
  (`isOperationalError` is the recommended choice, since the built-in default
  retries all errors).
- **No backoff.** Immediate retry is a thundering herd. Use one of
  the named strategies.
- **No jitter.** Synchronised retries from many clients create
  bursts. Set a non-zero `jitterFactor` (e.g. `0.3`), or use
  `BackoffStrategy.ExponentialWithJitter`.
