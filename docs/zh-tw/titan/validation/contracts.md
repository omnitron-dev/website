---
sidebar_position: 2
id: "zh-tw/titan/validation/contracts"
slug: "/zh-tw/docs/titan/validation/contracts"
title: "合約"
description: "方法合約 —— 將輸入與輸出 Schema 繫結為單一宣告。"
locale: "zh-tw"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# 合約 {#contracts}

`Contract` 會為整個服務封裝每個方法的輸入／輸出 Schema（以及選用的中繼資料）。`@Contract` 會將其套用至服務**類別**，把每個方法名稱對應到各自的 `{ input, output, … }`。

## 基本結構 {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

每個 `MethodContract` 都可以宣告 `input`、`output`、`errors`（即 `Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`），以及 `http` 擴充屬性（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）。當合約套用後會發生什麼事 —— `ValidationMiddleware` 會包裝每個在其合約中宣告了 `input` 或 `output` 的方法（`src/validation/validation-middleware.ts`）：

1. **輸入驗證。** 在方法主體執行之前，會依據該方法的 `input` 解析第一個引數。若驗證失敗，則會擲出 `ValidationError`（狀態碼 422）。
2. **輸出驗證。** 在方法主體執行完畢後，會依據 `output` 解析回傳值。若驗證失敗，同樣會擲出 `ValidationError` —— 輸出驗證與輸入驗證走相同的 `validateAsync` 路徑。對於 `stream` 方法，每個產生（yield）的項目都會依據 `output` 進行驗證。
3. **中繼資料公開。** 裝飾器會將合約儲存在反射中繼資料（`validation:contract`）中，並將其合併至服務的 `netron:service` 中繼資料，讓用戶端（以及 Omnitron 主控台）能夠進行內省（introspect）。

## 為什麼使用合約，而不只是 Schema {#why-contracts-not-just-schemas}

方法層級的 `@Validate(mc)` 會就地驗證單一方法。類別層級的 `@Contract` 則額外提供：

- **整個服務共用單一合約物件。** 在單一對應表中定義所有方法的 `input`／`output`，匯入並在用戶端重複使用。
- **邊界輸出驗證。** 在值離開服務之前，捕捉諸如「承諾回傳 `User` 卻回傳了 `undefined`」的錯誤。（在開發與正式環境中皆會執行 —— 詳見下文。）
- **傳輸格式內省。** 由於合約儲存在服務的中繼資料中，Omnitron 主控台可以為任何已註冊的服務呈現該合約。
- **版本控制。** 合約會攜帶包含 `version` 在內的中繼資料，與服務版本並存。
- **依狀態碼區分的錯誤 Schema。** `MethodContract` 的 `errors` 對應表會將 Zod Schema 繫結到該方法可能回傳的每個 HTTP 狀態碼。

## 版本控制 {#versioning}

合約的 `version` 位於其中繼資料中，獨立於服務版本之外：

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## 預先定義的合約範本 {#predefined-contract-templates}

`Contracts` 命名空間內建了現成的結構範本：

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

若需要完全自訂的合約，也可以使用流暢式 API（fluent API）`contractBuilder()`：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## 依狀態碼區分的錯誤 Schema {#per-status-error-schemas}

`MethodContract` 可以為每個狀態碼宣告錯誤負載（`errors` 欄位為 `Record<number, ZodSchema>` —— HTTP 狀態碼 → 負載 Schema）：

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

這些 Schema 是*針對您所發出錯誤的具型別合約*，而非自動攔截器。請使用 `ContractError.create(contract, method, status, payload)` 擲出經過合約驗證的錯誤 —— 它會查詢該方法與狀態碼對應的 Schema，並依據它解析 `payload`，讓格式錯誤的錯誤負載在源頭立即失敗（fail fast）：

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

`payload` 的靜態型別會透過 `ContractTypes.Errors` 從合約推斷而來，因此未列出的狀態碼或與 Schema 不符的負載會在編譯時期就產生錯誤。

## 何時使用 `@Validate` 與 `@Contract` {#when-to-use-validate-vs-contract}

這兩個裝飾器都採用**相同的 `MethodContract` 結構** —— `@Validate` 接收單一個 `MethodContract`，而 `@Contract` 接收一組對應表。因此，選擇的關鍵不在於能取得*哪些驗證功能*（兩者皆支援 `input`、`output`、`errors`、`stream`、`options`），而是在於 *Schema 存放的位置*，以及您是否需要一個具名、有版本且可內省的單一合約物件。

| 何時使用 `@Validate(mc)`（方法層級）…               | 何時使用 `@Contract(c)`（類別層級）…             |
| --------------------------------------------------- | ----------------------------------------------- |
| 您想就地標註單一方法                                | 您想用單一合約涵蓋多個方法                      |
| 該 Schema 僅局部用於該方法                          | 您想要單一可重複使用的合約物件                  |
| 您不需要具名／有版本的合約                          | 合約已趨於穩定且值得進行版本控制                |
| 合約涵蓋面小或為臨時性質                            | 需要讓用戶端或主控台能內省整個 API              |

`@Validate` 是針對單一方法的方法裝飾器；`@Contract` 則是全服務範圍的類別裝飾器。當兩者同時存在時，方法層級的 `@Validate` 會優先適用於該方法（中介軟體會先檢查 `validation:method`，再檢查類別合約）。便利別名 `@ValidateInput(schema)` 與 `@ValidateOutput(schema)` 則是封裝了 `@Validate`，用於僅驗證輸入或僅驗證輸出的情況。

## 輸出驗證 {#output-validation}

當 `MethodContract` 宣告了 `output` 時，回傳值會進行驗證（在開發與正式環境中皆然）。其開銷雖小但並非為零（每個物件約 1µs）。合約上沒有內建依環境切換的開關欄位；如果效能剖析顯示這會造成影響，請自行控制條件（例如在非開發環境省略 `output`，或透過 `options` 設定）。輸出驗證能夠捕捉到那些原本可能會作為不相容傳輸格式回應而發布出去的錯誤。

## 反模式 {#anti-patterns}

- **在每個方法中直接內嵌 Schema。** 請集中定義一次 Schema（例如放在 `schemas.ts` 檔案中）再進行匯入。內嵌 Schema 容易導致伺服器端與用戶端之間的定義產生落差。
- **驗證每個方法的輸出。** 請將輸出 Schema 保留給 `@Public` 方法使用。內部方法已由 TypeScript 提供靜態型別檢查；在內部方法進行執行時期驗證只會增加額外開銷而無實質益處。
