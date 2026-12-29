---
sidebar_position: 2
id: "zh/titan/resilience/retry"
slug: "/zh/docs/titan/resilience/retry"
title: "重试"
description: "retry() 函数、@Retry 装饰器以及退避辅助工具。"
locale: "zh"
canonicalId: "titan/resilience/retry"
canonicalSha256: "38da7ddb533280e0"
---

# 重试 {#retry}

提供三种重试方式，从最简单到最灵活，按需选择。

## `@Retry` 装饰器（最简单） {#the-retry-decorator-simplest}

对方法启用固定延迟重试。默认最多尝试 3 次，两次尝试之间间隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 选项       | 默认值  | 作用                           |
| ---------- | ------- | ------------------------------ |
| `attempts` | `3`     | 总尝试次数（包括首次尝试）     |
| `delay`    | `1000`  | 两次尝试之间的间隔时间（毫秒） |

`@Retry` 会在抛出**任意**错误时按固定延迟进行重试。如果需要基于装饰器的指数退避和错误过滤功能，请使用同一 `@omnitron-dev/titan/decorators` 子路径下的 `@Retryable`：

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

当你需要按次控制、与熔断器组合使用，或使用重试回调时，请使用下文介绍的 `retry()` 函数来封装操作。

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

`RetryOptions` 的完整类型定义位于 `utils/resilience.ts` 中。常用配置项（注意准确的字段名）：

- `maxRetries` — 最大重试次数（不包含首次尝试）。默认值为 `3`。
- `initialDelay` / `maxDelay` — 延迟上下限（毫秒）。默认值为 `100` / `30_000`。
- `backoffMultiplier` — 指数退避的乘数因子。默认值为 `2`。
- `jitterFactor` — 应用于延迟时间的 `0..1` 随机抖动幅度。默认值为 `0.1`（因此除非设置 `jitterFactor: 0`，否则 `BackoffStrategy.Exponential` 默认已包含 ±10% 的抖动）。
- `backoffStrategy` — 可选 `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。默认值为 `.Exponential`。
- `shouldRetry(error, attempt)` — 错误分类谓词；默认对所有错误进行重试。
- `onRetry(error, attempt, delay)` — 每次重试尝试时触发的回调函数。

## `computeBackoff` 辅助函数 {#the-computebackoff-helper}

适用于 `retry()` 无法满足需求的自定义重试循环：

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

`IBackoffOptions` 还支持 `jitterMode`（`'additive' | 'centered'`）、`minMs` 以及 `random`（用于确定性测试）。

## 重试策略注册表 {#retry-strategies-registry}

`utils/retry.ts` 暴露了一组具名策略工厂函数：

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

`RetryStrategies` 提供了具名工厂方法（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`），它们会返回 `RetryStrategyConfig` 对象 —— 将返回的配置传给 `createRetryDelayFn()` 或 `calculateStrategyDelay()` 即可使用。

## 何时不应重试 {#when-not-to-retry}

- **校验失败。** 即使重试也依然会失败。
- **鉴权失败（401、403）。** 重试并不会改变鉴权结果。
- **非幂等操作。** 除非具备幂等键，否则不应重试用于创建资源的 POST 请求。

默认情况下，`retry()` 将 `shouldRetry` 设置为 `() => true`，因此除非传入自定义的判断谓词，否则它会重试**所有**抛出的错误。务必传入 `shouldRetry: isOperationalError`（来自 `@omnitron-dev/titan/utils`），以便在遇到校验和鉴权失败时立即停止重试，并为对幂等性敏感的写入操作配好后端可识别的幂等键。

## 与熔断器组合使用 {#compose-with-a-circuit-breaker}

没有熔断器保护的重试可能会持续冲击已发生故障的后端服务：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

当熔断器处于开启状态时，重试会快速失败——根本不会调用后端服务，从而避免指数级请求堆积。

## 反模式 {#anti-patterns}

- **无限制重试。** 务必使用 `maxRetries` 限制最大次数。
- **对所有错误都进行重试。** 务必提供 `shouldRetry` 判断谓词（推荐使用 `isOperationalError`，因为内置默认行为会重试所有错误）。
- **无退避策略。** 立即重试会引发惊群效应（thundering herd）。请使用具名退避策略之一。
- **无随机抖动。** 来自大量客户端的同步重试会造成流量突发。请设置一个非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
