---
sidebar_position: 3
id: "zh/titan/resilience/circuit-breaker"
slug: "/zh/docs/titan/resilience/circuit-breaker"
title: "熔断器"
description: "停止调用正在发生故障的依赖项，让其冷却，然后逐步恢复。"
locale: "zh"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# 熔断器 {#circuit-breaker}

`CircuitBreaker` 是来自 `@omnitron-dev/titan/utils` 的类。这里没有 `@CircuitBreaker` 装饰器——请实例化该类，并使用 `.execute()` 包裹需要保护的操作。

## 状态 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 状态         | 行为                                                           |
| ------------ | -------------------------------------------------------------- |
| **Closed**   | 调用正常通过，失败次数计入阈值。                               |
| **Open**     | 调用立即失败，不会请求后端。                                   |
| **HalfOpen** | 允许一次探测调用通过。成功 → Closed；失败 → Open。             |

状态转换：

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: N consecutive failures
  Open --> HalfOpen: timeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 基本用法 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // 5 failures opens the circuit
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open, .execute throws immediately.
}
```

完整的 `CircuitBreakerConfig` 结构定义位于 `utils/resilience.ts`。常用配置项如下（规范列表请查阅源码）：

- `failureThreshold` — 触发熔断器打开前的失败次数（默认 `5`）。
- `resetTimeout` — 处于 `Open` 状态后转换为 `HalfOpen` 状态前等待的毫秒数（默认 `30000`）。
- `successThreshold` — 在 `HalfOpen` 状态下恢复为 `Closed` 状态前需要成功的探测次数（默认 `1`）。
- `volumeThreshold` — 失败阈值生效前的最小调用次数（默认 `10`；避免因单个异常样本而误触发）。
- `failureRateThreshold` — 当滑动窗口内的失败*率*（0–100）超过该值时触发打开，而非依据绝对失败次数。
- `requestTimeout` — 在 `execute()` 内部应用的可选单次调用超时时间（毫秒）（其截止计时器会在 resolve 或 reject 时立即清除）。

## 按实例隔离的状态 {#per-instance-state}

每个 `CircuitBreaker` 实例都维护各自独立的状态。请为每个需要保护的依赖项分别创建一个实例：

```typescript
@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker  = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });
  private readonly paypalBreaker  = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 30_000 });

  @Public()
  async chargeStripe(req: ChargeRequest) {
    return this.stripeBreaker.execute(() => this.stripe.charge(req));
  }

  @Public()
  async chargePaypal(req: ChargeRequest) {
    return this.paypalBreaker.execute(() => this.paypal.charge(req));
  }
}
```

`chargeStripe` 发生故障时，*只会*打开 Stripe 的熔断器；PayPal 仍保持可用。

## 可观测性 {#observability}

`CircuitBreaker` 继承自 `EventEmitter`。它会触发 `stateChange`、`success`、`failure`、`rejected` 和 `reset` 事件——没有单独的 `open` / `close` / `halfOpen` 事件。请监听 `stateChange` 并根据新状态进行分支处理：

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## 读取状态 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

如需在不使用 `execute()` 的情况下进行命令式状态控制，熔断器还提供了 `isOpen()`、`recordSuccess()` 和 `recordFailure()` 方法。

## 与重试组合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

熔断器在外层，重试在内层。当熔断器处于打开状态时，重试不会执行——熔断器会在调用 `retry()` 之前直接拒绝请求。

## 反模式 {#anti-patterns}

- **阈值过低。** 首次失败就打开的熔断器会频繁震荡切换。请将 `failureThreshold` 与 `volumeThreshold`（或时间窗口计数）配合使用。
- **`timeout` 过短。** 依赖项尚未恢复时探测就会失败，导致熔断器重新打开。真正的恢复通常需要数秒到数分钟。
- **多个不相关依赖共用同一个熔断器。** 一个服务的故障会导致另一个服务的熔断器打开。请为每个依赖项单独使用一个熔断器。
- **没有降级方案。** 每个熔断器都应制定“熔断器打开时如何处理”的预案：返回缓存值？使用默认值？还是向用户报错？请明确做出决策。
