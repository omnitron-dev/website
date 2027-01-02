---
sidebar_position: 4
id: "zh-tw/titan/resilience/timeout"
slug: "/zh-tw/docs/titan/resilience/timeout"
title: "逾時"
description: "有界限的呼叫 — 每個外部相依項目都需要設定截止期限。"
locale: "zh-tw"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# 逾時 {#timeout}

每次呼叫外部相依項目都應該設定逾時。沒有設定逾時的呼叫可能會永遠卡住，持續佔用請求槽位、連線與背景工作執行緒。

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

`TimeoutOptions` 的型別為 `{ timeout: number; errorMessage?: string }`（請參閱 `utils/resilience.ts`；若要手動建立對應的逾時錯誤，請使用 `createTimeoutError(operation, timeoutMs)`）。發生逾時時，`withTimeout` 會以一個 `name` 為 `'TimeoutError'` 的 `Error` 拒絕（請透過 `e instanceof Error && isTimeoutError(e)` 檢查）。一旦傳入的 Promise 解析或拒絕，其內部的截止計時器就會立即清除，因此快速完成的呼叫不會留下待處理的計時器。

底層作業**不會**自動取消 — 請參閱下方的「取消作業」。

## `@Timeout` — 裝飾器用法 {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` 匯出了 `Timeout` 方法攔截器（預設為 `ms: 5_000`，到期時會擲出 `@omnitron-dev/titan/decorators` 的 `TimeoutError` 類別）：

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

將方法主體包裝在逾時限制中。與 `withTimeout` 相同，不會取消底層作業。

## 取消作業 {#cancellation}

無法取消底層作業的逾時機制只是*忽略*了結果 — 該作業仍會繼續執行並佔用資源。若要實現協作式取消，請傳入 `AbortSignal`：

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

對於不支援中止機制的函式庫，該作業會在背景持續執行直到完成。無論如何，您的方法都會回傳逾時錯誤。

## 選擇合適的逾時時間 {#choosing-a-timeout}

逾時時間應該大於您預期的最差正常延遲，並加上緩衝空間：

| 作業類型 | 合理範圍 |
| --- | --- |
| 快取查詢 | 100 ms |
| 叢集內 RPC | 1–5 s |
| 外部 HTTP API | 5–30 s |
| 長時間執行的上游服務 | 60 s+ |

太短 → 正常的慢速路徑會發生誤判逾時。
太長 → 當相依項目卡住時會導致資源耗盡。

請先進行量測；將逾時時間設為 p99.9 × 2。

## 串聯逾時 {#cascading-timeouts}

呼叫鏈（您的服務 → A → B → C）的整體逾時取決於該鏈上的*最小值*。如果內層的 C 設定了 30 s 逾時，而您的服務設定了 10 s 逾時，使用者在 10 s 時就會看到失敗，但 C 仍然會在背景繼續執行。

建議模式：向下傳遞截止期限。讓內層的逾時時間比外層短一些，並保留適當差距。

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

- **對外呼叫未設定逾時。** 這是分散式系統在正式環境中最常見的錯誤。
- **到處使用相同的逾時設定。** 對快取查詢設定 30 s 逾時毫無意義；對長時間上傳設定 5 s 逾時則會導致無法完成。請依據作業特性設定合適的逾時時間。
- **只設逾時卻不取消作業。** 框架雖然回傳了錯誤，作業卻仍在執行，資源會持續累積。請搭配中止訊號使用。
- **捕捉 `TimeoutError` 後繼續執行。** 已逾時的作業仍可能在背景完成。捕捉該錯誤並繼續執行，可能會在兩條路徑同時運作時產生重複的副作用。

→ 返回[韌性概觀](./overview.md)。
