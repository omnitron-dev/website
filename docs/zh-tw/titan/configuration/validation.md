---
sidebar_position: 3
id: "zh-tw/titan/configuration/validation"
slug: "/zh-tw/docs/titan/configuration/validation"
title: "組態驗證"
description: "經過 Schema 檢查的組態——在啟動時失敗，而非凌晨三點才當機。"
locale: "zh-tw"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# 組態驗證 {#configuration-validation}

為組態定義具型別的 Schema，是最划算的可靠性投資。組態錯誤會直接變成啟動失敗，而不會在數小時後才於執行時期發生當機。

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

:::warning{title="在巢狀物件上使用 .default({}) 會略過內部預設值"}

在 zod 4 中，`.default(v)` 是**輸出**預設值：當鍵值不存在時，會直接原封不動回傳 `v`，而不會進行解析。因此 `z.object({ tier: …default('memory') }).default({})` 會產生 `{}`——內部的預設值完全不會執行，`config.cache.tier` 會是 `undefined`，但 Schema 看起來卻像是不可能為 `undefined`。TypeScript 會拒絕這種寫法（預設值必須滿足輸出型別），而這個錯誤千萬不要用型別斷言強行繞過。

`.prefault({})` 是**輸入**預設值：系統會對該值進行解析，因此內部預設值會套用，您將得到 `{ tier: 'memory', ttlMs: 60000 }`。完整寫出整個物件——`.default({ tier: 'memory', ttlMs: 60_000 })`——也能運作，代價是每個預設值都必須寫兩次。
:::

將它接上。**必須設定 `validateOnStartup`**——它沒有預設值，因此若只有 Schema 本身並不會觸發任何解析，無效的組態仍會靜默載入：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## 啟動時會發生什麼事 {#what-happens-at-boot}

1. 各個來源載入並合併成候選組態物件。
2. 依據 Schema 解析該候選物件。
3. 若成功：具備型別的結果會被凍結，並透過 `ConfigService` 對外提供。
4. 若失敗：`ConfigService.initialize()` 會拋出 `Errors.badRequest('Configuration validation failed', { errors })`，這會以錯誤碼為 `BAD_REQUEST` 的 `TitanError` 呈現。系統中並沒有 `ConfigValidationError` 類別。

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

`path` 是以 `.` 串接的 Zod 問題路徑，因此巢狀欄位會顯示為 `database.url`。您可以利用這點在 CI 中快速失敗：在本機無法通過驗證的組態，在正式環境同樣無法通過驗證。

只有當上述的 `validateOnStartup` 與 `schema` 兩者皆有設定時，才會執行此驗證流程。

## 預設值 {#defaults}

Schema 層級的預設值（`z.number().default(60_000)`）會在沒有任何來源提供該值時套用。這裡很適合放置「開發環境的合理預設值」：

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

請勿將正式環境的預設值放在這裡——它們應該來自 `production.yaml`，以確保設定明確清晰。

## 型別強制轉換 {#coercion}

`@omnitron-dev/titan/validation` 匯出了已啟用型別強制轉換的 Zod，以配合環境變數來源。`z.number()` 欄位可以從字串 `"3000"` 讀取其值並自動轉換。布林值與日期也是如此。

若需要更嚴格的解析（來源必須提供正確的型別），請使用 `z.number().strict()` 等方法。

## 區段驗證 {#per-section-validation}

您可以在不載入整個 Schema 的情況下，僅驗證組態中的某個片段：

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` 會解析位於 `path` 的值（若省略 `path` 則解析整個組態），如果不符合則拋出錯誤。

這在動態模組中非常實用，因為動態模組的選項通常是全域組態的其中一個子樹。

## 使用品牌型別提升安全性 {#branded-types-for-safety}

對於不應意外混用轉換的值（例如 URL 與純字串），請使用 Zod 的 `.brand`：

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` 與 `string` 現在是各自獨立的型別；您無法將純字串傳遞給預期接收 `DatabaseUrl` 的地方。這能在型別層級捕捉到「忘記讀取正確組態鍵」的錯誤。

## 反模式 {#anti-patterns}

- **到處使用 `z.unknown()`。** 這就失去了驗證的意義。請使用具體型別；如果某個值可能是數種結構之一，請使用聯集（union）。
- **在程式碼中驗證而非使用 Schema。** 在 `onInit` 中進行執行時期檢查適合用於依賴狀態的不變量（例如資料庫 Schema 是否符合我的程式碼），但不應用於檢查組態結構——那是 Schema 的職責。
- **正式環境數值使用選填（optional）而非預設值（default）。** 預設值應只用於開發時的便利性。正式環境的數值應設為必填，這樣在缺少數值時就會在啟動階段直接失敗。
