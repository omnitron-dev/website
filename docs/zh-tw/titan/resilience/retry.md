---
sidebar_position: 2
id: "zh-tw/titan/resilience/retry"
slug: "/zh-tw/docs/titan/resilience/retry"
title: "重試"
description: "retry() 函式、@Retry 裝飾器以及退避輔助函式。"
locale: "zh-tw"
canonicalId: "titan/resilience/retry"
canonicalSha256: "4e9cbae4dc2097b5"
---

# 重試 {#retry}

三種重試介面，從最簡單到最具彈性。

## `@Retry` 裝飾器（最簡單） {#the-retry-decorator-simplest}

對方法套用固定延遲的重試。預設嘗試三次，每次間隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 選項       | 預設值 | 效果                         |
| ---------- | ------ | ---------------------------- |
| `attempts` | `3`    | 總嘗試次數（包含第一次執行） |
| `delay`    | `1000` | 各次嘗試之間的毫秒數         |

`@Retry` 會在拋出**任何**錯誤時以固定延遲重試。若需要基於裝飾器的指數退避與錯誤篩選，請使用來自相同 `@omnitron-dev/titan/decorators` 子路徑的 `@Retryable`：

```typescript
import { Retryable } from '@omnitron-dev/titan/decorators';
import { isOperationalError } from '@omnitron-dev/titan/utils';

@Retryable({
  attempts: 4,
  delay:    100,
  maxDelay: 5_000,
  backoff:  2,
  retryOn:  (err) => isOperationalError(err),
})
async fetchUpstream() {
  return await fetch(this.url);
}
```

當你需要針對單次呼叫進行控制、與斷路器組合使用或設定重試回呼函式時，請使用下方說明的 `retry()` 函式來包裝工作內容。

## `retry()` 函式（具彈性） {#the-retry-function-flexible}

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
    onRetry:          (error, attempt, delay) => log.warn({ attempt, delay }, 'retry'),
  },
);
```

`RetryOptions` 的實際型別定義位於 `utils/resilience.ts`。常見設定參數（請注意確切的欄位名稱）：

- `maxRetries` — 最大重試次數（不含第一次嘗試）。預設為 `3`。
- `initialDelay` / `maxDelay` — 延遲上下限（毫秒）。預設為 `100` / `30_000`。
- `backoffMultiplier` — 指數退避的倍率。預設為 `2`。
- `jitterFactor` — 套用於延遲時間的 `0..1` 隨機變異係數。預設為 `0.1`（因此除非設定 `jitterFactor: 0`，否則 `BackoffStrategy.Exponential` 預設就會套用 ±10% 的抖動）。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential | .ExponentialWithJitter`。預設為 `.Exponential`。
- `shouldRetry(error, attempt)` — 錯誤分類判斷函式；預設會重試所有錯誤。
- `onRetry(error, attempt, delay)` — 每次嘗試時觸發的回呼函式。

## `computeBackoff` 輔助函式 {#the-computebackoff-helper}

適用於不適合使用 `retry()` 的自訂重試迴圈：

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff } from '@omnitron-dev/titan/utils';

let attempt = 0;
while (true) {
  try {
    return await fetch(url);
  } catch (e) {
    const delayMs = computeBackoff({
      attempt,            // 0-indexed (0 on first retry, 1 on second, …)
      baseMs: 100,
      maxMs:  5_000,
      factor: 2,          // exponential growth factor (not `multiplier`)
      jitter: 0.25,       // 0..1 fraction (optional `jitterMode`: 'additive' | 'centered')
    });
    if (++attempt >= 3) throw e;
    await delay(delayMs);
  }
}
```

`IBackoffOptions` 也接受 `jitterMode`（`'additive' | 'centered'`）、`minMs` 與 `random`（用於確定性測試）。

`computeBackoff` 亦提供與 `@omnitron-dev/titan-pm` 共用的統一第二組多載：`computeBackoff(attempt: number, config?: BackoffConfig): number`（`attempt` 從 1 開始計數，回傳整數毫秒；`BackoffConfig` 接受 `type: 'fixed' | 'linear' | 'exponential'`〔預設 `'exponential'`〕、`initial`〔預設 `300` 毫秒〕、`max`〔預設 `30_000` 毫秒〕、`factor`〔指數退避預設為 `2`，線性退避預設為 `1`〕，以及對稱的 `jitter`〔預設 `0`〕）。

## 重試策略登錄庫 {#retry-strategies-registry}

`utils/retry.ts` 匯出了一組具名策略工廠函式：

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';

const nextDelay = createRetryDelayFn(RetryStrategies.aggressive());
```

`RetryStrategies` 提供多個具名工廠方法（`aggressive`、`conservative`、`immediate`、`linear`、`fibonacci`、`none`、`exponential`），會回傳 `RetryStrategyConfig` 物件——請將回傳的設定傳入 `createRetryDelayFn()` 或 `calculateStrategyDelay()`。

## 何時不應重試 {#when-not-to-retry}

- **驗證失敗。** 重試只會再次失敗。
- **驗證授權失敗（401、403）。** 結果不會因為重試而改變。
- **非冪等性安全的操作。** 除非具備冪等金鑰，否則不應重試會建立資源的 POST 請求。

預設情況下，`retry()` 會設定 `shouldRetry = () => true`，因此除非你傳入判斷函式，否則它會重試**每一個**拋出的錯誤。請務必傳入 `shouldRetry: isOperationalError`（來自 `@omnitron-dev/titan/utils`），以便在遇到驗證與授權失敗時立即停止，並使用後端支援的冪等金鑰來包裝對冪等性敏感的寫入操作。

## 與斷路器組合使用 {#compose-with-a-circuit-breaker}

沒有搭配斷路器的重試可能會持續衝擊發生故障的後端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

當斷路器處於開啟狀態時，重試會快速失敗——完全不會呼叫後端，因此不會造成指數級的請求堆積。

## 反模式 {#anti-patterns}

- **無限制重試。** 請務必使用 `maxRetries` 設定上限。
- **對所有錯誤都重試。** 請務必提供 `shouldRetry` 判斷函式（建議使用 `isOperationalError`，因為內建預設行為會重試所有錯誤）。
- **沒有退避機制。** 立即重試會引發驚群效應（thundering herd）。請使用其中一種具名策略。
- **沒有抖動。** 多個用戶端同步重試會產生流量突波。請設定非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
