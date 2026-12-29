---
sidebar_position: 4
id: "zh-tw/titan/resilience/timeout"
slug: "/zh-tw/docs/titan/resilience/timeout"
title: "逾時"
description: "有界呼叫 — 每個外部相依項目都需要設定截止時間。"
locale: "zh-tw"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# 逾時 {#timeout}

每次對外部相依項目的呼叫都應該設定逾時。沒有逾時的呼叫可能會無限期掛起，持續佔用請求插槽、連線或工作執行緒。

## `withTimeout()` — 函式 {#withtimeout--the-function}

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

`TimeoutOptions` 為 `{ timeout: number; errorMessage?: string }`（請參閱 `utils/resilience.ts`；若要手動建立相符的逾時錯誤，請使用 `createTimeoutError(message)`）。發生逾時時，`withTimeout` 會以 `name` 為 `'TimeoutError'` 的 `Error` 拒絕該 Promise（可透過 `e instanceof Error && isTimeoutError(e)` 檢查）。一旦傳入的 Promise 解析或拒絕，其內部的截止時間計時器便會立即清除，因此快速完成的呼叫不會留下未結束的計時器。

底層操作**不會**自動取消 — 請參閱下方的「取消機制」。

## `@Timeout` — 裝飾器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 匯出了 `Timeout` 方法攔截器（預設為 `ms: 5_000`，到期時會擲出 `@omnitron-dev/titan/decorators` 的 `TimeoutError` 類別）：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

將方法主體包裝在逾時控制中。與 `withTimeout` 相同，它不會取消底層操作。

## 取消機制 {#cancellation}

不會取消底層操作的逾時機制只是單純*忽略*結果 — 該操作仍會繼續執行並佔用資源。若要實現協作式取消，請傳入 `AbortSignal`：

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

對於不支援中止操作的程式庫，該操作會在背景執行直到完成。但您的方法仍會回傳逾時錯誤。

## 選擇合適的逾時時間 {#choosing-a-timeout}

逾時時間應大於您預期的最差正常延遲時間，並保留適當的緩衝空間：

| 操作 | 合理範圍 |
| ------------------------------------------ | ----------------- |
| 快取查詢 | 100 ms |
| 叢集內 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間執行的上游服務 | 60 s+ |

過短 → 正常但較慢的路徑會發生誤判逾時。
過長 → 當相依項目掛起時會導致資源耗盡。

先進行量測，再選擇 p99.9 × 2 作為逾時時間。

## 連鎖逾時 {#cascading-timeouts}

呼叫鏈（您的服務 → A → B → C）的整體逾時時間取決於整條鏈中的*最小值*。如果內層的 C 設定了 30 秒逾時，而您的服務設定了 10 秒逾時，使用者會在 10 秒後看到失敗，而 C 卻仍在背景繼續執行。

建議模式：向下傳遞截止時間，並讓內層的逾時時間比外層短一些，保留適當的緩衝差額。

## 偵測逾時 {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## 反模式 {#anti-patterns}

- **所有出站呼叫皆未設定逾時。** 這是分散式系統中最常見的正式環境錯誤。
- **到處使用相同的逾時時間。** 在快取查詢上設定 30 秒逾時毫無意義；而在長時間上傳作業上設定 5 秒逾時則會導致功能異常。請根據操作特性設定合適的數值。
- **只設定逾時卻沒有取消機制。** 框架雖然回傳了錯誤，但操作仍在繼續執行，導致資源不斷累積。請使用中止訊號（abort signals）。
- **攔截 `TimeoutError` 後繼續執行。** 已逾時的操作仍可能在背景完成。攔截錯誤並繼續執行可能會在兩條路徑都運行時產生重複的副作用。

→ 返回[韌性概觀](./overview.md)。
