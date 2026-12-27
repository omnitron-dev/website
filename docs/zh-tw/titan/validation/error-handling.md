---
sidebar_position: 3
id: "zh-tw/titan/validation/error-handling"
slug: "/zh-tw/docs/titan/validation/error-handling"
title: "驗證錯誤處理"
description: "當驗證失敗時用戶端會看到什麼——以及如何自訂其格式。"
locale: "zh-tw"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# 驗證錯誤處理 {#validation-error-handling}

當驗證失敗時，框架會擲出 `ValidationError`。用戶端透過網路傳輸會收到相同的類別與相同的酬載。本頁說明錯誤的內容以及如何自訂面向用戶端的格式。

## 預設錯誤格式 {#default-error-shape}

標準的 `ValidationError`（來自 `@omnitron-dev/titan/errors`）繼承自 `TitanError`，因此和其他錯誤一樣帶有 `code` / `httpStatus` / `details`。驗證問題位於 `details.errors`，且每個問題的位置皆為**以點分隔的字串 `path`**：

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

> 來自 `@omnitron-dev/titan/validation` 的輕量級 `ValidationError`（由 `ValidationEngine` 使用）則有所不同：其 `code` 為字串 `'VALIDATION_ERROR'`、`statusCode` 為 `422`，且其 `toJSON()` 會輸出 `{ code, message, errors }`。兩者皆是在 `errors` 陣列而非 `fields` 下公開問題清單。

狀態碼 `422` 遵循 REST 慣例，代表「語法正確但語意錯誤」。對於完全無法解析的請求（格式錯誤的 msgpack、未知的服務），框架則會使用 `400`。

## 在用戶端 {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

錯誤會在跨網路傳輸時完整保留——Netron 會序列化 `TitanError`，並在另一端還原為相同的類別（類別階層透過 `@omnitron-dev/netron-protocol` 共用），因此 `code`、`httpStatus` 與 `details` 都能完整保留。

## 結構化欄位錯誤 {#structured-field-errors}

`validationErrors` 中的每個項目（同步映射於 `details.errors`）：

| 欄位       | 型別       | 說明                                           |
| ---------- | ---------- | ---------------------------------------------- |
| `path`     | `string`   | 指向錯誤欄位的點分隔路徑（`'address.zip'`）    |
| `message`  | `string`   | 人類可讀的訊息（來自 Zod 或覆寫設定）          |
| `code`     | `string`   | Zod 問題代碼（`invalid_format`、`too_small`）  |
| `expected` | `unknown?` | 預期的值（若適用）                             |
| `received` | `unknown?` | 實際收到的值（若適用）                         |

`path` 是藉由將 Zod 問題路徑以 `.` 串接而成的，因此巢狀欄位會呈現如 `'address.zip'`。前端表單可以直接使用它：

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

透過 Zod 設定個別欄位的訊息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或是透過自訂錯誤映射進行全域設定：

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

標準的 `ValidationError` 提供了用於常見格式與個別欄位查詢的輔助方法：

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

- **`ValidationError`** — 輸入不符合結構定義。狀態碼為 422。用戶端應修正輸入。
- **衝突／領域錯誤** — 輸入符合結構定義但無法套用（例如電子郵件已被使用、訂單已出貨）。狀態碼為 409，透過 `Errors.conflict(...)`（帶有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 擲出。用戶端應以不同的輸入重試，或顯示領域訊息。

請選用正確的錯誤類型。為「電子郵件已被使用」擲出 `ValidationError` 等於告訴用戶端「你的電子郵件格式不正確」，這是不對的。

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

- **捕捉 `ValidationError` 後重新擲出為 `Error`。** 這會剝離結構化詳細資訊，導致用戶端只看到不透明的 500 錯誤。
- **在方法主體中手動驗證。** 這會抵銷預先編譯驗證器的效能優勢，並導致結構定義重複。請改用 `@Validate` 或 `@Contract`。
- **將驗證錯誤作為成功值回傳。** 在 200 回應中夾帶 `errors` 陣列會迫使用戶端同時檢查 HTTP 狀態碼與回應主體。請直接擲出錯誤，讓框架回報失敗。

→ 返回[驗證概覽](./overview.md)。

## 遭到拒絕的 HTTP 上傳 {#rejected-http-uploads}

當宣告的長度或串流主體超過 `maxRequestSize` 時，原生 Node HTTP 傳輸層會在呼叫服務之前回傳對應的 `413` 回應。它會捨棄剩餘的輸入而不保留其資料區塊。若在傳送拒絕回應後立即關閉通訊端（socket），可能會重設仍在進行中的上傳，導致用戶端看到 `EPIPE` 或 `ECONNRESET` 而非 HTTP 結果。因此，傳輸層會在執行要求的關閉之前，先讓回應與請求兩個方向完成。

遭到拒絕的上傳仍受 `requestTimeout` 約束；若一般請求執行已明確停用該逾時設定，標準的 30 秒預設值仍會限制被拒絕主體的處置時間。永遠不完成上傳的用戶端無法無限期維持該遭拒請求的存活。准入限制與服務驗證彼此維持獨立。
