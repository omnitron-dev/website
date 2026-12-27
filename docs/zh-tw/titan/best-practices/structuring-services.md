---
sidebar_position: 1
id: "zh-tw/titan/best-practices/structuring-services"
slug: "/zh-tw/docs/titan/best-practices/structuring-services"
title: "規劃服務結構"
description: "隨著程式碼庫成長，如何決定服務大小、組織與組合服務。"
locale: "zh-tw"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# 規劃服務結構 {#structuring-services}

服務（service）是行為的單位，模組（module）是組合的單位。抓準它們的粒度，程式碼庫就能順利擴展；抓錯了，就難以擴展。

## 依限界上下文決定服務大小 {#size-a-service-by-its-bounded-context}

服務應該對應到一個*限界上下文（bounded context）*——也就是一個內聚的業務語意領域。不是對應單一資料庫資料表、單一 HTTP 端點，也不是單一畫面，而是一個限界上下文。

| 不當的粒度                                  | 較佳的設計                         |
| ------------------------------------------- | --------------------------------- |
| `UsersTableService`（單一資料表）           | `UsersService`（使用者概念）       |
| `LoginEndpointService`（單一路由）          | `AuthService`（整體驗證機制）      |
| `OrderListPageService`（單一畫面）          | `OrdersService`（整體訂單領域）    |

過小的服務會讓程式碼庫充斥大量協調用的樣板程式碼；過大的服務則會變得難以測試與重構。

經驗法則：5 到 15 個 `@Public` 方法屬於健康範圍；超過 20 個就該開始拆分。

## 跨應用程式呼叫 {#calls-across-applications}

在同一個程序內，直接注入該服務即可。若要跨 Titan 應用程式呼叫，請公開一個版本化的 Netron 服務，並透過 Netron 客戶端呼叫其型別化介面。只需為服務方法設定一次授權原則，服務便會針對瀏覽器、CLI 與服務呼叫端評估同一套原則，並依據每位呼叫端通過驗證的身分授予存取權限。

請依照連線特性選用合適的 Netron 傳輸層（transport）。例如，瀏覽器可以使用 HTTP 處理請求，並使用 WebSocket 處理訂閱。Netron 會負責這些連線上的交握（handshake）、方法呼叫與事件封裝（event framing）。整合具備自有連線協定的提供者時，請將該客戶端保留在提供者轉接器（adapter）中，並透過 Netron 對外公開應用程式操作。[Netron 傳輸層](../netron/transports.md)

## 依領域而非分層將服務歸入模組 {#group-services-into-modules-by-domain-not-by-layer}

**錯誤** — 依分層劃分：

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

「controllers 模組」中的項目毫無共通之處——它只是因為共享同一個分層名稱，就把毫不相干的功能綁在一起。

**正確** — 依領域劃分：

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

現在 `UsersModule` 是自給自足的，重構時不會波及無關的程式碼。

## 保持 `@Public` 方法精簡 {#keep-public-methods-small}

`@Public` 方法是一種連線契約（wire contract），它應該：

- 接收型別化的輸入（並在邊界處完成驗證）。
- 將實際工作委派給私有輔助函式或類別處理。
- 回傳型別化的輸出。

大多數業務邏輯都應該放在私有方法中，或注入的輔助元件（repository、驗證器、計算器）裡。`@Public` 方法本身只是一層外殼。

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

閱讀 `@Public` 方法就能讓開發者掌握連線契約與高階流程，細節則交由輔助元件補充。

## 在同一程序內盡可能避免服務之間直接呼叫 {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

在同一個程序內的兩個服務可以透過 DI（依賴注入）直接互相呼叫。這雖然可行，卻容易掩蓋耦合問題。建議優先採用以下兩種模式：

- **共用 repository。** 如果 `UsersService` 與 `OrdersService` 都需要查詢使用者，讓兩者都注入 `UsersRepository` 即可，不需要注入 `UsersService` 本身。
- **領域事件（Domain events）。** 如果 `OrdersService` 需要對使用者變更做出反應，請訂閱 `user.updated` 事件，而不是直接呼叫 `UsersService`。

這兩種做法能減少服務之間的直接相依性，也讓未來將它們拆分成獨立程序變得更容易。

## 善用模組私有的 provider {#use-module-private-providers-liberally}

註冊在 `providers` 中、但未列入 `exports` 的 provider 對其他模組是不可見的。建議將這個機制用於：

- 內部 repository（`UsersRepository`）。
- 驗證器（`UsersValidator`）。
- 對應轉換器（`UsersDtoMapper`）。
- 公開 API 會用到、但其他模組不需要的輔助元件。

匯出介面越小，耦合程度就越低。

## 避免「服務繼承服務」的模式 {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

這會帶來兩個問題：

- **隱藏的耦合。** `BaseService` 的任何變更都會影響所有子類別。
- **DI 混亂。** 注入 `BaseService` 的究竟是什麼？是相同的實例，還是依各個子類別而有所不同？

請優先採用組合（composition）：將共用邏輯抽離成一個輔助服務，再將其注入使用。

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## 反模式 {#anti-patterns}

- **上帝服務（God services）。** 一個 `AppService` 塞了 30 個橫跨所有領域的方法。這類服務一定可以拆分。
- **貧血服務（Anemic services）。** 整個服務只有一個方法，且只是轉手呼叫一次 repository。請直接內聯（inline）該呼叫，這層服務沒有任何價值。
- **在 `@Public` 方法中直接存取資料庫。** 這會將連線契約與資料庫結構（schema）緊密耦合。即使再薄，也請透過 repository 存取。
- **在單例服務中保存狀態。** 實例狀態會在所有呼叫之間共享。請改用 `Request` 生命週期（scoped）的服務，或將狀態存入資料庫。
