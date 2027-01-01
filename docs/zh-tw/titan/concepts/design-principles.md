---
sidebar_position: 1
id: "zh-tw/titan/concepts/design-principles"
slug: "/zh-tw/docs/titan/concepts/design-principles"
title: "設計原則"
description: "塑造 Titan 中每個 API 的七項工程決策。"
locale: "zh-tw"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# 設計原則 {#design-principles}

每個框架都有幾項承載核心架構的關鍵決策，Titan 則有七項。這些決策在框架內部是不容妥協的——它們決定了框架的設計方式、API 呈現的樣貌，以及當你基於它進行開發時會帶來的改變。

## 1. 明確性優先於隱式魔法 {#1-explicitness-over-magic}

明確地註冊應用程式的提供者（provider）與匯入項目：

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

部分 API 也會使用探索機制與慣例（convention）：排程器／事件裝飾器（decorator）會掃描已註冊的提供者、模組探索可以載入設定好的路徑，而某些方法裝飾器會讀取慣例性的實例欄位或環境後備（ambient fallback）。請檢查每個裝飾器的接線合約（wiring contract），而非假設建構式注入是相依性的唯一來源。

## 2. 只為你使用的部分付費 {#2-pay-only-for-what-you-use}

Titan 模組是獨立的工作區套件，但 Titan 核心本身已相依於 Pino、Zod、WebSocket 支援與其他執行時期函式庫。除非停用核心模組，否則 Config 與 Logger 預設都會載入。未使用的整合項目雖然可以避免初始化，但不會從安裝相依圖中移除其套件。

請參閱[模組相依性清單](../modules/module-map.mdx#install-footprint)與套件清單（manifest），以了解安裝成本。單靠套件分離並不足以帶來更小的執行時期佔用空間或獨立的版本相容性。

## 3. 系統由相同的原語驅動 {#3-the-same-primitives-operate-the-system}

Omnitron 建構於 Titan 的生命週期、相依性注入（DI）與 Netron RPC 之上。CLI 與 Console 均使用已發佈的 daemon 服務。獨立的 Titan 服務仍需要自行處理接線、驗證與遙測監控（instrumentation）；它們不會因為匯入某個模組而自動取得 daemon 的 HTTP 指標伺服器或編排器橋接（orchestrator bridge）。

Health RPC 與 HTTP 探測（probe）是不同的進入點。在將某個行為歸因於特定模組之前，請先追蹤操作人員實際使用的路由或服務方法。

## 4. 合約即是 TypeScript 型別 {#4-the-contract-is-a-typescript-type}

伺服器與任何呼叫端（瀏覽器、行動裝置、服務對服務、CLI）之間的傳輸合約，就是 **TypeScript 服務介面本身**。不需要程式碼產生（codegen）步驟，不需要維護同步的 OpenAPI 規格，也不需要編譯 protobuf。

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

只要伺服器上的函式簽章發生變更，同一次 `tsc` 執行就會讓所有呼叫端的建置失敗。合約偏移會成為編譯時期錯誤，而不是凌晨 3 點的正式環境警報。

## 5. 錯誤即是數值 {#5-errors-are-values}

可能會失敗的服務方法會拋出具型別的錯誤（`TitanError` 及其子類別），每個錯誤都帶有類 HTTP 的狀態碼、結構化的 `details` 酬載，以及穩定的 `code`。用戶端會收到具有相同酬載的同型別錯誤。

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

在 **HTTP** 傳輸層上，從程式碼中向上拋出的原生 `Error` 實例會透過 `toTitanError` 轉換為 `ErrorCode.INTERNAL_ERROR`（狀態碼 `500`）並在伺服器上記錄。在**二進位 Netron 傳輸層**（WebSocket、TCP、Unix）上，標準 `Error` 子類別會透過 msgpack ext `126` 進行序列化，並保留其類別身分與訊息（預設會省略堆疊追蹤）。對於面向用戶端的錯誤，請拋出帶有明確訊息的 `TitanError` 實例，而非讓原始 `Error` 訊息直接跨越網路傳輸。

## 6. 生命週期是可觀測的 {#6-lifecycle-is-observable}

提供者會宣告 `onInit` 與 `onDestroy`（或 `@PostConstruct` / `@PreDestroy`），而 `@Module` 類別則會宣告 `onStart(app)` 與 `onStop(app)`。Titan 會依照相依性順序執行模組啟動、依反向相依性順序執行停止，並在模組拆解前釋放 DI 提供者實例。啟動過程中的任何失敗都會中止轉換並回滾已啟動的模組，確保不會出現「半初始化」的執行狀態。

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

關閉流程會依反向順序執行生命週期勾點（hook），並搭配全域的 `gracefulShutdownTimeout` 看門狗（watchdog）。強制結束機制可確保不會留下殭屍程序（zombie process）。

## 7. 容器是單一事實來源 {#7-the-container-is-the-single-source-of-truth}

每個由 Titan 管理的物件都歸屬於 Nexus 容器。容器負責解析相依性、管理生命週期範疇（scope）、套用中介軟體（middleware）並觸發生命週期勾點。這帶來三個推論：

- **沒有全域變數。** 所謂的「全域服務」其實就是容器中採用 singleton 範疇的提供者。
- **不會洩漏實例。** 測試會為每個測試個案建立全新的容器；任何狀態都不會在測試之間殘留。
- **單一查詢來源。** 當你問「這個應用程式包含什麼？」時，答案就是「容器中所持有的一切，依照模組所宣告的拓撲結構排列。」

## 這些決策所塑造出的樣貌 {#the-shape-these-decisions-produce}

從外部來看，一個 Titan 應用程式是：

- 一個擁有所有資源的單一 `Application` 物件。
- 一棵具有明確宣告匯入／匯出／提供者的模組樹。
- 一組透過 Netron 公開的服務。
- 一組選用的生態系模組（config、logger、db、cache 等）。
- 零環境狀態（ambient state）。

從服務方法內部來看，一個 Titan 應用程式是：

- `this` 即為服務實例，並透過建構式注入其相依項目。
- 當在 `@Service` 上方宣告類別層級的 `@Contract` 時，輸入引數會自動進行驗證（或透過 `ValidationMiddleware` 進行完整的輸入／輸出驗證）。
- 當在進入點中介軟體中完成接線（`extractTraceparent` + `withTrace`）時，W3C 追蹤上下文（trace context）會透過 `@omnitron-dev/titan/tracing` 持續繫結至目前的非同步範疇。
- 結構化日誌記錄會透過 `LOGGER_TOKEN`（`ILogger`）或 `@Logger()` 注入。
- 拋出的錯誤會在傳輸層上成為結構化回應（所有傳輸層皆支援 `TitanError`；HTTP 會將一般 `Error` 包裝為 `500 INTERNAL_ERROR`）。

這就是整個框架的全貌。請繼續閱讀以了解其運作機制。
