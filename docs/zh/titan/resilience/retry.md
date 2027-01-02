---
sidebar_position: 2
id: "zh/titan/resilience/retry"
slug: "/zh/docs/titan/resilience/retry"
title: "重试"
description: "retry() 函数、@Retry 装饰器以及退避辅助函数。"
locale: "zh"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# 重试 {#retry}

三种重试使用方式，按从最简单到最灵活排列。

## `@Retry` 装饰器（最简单） {#the-retry-decorator-simplest}

为方法提供固定延迟重试。默认尝试 3 次，每次间隔 1000 ms。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 选项 | 默认值 | 效果 |
| ---------- | ------- | --------------------------------------- |
| `attempts` | `3` | 总尝试次数（包括首次尝试） |
| `delay` | `1000` | 每次尝试之间的间隔毫秒数 |

`@Retry` 会在抛出**任意**错误时按固定延迟进行重试。如果需要基于装饰器的指数退避和错误过滤，请使用同一 `@omnitron-dev/titan/decorators` 子路径下的 `@Retryable`：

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

当你需要按每次调用单独控制、与熔断器组合使用或配置重试回调时，请使用下文介绍的 `retry()` 函数来封装操作。

## `retry()` 函数（灵活） {#the-retry-function-flexible}

来自 `@omnitron-dev/titan/utils`：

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

`RetryOptions` 的实际类型定义位于 `utils/resilience.ts`。常用配置项如下（请注意准确的字段名称）：

- `maxRetries` — 最大重试次数（不包括首次尝试）。默认值为 `3`。
- `initialDelay` / `maxDelay` — 延迟边界（毫秒）。默认值分别为 `100` / `30_000`。
- `backoffMultiplier` — 指数退避的乘数。默认值为 `2`。
- `jitterFactor` — 应用于延迟的 `0..1` 随机抖动系数。默认值为 `0.1`（因此除非设置 `jitterFactor: 0`，否则 `BackoffStrategy.Exponential` 默认已包含 ±10% 的抖动）。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。默认值为 `.Exponential`。
- `shouldRetry(error, attempt)` — 分类判断谓词；默认对所有错误进行重试。
- `onRetry(error, attempt, delay)` — 每次重试尝试时的回调函数。

## `computeBackoff` 辅助函数 {#the-computebackoff-helper}

适用于 `retry()` 不太契合的自定义重试循环：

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

`IBackoffOptions` 还支持 `jitterMode`（`'additive' | 'centered'`）、`minMs` 和 `random`（用于确定性测试）。

`computeBackoff` 还提供了与 `@omnitron-dev/titan-pm` 共享的第二个统一重载：`computeBackoff(attempt: number, config?: BackoffConfig): number`（`attempt` 从 1 开始计数，返回整数毫秒；`BackoffConfig` 支持 `type: 'fixed' | 'linear' | 'exponential'` [默认 `'exponential'`]、`initial` [默认 `300` ms]、`max` [默认 `30_000` ms]、`factor` [指数退避默认 `2`，线性退避默认 `1`] 以及对称抖动 `jitter` [默认 `0`]）。

## 重试策略注册表 {#retry-strategies-registry}

`utils/retry.ts` 暴露了一组具名策略工厂：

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

`RetryStrategies` 提供了多个具名工厂方法（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`），用于返回 `RetryStrategyConfig` 对象——你可以将返回的配置传递给 `createRetryDelayFn()` 或 `calculateStrategyDelay()`。

## 何时不应重试 {#when-not-to-retry}

- **校验失败。** 重试后仍会再次失败。
- **鉴权失败（401、403）。** 重试并不会改变结果。
- **非幂等操作。** 用于创建资源的 POST 请求，除非使用了幂等键（idempotency key），否则不应重试。

默认情况下，`retry()` 将 `shouldRetry` 设为 `() => true`，因此除非传入判断谓词，否则它会重试抛出的**每一个**错误。请务必传入 `shouldRetry: isOperationalError`（来自 `@omnitron-dev/titan/utils`），以便在遇到校验和鉴权失败时立即停止；对于幂等性敏感的写操作，请使用后端支持的幂等键进行封装。

## 与熔断器组合使用 {#compose-with-a-circuit-breaker}

没有熔断器保护的重试可能会持续冲击处于故障状态的后端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

当熔断器处于打开（open）状态时，重试会快速失败——根本不会调用后端，从而避免请求呈指数级堆积。

## 反模式 {#anti-patterns}

- **无限制重试。** 务必使用 `maxRetries` 限制重试上限。
- **对所有错误都重试。** 务必提供 `shouldRetry` 谓词（推荐使用 `isOperationalError`，因为内置默认行为会重试所有错误）。
- **无退避。** 立即重试会引发惊群效应（thundering herd）。请使用上述具名策略之一。
- **无抖动。** 来自大量客户端的同步重试会造成流量突发。请设置非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
