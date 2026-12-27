---
sidebar_position: 1
id: "zh-tw/titan/resilience/overview"
slug: "/zh-tw/docs/titan/resilience/overview"
title: "韌性機制"
description: "防範局部故障 —— 重試、斷路器、逾時與退避策略。"
locale: "zh-tw"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# 韌性機制 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一組精簡的韌性基礎元件。它們是**函式與類別**，而非裝飾器 —— 專為在服務方法的呼叫邊界內進行組合而設計。

| 基礎元件 | 用途 | 頁面 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 計算兩次嘗試之間的延遲時間 | 共用於[重試](./retry.md) |
| `retry()` | 重新嘗試失敗的操作 | [重試](./retry.md) |
| `CircuitBreaker` 類別 | 在連續失敗後停止呼叫後端 | [斷路器](./circuit-breaker.md) |
| `withTimeout()` | 放棄耗時過久的呼叫 | [逾時](./timeout.md) |
| `FailureTracker` | 滑動視窗錯誤計數 | 原始碼：`utils/failure-tracker.ts` |
| `ResilientHandle` | 針對不穩定外部資源的自我修復快取控制代碼（發生致命錯誤時自動重建） | 原始碼：`utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 中也提供了一個 `@Retry` 裝飾器，可用於對方法進行簡單的固定延遲重試 —— 但它的設計刻意保持極簡（不支援指數退避，也不支援錯誤分類器）。若需要更進階的韌性控制，請使用 `utils/` 提供的基礎元件。

## 各自適用的時機 {#when-you-need-each}

- **重試（Retry）** — 適用於暫時性故障：網路錯誤、503 回應、逾時。可使用 `isOperationalError(e)` 來進行分類。
- **斷路器（Circuit breaker）** — 當重試失敗的相依性只會讓問題惡化時使用。開啟斷路器；讓它冷卻恢復。
- **逾時（Timeout）** — 適用於任何外部呼叫。沒有逾時限制的呼叫可能會永遠卡住，進而耗盡請求插槽。
- **FailureTracker** — 當你需要以滑動視窗統計錯誤次數來實作自訂邏輯時使用（例如依據近期錯誤率動態限流）。

這些元件可以相互組合。典型的「對外呼叫」模式如下：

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

- 逾時置於最外層 —— 即使是重試也不應該延長總期限。
- 接著是斷路器 —— 若已開啟，立即快速失敗（不進行重試）。
- 重試置於內層 —— 針對暫時性故障重新嘗試。

請直接組合這些基礎元件（如下方範例所示）。請注意，`ResilientHandle` **並非**重試＋斷路器＋逾時的整合封裝 —— 它是針對單一外部資源（例如 Redis 用戶端、esbuild sidecar、gRPC 通道）的自我修復快取，當呼叫拋出致命錯誤時，會透過 `factory` 重新建立實例。其 API 請參閱 `utils/resilience.ts`。

## 最簡範例 {#the-minimal-example}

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

## 延伸閱讀 {#read-on}

- [重試](./retry.md) — 退避策略、`retry()` 函式與 `@Retry` 裝飾器。
- [斷路器](./circuit-breaker.md) — `CircuitBreaker` 類別語意。
- [逾時](./timeout.md) — `withTimeout()` 與中止訊號（abort signals）。
