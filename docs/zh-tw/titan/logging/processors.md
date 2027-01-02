---
sidebar_position: 3
id: "zh-tw/titan/logging/processors"
slug: "/zh-tw/docs/titan/logging/processors"
title: "日誌處理器"
description: "ILogProcessor 管線（轉換 / 捨棄、子日誌記錄器繼承）及其與 Pino 原生 redact 的關聯。"
locale: "zh-tw"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# 日誌處理器 {#log-processors}

請先閱讀這段重點：**處理器是一個函式式、位於熱路徑（hot-path）上的管線。**
每一個已註冊的 `ILogProcessor` 都會在每一行日誌上執行——透過 Pino 的 `logMethod` 掛鉤，該掛鉤會由根日誌記錄器**以及**所有子日誌記錄器繼承。每個處理器要嘛**轉換**該筆日誌紀錄（回傳修改後的物件），要嘛將該日誌完全**捨棄**（回傳 `null`/`undefined`）。遮罩處理有兩種可行方式：Pino 原生的 `redact` 選項（建議用於簡單的路徑遮罩）以及 `RedactionProcessor`（用於任意轉換或捨棄邏輯）。

## 管線的運作方式 {#how-the-pipeline-runs}

`LoggerService` 在建置根日誌記錄器時，會將此管線安裝為 Pino 的 `logMethod` 掛鉤
（位於 `packages/titan/src/modules/logger/logger.service.ts` 的 `LoggerService.initialize` 中的 `logMethod` 掛鉤）。由於該掛鉤位於根日誌記錄器上，**每個子日誌記錄器都會繼承它**——處理器會套用至所有地方，而不僅限於根日誌記錄器。

對於每一次日誌呼叫，服務都會建構處理器所看到的紀錄物件、依序執行每個處理器，接著要嘛捨棄該日誌，要嘛將（可能經過轉換的）欄位轉交回 Pino
（`LoggerService.runProcessors`）。紀錄物件的結構如下：

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

管線執行完畢後，在呼叫前會移除 `level`/`time`/`msg`，因為它們是由 **pino 管理**的——pino 會在內部重新發出自己的值
（於 `runProcessors` 中）。頂層的 `Error` 會保留為原始物件，以便 Pino 原生的錯誤序列化器仍能套用
（同樣位於 `runProcessors` 中）。

**快速路徑。** 若未註冊任何處理器，該掛鉤只會執行一次長度檢查並直接透傳（掛鉤中的 `processors.length === 0` 提前返回），因此常見情況下仍維持 Pino 的原生開銷——零額外成本。

**動態註冊。** 處理器清單會在**每次記錄日誌時以參考方式讀取**，因此在初始化後呼叫 `LoggerService.addProcessor()` 會在下一行日誌生效（`LoggerService.addProcessor`，清單於 `runProcessors` 內部取用）。你也可以在啟動時透過 `LoggerModule.forRoot({ processors })` 進行註冊。

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## `ILogProcessor` 介面 {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

處理器只包含單一 `process(log)` 方法，回傳轉換後的日誌物件，或回傳 `null`/`undefined` 以捨棄該筆紀錄
（位於 `logger.types.ts` 的 `ILogProcessor` 介面）。處理器會依註冊順序執行；第一個回傳 `null`/`undefined` 的處理器會短路中斷後續處理器，且不輸出任何內容（`runProcessors`）。

## 遮罩處理 {#redaction}

遮罩處理有兩種可行方式——請依需求選擇：

- **`redact` 選項（建議用於簡單的路徑遮罩）。** Pino 內建的遮罩功能，透過模組選項設定，會在熱路徑上的 Pino 序列化過程中執行。它針對 Pino 進行了最佳化，並支援 `*` 萬用字元與方括號語法。詳見下文。
- **處理器（用於任意轉換或捨棄邏輯）。** 當你需要條件式遮罩、跨欄位邏輯、計算值或捨棄日誌時，請使用 `ILogProcessor` 管線。內建的 `RedactionProcessor`（見下文）是其中較簡單的範例。

### `redact`（Pino 原生） {#redact-pino-native}

設定 `redact` 模組選項。`LoggerService` 在建置根日誌記錄器時會將其直接轉交給 Pino（`LoggerService.initialize` 中的 `redact`）：

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

這是 Pino 內建的遮罩功能，因此：

- 它使用 **Pino 路徑語法**，包含 `*` 萬用字元與方括號語法（`headers["x-api-key"]`）。
- 符合的值預設會被替換為 `[Redacted]`。在 `ILoggerModuleOptions` 中，`redact` 的型別為 `string[]`——若需要自訂遮罩字元或移除鍵值，請使用自訂的 `ILogProcessor`（傳遞 Pino 的 `{ paths, censor, remove }` 物件形式需要明確的型別轉型）。
- 它在實際熱路徑上的 Pino 序列化過程中執行，適用於每一行日誌——包含子日誌記錄器。

你也可以透過 `ConfigService` 在 `logger.redact` 鍵值下提供此清單，`LoggerService` 會在啟動時讀取它
（於 `LoggerService.getConfiguration` 中）。**請依應用程式各自設定清單**——Titan 預設不會遮罩任何內容（`LoggerService.initialize` 中的 `redact: config.redact || []`），因為何謂敏感資料取決於具體專案。

> **遮罩處理是縱深防禦，而非主要控制手段。** 它用來攔截意外漏網的欄位，並非允許你將機密資訊寫入日誌的通行證。
> 一開始就不該將憑證放入日誌呼叫中。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` 已匯出並實作了 `ILogProcessor`。其建構函式接收一個**位置參數** `string[]`（點分隔路徑陣列，而非選項物件），而 `process()` 會走訪每個路徑並將符合的葉節點替換為字面字串 `'[REDACTED]'`。路徑僅限於字面點分隔區段——此類別**不支援 `*` 萬用字元**
（原始碼：位於 `logger.module.ts` 的 `RedactionProcessor`）：

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

透過 `forRoot({ processors })` 註冊後，它**確實**會遮罩你的日誌——它像其他處理器一樣在熱路徑上執行。對於單純的路徑遮罩，建議優先使用 Pino 的 `redact` 選項（它針對 Pino 進行了最佳化，且支援萬用字元與自訂遮罩字串）；當你需要處理器管線的額外能力（條件邏輯、捨棄）時，再選用此處理器。

## 其他塑形機制 {#other-shaping-mechanisms}

- **若要豐富**每一行日誌的靜態欄位，你也可以使用 `base`
  （`forRoot({ base: { region, version } })`）或 `setContext(...)`，
  兩者都會流入 Pino 的 bindings——當欄位為常數時，比撰寫處理器更簡潔。
- **若要加入每個請求的上下文**（追蹤 ID、使用者 ID），請綁定一個**子日誌記錄器**——參閱[子日誌記錄器](./child-loggers.md)。這是附加作用域欄位的慣用方式。
- **若要依層級過濾**，請設定日誌層級（`forRoot({ level })` 或 `setLevel`）；Pino 會在序列化前捨棄低於門檻的紀錄——對於純粹的層級篩選而言，這比使用會捨棄日誌的處理器更省資源。

## 美化輸出 {#pretty-output}

適合人類閱讀的開發輸出屬於 Pino 的範疇，而非處理器的職責。有關模組的美化列印處理方式（透過 pino-pretty）以及如何選擇 JSON 與美化輸出，請參閱[日誌概觀](./overview.md)。

## 反模式 {#anti-patterns}

- **在層級篩選即可勝任時使用會捨棄日誌的處理器。** 若要抑制整個層級，請設定 `level`——Pino 會在序列化前捨棄低於門檻的紀錄，這比執行回傳 `null` 的處理器更有效率。
- **在 `process()` 中執行繁重工作。** 它會在每一行日誌上執行（於層級過濾之後）。請保持輕量；將高成本的傳送作業交由位於熱路徑之外執行的[傳輸器](./transports.md)處理。
- **將遮罩處理視為唯一的隱私防護。** 它只是縱深防禦的一環。從一開始就不要將機密資訊寫入日誌。
- **為常數欄位使用處理器。** 靜態值應放在 `base` 或 `setContext`；每個作用域的值應放在子日誌記錄器上，而非全域轉換。
