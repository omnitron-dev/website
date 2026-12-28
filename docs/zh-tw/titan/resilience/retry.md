---
sidebar_position: 2
id: "zh-tw/titan/resilience/retry"
slug: "/zh-tw/docs/titan/resilience/retry"
title: "重試"
description: "retry() 函式、@Retry 裝飾器與退避輔助函式。"
locale: "zh-tw"
canonicalId: "titan/resilience/retry"
canonicalSha256: "6e53d1c69345ab35"
---

# 重試 {#retry}

三種重試介面，依序從最簡單到最具彈性。

## `@Retry` 裝飾器（最簡單） {#the-retry-decorator-simplest}

在方法上使用固定延遲重試。預設嘗試三次，每次間隔 1000 毫秒。

```typescript
import { Retry } from '@omnitron-dev/titan/decorators';

@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

| 選項       | 預設值  | 效果                           |
| ---------- | ------- | ------------------------------ |
| `attempts` | `3`     | 總嘗試次數（包含第一次嘗試）   |
| `delay`    | `1000`  | 兩次嘗試之間的間隔時間（毫秒） |

`@Retry` 會在擲出**任何**錯誤時進行重試——裝飾器中沒有錯誤分類器。如果您只需要針對特定錯誤（暫時性錯誤）進行重試，請自行使用下方說明的 `retry()` 函式來包裝您的工作。

## `retry()` 函式（具彈性） {#the-retry-function-flexible}

匯入自 `@omnitron-dev/titan/utils`：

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

`RetryOptions` 的實際型別定義位於 `utils/resilience.ts`。常見設定項目（請注意確切的欄位名稱）：

- `maxRetries` — 最大重試次數（不包含第一次嘗試）。預設為 `3`。
- `initialDelay` / `maxDelay` — 延遲上下限（毫秒）。預設為 `100` / `30_000`。
- `backoffMultiplier` — 指數退避的倍率。預設為 `2`。
- `jitterFactor` — 套用於延遲時間的 `0..1` 隨機變異係數。預設為 `0.1`。
- `backoffStrategy` — `BackoffStrategy.Fixed | .Linear | .Exponential |
  .ExponentialWithJitter`。預設為 `.Exponential`。
- `shouldRetry(error, attempt)` — 分類器述詞函式；預設會重試所有錯誤。
- `onRetry(error, attempt, delay)` — 每次嘗試時觸發的回呼函式。

## `computeBackoff` 輔助函式 {#the-computebackoff-helper}

適用於 `retry()` 不符合需求時的自訂重試迴圈：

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

`IBackoffOptions` 涵蓋具備抖動（jitter）的指數退避——與 `retry()` 內部使用的數學計算相同。

## 重試策略登錄表 {#retry-strategies-registry}

`utils/retry.ts` 提供了更豐富的具名策略系列：

```typescript
import {
  RetryStrategies,
  calculateStrategyDelay,
  createRetryDelayFn,
  addJitter,
  getFibonacciDelay,
} from '@omnitron-dev/titan/utils';
```

`RetryStrategies` 是具名延遲函式的登錄表（指數、線性、固定、費波那契、自訂）。當您想透過設定檔以名稱套用策略時即可使用。

## 何時不應重試 {#when-not-to-retry}

- **驗證失敗。** 重試後依然會失敗。
- **驗證與授權失敗（401、403）。** 重試不會改變結果。
- **不具冪等性的操作。** 建立資源的 POST 請求不應重試，除非您有使用冪等性金鑰（idempotency key）。

預設情況下，`retry()` 會設定 `shouldRetry = () => true`，因此除非您傳入述詞函式，否則它會重試**每一個**擲出的錯誤。請務必傳入 `shouldRetry: isOperationalError`（來自 `@omnitron-dev/titan/utils`），以在驗證與授權失敗時立即停止，並為具冪等性敏感的寫入操作加上後端支援的冪等性金鑰。

## 與斷路器組合使用 {#compose-with-a-circuit-breaker}

沒有搭配斷路器的重試可能會持續衝擊已發生故障的後端：

```typescript
import { CircuitBreaker, retry, isOperationalError } from '@omnitron-dev/titan/utils';

const breaker = new CircuitBreaker({ failureThreshold: 5, resetTimeout: 60_000 });

await breaker.execute(() =>
  retry(() => callBackend(), { maxRetries: 3, shouldRetry: isOperationalError }),
);
```

當斷路器處於開啟狀態（open）時，重試會快速失敗——不會實際呼叫後端，因此不會造成指數級的請求堆積。

## 反模式 {#anti-patterns}

- **無上限的重試。** 請務必使用 `maxRetries` 設定上限。
- **對所有錯誤都重試。** 請務必提供 `shouldRetry` 述詞函式（建議使用 `isOperationalError`，因為內建預設行為會重試所有錯誤）。
- **沒有退避機制。** 立即重試會引發驚群效應（thundering herd）。請使用其中一種具名策略。
- **沒有抖動（jitter）。** 來自大量用戶端的同步重試會產生流量突波。請設定非零的 `jitterFactor`（例如 `0.3`），或使用 `BackoffStrategy.ExponentialWithJitter`。
