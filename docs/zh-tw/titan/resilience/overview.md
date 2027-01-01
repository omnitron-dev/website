---
sidebar_position: 1
id: "zh-tw/titan/resilience/overview"
slug: "/zh-tw/docs/titan/resilience/overview"
title: "韌性機制"
description: "防範部分失效 —— 重試、斷路器、逾時與退避。"
locale: "zh-tw"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# 韌性機制 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一小組韌性原語。它們是**函式與類別**，而非裝飾器 —— 專為在呼叫邊界於您的服務方法內部進行組合而設計。

| 原語 | 功能說明 | 頁面 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 計算嘗試之間的延遲時間 | 共用於[重試](./retry.md) |
| `retry()` | 重新嘗試失敗的操作 | [重試](./retry.md) |
| `CircuitBreaker` 類別 | 在發生失敗後停止呼叫後端 | [斷路器](./circuit-breaker.md) |
| `withTimeout()` | 放棄耗時過久的呼叫 | [逾時](./timeout.md) |
| `FailureTracker` | 用於抑制日誌洗版的連續失敗狀態機（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | 原始碼：`utils/failure-tracker.ts` |
| `PeriodicProbe` | 具備受限生命週期的排程背景健康／狀態探測 | 原始碼：`utils/periodic-probe.ts` |
| `ResilientHandle` | 指向不穩定外部資源的自我修復快取控制代碼（發生致命錯誤時自動重建） | 原始碼：`utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 也匯出了兩個方法裝飾器：用於簡單固定延遲重試的 `@Retry`，以及用於搭配錯誤分類器之指數退避的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`。若需可組合的重試 + 斷路器 + 逾時鏈，請使用 `@omnitron-dev/titan/utils` 中的原語。

> **其他 `@omnitron-dev/titan/utils` 匯出項目：** 除了韌性原語之外，相同的子路徑也匯出了 `LRUCache`、`WheelTimer` / `HierarchicalWheelTimer` / `createCacheWheelTimer`、`dependencyBatches` / `DependencyGraphError`、`getAvailablePort` / `isPortAvailable` / `waitForPort`、`safeJsonParse*` / `tryJsonParse` / `safeJsonStringify*`、`isProcessAlive` 與 `fallbackLog`。

## 何時該使用哪一種 {#when-you-need-each}

- **重試（Retry）** —— 適用於暫時性失敗：網路錯誤、503 狀態碼、逾時。請使用 `isOperationalError(e)` 進行分類。
- **斷路器（Circuit breaker）** —— 當重試失敗的相依服務會讓問題惡化時使用。開啟斷路器；讓它冷卻一段時間。
- **逾時（Timeout）** —— 適用於任何外部呼叫。沒有逾時的呼叫可能會永遠卡住，並連帶佔用請求插槽。
- **FailureTracker** —— 當重複執行的背景操作可能會反覆失敗，且您希望透過結構化的連續失敗狀態轉換（`first`、`continuing`、`persistent`、`suppress`、`recovery`）來防止日誌洗版時使用。

這些原語可以相互組合。典型的「對外呼叫」模式如下：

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

- 最外層為逾時 —— 即使是重試也不應延長截止時間。
- 接著為斷路器 —— 若處於開啟狀態，則快速失敗（不進行重試）。
- 最內層為重試 —— 在發生暫時性失敗時重新嘗試。

請直接組合這些原語（如下方範例所示）。請注意，`ResilientHandle` **並非** retry+breaker+timeout 的組合包 —— 它是針對單一外部資源（Redis 用戶端、esbuild sidecar、gRPC 通道）的自我修復快取，當呼叫擲出致命錯誤時，會透過 `factory` 重新建立該執行個體。請參閱 `utils/resilience.ts` 以了解其 API。

## 最小範例 {#the-minimal-example}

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

- [重試](./retry.md) —— 退避策略、`retry()` 函式與 `@Retry` 裝飾器。
- [斷路器](./circuit-breaker.md) —— `CircuitBreaker` 類別語意。
- [逾時](./timeout.md) —— `withTimeout()` 與中止訊號。
