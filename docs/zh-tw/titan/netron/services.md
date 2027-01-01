---
sidebar_position: 1
id: "zh-tw/titan/netron/services"
slug: "/zh-tw/docs/titan/netron/services"
title: "服務"
description: "@Service、@Public、服務描述子與對等端。"
locale: "zh-tw"
canonicalId: "titan/netron/services"
canonicalSha256: "bf43f26276eca9bc"
---

# 服務 {#services}

Netron 服務是一個 TypeScript 類別，框架會將其繫結至網路連線上的具名且具版本號的識別項。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

該識別項的格式為 `name@semver`。兩者共同構成服務的*公開識別身分（public identity）*——也就是用戶端傳遞給 `queryInterface` 的內容。

版本號是識別身分的一部分，而非實作細節。`users@1.0.0` 與 `users@2.0.0` 是**彼此獨立的服務**，可以在同一個應用程式中共存、公開不同的方法簽章，並由各自鎖定特定版本的用戶端呼叫。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

這是進行 API 版本控制的標準方式。用戶端鎖定其開發時所針對的版本；伺服器則可同時並行執行多個版本，直到所有用戶端完成遷移為止。

## `@Public()` — 主動選擇公開 {#public--opt-in-exposure}

方法預設僅限於處理程序內部存取。`@Public()` 會將指定方法標記為可透過 RPC 呼叫。

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

這是一項*刻意設計*的防護門檻。許多框架會自動公開所有公開方法（public method）；Netron 並不會這樣做。原因在於：在處理程序內部看似無害的方法，一旦對外公開便可能帶來風險（例如僅限內部使用的操作、略過驗證的輔助方法、已棄用的路由）。`@Public()` 要求開發者對每個方法做出明確的公開決策。

## 服務描述子 {#service-descriptors}

當您註冊一個 `@Service` 類別時，Netron 會擷取*服務中繼資料（service metadata）*——這是一份透過 `reflect-metadata` 設計時期型別建立的記錄：

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

（反射只會記錄執行時期的*型別名稱*，而非完整的結構描述——例如 `Promise`、`String`、`Object`。泛型型別引數會被擦除。）

這份中繼資料正是 `queryInterface<T>()` 用來解析的依據。泛型 `<T>` 是您在用戶端提供的 TypeScript 介面；而網路上實際傳遞的則是上述的中繼資料。

描述子中繼資料會由 `@Service` 裝飾器（透過 `reflect-metadata`）標記在類別上，並在服務公開時讀回。本機對等端可透過執行中的 `Netron` 執行個體存取：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共用型別合約 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

您不必在伺服器與用戶端重複撰寫字串名稱與用戶端泛型，而是可以使用 `@omnitron-dev/netron-protocol` 在合約套件中定義單一共用的 `ServiceDescriptor`，並將其傳遞給伺服器端的 `@Service(...)` 以及瀏覽器與 React 用戶端的 `client.service(...)` / `client.invoke(...)`：

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

在任何 `@Public()` 處理函式內部，皆可呼叫來自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 來檢查目前的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 與已驗證的 `auth` 上下文，無需自行發明參數裝飾器。

Omnitron 主控台會透過 operator 服務公開相同的使用者與服務中繼資料。

## 選擇服務版本 {#selecting-a-service-version}

HTTP 與持續性 Netron 傳輸協定解析名稱的方式完全相同。當呼叫端請求 `orders` 時，像 `orders` 這類精確的無版本號發佈會優先於 `orders@2.0.0`。若不存在無版本號的發佈，未指定版本的請求則會選擇最高且有效的語意化版本。對 `orders@1.0.0` 的明確請求必須符合該精確發佈；系統永遠不會退回至其他版本。註冊順序不會影響此決策。移除其中一個發佈後，其他版本仍可繼續使用。當應用程式相依於特定連線合約時，請使用明確的版本號。

## 對等端 {#peers}

Netron 的執行時期模型包含兩種對等端（peer）型別：

- **`LocalPeer`** — 代表目前的處理程序。擁有已註冊服務的集合。每個 `Application` 對應一個執行個體。
- **`RemotePeer`** — 指向另一個處理程序的 Proxy。對該 Proxy 的呼叫會封裝為 RPC 封包。

應用程式的 `LocalPeer` 可透過 `app.netron?.getLocalPeer()` 存取。您很少需要直接與它互動——框架會代為完成服務的連接與繫結。

`RemotePeer` 則是用戶端的檢視角度。`netron.connect(address)` 會回傳一個 `RemotePeer`；接著您可透過它的 `queryInterface<T>('name@version')` 取得具型別的 Proxy。

## 本機與遠端呼叫 — 相同的程式碼 {#local-vs-remote-calls--the-same-code}

位於相同處理程序中的服務可直接作為一般方法呼叫——不涉及任何 RPC：

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

框架會偵測到 `users` 是本機提供者（local provider），並直接路由該呼叫。不會進行序列化、不經過傳輸層，也不會觸發中介軟體。從處理程序外部發出的相同程式碼則會透過網路連線傳送。

這代表**無論服務是從何處被呼叫，您撰寫服務的方式都完全相同**。本機與遠端連線之間的最佳化差異對開發者而言是完全透明的。

## 一個類別可以包含多個服務嗎？不行。 {#multiple-services-per-class-no}

一個類別 = 一個服務 = 一個識別項。若某個類別中包含屬於不同服務的方法，請將其拆分為兩個類別。

這是刻意為之的設計。將互不相關的方法塞進同一個服務，會使連線合約的語意變得混亂，並讓版本控制更為複雜。

## 服務層級與方法層級授權 {#service-level-decorators}

`@Service` 會從原型中繼資料（`netron:public-fields`）探索 `@Public()` 執行個體欄位，而無需在匯入時期將類別具現化；子類別會繼承欄位中繼資料，且可在不變動父類別的情況下覆寫它。核心 Netron 連線工作（`CORE_TASK_*`）會以明確的連線名稱（`TaskManager.addTask(fn, wireName)`）進行註冊，因此程式碼壓縮混淆（minification）永遠不會破壞路由。

在 `v0.4.45` 中，`@Auth(...)` **僅限作為方法層級裝飾器使用**——它無法在類別宣告上編譯通過，且 Netron 的方法授權器也不會讀取類別層級的 `@Auth` 中繼資料（或 `AuthConfig.inherit` / `override`）。請在每個公開的 `@Public()` 方法上宣告 `@Auth(...)`（或 `@Public({ auth: ... })`）：

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

若要為服務中的每個方法套用服務層級的預設規則（並可選擇透過 `methodACL.__override` 進行個別方法覆寫），請在 `AuthorizationManager` 上註冊服務 ACL，並啟用 `authDefaultDeny: true`，使任何缺少明確原則或 ACL 的方法以預設拒絕（fail closed）的方式處理。請參閱[身分驗證](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 以及 `@Public` 的選項同樣僅限方法層級使用（並請注意，來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 僅儲存中繼資料——請參閱 [RPC 中介軟體](./middleware.md#per-method-policy-via-decorators)）。

## 反模式 {#anti-patterns}

- **可變的服務狀態。** 單例服務會在多次呼叫之間共用。儲存在 `this` 中的狀態即為共用狀態，這會帶來所有相關的並行處理風險。請將服務執行個體的狀態限制為僅保留參考（資料庫、快取、組態）；每次呼叫專屬的狀態應存放在方法區域變數或 `Request` 範圍的上下文中。
- **使用 `@Public` 裝飾私有方法。** 私有方法本來就不應供外部呼叫。如果您需要一個公開方法，請重新命名它並將其納入公開合約的一部分。
- **在同一個類別中混用多個服務識別身分。** 「UsersService」與「AdminService」即使共用輔助函式，也應該分成兩個類別。連線合約是以類別為單位定義的。
- **省略版本號。** `@Service('users')` 會使版本號保持**空白**（完整名稱僅為 `users`，而非 `users@1.0.0`）。雖然這是合法的識別身分，但用戶端在解析 `'users'` 時將無法鎖定版本。請務必明確寫出版本號。
