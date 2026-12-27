---
sidebar_position: 4
id: "zh-tw/troubleshooting"
slug: "/zh-tw/docs/troubleshooting"
title: "常見問題與疑難排解"
description: "整個技術堆疊中常見的問題與阻礙。"
locale: "zh-tw"
canonicalId: "troubleshooting"
canonicalSha256: "5c5c74edb407ba6a"
---

# 常見問題與疑難排解 {#faq-troubleshooting}

若遇到 `E401`、缺少套件版本、鎖定檔案完整性問題或最低發行時間錯誤，請先參閱[套件登錄檔診斷](./getting-started/package-registry.md#troubleshooting)。

這裡整理了最常遇到的問題與錯誤。各個模組頁面都有專屬的「反模式」章節，本頁則彙整跨模組的常見問題。

## 常見問題 {#faq}

### 為什麼使用裝飾器？ {#why-decorators}

Titan 會從 TypeScript 裝飾器讀取服務、模組與注入宣告。針對已發佈的組態，請啟用 `experimentalDecorators` 與 `emitDecoratorMetadata`，並在啟動應用程式前匯入 `reflect-metadata`。執行時期會透過明確的權杖（token）來識別介面。[快速入門](./getting-started/quickstart.md) · [相依性注入](./titan/di/overview.md)

### 為什麼自訂相依性注入容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 負責管理 Titan 內部的提供者（provider）。權杖用來識別要解析的對象，提供者描述如何建構該對象，而作用域則控制執行個體的存留時間。例如，資料庫連線集區可以貫穿整個應用程式的生命週期，而請求內容（request context）則僅屬於單次呼叫。[提供者宣告](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 為什麼網路傳輸採用 MessagePack 而非 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二進位通訊協定採用 MessagePack。當值不只是單純的數字、字串、物件或陣列時，通訊雙方必須對擴充型別達成一致。Titan 會為 `Date`、`Map` 與 `BigInt` 等值註冊編解碼器。編碼後的大小取決於實際的訊息內容。[傳輸型別與擴充碼](./titan/netron/serialization.md)

### 為什麼採用單一常駐程式，而非每個應用程式各自搭配 Sidecar？ {#why-one-daemon-not-per-app-sidecars}

每個節點都會為已註冊的應用程式公開單一控制平面。CLI 與 Console 會透過 Netron 讀取狀態並請求生命週期操作。在常駐執行模式下，擁有者（owner）會持有應用程式處理程序，而監護者（guardian）則負責監督後端。這讓系統在替換後端時能保留正在執行的應用程式。[節點架構圖解](./omnitron/architecture.md) · [後端替換](./omnitron/backend-handoff.md)

### 為什麼採用 Monorepo？ {#why-monorepo}

工作區讓維護者能同步修改服務合約、其用戶端以及對應的測試。位於獨立儲存庫中的應用程式，則可將共用型別發佈為套件。無論採用哪種架構，當用戶端與伺服器端獨立部署時，仍需要制定相容性規劃。[工作區配置](./foundations/monorepo.md)

### Titan 是否已可投入正式環境？ {#is-titan-production-ready}

請評估您的應用程式所依賴的執行路徑，並在具代表性的負載下演練啟動、優雅關閉、相依項目失敗、遷移與復原流程。就緒指南列出了檢查項目，而相容性頁面則說明了支援的執行時期。[正式環境就緒指南](./deployment/production-readiness.md) · [相容性](./reference/compatibility.md)

### 為什麼沒有 X 模組？ {#why-isnt-there-x-module}

[模組地圖](./titan/modules/module-map.mdx)列出了已發佈的整合項目及其職責。針對應用程式專屬的功能，您可以將其提供者、相依項目與生命週期宣告為 Titan 模組。[撰寫模組](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 嗎？ {#can-i-use-bun-or-deno}

Omnitron 常駐程式執行於 Node.js 上。部分程式庫套件也會在 Bun 與 Deno 上測試特定的 API。請確認您的應用程式所匯入的套件與執行時期組合是否相容。[跨執行時期涵蓋範圍](./testing/cross-runtime.md) · [相容性](./reference/compatibility.md)

### 定價與授權方式為何？ {#how-does-pricing--licensing-work}

公開的 Omnitron 儲存庫採用 MIT 授權條款，該授權規範了使用與散佈程式碼的條件。主機託管、網域以及您啟用的任何外部服務則需另行計費。[授權條款](https://github.com/omnitron-dev/omni/blob/v0.4.40/LICENSE)

### 什麼時候不適合使用這套技術堆疊？ {#when-should-i-not-use-this-stack}

請依專案需求選擇合適的套件。Lumen 可將靜態網站發佈至一般的網頁主機；Xec 可獨立執行單一自動化任務；瀏覽器則可透過 `netron-browser` 呼叫 Netron，無需搭配 React。當您需要為處理程序與基礎設施建立持久的控制平面時，監督程式（supervisor）便能派上用場。[Lumen 使用案例](./lumen/use-cases.md) · [專案範本](./omnitron/projects.md#choose-a-project) · [相容性](./reference/compatibility.md)

## 疑難排解 {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

容器找不到權杖 `X` 的提供者（provider）。可能原因：

| 原因 | 修正方式 |
| ----- | --- |
| 尚未匯入模組 | 將其加入父模組的 `imports: [...]` |
| 缺少提供者 | 將 `{provide: TOKEN, useClass: ...}` 加入 `providers: [...]` |
| 循環相依 | 檢查相依路徑，並將共用的提供者抽離或引入明確的邊界 |
| 安裝了兩個版本的 `@omnitron-dev/titan` | 執行 `pnpm why @omnitron-dev/titan` —— 應僅回報單一已解析版本 |
| 錯誤的模組參考（例如服務位於 `Bar` 卻匯入了應用程式 `Foo`） | 使用 `app.resolve(TOKEN)` 進行內省檢查，再追蹤宣告位置 |

### "Container class identity mismatch" {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下啟動應用程式時，可能會看到以下訊息：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：應用程式鎖定了與背景服務（daemon）不同版本的 `@omnitron-dev/titan`，**或者**工作區中存在平行的 `node_modules` 導致解析結果不一致。

修正方式：執行 `pnpm dedupe`，再執行 `pnpm why @omnitron-dev/titan` —— 必須僅回傳單一已解析版本。若非如此，請對齊各套件之間的 peer-dependency 版本範圍。

### 應用程式啟動成功，但第一個請求卡住 {#app-boots-but-first-request-hangs}

很可能是某個大型服務尚未初始化完成。請在 `afterCreate` 中提前載入（eager-load）：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

請參閱[最佳實踐 / 提前載入大型服務](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 開發環境中監視器持續觸發 {#watcher-fires-constantly-in-dev}

首先確認所使用的監視器（watcher）。Bootstrap 應用程式使用的是 esbuild 的匯入圖；命令型（command-based）應用程式使用的是檔案系統監視器。測試檔案、相依套件與產生的輸出目錄預設會被檔案系統監視器忽略，包括 `node_modules`、`dist`、`.turbo`、`coverage` 與 `.next`。

額外忽略規則採用的是**路徑區段（path segments）**，而非 glob 運算式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

請勿使用 `**/dist/**`：這並非有效的比對區段。請在日誌中檢查發生變更的路徑並移除多餘的監視器，而不是去監視 bootstrap 應用程式外部套件的產生輸出。請參閱[共用工作區開發](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 讀取 bootstrap 定義時原始碼工作區套件失敗 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

若匯出原始碼的套件匯入了僅以 TypeScript 形式存在的同層 `.js` 模組，單靠原生的 Node 載入機制是不夠的。定義讀取器必須使用與應用程式打包器相同的原則來編譯該工作區相依圖。裝飾器（decorators）與參數屬性（parameter properties）同樣需要經過編譯；僅僅修改匯入副檔名並無法滿足此契約。

請使用 `omnitron backend status` 檢查作用中的擁有者（owner）以及後端（backend）。後端交接（handoff）會保留擁有者已載入的程式碼。在啟動工作負載之前，請針對確切的擁有者執行時期驗證開發原始碼路徑；任何必要的擁有者替換作業都應具備明確的暫停與回滾計畫。切勿將 JavaScript 檔案複製到原始碼目錄中，或在聲稱已啟用後端原始碼監視的情況下以固定發行版本替代。

### "Daemon already running" {#daemon-already-running}

執行 `omnitron backend status` 與 `omnitron status` 以確認提供服務的後端、其擁有者及正在執行的應用程式。重新啟動後，單憑處理程序識別碼（PID）無法確認擁有權。若遇到中斷的執行時期更新，請使用 `omnitron runtime update status` 檢視已儲存的計畫；其回執（receipt）會標示支援的復原動作。[背景服務生命週期](./omnitron/daemon.md) · [執行時期更新](./omnitron/cli.md#local-runtime-updates)

### 訊號（Heartbeat）／服務探索（Discovery）頻繁震盪 {#heartbeat--discovery-flapping}

請先確認回報遺失的層級。`omnitron node check` 可測試已註冊節點的連線。使用 Titan Discovery 的應用程式會在其登錄檔（registry）中維護自身的 heartbeat 與 TTL。在修改閾值之前，請先比較實際的 heartbeat 間隔、登錄檔延遲與設定的 TTL。[Discovery TTL 調校](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 建置失敗並顯示 "broken anchor" {#build-fails-with-broken-anchor}

Lumen Markdown 連結使用的標題錨點 ID 是由標題文字自動推導而來的。如果您的連結指向 `#someAnchor`，但標題是 `## Some long heading`，則實際的錨點會是 `#some-long-heading`。

修正方式：使連結符合自動產生的 slug。執行建置時，警告訊息會顯示解析後的路徑。

### React 元件重新渲染過於頻繁 {#react-component-re-renders-too-often}

首先請使用瀏覽器的 Network 面板區分 React 重新渲染與網路請求。Netron React 會依據服務、方法與序列化後的引數來產生快取鍵（cache key）。包含相同值的新配置陣列仍會識別為同一個查詢。

若請求重複發送，請檢查快取鍵、元件重新掛載（remount）、`staleTime`、失效（invalidation）與重新擷取（refetch）設定。若快取鍵與請求次數皆穩定，請使用 React profiler 找出發生變更的狀態或父元件渲染。[查詢快取與重新擷取選項](./frontend/netron/caching.md#cache-key)

### 伺服器變更後 TypeScript 出現 "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

請將呼叫端的引數與回傳型別與新的服務宣告進行比對，並依據預期的契約更新使用端（consumer）及其測試。若用戶端與伺服器端分開部署，請在強制要求新結構之前先引入相容的過渡期設計。[服務契約](./titan/netron/services.md)

### 中介軟體（middleware）出現 "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

遞迴中介軟體 —— 通常是中介軟體呼叫 `next()` 後又重新進入同一個中介軟體（例如遺漏保護條件、無限重試）。

修正方式：限制重試次數上限，並確保每次叫用僅呼叫一次 `next()`。

### 部署後 Web 應用程式顯示 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

使用者瀏覽器快取的舊版 HTML 嘗試擷取已被刪除的 JS chunk 檔案。

修正方式：在應用程式外殼（app shell）中攔截 `ChunkLoadError`（例如透過全域 `error`／`unhandledrejection` 監聽器或 React error boundary），並在每個工作階段（session）重新載入頁面一次，讓瀏覽器擷取最新的 HTML 與 chunk 清單。

### 開發環境啟動時 Redis 出現 "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

基礎架構容器尚未啟動。您可以選擇：

- `omnitron up`（自動佈建基礎架構）。
- `omnitron infra up`（僅啟動基礎架構）。
- 檢查 `omnitron infra status`（別名 `ps`）。

### 資料庫遷移鎖定 {#database-migration-locked}

執行器無法取得遷移鎖（migration lock）。請檢查是否已有正在進行中的部署作業，並檢視同一資料庫的遷移狀態。在 PostgreSQL 中，`pg_locks` 可找出諮詢鎖（advisory lock）的持有者，而 `pg_stat_activity` 則可找出其對應的工作階段。工作階段層級的諮詢鎖會在持有連線結束時自動釋放。`pg_advisory_unlock_all()` 僅對呼叫它的該工作階段生效。

請等待進行中的遷移完成，或執行擁有該鎖定之部署作業的復原程序。當持有者完成後，請先驗證遷移歷史記錄與檢查碼（checksums），再重新嘗試。[Omnitron 資料庫遷移](./omnitron/migrations.md) · [PostgreSQL 諮詢鎖](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

健康檢查端點（health endpoint）的回應時間超過 `health.timeout`（預設 5 秒）。

原因：
- 探針執行了實際的資料庫查詢 —— 應改用快取的健康摘要。
- 其中一個指標卡住 —— 執行 `omnitron health-check <app>` 以取得各探針的詳細報告並找出緩慢的指標。

修正方式：預先快取健康檢查結果；為各指標設定逾時時間。

### 出現 "JWT expired"，但我剛登入而已 {#jwt-expired-but-i-just-signed-in}

請比對驗證端與核發服務之間的系統時間，並將權杖的過期時間（expiry）與生效起始時間（start-of-validity）宣告（claims）與設定的時間偏差容許值（skew tolerance）進行比較。請將權杖保留在應用程式受信任的工具中。請先修正時鐘漂移，再檢視存取權杖的生命週期與更新（refresh）處理邏輯。[權杖核發與輪替](./auth/token-issuance.md)

### CLI 命令沒有任何回傳輸出 {#cli-command-returns-nothing}

請使用 `--json` 檢視原始輸出。當沒有內容可顯示時，大多數命令預設會隱藏輸出。

```bash
omnitron --json status
```

### Pull-request 在 CI 上因不相關的測試而失敗 {#pull-request-fails-ci-on-unrelated-test}

請檢查測試之間是否共用了狀態。常見原因包括：
- `vi.useFakeTimers()` 未還原 —— 影響洩漏至下一個測試。
- 單例（singleton）模擬狀態 —— 請在 `beforeEach` 中呼叫 `vi.clearAllMocks()`。
- 未回滾（non-rollback）測試所殘留的資料庫資料列。
- 在 `tmp/` 目錄之外進行了檔案系統寫入。

單獨執行失敗的測試：`vitest run path/to/file.test.ts -t 'test name'`。

## 下一步該看哪裡 {#where-to-look-next}

如果以上問題無法解決您的狀況：

| 症狀 | 頁面 |
| ------- | ---- |
| 模組特定問題 | 該模組頁面 →「反模式（Anti-patterns）」章節 |
| RPC / 傳輸線路問題 | [Netron 傳輸層](./frontend/netron/transports.md) + [錯誤處理](./frontend/netron/errors.md) |
| 驗證（Auth）問題 | [驗證與 RBAC](./omnitron/auth-rbac.md) |
| 背景服務（Daemon）無法啟動 | [背景服務](./omnitron/daemon.md) |
| 測試問題 | [測試](./testing/index.md) |
| 效能緩慢 / CPU 使用率過高 | [可觀測性](./omnitron/observability.md) |
| 基礎架構（Postgres/Redis） | [基礎架構](./omnitron/infrastructure.md) |
| 元件渲染異常 | [Prism 元件](./frontend/prism/components.md) |
| 想要貢獻修復程式 | [貢獻指南](./community/contributing.md) |

## 延伸閱讀 {#see-also}

- [架構比較](./comparison.md) —— 了解「為何採用此技術堆疊」的背景
- [最佳實踐](./omnitron/best-practices.md) —— 可避免上述多數問題的設計模式
- [系統架構](./foundations/architecture.md) —— 各層級如何組合運作
