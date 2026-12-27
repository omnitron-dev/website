---
sidebar_position: 3
id: "zh-tw/titan/logging/processors"
slug: "/zh-tw/docs/titan/logging/processors"
title: "日誌處理器"
description: "ILogProcessor 管線（轉換／捨棄、子記錄器繼承）以及其與 Pino 原生 redact 選項的關係。"
locale: "zh-tw"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# 日誌處理器 {#log-processors}

請先閱讀這段重點：**處理器是一個函式式的熱路徑（hot-path）管線。**
每一個已註冊的 `ILogProcessor` 都會在每一行日誌上執行——透過
Pino 的 `logMethod` 掛鉤，該掛鉤會由根記錄器**以及**所有子記錄器繼承。每個處理器要嘛**轉換**該筆記錄（回傳修改後的物件），要嘛完全**捨棄**該筆日誌（回傳 `null`/`undefined`）。遮罩有兩條可行路徑：Pino 原生的 `redact` 選項（建議用於簡單的路徑遮罩）以及 `RedactionProcessor`（用於任意的轉換／捨棄邏輯）。

## 管線如何運作 {#how-the-pipeline-runs}

`LoggerService` 在建立根記錄器時，會將管線安裝為 Pino 的 `logMethod` 掛鉤（即 `packages/titan/src/modules/logger/logger.service.ts` 中 `LoggerService.initialize` 的 `logMethod` 掛鉤）。由於該掛鉤位於根記錄器上，**每個子記錄器都會繼承它**——處理器會套用至所有地方，而不僅限於根記錄器。

對於每一次日誌呼叫，服務會建立處理器所看到的記錄、依序執行每個處理器，然後捨棄該日誌，或將（可能已轉換的）欄位轉送回 Pino（`LoggerService.runProcessors`）。記錄的結構形狀為：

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

在管線執行之後，`level`/`time`/`msg` 會在呼叫前被剝除，因為它們是由 **pino 管理的**——pino 會重新發出自己的值（於 `runProcessors` 中）。頂層的 `Error` 會保留為原始物件，以便 Pino 原生的錯誤序列化器仍能套用（同樣於 `runProcessors` 中）。

**快速路徑。** 當沒有註冊任何處理器時，掛鉤只是一次長度檢查與直接透傳（掛鉤中的 `processors.length === 0` 提前回傳），因此常見情況下會保持 Pino 原生的額外負荷——零額外成本。

**動態註冊。** 處理器清單在**每次記錄時透過參考讀取**，因此在初始化之後呼叫 `LoggerService.addProcessor()` 會在下一行日誌立即生效（`LoggerService.addProcessor`，其清單於 `runProcessors` 內部使用）。你也可以在啟動時透過 `LoggerModule.forRoot({ processors })` 進行註冊。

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

處理器是一個單一的 `process(log)` 方法，回傳轉換後的日誌物件，或回傳 `null`/`undefined` 以捨棄該筆記錄（`logger.types.ts` 中的 `ILogProcessor` 介面）。處理器會依註冊順序執行；第一個回傳 `null`/`undefined` 的處理器會短路其餘處理器並完全不輸出任何內容（`runProcessors`）。

## 遮罩 {#redaction}

遮罩有兩條可行路徑——請依需求選擇：

- **`redact` 選項（建議用於簡單的路徑遮罩）。** Pino 自身的遮罩功能透過模組選項設定，會在熱路徑上的 Pino 序列化過程中執行。它針對 pino 進行過最佳化，並支援 `*` 萬用字元與方括號語法。詳見下文。
- **使用處理器（用於任意的轉換／捨棄邏輯）。** 當你需要條件式遮罩、跨欄位邏輯、計算值或捨棄日誌時，請使用 `ILogProcessor` 管線。內建的 `RedactionProcessor`（見下文）是最簡單的範例。

### `redact`（Pino 原生） {#redact-pino-native}

設定 `redact` 模組選項。`LoggerService` 在建立根記錄器時，會將其直接轉送給 Pino（`LoggerService.initialize` 中的 `redact`）：

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

這是 Pino 自身的遮罩功能，因此：

- 它使用 **Pino 路徑語法**，包含 `*` 萬用字元與方括號語法（`headers["x-api-key"]`）。
- 符合的值預設會被替換為 `[Redacted]`；Pino 也透過物件形式（`{ paths, censor, remove }`）支援遮蓋為自訂值或完全移除鍵。
- 它在 Pino 序列化過程中於實際的熱路徑上執行，適用於每一行日誌——包含子記錄器。

你也可以透過 `ConfigService` 在 `logger.redact` 鍵之下提供清單，`LoggerService` 會在啟動時讀取它（於 `LoggerService.getConfiguration` 中）。**請依應用程式設定清單**——Titan 預設不會遮罩任何內容（`LoggerService.initialize` 中的 `redact: config.redact || []`），因為哪些資料屬於敏感資訊會依專案而異。

> **遮罩是縱深防禦，而非主要控制手段。** 它能攔截不小心漏出的欄位，但這並不代表可以隨意記錄機密資訊。從一開始就不要將憑證放進日誌呼叫中。

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` 是已匯出的類別，並實作了 `ILogProcessor`。其建構函式接受一個**位置參數**，為包含點號分隔路徑的 `string[]`（而非選項物件），而 `process()` 會走訪每個路徑並將符合的葉節點替換為字面字串 `'[REDACTED]'`。路徑僅能是字面上的點號分隔區段——此類別**不支援 `*` 萬用字元**（原始碼：`logger.module.ts` 中的 `RedactionProcessor`）：

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

透過 `forRoot({ processors })` 註冊後，它**確實**會遮罩你的日誌——它會像其他任何處理器一樣在熱路徑上執行。對於單純的路徑遮罩，請優先選用 Pino 的 `redact` 選項（它針對 pino 最佳化且支援萬用字元／自訂遮蓋文字）；當你需要處理器管線的額外能力（條件邏輯、捨棄）時，再使用處理器。

## 其他塑形機制 {#other-shaping-mechanisms}

- **若要豐富**每一行日誌的靜態欄位，你也可以使用 `base`（`forRoot({ base: { region, version } })`）或 `setContext(...)`，兩者都會進入 Pino 的綁定中——當欄位為常數時，這比使用處理器更簡潔。
- **若要新增逐請求的上下文**（追蹤 ID、使用者 ID），請綁定一個**子記錄器**——請參閱[子記錄器](./child-loggers.md)。這是附加逐作用域欄位的慣用方式。
- **若要依層級過濾**，請設定層級（`forRoot({ level })` 或 `setLevel`）；Pino 會在序列化之前捨棄低於門檻的記錄——對於純粹的層級裁切而言，這比使用負責捨棄的處理器成本更低。

## 美化輸出 {#pretty-output}

人類可讀的開發環境輸出屬於 Pino 的職責，而非處理器的職責。請參閱[日誌概觀](./overview.md)，了解該模組的美化列印處理方式（透過 pino-pretty）以及如何選擇 JSON 與美化輸出模式。

## 反模式 {#anti-patterns}

- **在層級裁切即可滿足時使用捨棄處理器。** 若要抑制整個層級，請設定 `level`——Pino 會在序列化之前捨棄低於門檻的記錄，這比執行回傳 `null` 的處理器更省資源。
- **在 `process()` 中執行繁重工作。** 它會在每一行日誌上執行（於層級過濾之後）。請保持其輕量；將昂貴的傳送工作卸載到[傳輸器](./transports.md)，它會在熱路徑之外執行。
- **將遮罩作為唯一的隱私防護。** 它是縱深防禦。一開始就不要記錄機密資訊。
- **為常數欄位建立處理器。** 靜態值應放在 `base` 或 `setContext`；逐作用域的值應放在子記錄器，而非全域轉換。
