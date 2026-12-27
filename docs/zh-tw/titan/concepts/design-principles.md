---
sidebar_position: 1
id: "zh-tw/titan/concepts/design-principles"
slug: "/zh-tw/docs/titan/concepts/design-principles"
title: "設計原則"
description: "塑造 Titan 每個 API 的七項工程決策。"
locale: "zh-tw"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# 設計原則 {#design-principles}

每個框架都有幾項關鍵的基礎決策。Titan 有七項。這些決策在框架內部是不容妥協的——它們決定了框架的設計方式、API 呈現的樣貌，以及當你在其上建構系統時所帶來的變化。

## 1. 明確優於隱式魔法 {#1-explicitness-over-magic}

明確註冊應用程式的提供者與匯入項目：

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

部分 API 也會使用探索機制與慣例：排程器／事件裝飾器會掃描已註冊的提供者、模組探索功能可載入已設定的路徑，而某些方法裝飾器會讀取慣例性的執行個體欄位或環境備援值。請檢視每個裝飾器的接線合約，切勿假設建構函式注入是相依性的唯一來源。

## 2. 僅為實際使用的部分付出成本 {#2-pay-only-for-what-you-use}

Titan 模組是各自獨立的工作區套件，但 Titan 核心本身已相依於 Pino、Zod、WebSocket 支援與其他執行時期程式庫。除非停用核心模組，否則預設會載入 Config 與 Logger。未使用的整合項目可以避免被初始化，但不會從安裝相依圖中移除其套件。

請參閱[模組相依性清單](../modules/module-map.mdx#install-footprint)與套件資訊清單，以了解安裝成本。僅憑套件拆分本身，並無法保證更小的執行時期佔用空間或獨立的版本相容性。

## 3. 以相同的原語運作系統 {#3-the-same-primitives-operate-the-system}

Omnitron 建構於 Titan 的生命週期、相依性注入（DI）與 Netron RPC 之上。CLI 與 Console 使用已發佈的常駐程式服務。獨立執行的 Titan 服務仍需要自行配置接線、驗證與遙測監控；它們不會僅因匯入模組而取得常駐程式的 HTTP 指標伺服器或編排器橋接功能。

健康檢查 RPC 與 HTTP 探針屬於不同的進入點。在將行為歸因於某個模組之前，請先追蹤操作人員實際使用的路由或服務方法。

## 4. 合約即為 TypeScript 型別 {#4-the-contract-is-a-typescript-type}

伺服器與任何呼叫端（瀏覽器、行動裝置、服務對服務、CLI）之間的傳輸合約，就是 **TypeScript 服務介面本身**。不需要程式碼產生步驟、不需要維持 OpenAPI 規格同步，也不需要編譯 protobuf。

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

只要伺服器端變更函式簽章，在同一次 `tsc` 執行中，所有呼叫端的建置都會失敗。規格偏移會直接成為編譯錯誤，而不是凌晨三點的正式環境告警通知。

## 5. 錯誤即為值 {#5-errors-are-values}

可能會失敗的服務方法會擲出帶型別的錯誤（`TitanError` 及其子類別），每個錯誤都攜帶 HTTP 風格的狀態碼、結構化的 `details` 酬載，以及穩定的 `code`。用戶端會收到帶有相同酬載的同型別錯誤。

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

從你的程式碼中向上傳遞出的原生 `Error` 執行個體，會被包裝為 `ErrorCode.INTERNAL_ERROR`（狀態碼 500），並連同原始堆疊追蹤一起記錄在伺服器端。用戶端永遠不會看到毫無結構的不透明 500 錯誤。

## 6. 生命週期是可觀測的 {#6-lifecycle-is-observable}

每個服務都可以宣告 `onInit`、`onStart`、`onStop`、`onDestroy`。容器會依照**相依性順序**觸發它們——相依項目較多的服務會在所相依的服務之後初始化，並在它們之前關閉。任何階段發生失敗時，都會以帶型別的錯誤中止對應的狀態轉換。不存在部分服務就緒、部分尚未就緒的「半初始化」狀態。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

關閉流程會以相反順序執行生命週期勾點，並搭配全域的 `gracefulShutdownTimeout` 監看計時器。強制結束機制能確保不會留下殭屍程序。

## 7. 容器是單一事實來源 {#7-the-container-is-the-single-source-of-truth}

每個由 Titan 管理的物件都由 Nexus 容器擁有。容器負責解析相依性、管理作用域、套用中介軟體，以及觸發生命週期勾點。由此得出三個推論：

- **沒有全域變數。** 所謂的「全域服務」，其實是容器中的單例作用域提供者。
- **沒有執行個體外洩。** 每個測試都會具現化一個全新的容器；彼此之間不會殘留任何狀態。
- **唯一的檢視位置。** 當你問「這個應用程式包含什麼？」時，答案就是「容器所持有的所有內容，並依照模組所宣告的拓撲結構排列。」

## 這些決策所塑造出的系統樣貌 {#the-shape-these-decisions-produce}

從外部視角來看，一個 Titan 應用程式包含：

- 單一個擁有所有內容的 `Application` 物件。
- 一棵宣告了匯入／匯出／提供者的模組樹。
- 一組透過 Netron 公開的服務。
- 一組選用的生態系統模組（組態、日誌、資料庫、快取等）。
- 零環境全域狀態。

從服務方法內部視角來看，一個 Titan 應用程式則是：

- `this` 即為服務執行個體，其相依項目已透過建構函式注入。
- 方法參數會依據你所宣告的結構描述進行驗證。
- 追蹤上下文會附加到目前的非同步作用域。
- 透過 `this.logger` 存取的日誌記錄器已繫結至該服務名稱。
- 擲出的錯誤會在網路傳輸層轉換為帶型別的回應。

這就是整個框架的核心樣貌。請繼續閱讀以了解具體運作機制。
