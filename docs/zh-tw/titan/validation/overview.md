---
sidebar_position: 1
id: "zh-tw/titan/validation/overview"
slug: "/zh-tw/docs/titan/validation/overview"
title: "驗證"
description: "在服務邊界進行結構描述驅動的輸入驗證。"
locale: "zh-tw"
canonicalId: "titan/validation/overview"
canonicalSha256: "0e58df2772ad7829"
---

# 驗證 {#validation}

服務的職責在於信任其輸入。為此，框架需要知道輸入應具備的*形狀（shape）*。Titan 的驗證系統在服務邊界使用 Zod 結構描述（Schema）——具備宣告式、快速且型別安全的特性。

## Titan 驗證的對象 {#what-titan-validates}

預設情況下，**僅驗證您明確要求的對象**。Titan 不會自動驗證每個參數——否則即使型別系統已經提供保證，也會迫使每個方法都必須定義結構描述。

適合進行驗證的邊界：

| 邊界                                             | 是否驗證 |
| ------------------------------------------------ | -------- |
| 從 Netron 用戶端呼叫的 `@Public` 方法            | 是       |
| 在同一個行程內從另一個 `@Service` 呼叫的內部方法 | 選用     |
| 類別內部的私有輔助方法                           | 否       |
| 建構函式參數                                     | 否       |

一般原則是：在*信任邊界（trust boundaries）*進行驗證。`@Public` 方法是最典型的信任邊界；透過網路傳輸的資料在依據結構描述完成剖析之前，皆視為不受信任。

## 最小範例 {#the-minimal-example}

自動 Netron RPC 分派會驗證**透過類別層級 `@Contract(...)` 宣告的 `input` 結構描述**（置於 `@Service(...)` **上方**，或透過 `@Service({ name, version, contract })` 傳入）：

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

當 Netron RPC 呼叫的自動 `@Contract` 輸入驗證失敗時，方法主體不會執行，且 Netron 會擲出代碼為 `INVALID_ARGUMENT` 的 `TitanError`（狀態碼 `400`，僅當 `NODE_ENV === 'development'` 時才會包含欄位詳細資訊，以避免洩漏結構描述）。

### 方法層級的 `@Validate` 與 `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

方法裝飾器 `@Validate({ input?, output?, options? })`、`@ValidateInput(schema, options?)` 與 `@ValidateOutput(schema, options?)` 會在方法上記錄驗證中繼資料，但**在 `v0.4.49` 中，Netron RPC 分派不會自動叫用 `ValidationMiddleware`**。若要強制執行 `@Validate`、`@ValidateInput`、`@ValidateOutput` 或合約的 `output` / `stream` 驗證（驗證失敗時會擲出狀態碼為 `422` 的 `ValidationError`），請從 `@omnitron-dev/titan/validation` 建立 `new ValidationMiddleware(new ValidationEngine())`，並呼叫 `applyToInstance(instance)` / `wrapService(instance, contract)`（對於僅使用 `@Validate` 的方法，則呼叫 `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`）：

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## 驗證如何執行 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

對於自動 Netron RPC 分派：

1. 傳輸層接收位元組資料。
2. msgpack 將資料解碼為呼叫的引數清單。
3. Netron 查詢該方法對應的類別層級 `@Contract` 項目（`validateMethodInput`），並依據 `contract.input` 剖析第一個引數。
4. 成功時：將剖析後的值傳遞給方法主體。
5. 失敗時：Netron 擲出 `TitanError`（`ErrorCode.INVALID_ARGUMENT` / `400`），方法主體不會執行。

如果您還希望執行 `@Validate` 裝飾器、`output` 結構描述或 `stream` 資料區塊（chunk）驗證，請使用 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)` / `wrapMethod(...)`）包裝該服務——此包裝器會在方法主體執行前後進行驗證，並在失敗時擲出 `ValidationError`（`422`）。`ValidationEngine` 會在首次使用後無條件快取已編譯的驗證器。

## 支援的結構描述表達能力 {#what-you-can-express}

Zod 為您提供完整的工具組：

- 基本型別（`string`、`number`、`boolean`、`date`）。
- 複合型別（`object`、`array`、`tuple`、`union`、`intersection`）。
- 細化規則（`min`、`max`、`regex`、`email`、自訂述詞）。
- 資料轉換（`trim`、`toLowerCase`、自訂對應函式）。
- 可區別聯集（`z.discriminatedUnion`）。
- 遞迴結構描述（`z.lazy`）。
- 品牌型別（`.brand<'UserId'>`）。

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

TypeScript 型別 `z.infer<typeof OrderSchema>` 即為您的方法主體所見到的型別。

## 驗證結果選項 {#validation-result-options}

驗證行為由合約的 `options`（`ValidationOptions`）控制。`mode` 欄位決定如何處理未知的鍵（unknown keys）：

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

其他啟用的 `ValidationOptions` 欄位包含 `abortEarly`、`coerce` 與 `errorFormat`（`'simple' | 'detailed'`）。在 `v0.4.49` 中，`cacheValidators`、`lazyCompilation` 與每次呼叫的 `errorMap` 雖存在於型別定義中，但在執行時期為空操作（no-op）——已編譯的驗證器會無條件快取，且自訂錯誤對應必須透過 `z.setErrorMap(...)` 進行全域註冊。未知鍵的確切預設行為取決於結構描述本身（普通的 `z.object` 除非套用 `.strict()` / `.passthrough()`，否則會移除未知鍵）；對於正式環境 API，請務必明確指定。

## 延伸閱讀 {#read-on}

| 頁面                            | 閱讀時機                                 |
| ------------------------------- | ---------------------------------------- |
| [合約](./contracts.md)          | 將每個方法的輸入與輸出結構描述定義為合約 |
| [錯誤處理](./error-handling.md) | 了解當驗證失敗時用戶端會收到什麼資訊     |
