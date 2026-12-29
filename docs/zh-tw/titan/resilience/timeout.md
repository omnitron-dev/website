---
sidebar_position: 4
id: "zh-tw/titan/resilience/timeout"
slug: "/zh-tw/docs/titan/resilience/timeout"
title: "逾時控制"
description: "有界限的呼叫——每個外部相依項目都需要設定期限。"
locale: "zh-tw"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# 逾時控制 {#timeout}

每次對外部相依項目的呼叫都應該設定逾時。沒有逾時的呼叫可能會永遠卡住，持續佔用請求槽位、連線或工作執行緒。

## `withTimeout()` — 函式用法 {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` 的型別為 `{ timeout: number; errorMessage?: string }`（見 `utils/resilience.ts`）。逾時發生時，`withTimeout` 會以 `name` 為 `'TimeoutError'` 的 `Error` 進行 reject（可使用 `isTimeoutError(e)` 檢查）。一旦傳入的 Promise resolve 或 reject，其內部的期限計時器便會立即清除，因此快速完成的呼叫不會留下未清理的計時器。

底層操作**不會**自動取消——請參閱下方的「取消機制」。

## `@Timeout` — 裝飾器用法 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 匯出了 `Timeout` 方法攔截器：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

將方法主體包裝在逾時控制中。與 `withTimeout` 相同，不會取消底層操作。

## 取消機制 {#cancellation}

不會取消底層操作的逾時機制只是單純*忽略*結果——該操作仍會繼續執行並佔用資源。若要進行協作式取消，請傳入 `AbortSignal`：

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

對於不支援中止機制的函式庫，該操作會在背景執行直到完成；而您的方法仍會直接回傳逾時錯誤。

## 選擇合適的逾時時間 {#choosing-a-timeout}

逾時時間應該大於您預期的最差正常延遲，並加上緩衝空間：

| 操作類型 | 合理範圍 |
| ------------------------------------------ | ----------------- |
| 快取查詢 | 100 ms |
| 叢集內 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間執行的上游服務 | 60 s+ |

過短 → 正常的慢速路徑會頻繁出現誤判逾時。
過長 → 當相依項目卡住時會導致資源耗盡。

先進行量測，再選擇 p99.9 × 2 作為逾時時間。

## 連鎖逾時 {#cascading-timeouts}

呼叫鏈（您的服務 → A → B → C）上的有效逾時是整條鏈中的*最小值*。如果內層的 C 設定了 30 秒逾時，而您的服務設定了 10 秒逾時，使用者會在 10 秒後看到失敗，但 C 其實仍在背景繼續執行。

建議模式：向下傳遞期限。讓內層的逾時時間比外層短一些，並保留適當的緩衝餘裕。

## 偵測逾時 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 反模式 {#anti-patterns}

- **對外呼叫未設定逾時。** 分散式系統中最常見的正式環境缺陷。
- **所有地方都使用相同的逾時時間。** 為快取查詢設定 30 秒逾時毫無意義；為長時間上傳設定 5 秒逾時則會直接失敗。請依照操作特性設定對應的逾時。
- **只設逾時卻未取消操作。** 框架已經回傳錯誤，但操作仍在繼續執行，導致資源不斷累積。請使用中止訊號。
- **捕捉 `TimeoutError` 後繼續執行。** 已逾時的操作仍可能在背景完成。若在捕捉錯誤後繼續執行，當兩條路徑同時運作時可能會產生重複的副作用。

→ 返回[韌性總覽](./overview.md)。
