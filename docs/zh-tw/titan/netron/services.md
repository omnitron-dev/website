---
sidebar_position: 1
id: "zh-tw/titan/netron/services"
slug: "/zh-tw/docs/titan/netron/services"
title: "服務"
description: "@Service、@Public、服務描述子與對等節點（Peer）。"
locale: "zh-tw"
canonicalId: "titan/netron/services"
canonicalSha256: "057a6905ff1fb17d"
---

# 服務 {#services}

Netron 服務是一個 TypeScript 類別，框架會將其繫結到網路傳輸層上具有名稱與版本的識別碼。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

這個識別碼的格式為 `name@semver`。兩者共同構成服務的*公開身分（public identity）*，也就是用戶端傳遞給 `queryInterface` 的參數。

版本屬於身分的一部分，而非實作細節。`users@1.0.0` 與 `users@2.0.0` 是**彼此獨立的服務**，它們可以同時存在於同一個應用程式中、公開不同的方法簽章，並由鎖定各自版本的用戶端進行呼叫。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **自動公開對類別 Token 的要求：** `ServiceExposer` 在將 `@Service` 類別繫結至
> `LocalPeer` 時，會檢查 `container.has(serviceClass)`。請務必將每個需要自動公開的
> `@Service` 類別註冊在其自身的類別 Token 下（例如 `providers: [UsersServiceV1]`）；
> 若**僅**註冊於 Symbol Token 下（`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`），
> 自動公開機制將會略過它。如果您同時需要 Symbol Token，請使用
> `useExisting: UsersServiceV1` 建立別名。

這是進行 API 版本控管的標準作法。用戶端會鎖定其開發時所針對的版本；伺服器端則可同時並行運行多個版本，直到所有用戶端完成遷移為止。

## `@Public()` — 選擇性公開 {#public--opt-in-exposure}

方法在預設情況下僅限於程序內部存取（私有）。`@Public()` 會將特定方法標記為可透過 RPC 呼叫。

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

這項設計是*刻意*保留的把關機制。許多框架會自動公開所有 public 方法，但 Netron 不會這麼做。原因在於：在程序內部看似安全的方法，一旦對外公開便可能帶來風險（例如僅供內部使用的操作、繞過驗證的輔助方法、已棄用的路由等）。`@Public()` 要求開發者必須針對每個方法做出明確的公開決定。

## 服務描述子 {#service-descriptors}

當您註冊 `@Service` 類別時，Netron 會擷取*服務中繼資料（service metadata）*——這是一份根據 `reflect-metadata` 設計時期型別建立的記錄：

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

（反射機制僅會記錄執行時期的*型別名稱*，而非完整的結構描述（schema）——例如 `Promise`、`String`、`Object`。泛型型別引數則會被擦除。）

這份中繼資料正是 `queryInterface<T>()` 進行解析的依據。泛型 `<T>` 是由用戶端提供的 TypeScript 介面，而網路傳輸層上所攜帶的則是上述中繼資料。

描述子中繼資料會透過 `@Service` 裝飾器（利用 `reflect-metadata`）標記在類別上，並在服務公開時被讀取回來。本機對等節點（local peer）可透過運行中的 `Netron` 執行個體取得：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共用型別合約 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

與其在伺服端與用戶端兩側重複撰寫字串名稱與泛型參數，不如使用 `@omnitron-dev/netron-protocol` 在合約套件中定義單一共用的 `ServiceDescriptor`，並於伺服端傳入 `@Service(...)`，於瀏覽器與 React 用戶端傳入 `client.service(...)` / `client.invoke(...)`：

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

在任何 `@Public()` 處理常式內部，您可以呼叫來自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()`，直接檢視目前的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 以及已驗證的 `auth` 內容，無須額外自訂參數裝飾器。

Omnitron 主控台也會透過 operator 服務公開相同的中繼資料。

## 選擇服務版本 {#selecting-a-service-version}

HTTP 與持久連線的 Netron 傳輸層會以完全相同的方式解析服務名稱。當呼叫端請求 `orders` 時，精確的無版本發佈（例如 `orders`）會優先於 `orders@2.0.0`。若不存在無版本發佈，未指定版本的請求將會選擇最高版本的有效語意化版本（semantic version）。若明確請求 `orders@1.0.0`，則必須存在該精確版本的發佈，絕不會退而使用其他版本。註冊順序不會影響這項解析結果。移除其中一個發佈後，其餘版本仍可正常使用。當應用程式相依於特定傳輸層合約時，請務必使用明確的版本號。

## 對等節點（Peers） {#peers}

Netron 的執行時期模型包含兩種對等節點（Peer）類型：

- **`LocalPeer`** — 代表目前的程序，負責管理已註冊的服務集合。每個 `Application` 對應一個執行個體。
- **`RemotePeer`** — 指向另一個程序的代理（Proxy）。針對代理所發起的呼叫會被封送處理（marshal）為 RPC 封包。

應用程式的 `LocalPeer` 可透過 `app.netron?.getLocalPeer()` 存取。您很少需要直接操作它——框架會代為完成服務的接線與繫結。

`RemotePeer` 則是用戶端視角的節點。`netron.connect(address)` 會傳回一個 `RemotePeer` 執行個體；您可透過其 `queryInterface<T>('name@version')` 方法取得具備型別的代理物件。

## 本機呼叫與遠端呼叫 — 相同的程式碼 {#local-vs-remote-calls--the-same-code}

位於同一個程序中的服務可以如同一般方法一樣直接呼叫，完全不涉及 RPC：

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

框架會偵測到 `users` 是本機提供者，並將呼叫直接導向該執行個體，不經過任何序列化、傳輸層或中介軟體。而當相同的程式碼從程序外部執行時，則會自動透過網路傳輸層進行通訊。

這代表**無論服務將從何處被呼叫，您都可以用完全相同的方式撰寫服務**。網路傳輸與本機呼叫之間的最佳化差異對開發者而言是透明無感的。

## 單一類別能否定義多個服務？不行。 {#multiple-services-per-class-no}

一個類別 = 一個服務 = 一個識別碼。如果某個類別中的方法分屬於不同的服務，請將其拆分為兩個類別。

這是刻意為之的設計原則。將互不相關的方法塞進同一個服務中，會破壞傳輸層合約的一致性，並讓版本控管變得複雜。

## 服務層級與方法層級的授權控制 {#service-level-decorators}

`@Service` 會從原型中繼資料（`netron:public-fields`）探索 `@Public()` 執行個體欄位，無須在匯入時將類別具現化，且子類別可繼承並覆寫欄位中繼資料而不會更動父類別。核心 Netron 傳輸任務（`CORE_TASK_*`）皆使用明確的傳輸名稱（`TaskManager.addTask(fn, wireName)`）進行註冊，因此程式碼壓縮（minification）絕不會破壞路由運作。

在 `v0.4.51` 中，`@Auth(...)` **僅限作為方法層級裝飾器使用**——它無法在類別宣告上通過編譯，且 Netron 的方法授權器也不會讀取類別層級的 `@Auth` 中繼資料（或 `AuthConfig.inherit` / `override`）。請在每個對外公開的 `@Public()` 方法上宣告 `@Auth(...)`（或 `@Public({ auth: ... })`）：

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

若需為服務下的所有方法套用全服務預設規則（並可透過 `methodACL.__override` 針對個別方法覆寫），請在 `AuthorizationManager` 上註冊服務 ACL 並啟用 `authDefaultDeny: true`，以確保任何缺少明確原則或 ACL 的方法預設皆拒絕存取（fail closed）。請參閱[身分驗證與授權](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 與 `@Public` 的選項同樣僅限於方法層級（另請注意，來自
> `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 僅會儲存中繼資料——
> 請參閱 [RPC 中介軟體](./middleware.md#per-method-policy-via-decorators)）。

## 反模式（Anti-patterns） {#anti-patterns}

- **可變的服務狀態（Mutable service state）。** 單例（Singleton）服務會在多次呼叫之間共用。儲存在 `this` 上的狀態即是共用狀態，並伴隨所有並行存取的風險。請將服務執行個體的狀態限制為唯讀參考（資料庫、快取、組態設定）；每次呼叫專屬的狀態應放在方法區域變數或 `Request` 作用域的上下文（context）中。
- **在私有方法上加上 `@Public` 裝飾器。** 私有方法本來就不應從外部呼叫。如果您需要對外公開的方法，請重新命名它，並使其成為服務合約的一部分。
- **在同一個類別中混用多個服務身分。** 即使共用輔助函式，「UsersService」與「AdminService」也應該是兩個獨立的類別。傳輸層合約是以類別為單位定義的。
- **省略版本號。** `@Service('users')` 會使版本維持**空白**（完整限定名稱僅為 `users`，而非 `users@1.0.0`）。雖然這是合法的身分識別，但用戶端在解析 `'users'` 時將無法鎖定版本。請務必明確寫出版本號。
