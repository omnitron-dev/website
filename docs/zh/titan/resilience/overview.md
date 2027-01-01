---
sidebar_position: 1
id: "zh/titan/resilience/overview"
slug: "/zh/docs/titan/resilience/overview"
title: "弹性容错"
description: "应对部分故障——重试、熔断器、超时控制与退避策略。"
locale: "zh"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# 弹性容错 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一小组弹性容错原语。它们是**函数和类**，而非装饰器——专为在服务方法的调用边界处进行组合而设计。

| 原语 | 作用 | 文档页面 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 计算两次尝试之间的延迟时间 | 同见于 [重试](./retry.md) |
| `retry()` | 重新尝试失败的操作 | [重试](./retry.md) |
| `CircuitBreaker` 类 | 在连续失败后停止调用后端服务 | [熔断器](./circuit-breaker.md) |
| `withTimeout()` | 放弃耗时过长的调用 | [超时控制](./timeout.md) |
| `FailureTracker` | 用于抑制日志刷屏的连续失败状态机（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | 源码：`utils/failure-tracker.ts` |
| `PeriodicProbe` | 具有生命周期边界的定时后台健康/状态探测 | 源码：`utils/periodic-probe.ts` |
| `ResilientHandle` | 针对不稳定外部资源的自愈缓存句柄（发生致命错误时自动重建） | 源码：`utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 还导出了两个方法装饰器：用于简单固定延迟重试的 `@Retry`，以及支持指数退避和错误分类器的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`。如需可组合的重试 + 熔断器 + 超时控制调用链，请使用 `@omnitron-dev/titan/utils` 中的原语。

> **其他 `@omnitron-dev/titan/utils` 导出项：** 除弹性容错原语外，该子路径还导出了 `LRUCache`、`WheelTimer` / `HierarchicalWheelTimer` / `createCacheWheelTimer`、`dependencyBatches` / `DependencyGraphError`、`getAvailablePort` / `isPortAvailable` / `waitForPort`、`safeJsonParse*` / `tryJsonParse` / `safeJsonStringify*`、`isProcessAlive` 以及 `fallbackLog`。

## 适用场景 {#when-you-need-each}

- **重试（Retry）** —— 适用于瞬时故障：网络错误、503 响应、超时等。可使用 `isOperationalError(e)` 进行错误分类。
- **熔断器（Circuit breaker）** —— 当持续重试一个故障依赖会导致问题恶化时使用。打开熔断器，让依赖服务有时间冷却恢复。
- **超时控制（Timeout）** —— 适用于所有外部调用。没有超时的调用可能会无限期挂起，并持续占用请求槽位。
- **FailureTracker** —— 当周期性后台操作可能反复失败，且你希望通过结构化的连续状态转换（`first`、`continuing`、`persistent`、`suppress`、`recovery`）来防止日志刷屏时使用。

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

- 最外层为超时控制 —— 即使重试也不应突破整体截止时间。
- 其次为熔断器 —— 如果处于开启状态，则快速失败（不再重试）。
- 最内层为重试 —— 针对瞬时故障重新发起尝试。

请直接组合这些原语（如下方示例所示）。请注意，`ResilientHandle` **并非**重试 + 熔断器 + 超时的打包组合——它是面向单个外部资源（如 Redis 客户端、esbuild 边车进程、gRPC 通道）的自愈缓存，当调用抛出致命错误时，会通过 `factory` 重新创建实例。相关 API 请参阅 `utils/resilience.ts`。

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

- [重试](./retry.md) —— 退避策略、`retry()` 函数以及 `@Retry` 装饰器。
- [熔断器](./circuit-breaker.md) —— `CircuitBreaker` 类的语义。
- [超时控制](./timeout.md) —— `withTimeout()` 与中断信号。
