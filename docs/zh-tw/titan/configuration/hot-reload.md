---
sidebar_position: 4
id: "zh-tw/titan/configuration/hot-reload"
slug: "/zh-tw/docs/titan/configuration/hot-reload"
title: "設定熱重載"
description: "無須重新啟動即可變更設定 — 適用時機、使用方式與常見陷阱。"
locale: "zh-tw"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "c9e4ef599bb384a0"
---

# 設定熱重載 {#configuration-hot-reload}

`ConfigWatcherService` 會監看檔案來源的變更。當發生變更時，它會觸發 `ConfigService.reload()`，該方法會重新載入**所有**來源、選擇性地依據結構描述（schema）重新驗證，並通知透過 `ConfigService.onChange()` 註冊的訂閱者。

此模型刻意設計得相當單純，在以其為基礎進行開發前，先了解它的運作方式會很有幫助：

- 訂閱機制為 `onChange(listener)` 回呼函式 — `ConfigService` 重新載入時會通知 `onChange()`，並**不會**在應用程式匯流排上發出 `ApplicationEvent.ConfigChanged`（`ApplicationEvent.ConfigChanged` 僅會由 `app.configure()` / `app.setConfig()` 發出）。
- 監看器使用 Node 的 `fs.watch`；**沒有**輪詢（polling）或防抖（debounce）選項。
- 檔案變更會重新載入並重新驗證**整份**設定，並觸發**單一**事件 — 不會針對個別葉節點鍵值（leaf key）進行差異比對。

本頁其餘部分將逐一詳細說明這些機制，並附上
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.47/packages/titan/src/modules/config) 中的原始碼參考。

## 何時適合使用熱重載 {#when-hot-reload-is-the-right-tool}

熱重載可以省去一次重新啟動的週期，適合用於：

- **功能旗標（Feature flags）。** 無須重新部署即可切換功能開關。
- **速率限制閾值。** 在發生事件期間收緊或放寬限制。
- **日誌層級。** 調高至 `debug` 以調查線上問題。
- **快取 TTL。** 在不讓快取失效的情況下進行調整。

以下情況則**不適合**使用熱重載：

- **資料庫連線字串。** 運作中的連線池無法在不中斷進行中呼叫的情況下進行抽換。
- **服務識別名稱。** 在執行期間重新命名 `users@1.0.0` 會導致所有已連線的用戶端中斷。
- **結構描述（Schema）變更。** 框架預期結構描述在啟動至關閉期間保持穩定。

針對這些「不適合」的情境，請重新啟動行程（process）。

## 啟用方式 {#enabling}

檔案監看預設為**選擇性啟用（opt-in）**。請透過 `watchForChanges` 開啟：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略該選項（或設為 `false`）即可停用監看。在 `onInit` 階段，`ConfigService` 只有在 `watchForChanges` 為真值（truthy）且存在監看服務時才會掛載監看器；監看器的變更處理函式會負責呼叫 `reload()`（監看器接線位於 `ConfigService.onInit`，變更處理位於 `ConfigService.handleConfigChange`）。系統僅會監看 `file` 來源 — `ConfigWatcherService` 會將來源清單篩選為 `type === 'file'`，並忽略其餘來源（`ConfigWatcherService.watch`）。

## 訂閱變更 {#subscribing-to-changes}

使用 `ConfigService.onChange()` 註冊監聽器。它會將監聽器加入內部的 `Set`，並回傳一個用於移除該監聽器的取消訂閱函式（`ConfigService.onChange`）— 請在 `onDestroy` 中呼叫該函式以避免記憶體洩漏。`ConfigService` 不會發出 `ApplicationEvent.ConfigChanged`，因此 `onChange()` 是檔案重新載入與 `config.set()` 更新的訂閱管道。

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

監聽器會收到一個 `IConfigChangeEvent`：

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## 發出的事件內容 {#what-gets-emitted}

檔案變更會觸發完整的 `reload()`，並發出**單一**事件，其中 `path: ''`、`source: 'reload'`，且 `oldValue` / `newValue` 會分別包含完整的舊／新設定物件 — 它並**不會**針對個別葉節點鍵值進行差異比對與分別發出事件（見 `ConfigService.reload`）。另一個發出事件的途徑是以程式呼叫 `config.set(path, value)`：它會針對該 `path` 發出 `source: 'runtime'` 的指定事件，並攜帶該路徑上的舊值與新值（`ConfigService.set`）。

因此，在 `onChange` 處理函式中，請依據 `event.source`（或 `event.path === ''`）進行分支判斷，並從 `ConfigService` 重新讀取您關注的特定鍵值，而非依賴檔案重新載入時提供單一鍵值的承載資料（payload）。

## 重新載入時的驗證 {#validation-on-reload}

`reload()` 僅在設定了 `validateOnStartup` 且存在結構描述時才會重新進行驗證（見 `ConfigService` 中的 `validateOnStartup`）。在此情況下，未通過驗證的重新載入將會被**拒絕** — `reload()` 會還原為先前的設定並拋出例外，使運作中的應用程式保留最後已知的正確值（見 `ConfigService.reload` 的驗證分支）。重新載入是由監看器的變更處理函式（`handleConfigChange`）觸發的，該函式會在 `try/catch` 中 `await` `reload()` 並記錄失敗訊息，而不會向外傳遞錯誤（`ConfigService.handleConfigChange`）。

這代表設定檔中的打字錯誤不會導致運作中的應用程式崩潰。您會在日誌中看到錯誤訊息，修正檔案後，下一次變更就會立即套用。

> 注意：若**未**啟用 `validateOnStartup`，重新載入將會無條件替換為新的設定。如果您希望拒絕錯誤的重新載入，請啟用 `validateOnStartup`。

## 原子性 {#atomicity}

`reload()` 會重新載入並合併*整份設定*、執行驗證，然後以原子方式替換結果。不存在部分鍵值已更新而另一部分未更新的中間狀態。替換完成後，會觸發單一的全域設定 `onChange` 事件。

## 監看機制 {#watch-mechanism}

監看器會解析每個檔案來源的路徑並對其開啟 Node `fs.watch`，同時排除重複監看的路徑（`ConfigWatcherService.watch`）。當收到 `eventType` 為 `'change'` 的 `fs.watch` 事件時，便會回呼 `ConfigService` 進行重新載入。此處沒有輪詢間隔（polling-interval）或防抖（debounce）選項 — 變更事件會直接觸發重新載入，因此短時間內的連續寫入可能會引發多次重新載入。`unwatch()` 會關閉每一個 `FSWatcher` 並清除已追蹤的集合（`ConfigWatcherService.unwatch`）；`ConfigService` 會在 `onStop` 與 `onDestroy` 時呼叫它。在 `fs.watch` 不可靠的檔案系統（例如部分 NFS 掛載）上，建議改用變更時重新啟動（restart-on-change）的部署方式或使用 `remote` 來源。

## 多 Pod 部署考量 {#multi-pod-considerations}

熱重載**只會變更檔案被修改的那個 Pod 上的設定**。針對多 Pod 部署：

- 請使用能將設定推送至所有 Pod 的組態工具（例如 K8s ConfigMap 搭配 Pod 重新啟動），或將 `remote` 來源搭配明確的排程或由 Webhook 觸發的 `config.reload()` 呼叫。
- 或者在設定變更時重新啟動 Pod — 雖然會失去熱重載的便利性，但能確保跨 Pod 的設定一致性。

請注意，`remote` 來源類型每次執行 `load()` / `reload()` 時僅會擷取一次（它**不會**自動輪詢，且 `ConfigWatcherService` 會忽略非 `file` 來源）。

## 反模式 {#anti-patterns}

- **將 `onChange` 回呼視為具備交易性（transactional）。** 如果您的處理函式執行到一半失敗，將會造成狀態不一致。請確保處理函式具備冪等性（idempotent）。
- **在每次重新載入事件時重新啟動連線池。** 即使您關注的鍵值並未變更，檔案重新載入仍會觸發整份設定的事件。執行動作前，請先將讀取到的新值與目前的值進行比對。
- **可變單例（Mutable singletons）在熱路徑（hot paths）中讀取設定。** 請在 `onInit` 時讀取一次，並在 `onChange` 中進行更新。每次呼叫都重新讀取會導致持續付出查詢成本。
- **忘記取消訂閱。** `onChange` 會回傳一個釋放函式（disposer）；請務必在 `onDestroy` 中呼叫它。

→ 返回 [設定概觀](./overview.md)。
