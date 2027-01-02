---
sidebar_position: 3
id: "zh-tw/titan/concepts/mental-model"
slug: "/zh-tw/docs/titan/concepts/mental-model"
title: "心智模型"
description: "從三個視角理解執行中的 Titan 應用程式：Netron 傳輸契約、DI 服務內部機制與模組生命週期。"
locale: "zh-tw"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# 心智模型 {#mental-model}

從三個視角描繪執行中的 Titan 應用程式：

## 視角 1 — 從程序外部檢視 {#viewpoint-1--from-outside-the-process}

從網路的角度來看，Titan 服務是**位於版本化識別碼背後的一組具名方法**。該識別碼為 `name@semver`，這些方法則是所有標記為 `@Public` 的方法，而傳輸格式則是 Netron — 由您自行選擇傳輸層。

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

用戶端並不在乎是由哪個 DI 容器具現化該服務、哪個模組宣告了它，或是目前正處於哪個生命週期階段。它只在乎傳輸契約。**傳輸契約即為 TypeScript 介面。**

## 視角 2 — 從服務方法內部檢視 {#viewpoint-2--from-inside-a-service-method}

在方法主體內部，您的服務就是一個普通的 TypeScript 類別：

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

從方法主體中*看*不見，但確實存在的事物：

- 容器僅將此物件具現化一次（預設作用域：Singleton），並在每次呼叫時重複使用它。
- `this.logger` 來自 `LoggerModule`（並可透過 `logger.child({ service: 'orders' })` 或 `@Logger('orders')` 設定作用域）。
- 由於 `@Contract(OrdersContract)` 位於 `@Service` 之上，Netron 會在方法主體執行*之前*依據 `IdSchema` 驗證 `id` 引數（若不符則擲出 `TitanError` `400 INVALID_ARGUMENT`；若要搭配 `422 ValidationError` 使用 `@Validate` 或 `output` 驗證，請使用 `ValidationMiddleware` 包裝）。
- 如果您在連入中介軟體中安裝 `@omnitron-dev/titan/tracing`（`extractTraceparent` + `withTrace`），`currentTrace()` 會在整個非同步作用域中保持繫結（請注意，Netron 在 `v0.4.51` 中不會自動傳播 `traceparent` 標頭 — 請透過 `formatTraceparent` 明確串接傳出標頭）。
- 錯誤的傳輸行為取決於所使用的傳輸層：
  - `TitanError`（包含 `NetronError`、`HttpError`、`ValidationError` 等子類別）會連同其 `code`、`httpStatus`、`message` 與 `details` 完整地跨所有傳輸層傳遞。
  - 透過 **HTTP** 擲出的一般 `Error` / `TypeError` 會經過 `toTitanError` 處理並回傳為 `500 INTERNAL_ERROR`。而在**二進位傳輸層**（WebSocket、TCP、Unix）上，msgpack 序列化器會透過 ext `126` 對標準 `Error` 子類別進行編碼，保留其類別識別與訊息，同時預設會移除堆疊追蹤（請參閱[序列化](../netron/serialization.md)）。

  這對於您在錯誤訊息中放入的內容非常重要：在二進位傳輸層上**訊息會原封不動地傳送**，因此 `throw new Error(\`bad password for ${user}\`)` 會將該字串直接傳送給呼叫端。對於預期的失敗，請擲出帶有明確面向用戶端訊息的 `TitanError`，並另外記錄敏感詳細資訊。

您在撰寫方法時就像這些機制不存在一樣，框架會自動將它們串接起來。

## 視角 3 — 從生命週期的角度檢視 {#viewpoint-3--from-the-lifecycles-perspective}

生命週期狀態機將應用程式視為**一組依拓撲排序的提供者**：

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

- 只有在所有相依性的 `onInit` 都已解析完成後，才會呼叫該提供者的 `onInit`。
- 提供者會在所屬模組依反向模組相依順序執行 `onStop` / `onDestroy` 之前先被卸除（`onDestroy` / `dispose` / `@PreDestroy`）。
- 若在即時（eager）`onInit` 期間發生失敗，會拒絕（reject）`Application.create()`；若在模組 `onStart` 期間發生失敗，則會透過 `onStop` 回滾已啟動的模組並處置（dispose）容器。
- 若在 `onStop` / `onDestroy` 期間發生失敗（未發生逾時），系統會記錄該錯誤並繼續清理其餘的模組／提供者。

這與現代 DI 框架（Spring、Guice、Dagger）所提供的保證相同。生命週期狀態的實作可在[原始碼儲存庫](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts)中檢視。該原始碼檔案並非受支援的套件匯入路徑；請改用公開的[應用程式與生命週期 API](../../reference/api-index.mdx)。

## 需要內化的三件事 {#three-things-to-internalise}

### 1. 容器即為全部 {#1-the-container-is-the-world}

當您疑惑「X 是從哪裡來的？」時，答案永遠是「容器從某個模組宣告的提供者中解析出來的」。沒有全域變數，也沒有儲存在 `Object` 上或從 `state.ts` 檔案匯入的單例（singleton）。如果您發現自己想要使用模組層級的狀態，就代表您正跨出 Titan 的模型之外。

### 2. 方法就只是方法 {#2-methods-are-just-methods}

`@Public` 方法與私有方法沒有任何不同，唯一的差別在於 Netron 可以將請求分派給它。您可以從同一個類別內部呼叫 `this.findById(...)`，這就是一次普通的方法呼叫；您也可以從同一程序中的另一個服務呼叫 `other.findById(...)`，這同樣是一次普通的方法呼叫。唯有當呼叫跨越網路傳輸時，Netron 才會介入 — 而 Netron 的介入對方法主體而言是完全不可見的。

這就是為什麼測試 Titan 服務如此容易：使用模擬（mock）的相依性將類別具現化，然後直接呼叫方法即可。除非您正在測試傳輸層本身，否則不需要任何「測試用戶端」。

### 3. 框架不會阻礙執行 {#3-the-framework-gets-out-of-the-way}

一旦 `Application` 啟動完成，框架在請求期間幾乎不會做任何多餘的事。Netron 解碼封包、在映射表（map）中查詢服務、驗證參數、呼叫方法、編碼結果。容器不會在每次呼叫時被查詢（服務預設為單例，其實例早已存在於記憶體中），生命週期也不會被查詢（它已完成 `onStart` 並正在等待 `onStop`）。

您只是在 Node.js 程序上執行一個 TypeScript 方法。框架是外圍的鷹架，而不是每次呼叫都要經過的直譯器。

## 這對效能意味著什麼 {#what-this-means-for-performance}

Titan 服務的熱路徑（hot path）如下：

1. 傳輸層接收位元組。
2. msgpack 反序列化為請求。
3. 查詢服務描述子（一次 Map 查詢）。
4. 參數驗證（預編譯的 Zod 驗證器）。
5. 方法呼叫。
6. 結果序列化。
7. 傳輸層傳送位元組。

步驟 3–6 為框架程式碼，每次呼叫皆為 O(1)。DI 容器不在熱路徑上，生命週期不在熱路徑上，事件匯流排也不在熱路徑上。

當您針對吞吐量調校 Titan 時，您調校的是您的方法主體、驗證綱要（schema）以及傳輸層設定。框架本身在執行時期幾乎是隱形的。

請參閱[應用程式啟動引導](../application/bootstrap.md)，了解 Titan 建置容器與啟動傳輸層的順序。
