---
sidebar_position: 4
id: "zh-tw/troubleshooting"
slug: "/zh-tw/docs/troubleshooting"
title: "常見問題與疑難排解"
description: "整個技術堆疊中的常見問題與阻礙。"
locale: "zh-tw"
canonicalId: "troubleshooting"
canonicalSha256: "97f870854e32ff81"
---

# 常見問題與疑難排解 {#faq-troubleshooting}

若遇到 `E401`、缺少套件版本、lockfile 完整性驗證失敗或最低發布期限錯誤，請先參閱[登錄庫診斷](./getting-started/package-registry.md#troubleshooting)。

這裡整理了最常遇到的問題與錯誤。各模組頁面皆設有「反模式（Anti-patterns）」章節，本頁則彙整跨模組的共通問題。

## 常見問題 {#faq}

### 為什麼使用裝飾器？ {#why-decorators}

Titan 會從 TypeScript 裝飾器讀取服務、模組與注入宣告。依照已發布的設定，請啟用 `experimentalDecorators` 與 `emitDecoratorMetadata`，並在啟動前匯入 `reflect-metadata`。明確的 token 會在執行時期用來識別介面。[快速入門](./getting-started/quickstart.md) · [相依性注入](./titan/di/overview.md)

### 為什麼要自訂 DI 容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 負責管理 Titan 內部的提供者（provider）。Token 用來識別要解析的目標，提供者描述如何建構該實例，而作用域（scope）則控制實例的存活時間。資料庫連線池可以在整個應用程式的生命週期內持續存在，而請求上下文則僅屬於單次呼叫。[提供者宣告](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 為什麼傳輸協定採用 MessagePack 而非 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二進位協定使用 MessagePack。當值需要的不僅是純數字、字串、物件或陣列時，通訊雙方必須對擴充型別達成一致。Titan 會為 `Date`、`Map` 與 `BigInt` 等值註冊編解碼器。編碼後的大小取決於實際的訊息內容。[傳輸型別與擴充代碼](./titan/netron/serialization.md)

### 為什麼使用單一背景服務，而非每個應用程式一個 Sidecar？ {#why-one-daemon-not-per-app-sidecars}

每個節點都會為已註冊的應用程式提供單一控制平面。CLI 與 Console 透過 Netron 讀取狀態並請求生命週期操作。在常駐執行模式下，owner 持有應用程式行程，而 guardian 負責監督後端，這使得更換後端時能保留正在執行的應用程式。[節點架構圖解](./omnitron/architecture.md) · [後端替換](./omnitron/backend-handoff.md)

### 為什麼採用 Monorepo？ {#why-monorepo}

工作區讓維護者能同時修改服務契約、其用戶端以及對應的測試。位於不同儲存庫的應用程式，也可以將共用的型別發布為套件。無論採用哪種架構，當用戶端與伺服器獨立部署時，仍需要相容性規劃。[工作區配置](./foundations/monorepo.md)

### Titan 已可用於正式環境嗎？ {#is-titan-production-ready}

請評估您的應用程式所依賴的執行路徑，並在具代表性的負載下演練啟動、正常關機、相依項目失敗、遷移與復原情境。就緒指南列出了檢查項目，而相容性頁面則說明支援的執行時期。[正式環境就緒指南](./deployment/production-readiness.md) · [相容性](./reference/compatibility.md)

### 為什麼沒有某個 X 模組？ {#why-isnt-there-x-module}

[模組總覽](./titan/modules/module-map.mdx)列出了已發布的整合項目及其職責。若是應用程式專屬的功能，請將其提供者、相依項目與生命週期宣告為 Titan 模組。[撰寫模組](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 嗎？ {#can-i-use-bun-or-deno}

Omnitron 背景服務執行於 Node.js。部分函式庫套件也會在 Bun 與 Deno 上測試特定 API。請確認您的應用程式匯入的套件與執行時期組合。[跨執行時期支援範圍](./testing/cross-runtime.md) · [相容性](./reference/compatibility.md)

### 定價與授權方式為何？ {#how-does-pricing--licensing-work}

公開的 Omnitron 儲存庫採用 MIT 授權條款，該授權規定了使用與散佈程式碼的條件。主機託管、網域名稱以及您啟用的任何外部服務則需另計費用。[授權條款](https://github.com/omnitron-dev/omni/blob/v0.4.43/LICENSE)

### 什麼時候不適合使用這套技術堆疊？ {#when-should-i-not-use-this-stack}

請依專案需求選用套件。Lumen 可將靜態網站發布至一般的網頁主機；Xec 可獨立執行單一自動化任務；瀏覽器無須 React 即可透過 `netron-browser` 呼叫 Netron。只有當您需要為行程與基礎架構建立常駐控制平面時，才需要用到 supervisor。[Lumen 使用情境](./lumen/use-cases.md) · [專案範本](./omnitron/projects.md#choose-a-project) · [相容性](./reference/compatibility.md)

## 疑難排解 {#troubleshooting}

### 「Cannot resolve token X」 {#cannot-resolve-token-x}

容器找不到權杖 `X` 的提供者（provider）。原因：

| 原因 | 修正方式 |
| ---- | -------- |
| 模組未匯入 | 將其加入父模組的 `imports: [...]` |
| 缺少提供者 | 將 `{provide: TOKEN, useClass: ...}` 加入 `providers: [...]` |
| 循環相依 | 檢查相依路徑並抽離共用提供者，或引入明確的邊界 |
| 安裝了兩個 `@omnitron-dev/titan` 版本 | 執行 `pnpm why @omnitron-dev/titan` —— 應只回報單一解析版本 |
| 錯誤的模組參照（例如：服務在 `Bar` 中卻匯入了應用程式 `Foo`） | 使用 `app.resolve(TOKEN)` 進行內省，然後追蹤宣告位置 |

### 「Container class identity mismatch」 {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下啟動應用程式時會看到此訊息：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：應用程式鎖定了與守護程式不同的 `@omnitron-dev/titan` 版本，**或者**工作區中存在平行的 `node_modules` 導致解析結果不同。

修正方式：執行 `pnpm dedupe`，接著執行 `pnpm why @omnitron-dev/titan` —— 必須只回傳單一解析版本。若非如此，請對齊各套件之間的 peer-dependency 版本範圍。

### 應用程式啟動了，但第一個請求卡住 {#app-boots-but-first-request-hangs}

很可能是某個大型服務尚未初始化。請在 `afterCreate` 中預先載入：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

請參閱[最佳實務 / 預先載入大型服務](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 開發模式下監看器不斷觸發 {#watcher-fires-constantly-in-dev}

首先確認是哪一種監看器。Bootstrap 應用程式使用 esbuild 的匯入圖表；命令型應用程式則使用檔案系統監看器。測試檔案、相依套件以及產生的輸出目錄預設會被檔案系統監看器忽略，包括 `node_modules`、`dist`、`.turbo`、`coverage` 與 `.next`。

額外的忽略項目為**路徑區段（path segments）**，而非 glob 運算式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

請勿使用 `**/dist/**`：這並非符合的區段格式。請檢查日誌中變更的路徑並移除多餘的監看器，而不是去監看 bootstrap 應用程式外部套件所產生的輸出。請參閱[共享工作區開發](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 讀取啟動定義時原始碼工作區套件失敗 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果匯出原始碼的套件匯入了僅以 TypeScript 形式存在的同層 `.js` 模組，單純的 Node 載入方式並不足夠。定義讀取器必須採用與應用程式打包器相同的原則來編譯該工作區圖表。裝飾器（decorators）與參數屬性（parameter properties）同樣需要編譯；單純修改匯入副檔名無法解決該契約問題。

請使用 `omnitron backend status` 檢查作用中的擁有者（owner）以及後端。後端交接會保留擁有者已載入的程式碼。在啟動工作負載前，請先比對開發原始碼路徑與確切的擁有者執行時期；任何必要的擁有者替換都應具備具體的暫停與復原計畫。切勿將 JavaScript 檔案複製到原始碼目錄中，或在宣稱已啟用後端原始碼監看的情況下替換為固定版本。

### 「Daemon already running」 {#daemon-already-running}

請執行 `omnitron backend status` 與 `omnitron status` 來識別提供服務的後端、其擁有者以及執行中的應用程式。重啟後單憑行程識別碼無法確立擁有權。針對中斷的執行時期更新，請使用 `omnitron runtime update status` 檢視已儲存的計畫；其回執會指出支援的復原動作。[守護程式生命週期](./omnitron/daemon.md) · [執行時期更新](./omnitron/cli.md#local-runtime-updates)

### 心跳 / 服務探索狀態震盪 {#heartbeat--discovery-flapping}

先確認回報遺失的層級。`omnitron node check` 可測試已註冊節點的連線。使用 Titan Discovery 的應用程式會在其登錄檔中維護自己的心跳與 TTL。在調整閾值前，請先比較實際心跳間隔、登錄檔延遲以及設定的 TTL。[Discovery TTL 調校](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 建置失敗並顯示「broken anchor」 {#build-fails-with-broken-anchor}

Lumen Markdown 連結使用的標題錨點 ID 是由標題衍生而來。如果您連結到 `#someAnchor`，但標題是 `## Some long heading`，則實際錨點會是 `#some-long-heading`。

修正方式：比對自動產生的 slug。執行建置時，警告訊息會顯示解析後的路徑。

### React 元件過於頻繁地重新渲染 {#react-component-re-renders-too-often}

請先使用瀏覽器的 Network 面板區分 React 渲染與網路請求。Netron React 會依據服務、方法與序列化後的引數來推導快取鍵（cache key）。即使新配置的陣列包含相同的值，仍可識別為同一個查詢。

如果請求重複發出，請檢查快取鍵、元件重新掛載、`staleTime`、快取失效（invalidation）以及重新擷取（refetch）設定。如果快取鍵與請求次數都穩定，請使用 React Profiler 找出發生變更的狀態或父層渲染。[查詢快取與重新擷取選項](./frontend/netron/caching.md#cache-key)

### 伺服器變更後出現 TypeScript「Type X is not assignable to type Y」錯誤 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

將呼叫端的引數與回傳型別和新的服務宣告進行比對。依據預期的契約更新取用端與其測試。如果用戶端與伺服器是分開部署，請先引入相容的過渡方案，再要求使用新的結構。[服務契約](./titan/netron/services.md)

### 中介軟體中出現「Maximum call stack exceeded」 {#maximum-call-stack-exceeded-in-middleware}

遞迴中介軟體 —— 通常是中介軟體呼叫了 `next()`，卻又重新進入同一個中介軟體（遺漏防護條件、無限重試）。

修正方式：限制重試次數，並確保每次調用僅呼叫一次 `next()`。

### 部署後 Webapp 顯示 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

使用者瀏覽器中快取的舊 HTML 嘗試擷取前一次建置中已刪除的 JS 區塊（chunks）。

修正方式（兩者搭配使用）：
1. **跨版本保留先前的雜湊區塊在線上：** 透過 `omnitron --json fleet publish-assets`（或 `carryPreviousBuildForward` / `publishLocalAssets` —— 請參閱[不可變靜態資源池](./omnitron/releases.md#immutable-static-asset-pools)）將前一次建置的資源延續至主機的不可變靜態資源池，並對遺失的資源回傳帶有 `Cache-Control: no-store` 的真實 `404`，而非回傳 SPA HTML 後備頁面。
2. **在瀏覽器中乾淨地復原：** 使用 Prism 的 `useUpdateMonitor` / `isChunkLoadError`（或全域的 `error`/`unhandledrejection` 監聽器），在作用中的套件被取代時於每個工作階段重新載入頁面一次。

### 主機 Ingress 卡在 `recoveryPending` 或發生 generation 衝突 {#host-ingress-recovery-pending}

中斷的 `omnitron infra ingress apply`、`remove` 或 `takeover` 會留下持久化的發布日誌，或是有其他操作者在您的套用執行前推進了主機 Ingress 的 generation。

- 請先檢查狀態：`omnitron --json infra ingress status`（`generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- 若在當機或重新載入失敗後 `recoveryPending` 為 true，請在重試任何部署前，先使用 `omnitron --json infra ingress recover` 明確協調該日誌。
- 發生 generation 衝突時，請重新讀取狀態，使用新的 `expectedGeneration` 重新執行 `infra ingress validate`，並且僅套用您自己的 `(project, stack, app)` 擁有者資訊清單（manifest）。請參閱[主機擁有的公開 Ingress](./omnitron/infrastructure.md#host-owned-public-ingress)。

### 中斷後後端升級或本機閘道器重新載入受阻 {#backend-upgrade-recovery}

- 如果候選後端在發布其憑證後失敗，或在 `unconfirmed` 保留狀態下結束，請使用 `omnitron backend installation --recovery` 與 `omnitron backend recover <checkpoint> --certified-candidate --check`（或 `omnitron backend recover --current-state --check`）檢查復原計畫，然後僅套用符合的審核摘要（`--review <digest>`）。請參閱[後端交接](./omnitron/backend-handoff.md)。
- 如果本機 Docker 重啟破壞了閘道器的上游連線設定，請使用 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` 進行驗證並重新載入。

### 開發環境啟動時出現 Redis「ECONNREFUSED」 {#redis-econnrefused-on-dev-boot}

基礎設施容器尚未啟動。您可以選擇：

- `omnitron up`（自動佈建基礎設施）。
- `omnitron infra up`（僅啟動基礎設施）。
- 檢查 `omnitron infra status`（別名 `ps`）。

### 資料庫遷移遭鎖定 {#database-migration-locked}

執行器無法取得其遷移鎖定。請檢查目前已在進行中的部署，並檢視同一資料庫的遷移狀態。在 PostgreSQL 中，`pg_locks` 可識別諮詢鎖定（advisory lock）的持有者，而 `pg_stat_activity` 則可識別其工作階段。工作階段層級的諮詢鎖定會在持有連線結束時釋放。`pg_advisory_unlock_all()` 僅會影響呼叫該函式的工作階段。

請等待作用中的遷移完成，或使用擁有該部署的復原程序。在持有者完成後，請先驗證遷移歷史紀錄與檢查碼（checksums），再重試遷移。[Omnitron 遷移](./omnitron/migrations.md) · [PostgreSQL 諮詢鎖定](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### 「Health probe times out」 {#health-probe-times-out}

健康狀態端點的回應時間超過了 `health.timeout`（預設為 5 秒）。

原因：
- 探針執行了真實的資料庫查詢 —— 應該改用快取的健康狀態摘要。
- 某個指標卡住 —— 執行 `omnitron health-check <app>` 取得每個探針的詳細報告並找出緩慢的指標。

修正方式：預先快取健康檢查結果；為每個指標設定逾時時間。

### 明明剛登入卻顯示「JWT expired」 {#jwt-expired-but-i-just-signed-in}

請比對驗證器與簽發服務的時間，並將權杖的過期時間與生效起始時間宣告（claims）與設定的時鐘偏差容許值（skew tolerance）進行比較。請將權杖保留在應用程式受信任的工具中。先修正時鐘漂移，再檢視存取權杖（access-token）的有效期限與更新（refresh）處理邏輯。[權杖簽發與輪替](./auth/token-issuance.md)

### CLI 命令沒有回傳任何內容 {#cli-command-returns-nothing}

請使用 `--json` 檢視原始輸出。當沒有內容可顯示時，大多數命令會抑制輸出。

```bash
omnitron --json status
```

### Pull Request 在無關的測試上造成 CI 失敗 {#pull-request-fails-ci-on-unrelated-test}

請檢查測試之間是否共用了狀態。常見原因如下：
- `vi.useFakeTimers()` 未還原 —— 洩漏至下一個測試。
- 單例模擬（singleton mock）狀態 —— 請在 `beforeEach` 中使用 `vi.clearAllMocks()`。
- 未回滾（non-rollback）測試殘留的資料庫資料列。
- 在 `tmp/` 之外進行檔案系統寫入。

請單獨執行失敗的測試：`vitest run path/to/file.test.ts -t 'test name'`。

## 下一步可查閱的頁面 {#where-to-look-next}

如果上述問題無法協助解決您的狀況：

| 症狀 | 頁面 |
| ---- | ---- |
| 模組特定問題 | 該模組的頁面 →「反模式（Anti-patterns）」章節 |
| RPC / 傳輸層問題 | [Netron 傳輸](./frontend/netron/transports.md) + [錯誤處理](./frontend/netron/errors.md) |
| 驗證問題 | [驗證與 RBAC](./omnitron/auth-rbac.md) |
| 守護程式無法啟動 | [守護程式](./omnitron/daemon.md) |
| 測試問題 | [測試](./testing/index.md) |
| 執行緩慢 / 高 CPU 使用率 | [可觀測性](./omnitron/observability.md) |
| 基礎設施（Postgres/Redis） | [基礎設施](./omnitron/infrastructure.md) |
| 元件渲染異常 | [Prism 元件](./frontend/prism/components.md) |
| 想貢獻修復方案 | [參與貢獻](./community/contributing.md) |

## 延伸閱讀 {#see-also}

- [技術比較](./comparison.md) —— 了解「為何採用此技術堆疊」的背景脈絡
- [最佳實務](./omnitron/best-practices.md) —— 可預防上述多數問題的模式
- [系統架構](./foundations/architecture.md) —— 各層級如何組合運作
