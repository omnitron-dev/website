---
sidebar_position: 1
id: "zh-tw/titan/netron/services"
slug: "/zh-tw/docs/titan/netron/services"
title: "服務"
description: "@Service、@Public、服務描述子與對等節點。"
locale: "zh-tw"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# 服務 {#services}

Netron 服務是一個 TypeScript 類別，框架會將其繫結至網路傳輸層上一個具名且帶版本的識別碼。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

該識別碼格式為 `name@semver`。兩者共同構成服務的*公開識別身分（public identity）*——也就是用戶端傳遞給 `queryInterface` 的目標。

版本是識別身分的一部分，而非實作細節。`users@1.0.0` 與 `users@2.0.0` 是**彼此獨立的服務**，它們可以共存於同一個應用程式中、公開不同的方法簽章，並由各自鎖定特定版本的用戶端呼叫。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

這是進行 API 版本控制的標準做法。用戶端只需鎖定其開發時所對應的版本；伺服端則可同時並存執行多個版本，直到所有用戶端完成遷移為止。

## `@Public()` — 選擇性公開 {#public--opt-in-exposure}

方法預設僅供處理程序內部使用。`@Public()` 會將特定方法標記為可透過 RPC 呼叫。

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

這是一項*刻意設計*的門檻。許多框架會自動公開所有 public 方法，但 Netron 不會這麼做。原因在於：在處理程序內部看起來無害的方法，一旦對外公開就可能帶來風險（例如僅供內部使用的操作、略過驗證的輔助方法、已棄用的路由）。`@Public()` 要求開發者必須針對每個方法做出明確的決定。

## 服務描述子 {#service-descriptors}

當您註冊一個 `@Service` 類別時，Netron 會擷取*服務中繼資料（service metadata）*——這是一份透過 `reflect-metadata` 設計時期型別建構而成的紀錄：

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

（反射僅會記錄執行時期的*型別名稱*，而非完整的結構描述（schema）——例如 `Promise`、`String`、`Object`。泛型型別引數會被抹除。）

這份中繼資料正是 `queryInterface<T>()` 用來進行解析的依據。泛型 `<T>` 是您在用戶端提供的 TypeScript 介面；而網路傳輸層攜帶的則是上述中繼資料。

描述子中繼資料會由 `@Service` 裝飾器（透過 `reflect-metadata`）標記在類別上，並在服務公開時讀回。本機對等節點可透過正在執行的 `Netron` 執行個體存取：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Omnitron 主控台也會透過 operator 服務公開相同的中繼資料。

## 選擇服務版本 {#selecting-a-service-version}

HTTP 與持續性 Netron 傳輸層解析服務名稱的方式完全一致。當呼叫端請求 `orders` 時，像 `orders` 這類精確的無版本發布（unversioned publication）會優先於 `orders@2.0.0`。若不存在無版本發布，未指定版本的請求將會選擇最高且有效的語意化版本（semantic version）。明確請求 `orders@1.0.0` 時則必須匹配該精確的發布版本，絕不會退回（fallback）使用其他版本。註冊順序不會影響此決策。移除其中一個發布版本後，其他版本仍可正常使用。當應用程式依賴特定的網路傳輸合約（wire contract）時，請務必使用明確的版本號。

## 對等節點 {#peers}

Netron 的執行時期模型包含兩種對等節點（peer）型別：

- **`LocalPeer`** — 代表目前的處理程序。擁有已註冊服務的集合。每個 `Application` 只有一個。
- **`RemotePeer`** — 指向另一個處理程序的代理（proxy）。對該代理進行的呼叫會被封裝（marshal）為 RPC 封包。

應用程式的 `LocalPeer` 可透過 `app.netron?.getLocalPeer()` 存取。您很少需要直接與它互動——框架會代為完成服務的連接與繫結。

`RemotePeer` 則是用戶端視角。呼叫 `netron.connect(address)` 會回傳一個 `RemotePeer`；接著您可透過它的 `queryInterface<T>('name@version')` 取得具型別的代理物件。

## 本機與遠端呼叫 — 相同的程式碼 {#local-vs-remote-calls--the-same-code}

位於同一處理程序中的服務可以直接像一般方法一樣呼叫——完全不涉及 RPC：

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

框架會偵測到 `users` 是本機提供者，並直接路由呼叫。沒有序列化、沒有網路傳輸、也沒有中介軟體（middleware）。而從處理程序外部發起的相同程式碼，則會走網路傳輸路徑。

這代表**無論服務是從何處被呼叫，您都可以用完全相同的方式撰寫服務**。網路傳輸與本機呼叫的最佳化對開發者而言是完全透明的。

## 單一類別可定義多個服務嗎？不行。 {#multiple-services-per-class-no}

一個類別 = 一個服務 = 一個識別碼。如果某個類別包含屬於不同服務的方法，請將它拆分為兩個類別。

這是刻意為之的設計。將不相關的方法塞進同一個服務中，會使網路傳輸合約失去一致性，並讓版本控制變得更加複雜。

## 服務層級裝飾器 {#service-level-decorators}

除了方法層級的裝飾器之外，您也可以在**類別**層級套用 `@Auth`——此時它會涵蓋該類別上所有的 `@Public` 方法：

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

方法層級的 `@Auth` 會**覆寫**該方法的類別層級設定（若需要更精細的控制，請使用 `AuthConfig` 上的 `inherit` / `override` 旗標）。若要允許單一方法進行匿名存取，請宣告 `@Auth({ allowAnonymous: true })`。

> `@Auth` 是唯一能以這種方式在類別層級組合套用的裝飾器。`@RateLimit`、`@Cache` 以及 `@Public` 的其他選項皆僅限於方法層級使用。

## 反模式 {#anti-patterns}

- **可變動的服務狀態。** 單例（singleton）服務會在所有呼叫之間共享。儲存在 `this` 中的狀態即為共享狀態，並伴隨隨之而來的所有並行（concurrency）風險。請將服務執行個體的狀態限制為唯讀參考（例如資料庫、快取、組態）；每次呼叫專屬的狀態應放在方法區域變數或 `Request` 作用域（request-scoped）的內容中。
- **為 private 方法加上 `@Public` 裝飾器。** private 方法本來就不該從外部被呼叫。如果您需要公開某個方法，請重新命名它，並讓它成為公開合約的一部分。
- **在同一個類別中混用多個服務識別身分。** 即使共用輔助程式，「UsersService」與「AdminService」仍應拆分為兩個類別。網路傳輸合約是以類別為單位的。
- **省略版本號。** `@Service('users')` 會使版本為**空**（完整名稱僅為 `users`，而非 `users@1.0.0`）。雖然這是合法的識別身分，但會導致用戶端在解析 `'users'` 時沒有版本鎖定。請一律明確寫出版本號。
