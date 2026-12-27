---
sidebar_position: 3
id: "zh-tw/titan/resilience/circuit-breaker"
slug: "/zh-tw/docs/titan/resilience/circuit-breaker"
title: "斷路器"
description: "停止呼叫發生故障的相依性。讓它冷卻。逐步恢復呼叫。"
locale: "zh-tw"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "eb843eba3538cef6"
---

# 斷路器 {#circuit-breaker}

`CircuitBreaker` 是來自 `@omnitron-dev/titan/utils` 的類別。這裡沒有 `@CircuitBreaker` 裝飾器 —— 請直接建立該類別的實例，並使用 `.execute()` 包裹你想要保護的邏輯。

## 狀態 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 狀態 | 行為 |
| ------------ | --------------------------------------------------------------- |
| **Closed** | 呼叫正常通過。失敗次數會計入閾值。 |
| **Open** | 呼叫立即失敗。不會觸及後端。 |
| **HalfOpen** | 允許一次探測呼叫通過。成功 → Closed。失敗 → Open。 |

狀態轉換：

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

完整的 `CircuitBreakerConfig` 型別定義位於 `utils/resilience.ts`。常見設定選項（完整清單請參閱原始碼）：

- `failureThreshold` — 開啟斷路器前的失敗次數（預設為 `5`）。
- `resetTimeout` — 在 `Open` 狀態停留多少毫秒後轉換為 `HalfOpen`（預設為 `30000`）。
- `successThreshold` — 在 `HalfOpen` 狀態下需要幾次成功的探測呼叫才能回到 `Closed`（預設為 `1`）。
- `volumeThreshold` — 失敗閾值生效前的最低呼叫次數（預設為 `10`；可避免因單一失敗樣本就誤觸斷路）。
- `failureRateThreshold` — 改用滑動視窗內的失敗*比率*（0–100）超過此值時開啟斷路器，而非依據絕對次數。
- `requestTimeout` — 套用於 `execute()` 內部的選用單次呼叫逾時（毫秒）。

## 各實例獨立狀態 {#per-instance-state}

每個 `CircuitBreaker` 實例都擁有各自獨立的狀態。請為每個你想保護的相依性建立專屬實例：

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

`chargeStripe` 發生失敗時，*只會*開啟 Stripe 的斷路器；PayPal 仍可正常使用。

## 可觀測性 {#observability}

`CircuitBreaker` 繼承自 `EventEmitter`。會發出的事件包含 `stateChange`、`success`、`failure`、`rejected` 與 `reset` —— 並沒有獨立的 `open` / `close` / `halfOpen` 事件。請監聽 `stateChange` 並依據新狀態進行分支處理：

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.counter('breaker.open').inc();
  if (newState === CircuitState.Closed)   metrics.counter('breaker.close').inc();
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.counter('breaker.rejected').inc());
```

## 讀取狀態 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

若要在不使用 `execute()` 的情況下進行指令式閘控，斷路器也提供了 `isOpen()`、`recordSuccess()` 與 `recordFailure()` 方法。

## 與重試組合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

斷路器在外層，重試在內層。當斷路器處於開啟狀態時，不會執行重試 —— 斷路器會在呼叫 `retry()` 之前就直接拒絕。

## 反模式 {#anti-patterns}

- **閾值過低。** 第一次失敗就開啟的斷路器會不斷反覆跳動。請將 `failureThreshold` 與 `volumeThreshold`（或依時間視窗計數）搭配使用。
- **`timeout` 過短。** 相依性尚未恢復；探測呼叫失敗；斷路器再次開啟。實際恢復通常需要數秒至數分鐘。
- **對無關的相依性共用同一個斷路器。** 某個服務的失敗會導致另一個服務的斷路器開啟。請為每個相依性使用獨立的斷路器。
- **沒有備援方案。** 每個斷路器都應該規劃「當斷路器開啟時該怎麼做」。要回傳快取值？預設值？還是向使用者回傳錯誤？請明確決定。
