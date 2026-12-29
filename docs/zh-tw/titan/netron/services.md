---
sidebar_position: 1
id: "zh-tw/titan/netron/services"
slug: "/zh-tw/docs/titan/netron/services"
title: "服務"
description: "@Service、@Public、服務描述子與對等節點。"
locale: "zh-tw"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# 服務 {#services}

Netron 服務是一個 TypeScript 類別，框架會將其繫結至網路傳輸線上具備名稱與版本的識別碼。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

該識別碼的格式為 `name@semver`。兩者共同構成服務的*公開識別身分*——也就是用戶端傳遞給 `queryInterface` 的內容。

版本是識別身分的一部分，而非實作細節。`users@1.0.0` 與 `users@2.0.0` 是**彼此獨立的服務**，可以在同一個應用程式中共存、公開不同的方法簽章，並由鎖定各自版本的用戶端呼叫。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

這是進行 API 版本控制的標準做法。用戶端可以鎖定其開發時所針對的版本；伺服器端則可以同時並行執行多個版本，直到所有用戶端完成遷移為止。

## `@Public()` — 明確選擇公開 {#public--opt-in-exposure}

方法預設僅限於行程內部使用。`@Public()` 會將方法標記為可透過 RPC 呼叫。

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

這是一個*刻意設計*的門檻。許多框架會自動公開所有 public 方法；Netron 則不會。原因在於：在行程內部看起來無害的方法，一旦對外公開可能會帶來風險（例如僅限內部使用的操作、略過驗證的輔助方法、已棄用的路由）。`@Public()` 要求開發者必須針對每個方法做出明確的決定。

## 服務描述子 {#service-descriptors}

當您註冊一個 `@Service` 類別時，Netron 會擷取*服務中繼資料*——這是根據 `reflect-metadata` 設計時期型別所建構的記錄：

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

（反射機制僅會記錄執行時期的*型別名稱*，而非完整的結構描述——例如 `Promise`、`String`、`Object`。泛型型別引數會被抹除。）

這份中繼資料正是 `queryInterface<T>()` 用來解析的依據。泛型 `<T>` 是您在用戶端提供的 TypeScript 介面；而網路傳輸線上攜帶的則是上述的中繼資料。

描述子中繼資料是由 `@Service` 裝飾器（透過 `reflect-metadata`）標記在類別上，並在服務公開時讀取回來。本地端對等節點可透過執行中的 `Netron` 執行個體取得：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共用型別合約 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

與其在兩端重複撰寫字串名稱與用戶端泛型，不如使用 `@omnitron-dev/netron-protocol` 在合約套件中定義一份共用的 `ServiceDescriptor`，並在伺服器端將其傳遞給 `@Service(...)`，在瀏覽器與 React 用戶端則傳遞給 `client.service(...)` / `client.invoke(...)`：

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

在任何 `@Public()` 處理常式內部，您可以呼叫來自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()`，以檢查目前作用中的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 與已驗證的 `auth` 內容，而無需額外發明參數裝飾器。

Omnitron 控制台也會透過操作員服務（operator service）公開相同的中繼資料。

## 選擇服務版本 {#selecting-a-service-version}

HTTP 與持久性 Netron 傳輸層以完全相同的方式解析名稱。當呼叫端請求 `orders` 時，像 `orders` 這樣精確的無版本發佈項目會優先於 `orders@2.0.0`。若不存在無版本的發佈項目，未指定版本的請求則會選擇最高且有效的語意化版本（semantic version）。若明確請求 `orders@1.0.0`，則必須完全符合該發佈項目；它絕不會退回使用其他版本。註冊順序不會影響此項決定。移除某個發佈項目後，其他版本仍可正常使用。當應用程式依賴特定傳輸線合約時，請使用明確的版本號。

## 對等節點 {#peers}

Netron 的執行時期模型包含兩種對等節點型別：

- **`LocalPeer`** — 代表目前的行程。擁有已註冊的服務集合。每個 `Application` 對應一個。
- **`RemotePeer`** — 指向另一個行程的代理。對該代理進行的呼叫會封送為 RPC 封包。

應用程式的 `LocalPeer` 可透過 `app.netron?.getLocalPeer()` 存取。您很少需要直接與其互動——框架會代為接線並管理服務。

`RemotePeer` 則是用戶端視角。`netron.connect(address)` 會回傳一個 `RemotePeer`；接著您可透過其 `queryInterface<T>('name@version')` 取得具型別的代理。

## 本地呼叫與遠端呼叫 — 相同的程式碼 {#local-vs-remote-calls--the-same-code}

位於同一行程中的服務可直接當作一般方法呼叫——不會經過 RPC：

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

框架會偵測到 `users` 為本地端提供者並直接路由呼叫。不進行序列化、不經過傳輸層，也不經過中介軟體。而在行程外部執行相同的程式碼時，則會透過網路傳輸線進行通訊。

這表示**無論服務是從何處被呼叫，您撰寫服務的方式都完全相同**。傳輸線與本地呼叫之間的最佳化對開發者而言是完全透明的。

## 單一類別可定義多個服務嗎？不行。 {#multiple-services-per-class-no}

一個類別 = 一個服務 = 一個識別碼。如果某個類別包含分屬於不同服務的方法，請將其拆分為兩個類別。

這是刻意為之的設計。將互不相關的方法塞進同一個服務中，會使傳輸線合約變得不夠連貫，也會讓版本控制更加複雜。

## 服務層級與方法層級的授權 {#service-level-decorators}

在 `v0.4.43` 中，`@Auth(...)` **僅限用於方法層級的裝飾器**——它無法在類別宣告上通過編譯，且 Netron 的方法授權器永遠不會讀取類別層級的 `@Auth` 中繼資料（或 `AuthConfig.inherit` / `override`）。請在每個公開的 `@Public()` 方法上宣告 `@Auth(...)`（或 `@Public({ auth: ... })`）：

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

若要為所有方法設定服務範圍的預設規則（並可視需要透過 `methodACL.__override` 覆寫個別方法），請在 `AuthorizationManager` 上註冊服務 ACL 並啟用 `authDefaultDeny: true`，這樣任何缺少明確原則或 ACL 的方法都會以預設拒絕（fail closed）的方式處理。請參閱[驗證](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 以及 `@Public` 的選項也同樣僅限於方法層級（並請注意來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 僅儲存中繼資料——請參閱[RPC 中介軟體](./middleware.md#per-method-policy-via-decorators)）。

## 反模式 {#anti-patterns}

- **可變的服務狀態。** 單例服務會在多次呼叫之間共用。儲存在 `this` 中的狀態屬於共用狀態，會連帶引入所有並行存取的潛在風險。請將服務執行個體的狀態限制為唯讀參考（如資料庫、快取、設定）；每次呼叫的狀態應放在方法區域變數或 `Request` 範圍的內容物件中。
- **使用 `@Public` 裝飾私有方法。** 私有方法本來就不應從外部呼叫。如果您需要公開方法，請重新命名並將其納入服務合約的一部分。
- **在同一個類別中混用多個服務識別身分。** 即使「UsersService」與「AdminService」共用了某些輔助函式，仍應拆分為兩個類別。網路傳輸線合約是以類別為單位。
- **省略版本號。** `@Service('users')` 會使版本保持**空白**（完整限定名稱僅為 `users`，而非 `users@1.0.0`）。這雖然是有效的識別身分，但用戶端在解析 `'users'` 時便無法鎖定版本。請務必明確寫出版本號。
