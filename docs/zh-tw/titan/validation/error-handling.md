---
sidebar_position: 3
id: "zh-tw/titan/validation/error-handling"
slug: "/zh-tw/docs/titan/validation/error-handling"
title: "驗證錯誤處理"
description: "當驗證失敗時用戶端會看到的內容，以及如何自訂錯誤格式。"
locale: "zh-tw"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# 驗證錯誤處理 {#validation-error-handling}

驗證失敗時，會依據實際執行的層級產生兩種錯誤格式之一：

- **自動 Netron RPC `@Contract` 輸入驗證（`validateMethodInput`）**
  會拋出一個 `TitanError`，其 `code` 為 `ErrorCode.INVALID_ARGUMENT`（`400`）、
  `message` 為 `'Input validation failed'`，且**僅在** `NODE_ENV === 'development'`
  時才會填入 `details.fields`（正式環境僅提供最少資訊，以避免揭露結構定義）。
- **`ValidationEngine` / `ValidationMiddleware`（明確包裝 `@Validate`
  或 `@Contract`）** 會拋出 `ValidationError`（狀態碼 `422`），其中包含
  結構化的逐欄位錯誤資訊。

本頁介紹這兩種錯誤格式，以及如何自訂面向用戶端的驗證訊息。

## 預設錯誤格式 {#default-error-shape}

### 自動 Netron RPC `@Contract` 失敗（`400 INVALID_ARGUMENT`） {#automatic-netron-rpc-contract-failure-400-invalidargument}

當 Netron 內建的 RPC 分配器拒絕無效的 `@Contract` `input`
引數時，用戶端會收到 `TitanError`（`400`），而非 `ValidationError`（`422`）：

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### 來自 `@omnitron-dev/titan/errors` 與 `ValidationMiddleware` 的 `ValidationError`（`422`） {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

標準的 `ValidationError`（來自 `@omnitron-dev/titan/errors`）
繼承自 `TitanError`，因此與其他錯誤一樣帶有 `code` / `httpStatus` / `details`。
驗證問題會存放在 `details.errors` 中，而每個問題的位置則是**以點號分隔的字串 `path`**：

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> 來自 `@omnitron-dev/titan/validation` 的輕量級 `ValidationError`（由 `ValidationEngine` 使用）
> 有所不同：在該版本中，`code` 是字串 `'VALIDATION_ERROR'`，
> `statusCode` 為 `422`，而其 `toJSON()` 會輸出 `{ code, message, errors }`。
> 兩者皆是透過 `errors` 陣列公開問題清單，而非 `fields`。

狀態碼 `422` 遵循 REST 慣例，代表「語法正確但語意有誤」。對於完全無法剖析的請求
（例如格式錯誤的 msgpack、未知的服務），框架會使用 `400`。

## 在用戶端 {#on-the-client-side}

請同時檢查 `ValidationError`（`422`，當您的服務拋出標準 `ValidationError`
或使用 `ValidationMiddleware` 包裝時）與 `ErrorCode.INVALID_ARGUMENT`（`400`，
當 Netron 的自動 `@Contract` 輸入檢查拒絕呼叫時）：

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

當服務拋出來自 `@omnitron-dev/titan/errors` 的標準 `ValidationError`
（或來自 Netron 自動 `@Contract` 檢查的 `TitanError`）時，Netron 會序列化
該 `TitanError` 並在二進位對等端（binary peers）上還原（在 HTTP 上則對應為
HTTP 狀態碼與 JSON 主體），同時保留 `code`、`httpStatus` 與 `details`。

:::caution{title="同行程內的雙類別陷阱"}
當在**同行程（in-process）**中攔截來自 `ValidationEngine` 或
`ValidationMiddleware`（包裝 `@Validate` / `@Contract`）的驗證錯誤時，
拋出的物件是來自 `@omnitron-dev/titan/validation` 的輕量級 `ValidationError`，
**而非**來自 `@omnitron-dev/titan/errors` 的 `TitanError` 子類別。
在同行程中使用 `/errors` 的類別來測試 `e instanceof ValidationError` 會傳回
`false`；請從 `@omnitron-dev/titan/validation` 匯入對應的 `ValidationError`，
或檢查 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`。
:::

## 結構化欄位錯誤 {#structured-field-errors}

`validationErrors`（同時反映於 `details.errors`）中的每個項目：

| 欄位       | 型別       | 意義                                                 |
| ---------- | ---------- | ---------------------------------------------------- |
| `path`     | `string`   | 指向錯誤欄位的點號分隔路徑（`'address.zip'`）        |
| `message`  | `string`   | 人類可讀的訊息（來自 Zod 或覆寫設定）                |
| `code`     | `string`   | Zod 問題代碼（`invalid_format`、`too_small`）        |
| `expected` | `unknown?` | 預期的值（適用時）                                   |
| `received` | `unknown?` | 實際收到的值（適用時）                               |

`path` 是透過將 Zod 問題路徑以 `.` 連接而構成，因此巢狀欄位會呈現如
`'address.zip'` 的格式。前端表單可直接使用該路徑：

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 自訂訊息 {#customising-messages}

透過 Zod 設定逐欄位訊息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或透過自訂錯誤對應（error map）進行全域設定：

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## 轉換為用戶端格式 {#translating-to-client-formats}

標準 `ValidationError` 提供用於常見格式與逐欄位查詢的輔助方法：

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` 也非常適合直接放入 API 回應主體中。）

## 驗證錯誤與領域錯誤 {#validation-vs-domain-errors}

有兩種錯誤類別很容易混淆：

- **`ValidationError`** — 輸入不符合結構定義。狀態碼為 422。用戶端應修正輸入內容。
- **衝突 / 領域錯誤（Conflict / domain error）** — 輸入符合結構定義，但
  無法套用（例如電子郵件已被使用、訂單已出貨）。狀態碼為 409，透過
  `Errors.conflict(...)`（`code` 為 `ErrorCode.CONFLICT` 的 `TitanError`）
  或 `DomainError` 拋出。用戶端應使用不同輸入重試或顯示領域訊息。

請選用正確的錯誤類型。若因「電子郵件已被使用」而拋出 `ValidationError`，
等於告訴用戶端「您的電子郵件格式不正確」，這並不恰當。

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## 反模式 {#anti-patterns}

- **攔截 `ValidationError` 後重新拋出為 `Error`。** 這會移除結構化的詳細資訊，
  導致用戶端只看到不透明的 500 錯誤。
- **在方法主體內手動驗證。** 這會抵銷預先編譯驗證器的效能優勢，並造成
  結構定義重複。請使用 `@Validate` 或 `@Contract`。
- **將驗證錯誤作為成功值傳回。** 帶有 `errors` 陣列的 200 回應會迫使
  用戶端同時檢查 HTTP 狀態碼與回應主體。請直接拋出錯誤，讓框架標示失敗。

→ 返回[驗證概觀](./overview.md)。

## 被拒絕的 HTTP 上傳 {#rejected-http-uploads}

當宣告的長度或串流主體超過 `maxRequestSize` 時，原生 Node HTTP 傳輸層會在
呼叫服務前傳回帶有關聯資訊的 `413` 回應。它會捨棄剩餘的輸入內容而不會保留
其資料區塊。在傳送拒絕回應後立即關閉 Socket，可能會重設仍在傳輸中的上傳，
進而導致用戶端看到 `EPIPE` 或 `ECONNRESET` 而非 HTTP 結果。因此，傳輸層會
允許回應與請求方向都完成後，才執行請求的關閉動作。

被拒絕的上傳仍受限於 `requestTimeout`；若一般請求執行已明確停用該逾時設定，
預設的 30 秒限制仍會約束被拒絕主體的處置時間。未能完成上傳的用戶端無法讓該
被拒絕的請求無限期保持存活。准入限制（admission limits）與服務驗證彼此獨立。
