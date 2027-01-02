---
sidebar_position: 3
id: "zh-tw/titan/resilience/circuit-breaker"
slug: "/zh-tw/docs/titan/resilience/circuit-breaker"
title: "斷路器"
description: "停止呼叫發生故障的相依服務，讓其冷卻後再逐步恢復。"
locale: "zh-tw"
canonicalId: "titan/resilience/circuit-breaker"
canonicalSha256: "10a197e230f2a300"
---

# 斷路器 {#circuit-breaker}

`CircuitBreaker` 是來自 `@omnitron-dev/titan/utils` 的類別。它沒有提供
`@CircuitBreaker` 裝飾器——請直接實例化該類別，並使用
`.execute()` 包裹你想要保護的邏輯。

## 狀態 {#states}

```typescript
enum CircuitState {
  Closed   = 'closed',
  Open     = 'open',
  HalfOpen = 'half-open',
}
```

| 狀態         | 行為                                                       |
| ------------ | ---------------------------------------------------------- |
| **Closed**   | 呼叫正常通過。失敗次數會計入閾值。                         |
| **Open**     | 呼叫立即失敗，不會觸及後端。                               |
| **HalfOpen** | 允許一次探測呼叫通過。成功 → Closed；失敗 → Open。         |

狀態轉換：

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

完整的 `CircuitBreakerConfig` 型別定義位於
`utils/resilience.ts`。常見設定項目如下（完整標準清單請參閱原始碼）：

- `name` — 選用的識別名稱，會包含在錯誤訊息中。
- `failureThreshold` — 觸發斷路（開啟）前的連續失敗次數（預設為 `5`；只要成功一次，`failureCount` 就會重設為 `0`）。
- `resetTimeout` — 維持在 `Open` 狀態多少毫秒後轉換為 `HalfOpen`
  （預設為 `30000`）。
- `successThreshold` — 在 `HalfOpen` 狀態下需要成功幾次探測呼叫才會恢復為
  `Closed`（預設為 `1`）。在 `HalfOpen` 狀態下，同一時間只會執行一次探測呼叫；並行呼叫會快速失敗（`'... is testing recovery'`）。
- `volumeThreshold` — 滑動視窗內的最小總呼叫次數（預設為 `10`），
  會在評估失敗次數之前先檢查——若未設定，則至少需要累積 10 次呼叫，5 次失敗才會觸發斷路。
- `slidingWindowSize` — 滾動呼叫視窗的大小（預設為 `100`）。
- `failureRateThreshold` — 當滑動視窗內的失敗*率*（0–100）超過此值時觸發斷路，而非依據絕對失敗次數。
- `requestTimeout` — 選用的單次呼叫逾時時間（毫秒），套用於
  `execute()` 內部（無論成功或失敗，其逾時計時器都會立即清除）。

## 實例獨立狀態 {#per-instance-state}

每個 `CircuitBreaker` 實例都擁有各自獨立的狀態。請為每個想要保護的相依服務建立一個實例：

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

`chargeStripe` 發生失敗時，*只會*開啟 Stripe 的斷路器；
PayPal 仍可正常使用。

## 可觀測性 {#observability}

`CircuitBreaker` 繼承自 `EventEmitter`。它會發送的事件包含
`stateChange`、`success`、`failure`、`rejected` 與 `reset`——並沒有獨立的
`open` / `close` / `halfOpen` 事件。請監聽 `stateChange` 並依據新狀態進行分支處理：

```typescript
breaker.on('stateChange', ({ previousState, newState }) => {
  if (newState === CircuitState.Open)     metrics.recordTyped('counter', 'breaker_open_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.Closed)   metrics.recordTyped('counter', 'breaker_close_total', { app: 'my-api' }, 1);
  if (newState === CircuitState.HalfOpen) log.info('probing recovery');
});

breaker.on('rejected', () => metrics.recordTyped('counter', 'breaker_rejected_total', { app: 'my-api' }, 1));
```

## 讀取狀態 {#reading-state}

```typescript
breaker.getState()             // CircuitState (state is private — use the getter)
breaker.getMetrics()           // CircuitBreakerMetrics — total calls, failures, etc.
```

針對命令式閘道控制與操作人員手動覆寫，斷路器也提供了
`isOpen()`、`recordSuccess()`、`recordFailure()`、`forceOpen()`、
`forceClosed()` 與 `reset()` 方法。

## 與重試機制組合使用 {#composing-with-retry}

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

斷路器在外層，重試在內層。當斷路器處於開啟狀態時，重試不會執行——斷路器會在呼叫 `retry()` 之前就直接拒絕請求。

## 反模式 {#anti-patterns}

- **閾值過低。** 第一次失敗就觸發斷路的斷路器會頻繁震盪。請將
  `failureThreshold` 搭配 `volumeThreshold`（或每個視窗的統計次數）一起使用。
- **`resetTimeout` 過短。** 相依服務尚未恢復，探測呼叫便會失敗，導致斷路器重新開啟。實際的恢復時間通常需要數秒至數分鐘。
- **對不相關的相依服務共用同一個斷路器。** 某個服務的失敗會導致另一個服務的斷路器跟著開啟。請為每個相依服務使用獨立的斷路器。
- **缺乏備援方案。** 每個斷路器都應該有「斷路器開啟時該怎麼辦」的應對策略：回傳快取資料？使用預設值？還是向使用者回傳錯誤？請明確做出決定。
