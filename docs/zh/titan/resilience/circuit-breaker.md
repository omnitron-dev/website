---
sidebar_position: 3
id: "zh/titan/resilience/circuit-breaker"
slug: "/zh/docs/titan/resilience/circuit-breaker"
title: "熔断器"
description: "停止调用发生故障的依赖，让其冷却恢复，再逐步恢复调用。"
locale: "zh"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "9084f4a78415b111"
---

# 熔断器 {#circuit-breaker}

`CircuitBreaker` 是来自 `@omnitron-dev/titan/utils` 的一个类。这里没有
`@CircuitBreaker` 装饰器——请直接实例化该类，并使用 `.execute()`
包裹需要保护的操作。

## 状态 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 状态 | 行为 |
| ------------ | --------------------------------------------------------------- |
| **Closed**（闭合） | 调用正常通过。失败次数计入阈值。 |
| **Open**（断开） | 调用立即失败，不会请求后端服务。 |
| **HalfOpen**（半开） | 放行一次探测调用。成功 → Closed；失败 → Open。 |

状态转换：

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Open: volumeThreshold met & failures >= threshold
  Open --> HalfOpen: resetTimeout elapsed
  HalfOpen --> Closed: probe success
  HalfOpen --> Open: probe failure
```

## 基本用法 {#basic-usage}

```typescript
import { CircuitBreaker, CircuitState } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({
  failureThreshold: 5,             // consecutive failures needed to open
  volumeThreshold:  5,             // min calls in window (default is 10 — set <= failureThreshold if opening on 5 calls)
  resetTimeout:     60_000,        // ms in Open before allowing a probe
  // …additional knobs in CircuitBreakerConfig
});

// Use it to wrap calls.
try {
  const result = await breaker.execute(() => callStripe(req));
} catch (e) {
  // If the circuit is open (or a HalfOpen probe is already in flight),
  // .execute throws a plain Error immediately (not a TitanError).
}
```

完整的 `CircuitBreakerConfig` 类型定义位于 `utils/resilience.ts`。
常用配置项如下（规范的完整列表请查阅源码）：

- `name` — 可选的标识符，会包含在错误信息中。
- `failureThreshold` — 触发熔断前允许的连续失败次数（默认为 `5`；任意一次成功都会将 `failureCount` 重置为 `0`）。
- `resetTimeout` — 在 `Open` 状态下等待多少毫秒后转换为 `HalfOpen`（默认为 `30000`）。
- `successThreshold` — 在 `HalfOpen` 状态下需要连续成功多少次探测调用才能恢复为 `Closed`（默认为 `1`）。处于 `HalfOpen` 状态时，每次只会执行一个探测调用；并发调用方会快速失败（报错 `'... is testing recovery'`）。
- `volumeThreshold` — 滑动窗口内的最小总调用次数（默认为 `10`），会在评估失败次数之前进行检查——如果未显式设置该值，则至少需要 10 次调用后，5 次失败才会触发熔断。
- `slidingWindowSize` — 滚动调用窗口大小（默认为 `100`）。
- `failureRateThreshold` — 当滑动窗口内的失败*率*（0–100）超过此值时触发熔断，用于替代绝对失败次数阈值。
- `requestTimeout` — 可选的单次调用超时时间（毫秒），在 `execute()` 内部生效（在 resolve 或 reject 时会立即清除其截止时间定时器）。

## 实例级状态 {#per-instance-state}

每个 `CircuitBreaker` 实例都维护自己独立的状态。请为每个需要保护的依赖分别创建一个实例：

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

`chargeStripe` 中的故障*只会*断开 Stripe 的熔断器；PayPal 仍然保持可用。

## 可观测性 {#observability}

`CircuitBreaker` 继承自 `EventEmitter`。它会触发的事件包括
`stateChange`、`success`、`failure`、`rejected` 和 `reset`——没有单独的
`open` / `close` / `halfOpen` 事件。请监听 `stateChange` 并根据新状态进行分支处理：

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## 读取状态 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

为了支持命令式门控与运维手动覆盖，熔断器还提供了
`isOpen()`、`recordSuccess()`、`recordFailure()`、`forceOpen()`、
`forceClosed()` 和 `reset()` 方法。

## 与重试组合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

熔断器在外层，重试在内层。当处于熔断状态时，不会执行重试——熔断器会在调用
`retry()` 之前直接拒绝请求。

## 反模式 {#anti-patterns}

- **阈值过低。** 第一次失败就熔断的熔断器会频繁抖动。请将
  `failureThreshold` 与 `volumeThreshold`（或按窗口计数）配合使用。
- **`timeout` 过短。** 依赖尚未恢复；探测失败；熔断器再次断开。
  真正的恢复通常需要几秒到几分钟。
- **多个无关依赖共用同一个熔断器。** 一个服务的故障会导致另一个服务的
  熔断器断开。请为每个依赖使用独立的熔断器。
- **没有降级方案。** 每个熔断器都应该有“熔断器断开时该怎么办”的预案。
  返回缓存值？使用默认值？向用户报错？请做出明确决策。
