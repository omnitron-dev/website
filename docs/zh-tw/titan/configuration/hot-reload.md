---
sidebar_position: 4
id: "zh-tw/titan/configuration/hot-reload"
slug: "/zh-tw/docs/titan/configuration/hot-reload"
title: "設定熱重載"
description: "無須重新啟動即可變更設定 — 使用時機、設定方式與注意事項。"
locale: "zh-tw"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# 設定熱重載 {#configuration-hot-reload}

`ConfigWatcherService` 會監看檔案來源的變更。當發生變更時，它會觸發 `ConfigService.reload()`，重新載入**所有**來源、選擇性地依結構描述（schema）重新驗證，並通知透過 `ConfigService.onChange()` 註冊的訂閱者。

這個機制刻意設計得相當簡單，在以此為基礎開發前，先了解它的運作方式會很有幫助：

- 訂閱方式為 `onChange(listener)` 回呼函式 — 應用程式匯流排上**沒有** `config:changed` 事件。
- 監看器使用 Node 的 `fs.watch`；**沒有**輪詢（polling）或防抖動（debounce）選項。
- 檔案變更會重新載入並重新驗證**整份**設定，並觸發**單一**事件 — 不會針對個別葉節點鍵（leaf key）進行差異比對。

本頁其餘內容將詳細介紹上述各項機制，並附上 [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config) 的原始碼參考。

## 何時適合使用熱重載 {#when-hot-reload-is-the-right-tool}

熱重載可省去一次重新啟動的週期，適合用於：

- **功能旗標（Feature flags）。** 無須重新部署即可切換功能開關。
- **速率限制閾值。** 在發生事故期間收緊或放寬限制。
- **日誌層級。** 調升至 `debug` 以調查線上執行時期的問題。
- **快取 TTL。** 在不使快取失效的情況下調整存留時間。

它**不適合**用於：

- **資料庫連線字串。** 執行中的連線池無法在不中斷進行中呼叫的情況下替換。
- **服務識別名稱。** 在執行期間重新命名 `users@1.0.0` 會導致所有已連線的用戶端中斷。
- **結構描述變更。** 架構預期結構描述在啟動與關閉之間保持穩定。

對於「不適合」的情況，請重新啟動處理程序。

## 啟用設定 {#enabling}

檔案監看預設為**選擇性啟用（opt-in）**。請透過 `watchForChanges` 開啟：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

省略此選項（或將其設為 `false`）即可停用監看。在 `onInit` 階段，只有在 `watchForChanges` 為真值（truthy）且存在監看器服務時，`ConfigService` 才會掛載監看器；由監看器的變更處理函式負責呼叫 `reload()`（監看器的接線位於 `ConfigService.initialize` 與 `ConfigService.handleConfigChange`）。系統僅會監看 `file` 來源 — `ConfigWatcherService` 會將來源清單過濾為 `type === 'file'` 並忽略其餘類型（`ConfigWatcherService.watch`）。

## 訂閱變更 {#subscribing-to-changes}

使用 `ConfigService.onChange()` 註冊監聽器。它會將監聽器加入內部的 `Set`，並回傳一個用於移除該監聽器的取消訂閱函式（`ConfigService.onChange`）— 請在 `onDestroy` 中呼叫該函式以避免記憶體洩漏。應用程式匯流排上**沒有** `config:changed` 事件；此回呼函式是唯一的訂閱途徑。

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

監聽器會接收到一個 `IConfigChangeEvent` 物件：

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

檔案變更會觸發完整的 `reload()`，並發出**單一**事件，其中 `path: ''`、`source: 'reload'`，且 `oldValue` / `newValue` 分別包含整個先前 / 新的設定物件 — 它**不會**進行差異比對並針對每個葉節點鍵發出事件（位於 `ConfigService.reload`）。另一種發出事件的途徑是透過程式呼叫 `config.set(path, value)`：它會針對該 `path` 發出特定事件，其中 `source: 'runtime'`，並攜帶該路徑下的舊值與新值（`ConfigService.set`）。

因此，在 `onChange` 處理函式內部，請依據 `event.source`（或 `event.path === ''`）進行分支處理，並直接從 `ConfigService` 重新讀取您關心的特定鍵，而不要依賴檔案重新載入時提供逐鍵的酬載（payload）。

## 重新載入時的驗證 {#validation-on-reload}

只有在設定了 `validateOnStartup` 且存在結構描述時，`reload()` 才會重新驗證（`ConfigService` 中的 `validateOnStartup`）。在此情況下，未通過驗證的重新載入會被**拒絕** — `reload()` 會還原先前的設定並拋出例外，因此執行中的應用程式會保留最後一次已知良好的設定值（`ConfigService.reload` 的驗證分支）。重新載入是由監看器的變更處理函式（`handleConfigChange`）觸發的，該函式會在 `try/catch` 中 `await` `reload()`，並在失敗時記錄錯誤日誌，而不會將例外向外傳播（`ConfigService.handleConfigChange`）。

這表示設定檔中的錯字不會導致執行中的應用程式崩潰。您會在日誌中看到錯誤訊息，修正檔案後，下一次變更就會套用生效。

> 注意：若**未**啟用 `validateOnStartup`，重新載入會無條件切換為新設定。如果您希望拒絕無效的重新載入，請啟用 `validateOnStartup`。

## 原子性 {#atomicity}

`reload()` 會重新載入並合併*整份設定*、執行驗證，然後以原子方式切換為新結果。不會出現一半的鍵已更新而另一半未更新的中間狀態。切換完成後，系統會觸發單一的整份設定 `onChange` 事件。

## 監看機制 {#watch-mechanism}

監看器會解析每個檔案來源的路徑並對其開啟 Node 的 `fs.watch`，同時去除已監看路徑的重複項目（`ConfigWatcherService.watch`）。它會對 `eventType` 為 `'change'` 的 `fs.watch` 事件做出反應，並回呼 `ConfigService` 進行重新載入。此處沒有輪詢間隔或防抖動選項 — 變更事件會直接觸發重新載入，因此短時間內的連續寫入可能會引發多次重新載入。`unwatch()` 會關閉所有 `FSWatcher` 並清除追蹤集合（`ConfigWatcherService.unwatch`）；`ConfigService` 會在 `onStop` 與 `onDestroy` 時呼叫它。在 `fs.watch` 不可靠的檔案系統上（例如部分 NFS 掛載），建議改用變更時重新啟動的部署方式或 `remote` 來源。

## 多 Pod 部署考量 {#multi-pod-considerations}

熱重載**只會變更檔案被修改的那個 Pod 上的設定**。針對多 Pod 部署環境：

- 使用可將設定推送到所有 Pod 的設定工具（例如 K8s ConfigMap 搭配 Pod 重新啟動，或支援輪詢的遠端來源）。
- 或在設定變更時重新啟動 Pod — 雖然會失去熱重載的優勢，但能確保跨 Pod 的設定一致性。

`remote` 來源類型（實驗性功能）專為推送至所有 Pod 的情境所設計；它會定期輪詢中央伺服器。

## 反模式 {#anti-patterns}

- **將 `onChange` 回呼函式視為交易式操作。** 若您的處理函式在執行到一半時失敗，將會導致狀態不一致。請確保處理函式具備冪等性（idempotent）。
- **在每次重新載入事件發生時重新啟動連線池。** 即使您關心的鍵並未變更，檔案重新載入仍會觸發整份設定事件。請在執行動作前，先將讀取到的新值與目前的值進行比對。
- **在熱路徑（hot path）中由可變單例（mutable singleton）讀取設定。** 請在 `onInit` 時讀取一次，並在 `onChange` 內部進行更新。每次呼叫都重新讀取設定會持續付出查詢成本。
- **忘記取消訂閱。** `onChange` 會回傳一個清理函式（disposer）；請記得在 `onDestroy` 中呼叫它。

→ 返回[設定概觀](./overview.md)。
