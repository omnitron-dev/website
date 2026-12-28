---
sidebar_position: 1
id: "zh-tw/titan/netron/services"
slug: "/zh-tw/docs/titan/netron/services"
title: "服務"
description: "@Service、@Public、服務描述子與對等節點。"
locale: "zh-tw"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# 服務 {#services}

Netron 服務是一個 TypeScript 類別，框架會將其繫結至網路傳輸層上具有名稱與版本的識別碼。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

該識別碼的格式為 `name@semver`。兩者共同構成服務的*公開身分（public identity）* — 也就是用戶端傳遞給 `queryInterface` 的內容。

版本是身分的一部分，而不只是實作細節。`users@1.0.0` 與 `users@2.0.0` 是**彼此獨立的服務**，可以在同一個應用程式中共存、公開不同的方法簽章，並由鎖定其中任一版本的用戶端呼叫。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

這是進行 API 版本控制的標準做法。用戶端可以鎖定其開發時所針對的版本；伺服器則能同時並行執行多個版本，直到所有用戶端完成遷移為止。

## `@Public()` — 選擇性公開 {#public--opt-in-exposure}

預設情況下，方法僅限於處理程序內部存取。`@Public()` 會將方法標記為可透過 RPC 呼叫。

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

這是一個*刻意設計*的門檻。許多框架會自動公開所有 public 方法，但 Netron 不會。原因在於：在處理程序內部看起來沒問題的方法，一旦對外公開就可能帶來風險（例如僅限內部使用的操作、繞過驗證的輔助方法，或是已棄用的路由）。`@Public()` 要求開發者針對每個方法做出明確決定。

## 服務描述子 {#service-descriptors}

當您註冊一個 `@Service` 類別時，Netron 會擷取*服務中繼資料（service metadata）* — 這是一份由 `reflect-metadata` 設計時期型別建構而成的紀錄：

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

（反射只會記錄執行時期的*型別名稱*，而非完整的結構描述（schema）— 例如 `Promise`、`String`、`Object`。泛型型別引數會被抹除。）

這份中繼資料正是 `queryInterface<T>()` 用來解析的依據。泛型 `<T>` 是由用戶端提供的 TypeScript 介面；而網路傳輸層攜帶的則是上述中繼資料。

描述子中繼資料會由 `@Service` 裝飾器（透過 `reflect-metadata`）標記在類別上，並在服務公開時讀回。本機對等節點可透過執行中的 `Netron` 執行個體存取：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共用型別契約 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

您不需要在兩端重複撰寫字串名稱與用戶端泛型，而是可以使用 `@omnitron-dev/netron-protocol` 在契約套件中定義一份共用的 `ServiceDescriptor`，然後在伺服器端傳入 `@Service(...)`，並在瀏覽器與 React 用戶端中傳入 `client.service(...)` / `client.invoke(...)`：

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

在任何 `@Public()` 處理常式內部，都可以從 `@omnitron-dev/titan/netron` 呼叫 `getCurrentInvocationContext()`，以檢查目前作用中的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 與已驗證的 `auth` 內容，而無須自行發明參數裝飾器。

Omnitron 主控台也會透過 operator 服務公開相同的中繼資料。

## 選擇服務版本 {#selecting-a-service-version}

HTTP 與持續性 Netron 傳輸層會以完全相同的方式解析名稱。當呼叫端請求 `orders` 時，像 `orders` 這類精確的無版本發佈會優先於 `orders@2.0.0`。若不存在無版本的發佈，未指定版本的請求則會選擇最高且有效的語意化版本。明確請求 `orders@1.0.0` 則必須符合該精確發佈，絕不會退回使用其他版本。註冊順序不會影響這項決定。移除某個發佈版本後，其他版本仍可正常使用。當應用程式依賴特定的傳輸契約時，請使用明確的版本號。

## 對等節點 {#peers}

Netron 的執行時期模型包含兩種對等節點類型：

- **`LocalPeer`** — 代表目前的處理程序，擁有已註冊的服務集合。每個 `Application` 會有一個。
- **`RemotePeer`** — 指向另一個處理程序的代理（proxy）。對該代理進行的呼叫會封送處理（marshal）為 RPC 封包。

應用程式的 `LocalPeer` 可透過 `app.netron?.getLocalPeer()` 取得。您很少需要直接操作它 — 框架會代為接線與管理服務。

`RemotePeer` 則是用戶端的檢視方式。`netron.connect(address)` 會回傳一個 `RemotePeer`；您可透過它的 `queryInterface<T>('name@version')` 取得具備型別的代理。

## 本機與遠端呼叫 — 相同的程式碼 {#local-vs-remote-calls--the-same-code}

位於相同處理程序中的服務可以像一般方法一樣直接呼叫 — 完全不涉及 RPC：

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

框架會偵測到 `users` 是本機提供者，並直接路由呼叫。不經過序列化、不經過傳輸層，也不經過中介軟體。而在處理程序外部以相同程式碼進行呼叫時，則會透過網路傳輸層處理。

這代表**無論服務將從何處被呼叫，您都以完全相同的方式撰寫服務**。網路傳輸與本機呼叫之間的最佳化對開發者而言是透明無感的。

## 單一類別可定義多個服務嗎？不行。 {#multiple-services-per-class-no}

一個類別 = 一個服務 = 一個識別碼。如果某個類別包含屬於不同服務的方法，請將它拆分為兩個類別。

這是刻意為之的設計。將不相關的方法塞進同一個服務中，會使傳輸契約變得不夠一致，也會讓版本控制更加複雜。

## 服務層級裝飾器 {#service-level-decorators}

除了方法層級裝飾器之外，您也可以在**類別**層級套用 `@Auth` — 套用後將會涵蓋該類別上的每一個 `@Public` 方法：

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

方法層級的 `@Auth` 會**覆寫**該方法的類別層級設定（若需要更細緻的控制，請使用 `AuthConfig` 上的 `inherit` / `override` 旗標）。若要允許單一方法進行匿名存取，請宣告 `@Auth({ allowAnonymous: true })`。

> `@Auth` 是唯一能以這種方式在類別層級組合套用的裝飾器。`@RateLimit`、`@Cache` 以及 `@Public` 的其他選項僅適用於方法層級。

## 反模式 {#anti-patterns}

- **可變動的服務狀態。** 單例（singleton）服務會在多次呼叫之間共用。儲存在 `this` 中的狀態屬於共用狀態，會伴隨各種並行存取的風險。請僅在服務執行個體狀態中保存參照（資料庫、快取、組態）；每次呼叫專屬的狀態應放在方法區域變數或 `Request` 範圍的內容（context）中。
- **使用 `@Public` 裝飾私有方法。** 私有方法本來就不是為了讓外部呼叫而設計的。如果您需要一個公開方法，請重新命名它，並讓它成為契約的一部分。
- **在單一類別中混用多個服務身分。** 即使共用輔助函式，「UsersService」與「AdminService」也應該是兩個獨立的類別。傳輸契約是以類別為單位定義的。
- **省略版本號。** `@Service('users')` 會使版本保持**空白**（完整限定名稱只會是 `users`，而不是 `users@1.0.0`）。這雖然是合法的身分，但用戶端在解析 `'users'` 時將沒有版本鎖定。請務必明確寫出版本號。
