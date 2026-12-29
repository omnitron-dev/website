---
sidebar_position: 1
id: "zh/titan/resilience/overview"
slug: "/zh/docs/titan/resilience/overview"
title: "弹性能力"
description: "抵御部分故障——重试、熔断器、超时控制与退避策略。"
locale: "zh"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# 弹性能力 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一小组弹性原语。它们是**函数和类**，而非装饰器——专为在服务方法的调用边界处进行组合而设计。

| 原语 | 作用 | 相关页面 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 计算两次尝试之间的延迟时间 | 详见[重试](./retry.md) |
| `retry()` | 重新尝试失败的操作 | [重试](./retry.md) |
| `CircuitBreaker` 类 | 在出现连续故障后停止调用后端服务 | [熔断器](./circuit-breaker.md) |
| `withTimeout()` | 放弃耗时过长的调用（截止时间竞态使用 `raceWithDeadline`） | [超时控制](./timeout.md) |
| `FailureTracker` | 用于抑制日志刷屏的连续故障状态机（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | 源码：`utils/failure-tracker.ts` |
| `PeriodicProbe` | 具有受控生命周期的定时后台健康/状态探测器 | 源码：`utils/periodic-probe.ts` |
| `ResilientHandle` | 面向不稳定外部资源的自愈缓存句柄（发生致命错误时自动重建） | 源码：`utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 还导出了两个方法装饰器：用于简单固定延迟重试的 `@Retry`，以及支持指数退避和错误分类器的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`。如需可组合的重试 + 熔断器 + 超时控制调用链，请使用 `@omnitron-dev/titan/utils` 中的原语。

## 各原语的适用场景 {#when-you-need-each}

- **重试（Retry）** — 适用于瞬时故障：网络错误、503 响应、超时。使用 `isOperationalError(e)` 进行分类。
- **熔断器（Circuit breaker）** — 当重试故障依赖会加剧问题时使用。断开电路，让其进入冷却期。
- **超时控制（Timeout）** — 适用于所有外部调用。没有超时限制的调用可能会无限期挂起，从而占用请求槽位。
- **FailureTracker** — 当周期性后台操作可能反复失败，且你希望通过结构化的连续故障状态转换（`first`、`continuing`、`persistent`、`suppress`、`recovery`）来防止日志刷屏时使用。

这些原语可以组合使用。典型的“出站调用”模式如下：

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

- 超时控制在最外层 — 即使是重试也不应延长整体截止时间。
- 熔断器紧随其后 — 若处于开启状态则快速失败（不再重试）。
- 重试在最内层 — 针对瞬时故障重新尝试。

请直接组合这些原语（如下方示例所示）。注意，`ResilientHandle` **不是**“重试+熔断器+超时”的打包工具——它是单个外部资源（如 Redis 客户端、esbuild sidecar、gRPC 通道）的自愈缓存，当调用抛出致命错误时，会通过 `factory` 重新创建实例。其 API 参见 `utils/resilience.ts`。

## 最简示例 {#the-minimal-example}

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

- [重试](./retry.md) — 退避策略、`retry()` 函数及 `@Retry` 装饰器。
- [熔断器](./circuit-breaker.md) — `CircuitBreaker` 类的语义。
- [超时控制](./timeout.md) — `withTimeout()` 与中止信号。
