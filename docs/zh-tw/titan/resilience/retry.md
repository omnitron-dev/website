---
sidebar_position: 2
id: "zh-tw/titan/resilience/retry"
slug: "/zh-tw/docs/titan/resilience/retry"
title: "重試"
description: "retry() 函式、@Retry 裝飾器與退避輔助工具。"
locale: "zh-tw"
canonicalId: "titan/resilience/retry"
canonicalSha256: "29ac66d39ac77f95"
---

# 重試 {#retry}

三種重試介面，從最簡單到最具彈性。

## `@Retry` 裝飾器（最簡單） {#the-retry-decorator-simplest}

為方法提供固定延遲重試。預設嘗試 3 次，每次間隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 選項 | 預設值 | 效果 |
| ---------- | ------- | --------------------------------------- |
| `attempts` | `3` | 總嘗試次數（包含第一次嘗試） |
| `delay` | `1000` | 兩次嘗試之間的毫秒數 |

`@Retry` 會針對**任何**拋出的錯誤進行重試 —— 裝飾器本身不提供分類器。如果你只需要針對特定錯誤（暫時性錯誤）進行重試，請使用下方說明的 `retry()` 函式自行包裹執行邏輯。

## `retry()` 函式（最彈性） {#the-retry-function-flexible}

來自 `@omnitron-dev/titan/utils`：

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

`RetryOptions` 的實際型別定義位於 `utils/resilience.ts`。常見設定選項（請留意確切的欄位名稱）：

- `maxRetries` — 最大重試次數（不包含第一次嘗試）。預設為 `3`。
- `initialDelay` / `maxDelay` — 延遲時間上下限（毫秒）。預設為 `100` / `30_000`。
- `backoffMultiplier` — 指數退避的倍率。預設為 `2`。
- `jitterFactor` — 套用於延遲時間的 `0..1` 隨機變異係數。預設為 `0.1`。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。預設為 `.Exponential`。
- `shouldRetry(error, attempt)` — 分類述詞函式；預設會對所有錯誤進行重試。
- `onRetry(error, attempt, delay)` — 每次重試時觸發的回呼函式。

## `computeBackoff` 輔助函式 {#the-computebackoff-helper}

適用於 `retry()` 無法滿足的自訂重試迴圈：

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

`IBackoffOptions` 涵蓋了具抖動（jitter）的指數退避 —— 與 `retry()` 內部使用的數學計算相同。

## 重試策略登錄表 {#retry-strategies-registry}

`utils/retry.ts` 匯出了一組更豐富的具名策略集合：

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` 是具名延遲函式的登錄表（指數、線性、固定、費波那契、自訂）。當你想從設定檔依名稱套用策略時相當實用。

## 何時「不」應該重試 {#when-not-to-retry}

- **驗證失敗。** 重試一樣會再次失敗。
- **驗證與授權失敗（401、403）。** 重試不會改變結果。
- **非冪等性操作。** 建立資源的 POST 請求不應重試，除非你有使用冪等鍵（idempotency key）。

預設的 `shouldRetry: (e) => isOperationalError(e)` 會處理前兩種情況。第三種則由你負責 —— 請以你的後端支援的冪等鍵來包裹對冪等性敏感的呼叫。

## 與斷路器組合使用 {#compose-with-a-circuit-breaker}

沒有搭配斷路器的重試可能會壓垮已經故障的後端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

當斷路器開啟時，重試會立即快速失敗 —— 完全不會呼叫後端，因此不會造成指數級的請求堆積。

## 反模式 {#anti-patterns}

- **無上限重試。** 請務必使用 `maxRetries` 設定上限。
- **對所有錯誤都重試。** 請使用 `shouldRetry` 述詞（`isOperationalError` 是安全的預設選項）。
- **沒有退避機制。** 立即重試會引發驚群效應（thundering herd）。請使用其中一種具名退避策略。
- **沒有抖動（jitter）。** 多個用戶端同步重試會產生瞬間流量尖峰。請設定非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
