---
sidebar_position: 3
id: "zh-tw/titan/concepts/mental-model"
slug: "/zh-tw/docs/titan/concepts/mental-model"
title: "心智模型"
description: "如何理解運作中的 Titan 應用程式。"
locale: "zh-tw"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "92f493d7bc17eae7"
---

# 心智模型 {#mental-model}

從三個視角來看一個運作中的 Titan 應用程式：

## 視角 1 — 從處理程序外部 {#viewpoint-1--from-outside-the-process}

從網路層來看，Titan 服務是**在版本化識別符背後的一組具名方法**。識別符為 `name@semver`，方法則是任何標記為 `@Public` 的成員，而傳輸線格式則是 Netron — 由你選擇傳輸方式。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

用戶端不在意是哪一個 DI 容器具現化了該服務、哪一個模組宣告了它，或是哪一個生命週期階段正在執行。它只在意傳輸線契約。**傳輸線契約就是 TypeScript 介面。**

## 視角 2 — 從服務方法內部 {#viewpoint-2--from-inside-a-service-method}

在方法主體內部，你的服務就是一個普通的 TypeScript 類別：

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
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

在方法主體中*看*不到，但確實存在的事物：

- 容器只具現化此物件一次（預設作用域：Singleton），並在每次呼叫時重複使用它。
- `this.logger` 來自 `LoggerModule`（且可透過 `logger.child({ service: 'orders' })` 或 `@Logger('orders')` 設定作用域）。
- 由於 `@Contract(OrdersContract)` 位於 `@Service` 上方，Netron 會在方法主體執行*之前*，根據 `IdSchema` 驗證 `id` 引數（不符時擲出 `TitanError` `400 INVALID_ARGUMENT`；若要進行搭配 `422 ValidationError` 的 `@Validate` 或 `output` 驗證，請使用 `ValidationMiddleware` 包裝）。
- 如果你在 ingress 中介軟體中安裝了 `@omnitron-dev/titan/tracing`（`extractTraceparent` + `withTrace`），`currentTrace()` 會在整個非同步作用域中保持繫結（請注意，Netron 在 `v0.4.47` 中不會自動傳播 `traceparent` 標頭 — 請透過 `formatTraceparent` 明確連結出站標頭）。
- 錯誤的傳輸線行為取決於傳輸方式：
  - `TitanError`（包含子類別如 `NetronError`、`HttpError`、`ValidationError`）在所有傳輸方式上都會完整保留其 `code`、`httpStatus`、`message` 與 `details` 進行傳遞。
  - 透過 **HTTP** 擲出的一般 `Error` / `TypeError` 會經過 `toTitanError` 並回傳為 `500 INTERNAL_ERROR`。而在**二進位傳輸**（WebSocket、TCP、Unix）上，msgpack 序列化器會透過 ext `126` 編碼標準 `Error` 子類別，保留類別身分與訊息，同時預設移除堆疊追蹤（請參閱[序列化](../netron/serialization.md)）。

  這對你在錯誤訊息中放入的內容很重要：在二進位傳輸上**訊息會按原樣傳遞**，因此 `throw new Error(\`bad password for ${user}\`)` 會將該字串直接傳送給呼叫端。對於可預期的失敗，請擲出帶有明確用戶端訊息的 `TitanError`，並另外記錄敏感細節。

撰寫方法時，你可以假設這些機制都不存在。框架會自動將它們接線進去。

## 視角 3 — 從生命週期的角度 {#viewpoint-3--from-the-lifecycles-perspective}

生命週期狀態機將應用程式視為**一組按拓撲順序排列的提供者**：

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

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

框架保證：

- 提供者的 `onInit` 僅在所有依賴項的 `onInit` 都解析完成後才會被呼叫。
- 提供者會在所屬模組依反向模組依賴順序執行 `onStop` / `onDestroy` 之前，先進行拆解（`onDestroy` / `dispose` / `@PreDestroy`）。
- 在積極式（eager）`onInit` 期間發生的失敗會使 `Application.create()` 遭到拒絕；在模組 `onStart` 期間發生的失敗會透過 `onStop` 回滾已啟動的模組並釋放容器。
- 在 `onStop` / `onDestroy` 期間發生的失敗（若無逾時）會被記錄下來，並繼續清理其餘的模組與提供者。

這與現代 DI 框架（Spring、Guice、Dagger）所提供的保證相同。生命週期狀態實作可在[原始碼儲存庫](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/titan/src/application/_internal/lifecycle-state.ts)中查看。該原始碼檔案並非受支援的套件匯入；請使用公開的[應用程式與生命週期 API](../../reference/api-index.mdx)。

## 需要內化的三件事 {#three-things-to-internalise}

### 1. 容器即世界 {#1-the-container-is-the-world}

當你疑惑「X 是從哪裡來的？」時，答案永遠是「容器從某個模組中宣告的提供者解析了它」。沒有全域變數，沒有儲存在 `Object` 上或從 `state.ts` 檔案匯入的單例。如果你發現自己想要使用模組層級的狀態，你就已經跨出了 Titan 的模型之外。

### 2. 方法就只是方法 {#2-methods-are-just-methods}

除了 Netron 可以分派呼叫給它之外，`@Public` 方法與私有方法沒有任何差別。你可以從同一個類別內部呼叫 `this.findById(...)`，這就是普通的方法呼叫。你也可以從同一個處理程序中的另一個服務呼叫 `other.findById(...)`，這同樣是普通的方法呼叫。只有當呼叫跨越傳輸線時，Netron 才會介入 — 而 Netron 的介入對方法主體來說是不可見的。

這就是為什麼測試 Titan 服務如此容易：使用模擬依賴項具現化類別，直接呼叫方法即可。除非你在測試傳輸線層本身，否則不需要任何「測試用戶端」。

### 3. 框架會退居幕後 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 啟動完成，框架在請求期間幾乎不做任何事。Netron 解碼封包、在映射表中查找服務、驗證參數、呼叫方法、編碼結果。不會在每次呼叫時都查詢容器（服務預設為單例；其實例已在記憶體中），也不會查詢生命週期（它已完成 `onStart`，正在等待 `onStop`）。

你是在 Node.js 處理程序上執行一個 TypeScript 方法。框架只是外圍的鷹架，而不是逐次呼叫的直譯器。

## 這對效能意味著什麼 {#what-this-means-for-performance}

Titan 服務的熱路徑（hot path）為：

1. 傳輸層接收位元組。
2. msgpack 反序列化為請求。
3. 服務描述子查找（一次 Map 查找）。
4. 參數驗證（預先編譯的 Zod 驗證器）。
5. 方法調用。
6. 結果序列化。
7. 傳輸層傳送位元組。

步驟 3–6 是框架程式碼，每次呼叫皆為 O(1)。DI 容器不在熱路徑上，生命週期不在熱路徑上，事件匯流排也不在熱路徑上。

當你針對吞吐量調校 Titan 時，你調校的是你的方法主體、驗證結構描述以及傳輸設定。框架本身在執行時期幾乎是隱形的。

關於 Titan 建構容器並啟動傳輸的順序，請參閱[應用程式啟動引導](../application/bootstrap.md)。
