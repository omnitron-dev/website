---
id: "titan/resilience/overview"
slug: "/docs/titan/resilience/overview"
sidebar_position: 1
title: Resilience
description: Defending against partial failure — retry, circuit breaker, timeout, backoff.
---

# Resilience

Titan ships a small set of resilience primitives in
`@omnitron-dev/titan/utils`. They are **functions and classes**, not
decorators — designed to be composed inside your service methods at
the call boundary.

| Primitive       | What it does                                          | Page                              |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Compute delay between attempts                       | shared in [Retry](./retry.md)     |
| `retry()`       | Re-attempt a failed operation                         | [Retry](./retry.md)               |
| `CircuitBreaker` class | Stop calling a backend after failures          | [Circuit Breaker](./circuit-breaker.md) |
| `withTimeout()` | Abandon a call that takes too long | [Timeout](./timeout.md) |
| `FailureTracker` | Consecutive-failure streak state machine for log-spam suppression (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | source: `utils/failure-tracker.ts` |
| `PeriodicProbe` | Scheduled background health / state probe with bounded lifecycle | source: `utils/periodic-probe.ts` |
| `ResilientHandle` | Self-healing cached handle to a flaky external resource (auto-recreate on fatal error) | source: `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` also exports two method decorators: `@Retry`
for simple fixed-delay retries, and `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
for exponential backoff with an error classifier. For composable retry +
circuit-breaker + timeout chains, use the primitives from `@omnitron-dev/titan/utils`.

> **Other `@omnitron-dev/titan/utils` exports:** Beyond resilience primitives,
> the same subpath exports `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive`, and `fallbackLog`.

## When you need each {#when-you-need-each}

- **Retry** — for transient failures: network errors, 503s,
  timeouts. Use `isOperationalError(e)` to classify.
- **Circuit breaker** — when retrying a failing dependency makes
  the problem worse. Open the circuit; let it cool down.
- **Timeout** — for any external call. A call without a timeout can
  hang forever, taking a request slot with it.
- **FailureTracker** — when a recurring background operation can fail
  repeatedly and you want structured streak transitions (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) to prevent log spam.

These compose. A typical "outbound call" pattern:

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Timeout outermost — even retries shouldn't extend the deadline.
- Circuit breaker next — if open, fail fast (no retries).
- Retry — re-attempt on transient failures.

Compose the primitives directly (as in the example below). Note
that `ResilientHandle` is **not** a retry+breaker+timeout bundle —
it is a self-healing cache for a single external resource (a Redis
client, the esbuild sidecar, a gRPC channel) that recreates the
instance via a `factory` when a call throws a fatal error. See
`utils/resilience.ts` for its API.

## The minimal example {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Read on {#read-on}

- [Retry](./retry.md) — backoff strategies, the `retry()` function,
  the `@Retry` decorator.
- [Circuit Breaker](./circuit-breaker.md) — `CircuitBreaker` class
  semantics.
- [Timeout](./timeout.md) — `withTimeout()`, abort signals.
