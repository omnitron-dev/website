---
sidebar_position: 4
id: "zh-tw/titan/resilience/timeout"
slug: "/zh-tw/docs/titan/resilience/timeout"
title: "逾時"
description: "有界限的呼叫——每個外部相依性都需要一個期限。"
locale: "zh-tw"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# 逾時 {#timeout}

每次對外部相依性的呼叫都應該設定逾時。沒有設定逾時的呼叫可能會永遠卡住，持續佔用請求插槽、連線或工作執行緒。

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

`TimeoutOptions` 的型別為 `{ timeout: number; errorMessage?: string }`（請參閱 `utils/resilience.ts`）。發生逾時時，`withTimeout` 會拒絕並擲出一個 `name` 為 `'TimeoutError'` 的 `Error`（可使用 `isTimeoutError(e)` 檢查）。

底層操作**不會**自動取消——請參閱下方的「取消」章節。

## `@Timeout` — 裝飾器 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 匯出了一個 `Timeout` 方法攔截器：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

將方法主體包裝在逾時控制中。與 `withTimeout` 相同，它不會取消底層操作。

## 取消 {#cancellation}

如果逾時不會取消底層操作，它就只是*忽略*結果——操作仍會繼續執行並佔用資源。若要進行協作式取消，請傳入 `AbortSignal`：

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

對於不支援中止（abort）的函式庫，操作會在背景繼續執行至完成，但你的方法仍會直接回傳逾時錯誤。

## 選擇逾時時間 {#choosing-a-timeout}

逾時時間應該長於你預期的最差正常延遲，再加上緩衝空間：

| 操作 | 合理範圍 |
| ------------------------------------------ | ----------------- |
| 快取查詢 | 100 ms |
| 叢集內 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間執行的上游服務 | 60 s+ |

太短 → 在正常的慢速路徑上產生誤判逾時。
太長 → 當相依性卡住時導致資源耗盡。

請先進行量測；建議將逾時設定在 p99.9 × 2。

## 串聯逾時 {#cascading-timeouts}

呼叫鏈（你的服務 → A → B → C）的整體逾時是整條鏈上的*最小值*。如果內層的 C 有 30 s 的逾時，而你的服務有 10 s 的逾時，使用者在 10 s 時就會看到錯誤，但 C 仍然在背景繼續執行。

建議模式：向下傳遞截止期限。讓內層的逾時時間比外層更短，並保留一定餘裕。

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

- **對外呼叫未設定逾時。** 這是分散式系統中最常見的正式環境錯誤。
- **所有地方都使用相同的逾時時間。** 對快取查詢設定 30 s 逾時毫無意義；對大型檔案上傳設定 5 s 逾時則會無法運作。請根據操作特性設定。
- **有逾時但沒有取消機制。** 框架雖然回傳了，但操作仍在背景繼續執行，導致資源不斷累積。請使用 abort signal。
- **捕捉 `TimeoutError` 後繼續執行。** 已逾時的操作仍可能在背景完成。捕捉後繼續執行可能會在兩條路徑都完成時產生重複的副作用。

→ 返回[彈性概觀](./overview.md)。
