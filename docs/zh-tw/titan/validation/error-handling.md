---
sidebar_position: 3
id: "zh-tw/titan/validation/error-handling"
slug: "/zh-tw/docs/titan/validation/error-handling"
title: "驗證錯誤處理"
description: "驗證失敗時用戶端會收到什麼，以及如何自訂錯誤格式。"
locale: "zh-tw"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# 驗證錯誤處理 {#validation-error-handling}

當驗證失敗時，框架會拋出 `ValidationError`。用戶端透過網路傳輸也會接收到帶有相同負載的同一個類別。本頁說明錯誤物件的內容結構，以及如何自訂對外呈現給用戶端的錯誤格式。

## 預設錯誤格式 {#default-error-shape}

標準的 `ValidationError`（來自 `@omnitron-dev/titan/errors`）繼承自 `TitanError`，因此和其他錯誤一樣帶有 `code` / `httpStatus` / `details` 屬性。驗證問題存放在 `details.errors` 中，而每個問題的位置則是以**點分隔字串表示的 `path`**：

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

> 來自 `@omnitron-dev/titan/validation`（由 `ValidationEngine` 使用）的輕量版
> `ValidationError` 則有所不同：該類別中的 `code` 為字串 `'VALIDATION_ERROR'`、
> `statusCode` 為 `422`，且其 `toJSON()` 會輸出 `{ code, message, errors }`。
> 兩者都是透過 `errors` 陣列而非 `fields` 來公開驗證問題。

狀態碼 `422` 遵循 REST 慣例，代表「語法正確但語意有誤」。對於完全無法解析的請求
（例如格式錯誤的 msgpack、未知的服務），框架則會使用 `400`。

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

此錯誤在跨網路傳輸時會被完整保留——Netron 會將 `TitanError` 序列化，並在另一端將其還原為相同的類別（錯誤類別階層透過 `@omnitron-dev/netron-protocol` 共用），因此 `code`、`httpStatus` 與 `details` 都會完整保留下來。

:::caution{title="同處理程序雙類別陷阱"}
當在**同處理程序內**（未經過 Netron 網路傳輸反序列化）攔截驗證錯誤時，`ValidationEngine`、`@Validate` 與 `@Contract` 拋出的是來自 `@omnitron-dev/titan/validation` 的輕量版 `ValidationError`，**而非**來自 `@omnitron-dev/titan/errors` 的 `TitanError` 子類別。在同處理程序內使用 `/errors` 的類別檢查 `e instanceof ValidationError` 會回傳 `false`；請從 `@omnitron-dev/titan/validation` 匯入對應的 `ValidationError`，或改為檢查 `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`。
:::

## 結構化欄位錯誤 {#structured-field-errors}

`validationErrors` 中的每個項目（同時反映於 `details.errors`）：

| 欄位       | 型別       | 說明                                          |
| ---------- | ---------- | --------------------------------------------- |
| `path`     | `string`   | 錯誤欄位的點分隔路徑（`'address.zip'`）       |
| `message`  | `string`   | 人類可讀的錯誤訊息（來自 Zod 或覆寫值）       |
| `code`     | `string`   | Zod 問題代碼（`invalid_format`、`too_small`） |
| `expected` | `unknown?` | 預期值（若適用）                              |
| `received` | `unknown?` | 實際收到值（若適用）                          |

`path` 是將 Zod 問題路徑以 `.` 串接而成——因此巢狀欄位會呈現為 `'address.zip'`。前端表單可以直接使用此路徑：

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

透過 Zod 為個別欄位設定錯誤訊息：

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

或是透過自訂錯誤映射（error map）進行全域設定：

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

標準的 `ValidationError` 提供了針對常見格式與單一欄位查詢的輔助方法：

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

有兩類錯誤很容易混淆：

- **`ValidationError`** — 輸入不符合 schema 定義。狀態碼為 422。用戶端應該修正輸入內容。
- **衝突 / 領域錯誤** — 輸入符合 schema，但無法套用業務邏輯（例如電子郵件已被使用、訂單已出貨）。狀態碼為 409，透過 `Errors.conflict(...)`（帶有 `ErrorCode.CONFLICT` 的 `TitanError`）或 `DomainError` 拋出。用戶端應該更換輸入內容重試，或顯示領域相關的提示訊息。

請選用正確的錯誤類型。若在「電子郵件已被使用」的情況下拋出 `ValidationError`，等於告訴用戶端「您的電子郵件格式有誤」，這並不正確。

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

- **攔截 `ValidationError` 後重新包裝成 `Error` 拋出。** 這會剝除結構化的錯誤細節，導致用戶端只看到不明確的 500 錯誤。
- **在方法主體中手動進行驗證。** 這會使預先編譯驗證器的效能優勢失效，並導致 schema 重複定義。請使用 `@Validate` 或 `@Contract`。
- **將驗證錯誤作為成功結果回傳。** 回傳帶有 `errors` 陣列的 200 回應會迫使用戶端同時檢查 HTTP 狀態碼與回應主體。請直接拋出錯誤，讓框架負責發出失敗訊號。

→ 返回[驗證概觀](./overview.md)。

## 遭拒的 HTTP 上傳 {#rejected-http-uploads}

當宣告的內容長度或串流請求主體超過 `maxRequestSize` 時，原生的 Node HTTP 傳輸層會在呼叫服務之前回傳關聯的 `413` 回應，並捨棄剩餘的輸入資料而不保留其資料區塊。如果在送出拒絕回應後立即關閉 socket，可能會重設仍在進行中的上傳連線，導致用戶端看到 `EPIPE` 或 `ECONNRESET` 而非 HTTP 回應結果。因此，傳輸層會先讓回應與請求兩個方向都完成處理，再執行請求的關閉動作。

遭拒的上傳仍受 `requestTimeout` 限制；即使一般請求執行明確停用了該逾時設定，預設的 30 秒時限仍會限制遭拒主體的棄置處理時間。永遠不完成上傳的用戶端無法無限期維持該遭拒請求的連線。准入限制與服務驗證彼此維持獨立。
