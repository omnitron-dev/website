---
sidebar_position: 2
id: "zh-tw/titan/validation/contracts"
slug: "/zh-tw/docs/titan/validation/contracts"
title: "契約"
description: "方法契約——將輸入與輸出結構描述繫結為單一宣告。"
locale: "zh-tw"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# 契約 {#contracts}

`Contract` 會為整個服務封裝每個方法的輸入／輸出結構描述（以及選用的中繼資料）。`@Contract` 會將其套用至服務**類別（class）**，將每個方法名稱對應到其 `{ input, output, … }`。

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

每個 `MethodContract` 都可以宣告 `input`、`output`、`errors`（`Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`），以及 `http` 擴充屬性（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）。
套用契約時會發生什麼事——`ValidationMiddleware` 會包裝每個在其契約中宣告了 `input` 或 `output` 的方法（`src/validation/validation-middleware.ts`）：

1. **輸入驗證。** 在方法主體執行前，第一個引數會根據該方法的 `input` 進行剖析。驗證失敗時會擲出 `ValidationError`（狀態碼 422）。
2. **輸出驗證。** 在方法主體執行後，回傳值會根據 `output` 進行剖析。驗證失敗時會擲出相同的 `ValidationError`——輸出驗證會經過與輸入驗證完全相同的 `validateAsync` 路徑。對於 `stream` 方法，每個產出的項目都會根據 `output` 進行驗證。
3. **中繼資料揭露。** 裝飾器會將契約儲存在反映中繼資料（`validation:contract`）中，並將其合併至服務的 `netron:service` 中繼資料，讓用戶端（以及 Omnitron 主控台）能夠進行內省。

## 為什麼需要契約，而不只是結構描述 {#why-contracts-not-just-schemas}

方法層級的 `@Validate(mc)` 只會就地驗證單一方法。類別層級的 `@Contract` 則額外提供：

- **整個服務共用單一契約物件。** 在單一對應表中定義每個方法的 `input`/`output`，匯入並在用戶端重複使用。
- **邊界處的輸出驗證。** 在值離開服務之前，捕捉「我承諾回傳 `User` 卻回傳了 `undefined`」的錯誤。（在開發與正式環境中皆會執行——詳見下文。）
- **傳輸格式內省。** 由於契約儲存在服務的中繼資料中，Omnitron 主控台可以為任何已註冊的服務呈現其介面。
- **版本控管。** 契約的中繼資料中包含 `version`，可與服務版本並行管理。
- **依狀態碼區分的錯誤結構描述。** `MethodContract` 的 `errors` 對應表會將 Zod 結構描述繫結到該方法可能回傳的每個 HTTP 狀態碼。

## 版本控管 {#versioning}

契約的 `version` 位於其中繼資料中，獨立於服務版本之外：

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

## 回應上線相容性（`checkResponseCompatibility`） {#response-rollout-compatibility}

在跨越獨立部署的讀取端與提供端推送或回滾回應結構描述變更之前，請使用來自 `@omnitron-dev/titan/validation` 的 `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）檢查上線順序：

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

每個範例在驗證前都會透過 `structuredClone` 複製，因此結構描述無法變動測試資料；若結構描述拒絕其自身版本的範例，會立即擲出錯誤。請在發布閘門中使用 `result.rollout` 與 `result.rollback`，以確認必須先部署讀取端還是提供端，或者該變更是否為 `blocked` 而需要多步驟擴展。

## 預先定義的契約範本 {#predefined-contract-templates}

`Contracts` 命名空間提供了現成的結構範本：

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

若要建立完全自訂的契約，也可以使用流暢介面的 `contractBuilder()`：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## 依狀態碼區分的錯誤結構描述 {#per-status-error-schemas}

`MethodContract` 可以為每個狀態碼宣告錯誤酬載（`errors` 欄位為 `Record<number, ZodSchema>`——HTTP 狀態碼 → 酬載結構描述）：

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

這些結構描述是*為您發出的錯誤所定義的型別化契約*，而非自動攔截器。請使用 `ContractError.create(contract, method, status, payload)` 擲出經契約驗證的錯誤——它會查詢該方法與狀態碼對應的結構描述並依此剖析 `payload`，讓格式錯誤的錯誤酬載在來源處快速失敗：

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

`payload` 的靜態型別會透過 `ContractTypes.Errors` 從契約推斷出來，因此未列出的狀態碼或不符合結構描述的酬載都會在編譯時期產生錯誤。

## 何時使用 `@Validate` 與 `@Contract` {#when-to-use-validate-vs-contract}

這兩個裝飾器都採用**相同的 `MethodContract` 結構**——`@Validate` 接受單一個 `MethodContract`，而 `@Contract` 接受一組對應表。因此選擇的關鍵並不在於您能獲得*哪些驗證功能*（兩者皆支援 `input`、`output`、`errors`、`stream`、`options`），而是在於*結構描述存放的位置*，以及您是否需要一個單一、具名、可進行版本控管且可內省的契約物件。

| 何時使用 `@Validate(mc)`（方法） | 何時使用 `@Contract(c)`（類別） |
| -------------------------------- | ------------------------------- |
| 您想就地標註單一方法 | 您想用單一契約涵蓋多個方法 |
| 結構描述僅供該方法區域使用 | 您想擁有單一可重複使用的契約物件 |
| 您不需要具名或版本控管的契約 | 契約已趨穩定且值得進行版本控管 |
| 契約範圍較小或屬臨時性質 | 用戶端／主控台需要內省整個 API |

`@Validate` 是針對個別方法的方法裝飾器；`@Contract` 則是針對整個服務的類別裝飾器。當兩者同時存在時，該方法會以方法層級的 `@Validate` 為準（中介軟體會先檢查 `validation:method`，再檢查類別契約）。針對僅需驗證輸入或僅需驗證輸出的情況，另有簡便別名 `@ValidateInput(schema)` 與 `@ValidateOutput(schema)` 封裝了 `@Validate`。

## 輸出驗證 {#output-validation}

當 `MethodContract` 宣告了 `output` 時，回傳值就會受到驗證（在開發與正式環境中皆然）。其效能成本很小但並非為零（每個物件約 1µs）。契約上沒有內建依環境切換的欄位；若效能剖析顯示確有影響，請自行控制（例如在非開發環境省略 `output`，或透過 `options` 設定）。輸出驗證能夠捕捉那些否則可能作為與傳輸格式不相容的回應而被釋出的錯誤。

## 反模式 {#anti-patterns}

- **在每個方法上內嵌結構描述。** 請將結構描述集中定義一次（放在 `schemas.ts` 檔案中）再進行匯入。內嵌結構描述容易導致伺服器端與用戶端之間發生不一致。
- **驗證每個方法的輸出。** 請將輸出結構描述保留給 `@Public` 方法。內部方法已由 TypeScript 提供型別檢查；在內部方法執行時期進行驗證只會增加額外開銷而無實質效益。
