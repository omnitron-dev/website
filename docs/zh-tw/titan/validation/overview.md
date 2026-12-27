---
sidebar_position: 1
id: "zh-tw/titan/validation/overview"
slug: "/zh-tw/docs/titan/validation/overview"
title: "驗證"
description: "在服務邊界上以結構描述驅動的輸入驗證。"
locale: "zh-tw"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# 驗證 {#validation}

服務的職責在於能夠信任其輸入資料。為此，框架需要知道輸入資料應具備的*結構形態*。Titan 的驗證系統在服務邊界使用 Zod 結構描述（Schema）——宣告式、快速且型別安全。

## Titan 驗證的範圍 {#what-titan-validates}

預設情況下，**僅驗證您要求驗證的項目**。Titan 不會自動驗證每個參數——那樣會迫使每個方法都必須定義結構描述，即使型別系統已經為您提供了保證。

適合進行驗證的位置：

| 邊界                                                     | 是否驗證 |
| -------------------------------------------------------- | -------- |
| 從 Netron 客戶端呼叫的 `@Public` 方法                    | 是       |
| 在同一處理程序內由另一個 `@Service` 呼叫的內部方法       | 選用     |
| 類別內部的私有輔助函式                                   | 否       |
| 建構函式參數                                             | 否       |

一般原則是：在*信任邊界*進行驗證。`@Public` 方法是典型的信任邊界；透過網路傳輸過來的資料在經過結構描述解析之前，都是不可信任的。

## 最簡範例 {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` 會根據 `input` 驗證方法的**第一個引數**。針對常見的使用情境，也提供了簡寫裝飾器 `@ValidateInput(schema, options?)` 和 `@ValidateOutput(schema, options?)`。

只有在輸入通過驗證時，`create` 的方法主體才會執行。否則，呼叫端會收到一個具備型別的 `ValidationError`，其中包含來自結構描述的欄位層級錯誤訊息。

## 驗證如何執行 {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

驗證會在方法主體執行**之前**發生，屬於 Netron 呼叫分派流程的一部分：

1. 傳輸層接收位元組資料。
2. msgpack 將其解碼為該呼叫的引數物件。
3. `@Validate({ input })`（或類別層級的 `@Contract`）會針對方法的第一個引數執行結構描述驗證。
4. 驗證成功時：經過解析（且可能已轉換）的值會取代原始輸入。方法主體隨即使用這個受信任的值執行。
5. 驗證失敗時：系統會將 `ValidationError` 回傳給客戶端，且方法主體不會執行。

結構描述會在套用裝飾器時**預先編譯**，而非在每次呼叫時重新編譯。對於一般常見的結構描述，每次呼叫的驗證額外開銷僅為微秒等級。

## 可表達的驗證規則 {#what-you-can-express}

Zod 為您提供完整的工具組：

- 基本型別（`string`、`number`、`boolean`、`date`）。
- 複合型別（`object`、`array`、`tuple`、`union`、`intersection`）。
- 細化條件（`min`、`max`、`regex`、`email`、自訂述詞）。
- 資料轉換（`trim`、`toLowerCase`、自訂對應函式）。
- 區分聯集（`z.discriminatedUnion`）。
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

TypeScript 型別 `z.infer<typeof OrderSchema>` 即為您的方法主體所看到的型別。

## 驗證結果選項 {#validation-result-options}

驗證行為由合約的 `options`（`ValidationOptions`）控制。`mode` 欄位決定如何處理未知的鍵（key）：

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

其他的 `ValidationOptions` 包含 `abortEarly`、`coerce`、`errorFormat`（`'simple' | 'detailed'`）、`errorMap` 以及 `cacheValidators`。確切的預設行為取決於結構描述本身（除非套用 `.strict()` 或 `.passthrough()`，否則一般的 `z.object` 會移除未知的鍵）；針對正式環境的 API，請務必明確指定。

## 延伸閱讀 {#read-on}

| 頁面                                              | 閱讀時機                                       |
| ------------------------------------------------- | ---------------------------------------------- |
| [合約](./contracts.md)                            | 將各方法的輸入與輸出結構描述作為合約使用       |
| [錯誤處理](./error-handling.md)                   | 驗證失敗時客戶端會收到什麼結果                 |
