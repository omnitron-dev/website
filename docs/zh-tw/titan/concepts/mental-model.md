---
sidebar_position: 3
id: "zh-tw/titan/concepts/mental-model"
slug: "/zh-tw/docs/titan/concepts/mental-model"
title: "心智模型"
description: "如何理解執行中的 Titan 應用程式。"
locale: "zh-tw"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "54145ccc5e8ee099"
---

# 心智模型 {#mental-model}

從三個視角描繪執行中的 Titan 應用程式：

## 視角 1 — 從行程外部觀察 {#viewpoint-1--from-outside-the-process}

從網路端來看，Titan 服務是**位於版本化識別符後方的一組具名方法**。該識別符為 `name@semver`，方法是任何標記為 `@Public` 的成員，而網路傳輸格式則為 Netron —— 您可以自由選擇傳輸層。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

用戶端不關心是由哪個 DI 容器具現化該服務、哪個模組宣告了它，或是目前正執行哪個生命週期階段。它只關心網路傳輸契約（wire contract）。**而網路傳輸契約就是 TypeScript 介面。**

## 視角 2 — 從服務方法內部觀察 {#viewpoint-2--from-inside-a-service-method}

在方法主體內部，您的服務就是一個普通的 TypeScript 類別：

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

從方法主體中*看*不到、但確實存在的機制有：

- 容器只具現化此物件一次（預設作用域：Singleton），並在每次呼叫時重複使用它。
- `this.logger` 已繫結至服務名稱，因此每一行日誌都會自動帶有 `service: 'orders'`。
- `id` 參數在方法主體執行*之前*就已依據 `IdSchema` 完成驗證。
- 追蹤上下文（trace context）已附加至目前的非同步作用域；從此方法呼叫其他服務時會自動傳遞該上下文。
- 此方法拋出的任何錯誤都會**以其原本的類別**送達用戶端。`TitanError` 送達時仍是帶有 `code`、`message` 與詳細資訊的 `TitanError`；一般的 `Error` 送達時仍是 `Error`，而 `TypeError` 送達時仍是 `TypeError` —— 序列化器將標準錯誤與 `TitanError` 一同註冊，因此類別身分在跨網路傳輸後依然保留。這裡沒有 `NetronError` 類別，也沒有 `InternalError` 包裝器。

  這對您放入錯誤訊息中的內容至關重要：**訊息會一字不差地跨網路傳遞**，因此 `throw new Error(\`bad password for ${user}\`)` 會將該字串直接傳送給呼叫端。預設會被剝除的是堆疊追蹤（請參閱[序列化](../netron/serialization.md)），而非錯誤訊息。對於任何應該讓用戶端看到的錯誤，請拋出帶有明確設計訊息的 `TitanError`，並將詳細資訊另行記錄至日誌。

您撰寫方法時就像這些機制不存在一樣，框架會自動將它們接線整合。

## 視角 3 — 從生命週期的角度觀察 {#viewpoint-3--from-the-lifecycles-perspective}

生命週期狀態機將應用程式視為**一組依拓撲順序排列的提供者（providers）**：

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

框架保證：

- 只有在每個相依項目的 `onInit` 都解析完成後，才會呼叫提供者的 `onInit`。
- 提供者的 `onStop` 會在任何相依項目的 `onStop` 之前被呼叫。
- `onInit` 期間若發生失敗，會中止整個啟動流程；已完成部分初始化的提供者會在清理階段被呼叫其 `onStop`。
- `onStop` 期間若發生失敗，不會中止關機流程；該失敗會被記錄下來，接著繼續執行下一個提供者的 `onStop`。

這與現代 DI 框架（Spring、Guice、Dagger）所提供的保證相同。生命週期狀態的實作可在[原始碼儲存庫](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/application/_internal/lifecycle-state.ts)中查看。該原始碼檔案並非受支援的套件匯入項目；請使用公開的[應用程式與生命週期 API](../../reference/api-index.mdx)。

## 需要內化的三件事 {#three-things-to-internalise}

### 1. 容器就是整個世界 {#1-the-container-is-the-world}

當您疑惑「X 是從哪裡來的？」時，答案永遠是：「容器從某個模組宣告的提供者中解析出來的。」沒有例外。這裡沒有全域變數，沒有儲存在 `Object` 上或從 `state.ts` 檔案匯入的單例。如果您發現自己想使用模組層級的狀態，就表示您正偏離 Titan 的模型。

### 2. 方法就只是方法 {#2-methods-are-just-methods}

除了 Netron 可以將請求分派給它之外，`@Public` 方法與私有方法沒有任何不同。您可以從同一個類別內部呼叫 `this.findById(...)`，這就是普通的方法呼叫。您也可以從同一個行程中的另一個服務呼叫 `other.findById(...)`，這同樣是普通的方法呼叫。只有當呼叫跨越網路傳輸時，Netron 才會介入 —— 而且 Netron 的介入對方法主體而言是完全不可見的。

這正是測試 Titan 服務如此簡單的原因：只要使用模擬的相依項目具現化該類別，然後直接呼叫方法即可。除非您要測試網路傳輸層本身，否則不需要任何「測試用戶端」。

### 3. 框架會退居幕後 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 啟動完成，框架在請求處理期間幾乎不會做任何多餘的事。Netron 解碼封包、在對應表中查詢服務、驗證參數、呼叫方法、編碼結果。每次呼叫時都不會再查詢容器（服務預設為單例，其執行個體已在記憶體中），也不會再查詢生命週期（它已完成 `onStart`，正等待 `onStop`）。

您就是在 Node.js 行程上執行一個 TypeScript 方法。框架只是外圍的鷹架，而非逐次呼叫的直譯器。

## 這對效能意味著什麼 {#what-this-means-for-performance}

Titan 服務的熱路徑（hot path）如下：

1. 傳輸層接收位元組。
2. msgpack 反序列化為請求。
3. 服務描述子查詢（一次 Map 查詢）。
4. 參數驗證（預先編譯的 Zod 驗證器）。
5. 方法呼叫。
6. 結果序列化。
7. 傳輸層傳送位元組。

步驟 3–6 是框架程式碼，每次呼叫皆為 O(1)。DI 容器不在熱路徑上，生命週期不在熱路徑上，事件匯流排也不在熱路徑上。

當您針對吞吐量調校 Titan 時，您調校的是您的方法主體、驗證結構描述（schema）以及傳輸層設定。框架本身在執行時期幾乎是隱形的。

請參閱[應用程式啟動引導](../application/bootstrap.md)，了解 Titan 建置容器與啟動傳輸層的順序。
