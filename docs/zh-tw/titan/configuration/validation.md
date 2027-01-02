---
sidebar_position: 3
id: "zh-tw/titan/configuration/validation"
slug: "/zh-tw/docs/titan/configuration/validation"
title: "設定驗證"
description: "經由結構描述檢查的設定 — 在啟動時立即失敗，而非在凌晨三點才當機。"
locale: "zh-tw"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# 設定驗證 {#configuration-validation}

為你的設定建立具有型別的結構描述（schema），是你能採取成本最低的可靠性提升方式。設定錯誤會在啟動時即失敗，而不是在數小時後的執行時期才發生當機。

## 定義結構描述 {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title="對巢狀物件使用 .default({}) 會遺失內部預設值"}

在 zod 4 中，`.default(v)` 是**輸出**預設值：當鍵值不存在時，會直接原樣回傳 `v`，而不會進行解析。因此 `z.object({ tier: …default('memory') }).default({})` 會產生 `{}` — 內部的預設值完全不會執行，導致 `config.cache.tier` 變成 `undefined`，但結構描述看起來卻像是它不可能發生這種情況。TypeScript 會拒絕這種寫法（預設值必須符合輸出型別），值得留意並不要以型別斷言強行繞過。

`.prefault({})` 則是**輸入**預設值：該值會經過解析，因此內部預設值會套用，你會得到 `{ tier: 'memory', ttlMs: 60000 }`。將物件完整寫出（`.default({ tier: 'memory', ttlMs: 60_000 })`）也行得通，代價是每個預設值都得寫上兩次。
:::

將它接入設定模組。**`validateOnStartup` 是必填項目** — 它沒有預設值，因此單獨提供結構描述並不會觸發任何解析，無效的設定仍會靜默載入：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 啟動時會發生什麼事 {#what-happens-at-boot}

1. 載入各來源並合併為候選設定物件。
2. 當同時設定了 `validateOnStartup: true` 與 `schema` 時，`ConfigService.onInit()` 會根據結構描述驗證合併後的設定（注意：`ConfigValidatorService` 會執行 `schema.parse(config)` 來檢查有效性，並將解析後的複本丟棄 — 它**不會**凍結 `this.config`，也**不會**將 Zod 的 `.default()` / `.prefault({})` 值寫回原始的 `ConfigService` 儲存區）。
3. 成功時：載入的設定會透過 `ConfigService` 公開（請使用 `config.getTyped(AppConfigSchema)` 或 `ConfigModule.forFeature(name, schema)` 來取得已套用結構描述預設值的 Zod 解析後物件）。
4. 失敗時：`ConfigService.onInit()` 會拋出 `Errors.badRequest('Configuration validation failed', { errors })`，並呈現為錯誤代碼為 `BAD_REQUEST` 的 `TitanError`。系統中並沒有 `ConfigValidationError` 類別。

每個無效欄位都會記錄在 `details.errors` 中，每個 Zod 問題對應一個項目：

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` 是以 `.` 連接的 Zod 問題路徑，因此巢狀欄位會顯示為 `database.url`。你可以利用此機制在 CI 中快速失敗：在本機無法通過驗證的設定，在正式環境同樣不會通過。

只有當上述的 `validateOnStartup` 與 `schema` 皆有設定時，這項驗證才會執行。

## 預設值 {#defaults}

結構描述層級的預設值（`z.number().default(60_000)`）會在透過 `config.getTyped(schema, path?)` 或 `ConfigModule.forFeature(name, schema)` 讀取時套用（僅憑啟動驗證本身不會將 Zod 預設值寫回原始的 `config.get(...)` 查詢 — 請傳入備用參數給 `config.get(path, fallback)`，或在省略 `sources` 時使用 `ConfigModule.forRoot({ defaults })`，若明確指定 `sources` 時則將 `{ type: 'object', data: { ... } }` 放為第一個項目）。這裡最適合放置「開發環境的合理預設值」：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

請勿將正式環境的預設值放在這裡 — 正式環境的設定應來自 `production.yaml`，以確保其明確性。

## 型別強制轉換 {#coercion}

`@omnitron-dev/titan/validation` 會直接重新匯出標準 Zod（`export { z } from 'zod'`），沒有額外的自訂強制轉換包裝器。相對地，`ConfigLoaderService.parseEnvValue()` 會預先將環境變數字串解析為布林值（`true` / `false`）、整數／浮點數、`null` 以及 JSON 陣列／物件 — 因此 `z.number()` 或 `z.boolean()` 欄位會直接從 `env` 來源收到解析後的原生型別值。日期**不會**由 `parseEnvValue()` 自動解析（除非你的結構描述使用 `z.coerce.date()`，否則它們會維持為字串）。

## 區段驗證 {#per-section-validation}

你可以只驗證設定中的某個片段，而不必載入整個結構描述：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 會解析位於 `path` 的值（若省略 `path` 則解析整個設定），並在不符合時拋出錯誤。

這對於選項來自全域設定子樹的動態模組非常實用。

## 使用品牌型別提升安全性 {#branded-types-for-safety}

對於絕對不應意外互通的值（例如 URL 與一般字串），請使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

現在 `DatabaseUrl` 與 `string` 是截然不同的型別；你無法在預期 `DatabaseUrl` 的地方傳入一般字串。這能在型別層級就攔截「忘記讀取正確設定鍵值」的錯誤。

## 反模式 {#anti-patterns}

- **到處使用 `z.unknown()`。** 這完全失去驗證的意義。請使用明確的型別；若一個值可能是多種形狀之一，請使用聯集（union）。
- **在程式碼中驗證而非使用結構描述。** 在 `onInit` 中進行執行時期檢查適合用來確認由狀態衍生的不變條件（資料庫結構描述符合程式碼），但不適合用來檢查設定結構 — 那正是結構描述的職責。
- **在正式環境值上濫用選填或預設值。** 預設值僅應用於開發時的便利性。正式環境的值應設為必填，這樣只要有所遺漏就會在啟動時立即失敗。
