---
sidebar_position: 1
id: "zh-tw/titan/resilience/overview"
slug: "/zh-tw/docs/titan/resilience/overview"
title: "韌性"
description: "防禦部分故障——重試、斷路器、逾時與退避機制。"
locale: "zh-tw"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# 韌性 {#resilience}

Titan 在 `@omnitron-dev/titan/utils` 中提供了一組精簡的韌性基礎元件。它們是**函式與類別**，而非裝飾器——設計用於在呼叫邊界處直接組合進您的服務方法中。

| 基礎元件 | 用途 | 頁面 |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | 計算兩次嘗試之間的延遲時間 | 於[重試](./retry.md)中共用 |
| `retry()` | 重新嘗試失敗的操作 | [重試](./retry.md) |
| `CircuitBreaker` 類別 | 在發生錯誤後停止呼叫後端服務 | [斷路器](./circuit-breaker.md) |
| `withTimeout()` | 放棄執行時間過長的呼叫（期限競速可使用 `raceWithDeadline`） | [逾時](./timeout.md) |
| `FailureTracker` | 用於抑制重複日誌洗版的連續失敗狀態機（`first` / `continuing` / `persistent` / `suppress` / `recovery`） | 原始碼：`utils/failure-tracker.ts` |
| `PeriodicProbe` | 具備受控生命週期的排程背景健康 / 狀態探測器 | 原始碼：`utils/periodic-probe.ts` |
| `ResilientHandle` | 指向不穩定外部資源的自癒式快取控制代碼（發生嚴重錯誤時自動重建） | 原始碼：`utils/resilience.ts` |

`@omnitron-dev/titan/decorators` 亦匯出了兩個方法裝飾器：用於簡單固定延遲重試的 `@Retry`，以及用於搭配錯誤分類器進行指數退避重試的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`。若需可組合的重試 + 斷路器 + 逾時鏈，請使用 `@omnitron-dev/titan/utils` 提供的基礎元件。

## 各元件適用時機 {#when-you-need-each}

- **重試（Retry）** — 適用於暫時性失敗：網路錯誤、503 狀態碼、逾時。請使用 `isOperationalError(e)` 進行分類。
- **斷路器（Circuit breaker）** — 當重試已失效的相依服務會讓問題更嚴重時使用。開啟斷路器，讓其冷卻恢復。
- **逾時（Timeout）** — 適用於任何外部呼叫。沒有逾時設定的呼叫可能會永遠掛起，連帶佔用一個請求插槽。
- **FailureTracker** — 當週期性的背景操作可能反覆失敗，且您希望透過結構化的連續失敗狀態轉換（`first`、`continuing`、`persistent`、`suppress`、`recovery`）來防止日誌洗版時使用。

這些元件可以相互組合。一個典型的「對外呼叫」模式如下：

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

- 最外層是逾時 — 即使經過重試，也不應延長整體期限。
- 接著是斷路器 — 若已開啟，則快速失敗（不進行重試）。
- 最內層是重試 — 針對暫時性失敗重新嘗試。

請直接組合這些基礎元件（如下方範例所示）。請注意，`ResilientHandle` **並非**「重試 + 斷路器 + 逾時」的整合包裝——它是針對單一外部資源（例如 Redis 用戶端、esbuild sidecar、gRPC 通道）的自癒式快取，當呼叫拋出嚴重錯誤時，會透過 `factory` 重新建立實例。其 API 請參閱 `utils/resilience.ts`。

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

- [重試](./retry.md) — 退避策略、`retry()` 函式與 `@Retry` 裝飾器。
- [斷路器](./circuit-breaker.md) — `CircuitBreaker` 類別語意。
- [逾時](./timeout.md) — `withTimeout()` 與中止訊號（abort signals）。
