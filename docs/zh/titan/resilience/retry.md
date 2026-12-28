---
sidebar_position: 2
id: "zh/titan/resilience/retry"
slug: "/zh/docs/titan/resilience/retry"
title: "重试"
description: "retry() 函数、@Retry 装饰器以及退避辅助工具。"
locale: "zh"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# 重试 {#retry}

三种重试方式，从最简单到最灵活。

## `@Retry` 装饰器（最简单） {#the-retry-decorator-simplest}

对方法进行固定延迟重试。默认尝试 3 次，每次间隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 选项       | 默认值 | 效果                           |
| ---------- | ------ | ------------------------------ |
| `attempts` | `3`    | 总尝试次数（包括首次尝试）     |
| `delay`    | `1000` | 两次尝试之间的间隔时间（毫秒） |

`@Retry` 会对**任何**抛出的错误进行重试——装饰器本身不包含错误分类器。如果你需要仅针对特定（瞬态）错误进行重试，请使用下文介绍的 `retry()` 函数自行封装操作。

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
    onRetry:          (error, attempt, delay) => log.warn('retry', { attempt, delay }),
  },
);
```

`RetryOptions` 的完整结构定义在 `utils/resilience.ts` 中。常用配置项（注意准确的字段名）：

- `maxRetries` — 最大重试次数（不含首次尝试）。默认为 `3`。
- `initialDelay` / `maxDelay` — 延迟上下限（毫秒）。默认值为 `100` / `30_000`。
- `backoffMultiplier` — 指数退避的乘数。默认为 `2`。
- `jitterFactor` — 应用于延迟的 `0..1` 随机抖动系数。默认为 `0.1`。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`。默认为 `.Exponential`。
- `shouldRetry(error, attempt)` — 错误分类谓词；默认重试所有错误。
- `onRetry(error, attempt, delay)` — 每次重试时的回调函数。

## `computeBackoff` 辅助函数 {#the-computebackoff-helper}

适用于 `retry()` 无法满足需求的自定义重试循环：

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

`IBackoffOptions` 涵盖了带抖动的指数退避——与 `retry()` 内部使用的算法相同。

## 重试策略注册表 {#retry-strategies-registry}

`utils/retry.ts` 提供了更丰富的命名策略系列：

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` 是一个命名延迟函数的注册表（支持指数、线性、固定、斐波那契及自定义策略）。当你希望通过配置中的名称来动态接入策略时，可以使用它。

## 何时不应重试 {#when-not-to-retry}

- **校验失败。** 重试仍会再次失败。
- **鉴权失败（401、403）。** 重试不会改变结果。
- **非幂等操作。** 除非提供了幂等键（idempotency key），否则不应重试用于创建资源的 POST 请求。

默认情况下，`retry()` 将 `shouldRetry` 设为 `() => true`，因此除非你传入谓词函数，否则它会重试**所有**抛出的错误。请始终传入 `shouldRetry: isOperationalError`（来自 `@omnitron-dev/titan/utils`），以便在校验和鉴权失败时立即停止重试，并使用后端支持的幂等键来封装对幂等性敏感的写操作。

## 与熔断器组合使用 {#compose-with-a-circuit-breaker}

没有熔断器的重试可能会持续冲击处于故障状态的后端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

当熔断器处于打开（open）状态时，重试会快速失败——不会实际调用后端，从而避免请求呈指数级积压。

## 反模式 {#anti-patterns}

- **无限制重试。** 始终使用 `maxRetries` 限制重试次数。
- **对所有错误进行重试。** 始终提供 `shouldRetry` 谓词（推荐使用 `isOperationalError`，因为内置默认行为会重试所有错误）。
- **无退避延迟。** 立即重试会引发惊群效应（thundering herd）。请使用内置的命名策略之一。
- **无抖动。** 多个客户端的同步重试会产生流量突发。请设置非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
