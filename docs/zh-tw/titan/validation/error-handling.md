---
sidebar_position: 3
id: "zh-tw/titan/validation/error-handling"
slug: "/zh-tw/docs/titan/validation/error-handling"
title: "驗證錯誤處理"
description: "當驗證失敗時用戶端會看到什麼，以及如何塑造這些錯誤回應。"
locale: "zh-tw"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# 驗證錯誤處理 {#validation-error-handling}

驗證失敗時會根據執行驗證的層級產生兩種錯誤結構之一：

- **自動 Netron RPC `@Contract` 輸入驗證（`validateMethodInput`）**會拋出 `TitanError`，其 `code` 為 `ErrorCode.INVALID_ARGUMENT`（`400`）、`message` 為 `'Input validation failed'`，且**僅在** `NODE_ENV === 'development'` 時才會填入 `details.fields`（在正式環境中僅提供最精簡的細節，以防止結構描述外洩）。
- **`ValidationEngine` / `ValidationMiddleware`（明確包裝 `@Validate` 或 `@Contract`）**會拋出帶有結構化逐欄位錯誤的 `ValidationError`（狀態碼 `422`）。

本頁涵蓋這兩種錯誤結構，以及如何自訂面向用戶端的驗證訊息。

## 預設錯誤結構 {#default-error-shape}

### Netron RPC 自動 `@Contract` 驗證失敗（`400 INVALID_ARGUMENT`） {#automatic-netron-rpc-contract-failure-400-invalidargument}

當 Netron 的內建 RPC 分派器拒絕無效的 `@Contract` `input` 引數時，用戶端會收到 `TitanError`（`400`），而非 `ValidationError`（`422`）：

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### 來自 `@omnitron-dev/titan/errors` 與 `ValidationMiddleware` 的 `ValidationError`（`422`） {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

標準的 `ValidationError`（來自 `@omnitron-dev/titan/errors`）繼承自 `TitanError`，因此和其他錯誤一樣帶有 `code` / `httpStatus` / `details`。驗證問題位於 `details.errors` 中，而每個問題的位置則是以**點分隔字串表示的 `path`**：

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

> 來自 `@omnitron-dev/titan/validation` 的輕量級 `ValidationError`（由 `ValidationEngine` 使用）則有所不同：其 `code` 為字串 `'VALIDATION_ERROR'`、`statusCode` 為 `422`，且其 `toJSON()` 會輸出 `{ code, message, errors }`。兩者皆是在 `errors` 陣列而非 `fields` 中公開問題清單。

狀態碼 `422` 遵循 REST 慣例，代表「語法正確但語意錯誤」。對於完全無法解析的請求（格式錯誤的 msgpack、未知的服務），架構會使用 `400`。

## 在用戶端 {#on-the-client-side}

請同時檢查 `ValidationError`（`422`，當您的服務拋出標準 `ValidationError` 或使用 `ValidationMiddleware` 包裝時）與 `ErrorCode.INVALID_ARGUMENT`（`400`，當 Netron 的自動 `@Contract` 輸入檢查拒絕呼叫時）：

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

當服務從 `@omnitron-dev/titan/errors` 拋出標準 `ValidationError`（或從 Netron 的自動 `@Contract` 檢查拋出 `TitanError`）時，Netron 會序列化 `TitanError` 並在二進位對等端點上還原它（並在 HTTP 上將其對應至 HTTP 狀態碼與 JSON 主體），同時保留 `code`、`httpStatus` 與 `details`。

:::caution{title="處理程序內雙類別陷阱"}
當在**同一處理程序內**攔截來自 `ValidationEngine` 或 `ValidationMiddleware`（包裝 `@Validate` / `@Contract`）的驗證錯誤時，拋出的物件是來自 `@omnitron-dev/titan/validation` 的輕量級 `ValidationError`，**而非**來自 `@omnitron-dev/titan/errors` 的 `TitanError` 子類別。在處理程序內使用 `/errors` 類別測試 `e instanceof ValidationError` 會回傳 `false`；請從 `@omnitron-dev/titan/validation` 匯入對應的 `ValidationError`，或檢查 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`。
:::

## 結構化欄位錯誤 {#structured-field-errors}

`validationErrors` 中的每個項目（同時鏡像於 `details.errors`）：

| 欄位 | 型別 | 意義 |
| ---------- | ---------- | --------------------------------------------- |
| `path` | `string` | 錯誤欄位的點分隔路徑（`'address.zip'`） |
| `message` | `string` | 人類可讀的訊息（來自 Zod 或覆寫設定） |
| `code` | `string` | Zod 問題代碼（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 預期的值（適用時提供） |
| `received` | `unknown?` | 實際收到的值（適用時提供） |

`path` 是透過將 Zod 問題路徑以 `.` 連接而成的，因此巢狀欄位會呈現為 `'address.zip'`。前端表單可以直接使用它：

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## 自訂錯誤訊息 {#customising-messages}

透過 Zod 設定逐欄位訊息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或透過自訂錯誤對映全域設定：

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

標準 `ValidationError` 提供了針對常見格式與逐欄位查詢的輔助方法：

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

（`getSimpleFormat` / `getDetailedFormat` 也很適合放入 API 回應主體中。）

## 驗證錯誤與領域錯誤 {#validation-vs-domain-errors}

有兩種錯誤類別很容易混淆：

- **`ValidationError`** — 輸入不符合結構描述。狀態碼 422。用戶端應修正輸入。
- **衝突 / 領域錯誤** — 輸入符合結構描述，但無法套用（電子郵件已被使用、訂單已出貨）。狀態碼 409，透過 `Errors.conflict(...)`（帶有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 拋出。用戶端應改用其他輸入重試或顯示領域訊息。

請使用正確的錯誤類別。為「電子郵件已被使用」拋出 `ValidationError` 會告訴用戶端「您的電子郵件格式錯誤」，這是不正確的。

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

- **攔截 `ValidationError` 並重新拋出為 `Error`。** 這會剝離結構化細節，使用戶端只看到不透明的 500 錯誤。
- **在方法主體內手動進行驗證。** 這會抵銷預先編譯驗證器的效能優勢，並重複定義結構描述。請使用 `@Validate` 或 `@Contract`。
- **將驗證錯誤作為成功值回傳。** 帶有 `errors` 陣列的 200 回應會迫使用戶端同時檢查 HTTP 狀態碼與回應主體。請拋出錯誤，讓架構發出失敗訊號。

→ 返回[驗證概觀](./overview.md)。

## 遭拒的 HTTP 上傳 {#rejected-http-uploads}

當宣告的長度或串流主體超過 `maxRequestSize` 時，原生 Node HTTP 傳輸層會在叫用服務之前回傳關聯的 `413`。它會捨棄剩餘的輸入而不保留其資料區塊。在傳送拒絕回應後立即關閉通訊端，可能會重設仍在傳輸中的上傳作業，導致用戶端看到 `EPIPE` 或 `ECONNRESET` 而非 HTTP 結果。因此，傳輸層會在執行要求的關閉之前，先讓回應與請求方向都完成處理。

遭拒的上傳仍受 `requestTimeout` 限制；若一般請求執行已明確停用該逾時設定，預設的 30 秒仍會限制遭拒主體的處置時間。永遠不完成上傳的用戶端無法讓該遭拒的請求無限期保持存活。准入限制與服務驗證維持彼此獨立。
