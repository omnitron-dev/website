---
sidebar_position: 3
id: "zh-tw/titan/resilience/circuit-breaker"
slug: "/zh-tw/docs/titan/resilience/circuit-breaker"
title: "斷路器"
description: "停止呼叫發生故障的相依項目，讓它冷卻後再逐步恢復。"
locale: "zh-tw"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "5b1a070f508ceb0b"
---

# 斷路器 {#circuit-breaker}

`CircuitBreaker` 是來自 `@omnitron-dev/titan/utils` 的類別。目前沒有 `@CircuitBreaker` 裝飾器——請實例化該類別，並在需要保護的工作周圍使用 `.execute()`。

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
| **Closed** | 呼叫正常通過。失敗會計入閾值。 |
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

完整的 `CircuitBreakerConfig` 結構定義於 `utils/resilience.ts`。常見設定項目如下（完整標準清單請參閱原始碼）：

- `failureThreshold` — 觸發開啟前的失敗次數（預設為 `5`）。
- `resetTimeout` — 處於 `Open` 狀態後轉換至 `HalfOpen` 的等待毫秒數（預設為 `30000`）。
- `successThreshold` — 在 `HalfOpen` 狀態下回到 `Closed` 所需的探測成功次數（預設為 `1`）。
- `volumeThreshold` — 失敗閾值生效前的最小呼叫次數（預設為 `10`；避免因單一異常樣本就誤觸發斷路）。
- `failureRateThreshold` — 當滑動視窗內的失敗*率*（0–100）超過此值時開啟斷路器，而非依據絕對失敗次數。
- `requestTimeout` — 套用於 `execute()` 內部的選用單次呼叫逾時（毫秒）（在 resolve 或 reject 時會立即清除其期限計時器）。

## 每個實例獨立狀態 {#per-instance-state}

每個 `CircuitBreaker` 實例都有各自獨立的狀態。請為每個想要保護的相依項目建立一個實例：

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

`chargeStripe` 發生失敗時*只會*開啟 Stripe 的斷路器；PayPal 仍可正常使用。

## 可觀測性 {#observability}

`CircuitBreaker` 繼承自 `EventEmitter`。發出的事件包含 `stateChange`、`success`、`failure`、`rejected` 與 `reset`——沒有獨立的 `open` / `close` / `halfOpen` 事件。請監聽 `stateChange` 並依據新狀態進行分支處理：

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

若需要在不使用 `execute()` 的情況下進行命令式閘控，斷路器也提供 `isOpen()`、`recordSuccess()` 與 `recordFailure()` 方法。

## 與重試機制組合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

斷路器在外層，重試在內層。當斷路器處於開啟狀態時，不會執行重試——斷路器會在呼叫 `retry()` 之前就先拒絕請求。

## 反模式 {#anti-patterns}

- **閾值過低。** 在第一次失敗就開啟的斷路器會不斷反覆切換狀態。請將 `failureThreshold` 與 `volumeThreshold`（或每個時間視窗的計數）搭配使用。
- **`timeout` 過短。** 相依項目尚未恢復，探測便失敗，導致斷路器重新開啟。實際的恢復過程通常需要數秒到數分鐘。
- **為不相關的相依項目共用同一個斷路器。** 某個服務的失敗會導致另一個服務的斷路器開啟。請為每個相依項目各自使用一個斷路器。
- **缺乏備援方案。** 每個斷路器都應該有「當斷路器開啟時該怎麼辦」的規劃。要回傳快取值？預設值？還是向使用者回報錯誤？請明確決定。
