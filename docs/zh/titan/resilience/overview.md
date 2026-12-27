---
sidebar_position: 1
id: "zh/titan/resilience/overview"
slug: "/zh/docs/titan/resilience/overview"
title: "弹性容错"
description: "抵御局部故障——重试、熔断器、超时控制与退避策略。"
locale: "zh"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# 弹性容错 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一组精简的弹性容错原语。它们都是**函数和类**，而非装饰器——专为在服务方法的调用边界处进行组合而设计。

| 原语                | 作用                                                       | 文档页面                       |
| ------------------- | ---------------------------------------------------------- | ------------------------------ |
| `computeBackoff`    | 计算两次尝试之间的延迟                                     | 见[重试](./retry.md)           |
| `retry()`           | 重新尝试失败的操作                                         | [重试](./retry.md)             |
| `CircuitBreaker` 类 | 在连续失败后停止调用后端                                   | [熔断器](./circuit-breaker.md) |
| `withTimeout()`     | 放弃耗时过长的调用                                         | [超时控制](./timeout.md)       |
| `FailureTracker`    | 基于滑动窗口的错误计数                                     | 源码：`utils/failure-tracker.ts` |
| `ResilientHandle`   | 面向不稳定外部资源的自愈缓存句柄（发生致命错误时自动重建） | 源码：`utils/resilience.ts`    |

`@omnitron-dev/titan/decorators` 中还提供了一个 `@Retry` 装饰器，用于在方法上进行简单的固定延迟重试——但它刻意保持极简（不支持指数退避，也没有错误分类器）。如需更完善的容错能力，请使用 `utils/` 中的原语。

## 适用场景 {#when-you-need-each}

- **重试（Retry）** — 适用于瞬时故障：网络错误、503 状态码、超时等。可使用 `isOperationalError(e)` 进行错误分类。
- **熔断器（Circuit breaker）** — 当重试发生故障的依赖只会让问题恶化时使用。打开熔断器，让依赖冷却恢复。
- **超时控制（Timeout）** — 适用于任何外部调用。没有超时限制的调用可能会永久挂起，并持续占用请求槽位。
- **FailureTracker** — 当你需要基于滑动窗口的错误计数来实现自定义逻辑（例如根据近期错误率进行动态限流）时使用。

这些原语可以组合使用。一种典型的“出站调用”模式如下：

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

- 超时控制在最外层 — 即使重试也不应延长整体截止时间。
- 熔断器紧随其后 — 若处于打开状态则快速失败（不再重试）。
- 重试在最内层 — 针对瞬时故障重新发起尝试。

请直接组合这些原语（如下方示例所示）。请注意，`ResilientHandle` **并不是**重试+熔断+超时的打包组合——它是面向单个外部资源（如 Redis 客户端、esbuild sidecar、gRPC 通道）的自愈缓存，当调用抛出致命错误时，它会通过 `factory` 重新创建实例。其 API 详见 `utils/resilience.ts`。

## 最小示例 {#the-minimal-example}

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

## 延伸阅读 {#read-on}

- [重试](./retry.md) — 退避策略、`retry()` 函数与 `@Retry` 装饰器。
- [熔断器](./circuit-breaker.md) — `CircuitBreaker` 类的语义与用法。
- [超时控制](./timeout.md) — `withTimeout()` 与中止信号（AbortSignal）。
