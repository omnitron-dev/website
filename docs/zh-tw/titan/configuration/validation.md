---
sidebar_position: 3
id: "zh-tw/titan/configuration/validation"
slug: "/zh-tw/docs/titan/configuration/validation"
title: "設定驗證"
description: "經由 Schema 檢查的設定 — 在啟動時失敗，而不是在凌晨三點當機。"
locale: "zh-tw"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# 設定驗證 {#configuration-validation}

為設定定義具型別的 Schema，是提升系統可靠性成本最低的做法。設定錯誤會在啟動時立即失敗，而不會在數小時後的執行時期才突然崩潰。

## 定義 Schema {#defining-a-schema}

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

:::warning{title="在巢狀物件上使用 .default({}) 會捨棄內部預設值"}

在 Zod 4 中，`.default(v)` 是**輸出**預設值：當鍵不存在時，會直接原封不動回傳 `v`，而不進行解析。因此
`z.object({ tier: …default('memory') }).default({})` 會產生 `{}` —
內部預設值完全不會執行，導致 `config.cache.tier` 為 `undefined`，即使從
Schema 看起來它不該如此。TypeScript 會拒絕這種寫法（預設值必須符合輸出型別），千萬別透過型別斷言強行繞過這個檢查。

`.prefault({})` 則是**輸入**預設值：該值會經過解析，因此內部預設值會套用，最終得到 `{ tier: 'memory', ttlMs: 60000 }`。
完整寫出整個物件 — `.default({ tier: 'memory', ttlMs:
60_000 })` — 同樣可行，但代價是必須將每個預設值重複撰寫兩次。
:::

將其接上。**`validateOnStartup` 為必填** — 它沒有預設值，因此單獨定義 Schema 不會被任何程式解析，無效的設定也會靜默載入：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 啟動時會發生什麼 {#what-happens-at-boot}

1. 載入各設定來源並合併成候選設定物件。
2. 當同時設定 `validateOnStartup: true` 與 `schema` 時，
   `ConfigService.onInit()` 會依照 Schema 驗證合併後的設定
   （注意：`ConfigValidatorService` 會執行 `schema.parse(config)` 來檢查有效性，隨後捨棄解析後的複本 — 它**不會**凍結 `this.config`，也**不會**將 Zod `.default()` / `.prefault({})` 的值寫回原始的 `ConfigService` 儲存區）。
3. 成功時：載入的設定會透過 `ConfigService` 暴露（請使用
   `config.getTyped(AppConfigSchema)` 或 `ConfigModule.forFeature(name, schema)`
   來取得已套用 Schema 預設值的 Zod 解析物件）。
4. 失敗時：`ConfigService.onInit()` 會拋出
   `Errors.badRequest('Configuration validation failed', { errors })`，
   最終表現為錯誤碼為 `BAD_REQUEST` 的 `TitanError`。系統中並沒有 `ConfigValidationError` 類別。

每個無效欄位都會包含在 `details.errors` 中，每個 Zod 問題對應一筆項目：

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

`path` 是以 `.` 連接的 Zod 問題路徑，因此巢狀欄位會顯示為
`database.url`。在 CI 中善用此機制實現快速失敗：在本機無法通過驗證的設定，在正式環境也同樣無法通過。

如上所述，此驗證僅在同時設定 `validateOnStartup` 與 `schema` 時才會執行。

## 預設值 {#defaults}

Schema 層級的預設值（`z.number().default(60_000)`）會在透過
`config.getTyped(schema, path?)` 或 `ConfigModule.forFeature(name, schema)` 讀取時套用
（僅啟動驗證不會將 Zod 預設值寫回原始的 `config.get(...)` 查詢 — 若進行原始查詢，請傳入備援引數給 `config.get(path, fallback)`
或使用 `ConfigModule.forRoot({ defaults })`）。這裡適合用來定義「開發環境的合理預設值」：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

請勿在此放置正式環境的預設值 — 它們應該明確地來自 `production.yaml`。

## 型別強制轉換 {#coercion}

`@omnitron-dev/titan/validation` 會直接重新匯出標準 Zod（`export { z } from 'zod'`），不附帶自訂的型別強制轉換包裝器。相對地，`ConfigLoaderService.parseEnvValue()` 會預先將環境變數字串解析為布林值（`true` / `false`）、整數或浮點數、`null`，以及 JSON 陣列與物件 — 因此 `z.number()` 或 `z.boolean()` 欄位能直接從 `env` 來源接收到解析後的原始型別。`parseEnvValue()` **不會**自動解析日期（除非你的 Schema 使用 `z.coerce.date()`，否則日期仍維持為字串）。

## 分區段驗證 {#per-section-validation}

你可以只驗證設定中的某個片段，而不必載入整個 Schema：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 會解析位於 `path` 的值（若省略 `path` 則解析整個設定），並在不符合 Schema 時拋出錯誤。

這在動態模組的選項是全域設定子樹時特別實用。

## 使用品牌型別確保安全性 {#branded-types-for-safety}

對於不應意外混用的值（例如 URL 與一般字串），可以使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

現在 `DatabaseUrl` 與 `string` 是截然不同的型別；你無法在預期 `DatabaseUrl` 的地方傳入一般字串。這能在型別層級就攔截「忘記讀取正確設定鍵」的錯誤。

## 反模式 {#anti-patterns}

- **到處使用 `z.unknown()`。** 這會失去驗證的意義。請使用具體的型別；若值可能為數種結構之一，請使用聯集（union）。
- **在程式碼中驗證而非透過 Schema。** 在 `onInit` 中執行執行時期檢查適合用於狀態衍生的不變條件（例如資料庫結構符合程式碼預期），但不應用於檢查設定格式 — 這正是 Schema 的職責。
- **對正式環境值誤用選填或預設值。** 預設值應僅用於開發便利。正式環境的值應設為必填，以便在遺漏時於啟動階段立即失敗。
