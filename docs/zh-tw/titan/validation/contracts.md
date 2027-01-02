---
sidebar_position: 2
id: "zh-tw/titan/validation/contracts"
slug: "/zh-tw/docs/titan/validation/contracts"
title: "契約"
description: "方法契約 — 將輸入與輸出結構描述綁定為單一宣告。"
locale: "zh-tw"
canonicalId: "titan/validation/contracts"
canonicalSha256: "1ea7a90c4225e2ad"
---

# 契約 {#contracts}

一個 `Contract` 會為整個服務打包每個方法的輸入／輸出結構描述（以及選用的中繼資料）。`@Contract` 會將其套用至服務**類別**，將每個方法名稱對應到其 `{ input, output, … }`。

## 基本結構 {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="在 WebSocket / TCP / Unix 上裝飾器順序至關重要"}
TypeScript 會由下而上執行類別裝飾器，而 `@Contract` 僅在 `'netron:service'` 已經存在時才會合併到 `'netron:service'` 中繼資料中。將 `@Contract(...)` 放在 `@Service(...)` **下方**會讓 `@Service` 以 `contract: undefined` 覆寫 `'netron:service'`：HTTP 會退回使用 `'validation:contract'`，但 WebSocket、TCP 與 Unix（`RemotePeer`）僅讀取 `stub.definition.meta`，因此會無聲地跳過驗證。請務必將 `@Contract(...)` 放在 `@Service(...)` **上方**，或傳入 `@Service({ name, version, contract })`。
:::

每個 `MethodContract` 都可以宣告 `input`、`output`、`errors`（型別為 `Record<httpStatus, ZodSchema>`）、`stream`、`options`（`ValidationOptions`）以及 `http` 擴充（`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`）。在 `v0.4.49` 中，執行時期的強制驗證分為兩層：

1. **自動 Netron RPC 輸入驗證（`validateMethodInput`）。** 在每個傳入的 HTTP、WebSocket、TCP 與 Unix RPC 呼叫上，Netron 會在叫用處理常式之前，依據該方法的 `input` 結構描述解析第一個引數。驗證失敗會擲出帶有 `ErrorCode.INVALID_ARGUMENT` 的 `TitanError`（狀態碼 `400`，且僅在 `NODE_ENV === 'development'` 時包含 `details.fields`）。Netron **不會**自動執行 `output` 或 `stream` 驗證。
2. **完整的 `ValidationMiddleware` 強制驗證（`applyToInstance` / `wrapService`）。** 使用來自 `@omnitron-dev/titan/validation` 的 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, UsersContract)`）包裝服務執行個體，會強制執行 `input`、`output` 與 `stream` 區塊驗證（而 `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` 則會強制執行方法層級的 `@Validate` 裝飾器），並在驗證失敗時擲出 `ValidationError`（狀態碼 `422`）。
3. **伺服器端中繼資料公開。** `@Contract` 會將契約儲存在 `validation:contract` 中，並將其合併至 `netron:service`，以供伺服器端分派與 HTTP OpenAPI 產生使用。由於 Zod 結構描述無法進行 msgpack 序列化，`publicServiceMetadata` 會在透過二進位 Netron 網路傳輸傳送服務定義前，明確移除 `contract`。

## 為何使用契約，而不只是結構描述 {#why-contracts-not-just-schemas}

方法層級的 `@Validate(mc)` 會在單一方法上就地記錄供 `ValidationMiddleware` 使用的中繼資料。類別層級的 `@Contract` 則額外提供：

- **自動 Netron RPC 輸入驗證。** 直接整合至 HTTP、WebSocket、TCP 與 Unix 分派中，無需手動包裝執行個體。
- **整個服務共用的單一契約物件。** 在單一對應表中定義每個方法的 `input`/`output`，匯入並在用戶端重複使用。
- **透過 `ValidationMiddleware` 提供選用的輸出驗證。** 當透過 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)`）包裝時，可在數值離開服務前攔截「承諾回傳 `User` 卻回傳了 `undefined`」這類錯誤。
- **伺服器端 OpenAPI 與內省（introspection）中繼資料。** 儲存在伺服器端的服務定義上（由於 Zod 結構描述無法進行 msgpack 序列化，會從二進位 Netron 網路傳輸定義中移除）。
- **版本控制。** 契約會攜帶包含 `version` 在內的中繼資料，與服務版本並存。
- **各狀態碼的錯誤結構描述。** `MethodContract` 的 `errors` 對應表會將 Zod 結構描述綁定至該方法可能回傳的每個 HTTP 狀態碼。

## 版本控制 {#versioning}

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

## 回應推出相容性（`checkResponseCompatibility`） {#response-rollout-compatibility}

在跨獨立部署的讀取端與提供端推出或復原回應結構描述變更之前，請使用來自 `@omnitron-dev/titan/validation` 的 `checkResponseCompatibility({ current, next })`（`ResponseSamples`、`ResponseOrder`、`ResponseCompatibility`）檢查推出順序：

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

每個樣本在驗證前都會透過 `structuredClone` 複製，使結構描述無法變更測試固定資料；若結構描述拒絕其自身版本的樣本，會立即擲出錯誤。請在發佈閘門中使用 `result.rollout` 與 `result.rollback`，以確認必須先部署讀取端還是提供端，或者該變更是否為 `blocked` 而需要進行多步驟擴展。

## 預定義契約範本 {#predefined-contract-templates}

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

針對完全自訂的契約，也提供了流暢介面的 `contractBuilder()`：`contractBuilder().method(name, mc).withMetadata({ … }).build()`。

## 各狀態碼錯誤結構描述 {#per-status-error-schemas}

`MethodContract` 可以為每個狀態碼宣告錯誤承載（`errors` 欄位為 `Record<number, ZodSchema>` — HTTP 狀態碼 → 承載結構描述）：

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

這些結構描述是*針對您所發出錯誤的型別化契約*，而非自動攔截器。請使用 `ContractError.create(contract, method, status, payload)` 擲出經契約驗證的錯誤——它會查詢該方法與狀態碼對應的結構描述並依據其解析 `payload`，讓格式錯誤的錯誤承載在來源端即快速失敗：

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

`payload` 的靜態型別會透過 `ContractTypes.Errors` 從契約推斷出來，因此未列出的狀態碼或不符合結構描述的承載都會成為編譯時期錯誤。

## 何時使用 `@Validate` 與 `@Contract` {#when-to-use-validate-vs-contract}

這兩個裝飾器都承載**相同的 `MethodContract` 結構**——`@Validate` 接收單一個 `MethodContract`，而 `@Contract` 接收它們的對應表。然而在 `v0.4.49` 中，只有類別層級的 **`@Contract`** 會由 Netron RPC 分派自動強制執行（且僅限於 `input`）；方法層級的 **`@Validate`**、`@ValidateInput`、`@ValidateOutput` 以及 `output`/`stream` 檢查則需要使用 `new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）進行包裝。

| 當符合以下情境時使用 `@Validate(mc)`（方法） | 當符合以下情境時使用 `@Contract(c)`（類別） |
| -------------------------------------------- | ------------------------------------------- |
| 您會使用 `ValidationMiddleware` 包裝服務     | 您想要自動的 Netron RPC 輸入驗證            |
| 您想要就地標註單一方法                       | 您想要以單一契約涵蓋多個方法                |
| 結構描述僅限於該方法本地使用                 | 您想要單一可重複使用且具版本控制的契約      |
| 您還需要 `output` 或 `stream` 驗證           | 您想要伺服器端 HTTP OpenAPI 中繼資料        |

`@Validate` 是針對單一方法的方法裝飾器；`@Contract` 是服務層級的類別裝飾器。當 `ValidationMiddleware` 執行且兩者同時存在時，方法層級的 `@Validate` 會對該方法優先生效（中介軟體會先檢查 `validation:method`，再檢查類別契約）。便利別名 `@ValidateInput(schema)` 與 `@ValidateOutput(schema)` 封裝了 `@Validate`，以因應僅輸入／僅輸出的情境。

## 輸出驗證 {#output-validation}

當 `MethodContract` 宣告了 `output` **且**服務已使用 `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`（或 `wrapService(instance, contract)`）包裝時，回傳值將會受到驗證（在開發與正式環境皆然；Netron RPC 分派本身僅驗證 `input`）。其效能開銷很小但並非零（每個物件約 1µs）。契約上沒有內建的依環境切換欄位；若效能剖析顯示此開銷有影響，請自行控制開關（例如在非開發環境中省略 `output`，或透過 `options` 控制）。輸出驗證能攔截原本會以不相容網路傳輸格式回應形式發布出去的錯誤。

## 反模式 {#anti-patterns}

- **在每個方法中內嵌結構描述。** 請將結構描述集中定義一次（於 `schemas.ts` 檔案中）再匯入。內嵌結構描述容易導致伺服器端與用戶端之間產生不一致。
- **驗證每個方法的輸出。** 請將輸出結構描述保留給 `@Public` 方法。內部方法已由 TypeScript 進行型別檢查；在該處進行執行時期驗證只會增加效能開銷而沒有實質效益。
