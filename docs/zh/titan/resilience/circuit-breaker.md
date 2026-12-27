---
sidebar_position: 3
id: "zh/titan/resilience/circuit-breaker"
slug: "/zh/docs/titan/resilience/circuit-breaker"
title: "熔断器"
description: "停止调用发生故障的依赖服务，让其冷却恢复，并逐步恢复请求。"
locale: "zh"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# 熔断器 {#circuit-breaker}

`CircuitBreaker` 是来自 `@omnitron-dev/titan/utils` 的一个类。框架不提供 `@CircuitBreaker` 装饰器——请直接实例化该类，并使用 `.execute()` 包裹需要保护的操作。

## 状态 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 状态         | 行为                                           |
| ------------ | ---------------------------------------------- |
| **Closed**   | 请求正常通过。失败次数会计入阈值统计。         |
| **Open**     | 请求立即失败，不会触达后端。                   |
| **HalfOpen** | 放行一次探测请求。成功 → Closed；失败 → Open。 |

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

完整的 `CircuitBreakerConfig` 类型定义位于 `utils/resilience.ts`。常用配置项如下（完整列表请查阅源码）：

- `failureThreshold` — 触发熔断前的失败次数（默认为 `5`）。
- `resetTimeout` — 在 `Open` 状态下等待多久后转为 `HalfOpen`，单位为毫秒（默认为 `30000`）。
- `successThreshold` — 在 `HalfOpen` 状态下需要连续成功的探测次数，达到后恢复为 `Closed`（默认为 `1`）。
- `volumeThreshold` — 失败阈值生效前的最小调用次数（默认为 `10`；避免因单个异常样本误触发熔断）。
- `failureRateThreshold` — 当滑动窗口内的失败*比率*（0–100）超过此值时触发熔断，而非依据绝对失败次数。
- `requestTimeout` — 可选的单次调用超时时间（毫秒），在 `execute()` 内部生效。

## 实例级独立状态 {#per-instance-state}

每个 `CircuitBreaker` 实例都维护各自独立的状态。请为每个需要保护的依赖分别创建一个实例：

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

`chargeStripe` 中的失败*只会*打开 Stripe 的熔断器；PayPal 仍可正常使用。

## 可观测性 {#observability}

`CircuitBreaker` 继承自 `EventEmitter`。它触发的事件包括 `stateChange`、`success`、`failure`、`rejected` 和 `reset`——没有单独的 `open` / `close` / `halfOpen` 事件。请监听 `stateChange` 并根据新状态进行分支处理：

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

如果需要在不使用 `execute()` 的情况下进行命令式控制，熔断器还暴露了 `isOpen()`、`recordSuccess()` 和 `recordFailure()` 方法。

## 与重试组合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

熔断器在外层，重试在内层。当熔断器处于打开状态时，不会执行重试——熔断器会在调用 `retry()` 之前直接拒绝请求。

## 反模式 {#anti-patterns}

- **阈值过低。** 首次失败就触发熔断会导致熔断器频繁抖动开关。请将 `failureThreshold` 与 `volumeThreshold`（或按时间窗口统计的次数）配合使用。
- **`timeout` 过短。** 依赖尚未恢复，探测请求便失败，导致熔断器重新打开。真实的恢复过程通常需要数秒到数分钟。
- **多个不相关的依赖共用同一个熔断器。** 一个服务的故障会导致另一个服务的熔断器一并打开。请为每个依赖使用独立的熔断器。
- **缺少降级策略。** 每个熔断器都应明确“熔断打开时该如何处理”的方案：返回缓存值？使用默认值？还是向用户报错？请显式做出决策。
