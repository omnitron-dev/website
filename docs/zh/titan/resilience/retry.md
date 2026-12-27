---
sidebar_position: 2
id: "zh/titan/resilience/retry"
slug: "/zh/docs/titan/resilience/retry"
title: "重试"
description: "retry() 函数、@Retry 装饰器以及退避辅助工具。"
locale: "zh"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# 重试 {#retry}

提供三种重试方式，从最简单到最灵活依次递进。

## `@Retry` 装饰器（最简单） {#the-retry-decorator-simplest}

为方法提供固定延迟重试。默认尝试 3 次，每次间隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 选项       | 默认值 | 作用                       |
| ---------- | ------ | -------------------------- |
| `attempts` | `3`    | 总尝试次数（包含首次尝试） |
| `delay`    | `1000` | 两次尝试之间的间隔（毫秒） |

`@Retry` 会在抛出**任何**错误时进行重试——该装饰器内部不包含错误分类器。如果你只想针对特定（瞬时）错误进行重试，请使用下文介绍的 `retry()` 函数自行包裹操作。

## `retry()` 函数（更灵活） {#the-retry-function-flexible}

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

`RetryOptions` 的实际类型定义位于 `utils/resilience.ts`。常用配置项如下（请注意准确字段名）：

- `maxRetries` — 最大重试次数（不包含首次尝试）。默认为 `3`。
- `initialDelay` / `maxDelay` — 延迟上下限（毫秒）。默认分别为 `100` / `30_000`。
- `backoffMultiplier` — 指数退避的倍增系数。默认为 `2`。
- `jitterFactor` — 应用于延迟时间的随机抖动比例（`0..1`）。默认为 `0.1`。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。默认为 `.Exponential`。
- `shouldRetry(error, attempt)` — 错误分类谓词；默认对所有错误重试。
- `onRetry(error, attempt, delay)` — 每次重试时触发的回调。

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

`IBackoffOptions` 支持带抖动的指数退避——与 `retry()` 内部使用的计算逻辑完全相同。

## 重试策略注册表 {#retry-strategies-registry}

`utils/retry.ts` 暴露了一组更丰富的命名策略：

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` 是一个命名延迟函数的注册表（包含 exponential、linear、fixed、fibonacci、custom）。当你需要根据配置中的名称动态接入策略时，可以使用它。

## 何时不应重试 {#when-not-to-retry}

- **校验失败。** 即使重试也依然会失败。
- **鉴权失败（401、403）。** 重试并不会改变鉴权结果。
- **非幂等操作。** 创建资源的 POST 请求不应直接重试，除非你使用了幂等键（idempotency key）。

默认的 `shouldRetry: (e) => isOperationalError(e)` 会处理前两种情况。第三种情况需要由你自行保障——请为对幂等性敏感的调用传入后端能够识别的幂等键。

## 与熔断器组合使用 {#compose-with-a-circuit-breaker}

没有熔断器保护的重试可能会持续冲击发生故障的后端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

当熔断器处于打开状态时，重试会快速失败——根本不会调用后端，从而避免请求呈指数级积压。

## 反模式 {#anti-patterns}

- **无限重试。** 务必使用 `maxRetries` 限定重试上限。
- **对所有错误都重试。** 请使用 `shouldRetry` 谓词（`isOperationalError` 是一个安全的默认值）。
- **无退避延迟。** 立即重试会引发惊群效应（thundering herd）。请使用上述命名策略之一。
- **无抖动（jitter）。** 众多客户端的同步重试会产生流量尖峰。请设置非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
