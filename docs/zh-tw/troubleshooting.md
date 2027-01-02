---
sidebar_position: 4
id: "zh-tw/troubleshooting"
slug: "/zh-tw/docs/troubleshooting"
title: "常見問題與疑難排解"
description: "整個技術堆疊中常見的問題與阻礙。"
locale: "zh-tw"
canonicalId: "troubleshooting"
canonicalSha256: "93ea7eb9aa6eef08"
---

# 常見問題與疑難排解 {#faq-troubleshooting}

若遇到 `E401`、缺少套件版本、鎖定檔案完整性問題或最低發佈時間錯誤，請先參閱[登錄檔診斷](./getting-started/package-registry.md#troubleshooting)。

以下整理最常出現的問題與錯誤。各模組頁面皆設有「反模式」章節，本頁面則彙整跨模組的常見狀況。

## 常見問題 {#faq}

### 為什麼使用裝飾器？ {#why-decorators}

Titan 會從 TypeScript 裝飾器讀取服務、模組與注入宣告。針對已發佈的組態，請啟用 `experimentalDecorators` 與 `emitDecoratorMetadata`，並在啟動應用程式前匯入 `reflect-metadata`。執行時期會透過明確的權杖來識別介面。[快速入門](./getting-started/quickstart.md) · [相依性注入](./titan/di/overview.md)

### 為什麼使用自訂相依性注入容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 負責管理 Titan 內部的提供者。權杖用來識別要解析的對象，提供者說明如何建構該對象，而作用域則控制執行個體的生命週期。資料庫連線池可以存在於整個應用程式的生命週期中，而請求上下文則僅屬於單次呼叫。[提供者宣告](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 為什麼傳輸格式選用 MessagePack 而非 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二進位通訊協定採用 MessagePack。當數值超越一般的數字、字串、物件或陣列時，通訊雙方必須對擴充型別達成一致。Titan 會為 `Date`、`Map` 與 `BigInt` 等值註冊編解碼器。編碼後的大小取決於實際的訊息內容。[傳輸型別與擴充代碼](./titan/netron/serialization.md)

### 為什麼使用單一背景服務，而非每個應用程式配置一個 Sidecar？ {#why-one-daemon-not-per-app-sidecars}

每個節點會為已註冊的應用程式提供單一控制平面。CLI 與 Console 透過 Netron 讀取狀態並請求生命週期操作。透過常駐執行機制，擁有者（owner）會保有應用程式處理程序，而守護者（guardian）則負責監督後端。這讓後端在進行替換時能夠保留正在執行的應用程式。[節點架構圖解](./omnitron/architecture.md) · [後端替換](./omnitron/backend-handoff.md)

### 為什麼採用 Monorepo？ {#why-monorepo}

工作區讓維護者能同步修改服務合約、其用戶端以及對應的測試。位於獨立儲存庫的應用程式，則可以將共用型別發佈為套件。無論採用哪種架構，當用戶端與伺服器獨立部署時，仍需規劃相容性方案。[工作區配置](./foundations/monorepo.md)

### Titan 是否已可投入正式環境？ {#is-titan-production-ready}

請評估您的應用程式所依賴的執行路徑，並在具代表性的負載下測試啟動、優雅關機、相依服務失敗、遷移與復原機制。就緒指南列出了檢查項目，而相容性頁面則說明支援的執行時期。[正式環境就緒指南](./deployment/production-readiness.md) · [相容性](./reference/compatibility.md)

### 為什麼沒有某個特定模組？ {#why-isnt-there-x-module}

[模組地圖](./titan/modules/module-map.mdx)列出了已發佈的整合項目及其職責。針對特定應用程式的功能需求，請將其提供者、相依性與生命週期宣告為 Titan 模組。[撰寫模組](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 嗎？ {#can-i-use-bun-or-deno}

Omnitron 背景服務執行於 Node.js 上。部分程式庫套件也會在 Bun 與 Deno 上測試特定 API。請確認您的應用程式所匯入的套件與執行時期組合是否受支援。[跨執行時期覆蓋率](./testing/cross-runtime.md) · [相容性](./reference/compatibility.md)

### 定價與授權方式為何？ {#how-does-pricing--licensing-work}

公開的 Omnitron 儲存庫採用 MIT 授權條款，該授權規範了使用與散布程式碼的條件。主機託管、網域名稱以及您啟用的任何外部服務則需另外計費。[授權條款](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### 什麼時候不適合使用這套技術堆疊？ {#when-should-i-not-use-this-stack}

請根據專案需求選擇所需的套件。Lumen 可將靜態網站發佈至一般網頁主機；Xec 可獨立執行單一自動化任務；瀏覽器無需使用 React 即可透過 `netron-browser` 呼叫 Netron。唯有當您需要為處理程序與基礎架構建立持續運作的控制平面時，才需要使用監督器（supervisor）。[Lumen 使用情境](./lumen/use-cases.md) · [專案範本](./omnitron/projects.md#choose-a-project) · [相容性](./reference/compatibility.md)

## 疑難排解 {#troubleshooting}

### 「Cannot resolve token X」 {#cannot-resolve-token-x}

容器找不到權杖 `X` 的提供者（provider）。原因如下：

| 原因 | 修正方式 |
| ---- | -------- |
| 未匯入模組 | 將其加入父模組的 `imports: [...]` |
| 缺少提供者 | 將 `{provide: TOKEN, useClass: ...}` 加入 `providers: [...]` |
| 循環相依 | 檢查相依路徑，抽離共用提供者或引入明確的邊界 |
| 安裝了兩個 `@omnitron-dev/titan` 版本 | 執行 `pnpm why @omnitron-dev/titan` —— 應只回報一個已解析的版本 |
| 模組參照錯誤（例如服務位於 `Bar`，卻匯入應用程式 `Foo`） | 使用 `app.resolve(TOKEN)` 進行內省檢視，然後追蹤宣告位置 |

### 「Container class identity mismatch」 {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下啟動應用程式時會看到此錯誤：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：應用程式鎖定了與 daemon 不同的 `@omnitron-dev/titan` 版本，**或者**工作區中存在並行的 `node_modules` 而解析出不同結果。

修正方式：執行 `pnpm dedupe`，接著執行 `pnpm why @omnitron-dev/titan` —— 必須只回傳一個已解析的版本。若非如此，請對齊各套件的 peer-dependency 版本範圍。

### 應用程式啟動了，但第一個請求卡住 {#app-boots-but-first-request-hangs}

可能是某個大型服務尚未初始化。請在 `afterCreate` 中預先載入：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

請參閱[最佳實踐／預先載入大型服務](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 開發環境中監看器（Watcher）不斷觸發 {#watcher-fires-constantly-in-dev}

首先請確認是哪一種監看器。Bootstrap 應用程式使用 esbuild 的匯入圖（import graph）；指令型應用程式則使用檔案系統監看器。測試檔案、相依套件與產生的輸出目錄預設都會被檔案系統監看器忽略，包括 `node_modules`、`dist`、`.turbo`、`coverage` 與 `.next`。

額外的忽略項目為**路徑區段（path segments）**，而非 glob 運算式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

請勿使用 `**/dist/**`：它並不是有效的比對區段。請檢視日誌中變更的路徑並移除多餘的監看器，而不是監看來自 bootstrap 應用程式外部套件的建置輸出。請參閱[共享工作區開發](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 讀取 bootstrap 定義時原始碼工作區套件失敗 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果輸出原始碼的套件匯入了僅以 TypeScript 存在的同層 `.js` 模組，單純使用 Node 載入是不夠的。定義讀取器必須採用與應用程式打包器（bundler）相同的原則來編譯該工作區相依圖。裝飾器（decorators）與參數屬性（parameter properties）同樣需要編譯；僅僅修改匯入副檔名無法滿足這項規範。

請透過 `omnitron backend status` 檢查作用中的擁有者（owner）與後端。後端交接（handoff）會保留擁有者已載入的程式碼。在啟動工作負載前，請針對確切的擁有者執行時期驗證開發原始碼路徑；任何必要的擁有者替換都應納入具體的暫停與回滾計畫。切勿將 JavaScript 檔案複製到原始碼目錄中，或在聲稱已啟用後端原始碼監看的情況下替換成固定版本。

### 「Daemon already running」 {#daemon-already-running}

執行 `omnitron backend status` 與 `omnitron status` 來識別正在提供服務的後端、其擁有者以及執行中的應用程式。在重新啟動之後，單憑行程識別碼（PID）無法確定擁有權。若遇到中斷的執行時期更新，請使用 `omnitron runtime update status` 檢視已儲存的計畫；其收據（receipt）會指出受支援的復原操作。[Daemon 生命週期](./omnitron/daemon.md) · [執行時期更新](./omnitron/cli.md#local-runtime-updates)

### 心跳（Heartbeat）／服務探索（Discovery）不穩定 {#heartbeat--discovery-flapping}

請先找出回報遺失的層級。`omnitron node check` 會測試已註冊節點的連線。使用 Titan Discovery 的應用程式會在其登錄檔（registry）中維護自己的心跳與 TTL。在調整閾值之前，請先比較實際的心跳間隔、登錄檔延遲以及設定的 TTL。[Discovery TTL 調校](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 建置因「broken anchor」失敗 {#build-fails-with-broken-anchor}

Lumen Markdown 連結使用的標題錨點 ID 是從標題自動產生的。如果您連結到 `#someAnchor`，但標題是 `## Some long heading`，則實際錨點為 `#some-long-heading`。

修正方式：比對自動產生的 slug。執行建置時，警告訊息會顯示解析後的路徑。

### React 元件過度頻繁重新渲染 {#react-component-re-renders-too-often}

請先使用瀏覽器的 Network 面板區分 React 渲染與網路請求。Netron React 會根據服務、方法與序列化後的引數推導快取鍵。即使是一個包含相同值的新配置陣列，仍可識別為同一個查詢。

若請求重複發送，請檢查快取鍵、元件重新掛載、`staleTime`、快取失效（invalidation）以及重新擷取（refetch）設定。若快取鍵與請求次數都穩定，請使用 React profiler 找出發生變化的狀態或父層渲染。[查詢快取與重新擷取選項](./frontend/netron/caching.md#cache-key)

### 伺服器變更後出現 TypeScript「Type X is not assignable to type Y」 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

請將呼叫端的引數與回傳型別與新的服務宣告進行比對，並依據預期契約更新取用端（consumer）及其測試。如果用戶端與伺服器端分開部署，請在強制要求新型別結構之前，先引入相容的過渡期間。[服務契約](./titan/netron/services.md)

### 中介軟體中出現「Maximum call stack exceeded」 {#maximum-call-stack-exceeded-in-middleware}

遞迴中介軟體 —— 通常是中介軟體呼叫 `next()` 時又重新進入同一個中介軟體（例如遺漏防護條件或無限重試）。

修正方式：限制重試次數，並確保每次呼叫只執行一次 `next()`。

### 部署後 Web 應用程式顯示 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

使用者瀏覽器中快取的舊版 HTML 嘗試向伺服器擷取前一次建置中已被刪除的 JS chunk。

修正方式（兩者併用）：
1. **在版本更新之間保留先前帶有雜湊值的 chunk：** 透過 `omnitron --json fleet publish-assets`（或 `carryPreviousBuildForward` / `publishLocalAssets` —— 請參閱[不可變靜態資源池](./omnitron/releases.md#immutable-static-asset-pools)）將前次建置的資源延續至主機的不可變靜態資源池，並對找不到的資源回傳附帶 `Cache-Control: no-store` 的真正 `404` 回應，而非回傳 SPA HTML 備援頁面。
2. **在瀏覽器中妥善復原：** 使用 Prism 的 `useUpdateMonitor` / `isChunkLoadError`（或全域的 `error` / `unhandledrejection` 監聽器），當作用中的 bundle 已被新版取代時，於每個工作階段中重新載入頁面一次。

### 主機 ingress 卡在 `recoveryPending` 或發生世代（generation）衝突 {#host-ingress-recovery-pending}

中斷的 `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover` 或 `remove` 會留下持久化的發布日誌（publication journal），或是有其他操作者在您的 apply 執行前推進了主機 ingress 的世代編號。

- 請先檢視狀態：`omnitron --json infra ingress status`（`generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- 若在當機或重新載入失敗後 `recoveryPending` 為 true，請在重試任何部署前，明確使用 `omnitron --json infra ingress recover` 協調並修復日誌。
- 發生世代衝突時，請重新讀取狀態，使用新的 `expectedGeneration` 重新執行 `infra ingress validate`，並僅套用您自己的 `(project, stack, app)` 擁有者資訊清單。請參閱[主機持有的公開 Ingress](./omnitron/infrastructure.md#host-owned-public-ingress)。

### 中斷後後端升級或本機閘道器重新載入受阻 {#backend-upgrade-recovery}

- 如果候選後端在發布憑證後失敗，或是在 `unconfirmed` 保留狀態下退出，請使用 `omnitron backend installation --recovery` 與 `omnitron backend recover <checkpoint> --certified-candidate --check`（或 `omnitron backend recover --current-state --check`）檢視復原計畫，接著僅套用相符的審查摘要（`--review <digest>`）。請參閱[後端交接](./omnitron/backend-handoff.md)。
- 如果本機 Docker 重新啟動破壞了閘道器的上游連線設定，請使用 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` 進行驗證並重新載入。

### 開發環境啟動時出現 Redis「ECONNREFUSED」 {#redis-econnrefused-on-dev-boot}

基礎設施容器尚未啟動。您可以選擇以下任一方式：

- `omnitron up`（自動佈建基礎設施）。
- `omnitron infra up`（僅啟動基礎設施）。
- 檢查 `omnitron infra status`（別名為 `ps`）。

### 資料庫遷移被鎖定 {#database-migration-locked}

執行器（runner）無法取得其遷移鎖定。請檢查目前已在進行中的部署，並檢視同一資料庫的遷移狀態。在 PostgreSQL 中，`pg_locks` 可識別諮詢鎖定（advisory lock）的持有者，而 `pg_stat_activity` 則可識別對應的工作階段。工作階段層級的諮詢鎖定會在持有連線結束時釋放。`pg_advisory_unlock_all()` 僅會影響呼叫該函式的工作階段。

請等待進行中的遷移完成，或使用所屬部署的復原程序。待持有者結束後，請在重試前先驗證遷移歷史紀錄與校驗碼（checksums）。[Omnitron 資料庫遷移](./omnitron/migrations.md) · [PostgreSQL 諮詢鎖定](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### 「Health probe times out」 {#health-probe-times-out}

健康檢查端點的回應時間超過了 `health.timeout`（預設為 5 秒）。

原因：
- 探針執行了實際的資料庫查詢 —— 應該改用快取的健康狀態摘要。
- 某個指標（indicator）卡住 —— 執行 `omnitron health-check <app>` 以取得每個探針的詳細報告並找出緩慢的指標。

修正方式：預先快取健康檢查結果；為個別指標設定逾時時間。

### 剛登入卻顯示「JWT expired」 {#jwt-expired-but-i-just-signed-in}

請將驗證端（verifier）的時間與核發服務進行比對，並將權杖的過期時間與有效起始時間聲明（claims）與設定的時鐘偏移容許值（skew tolerance）對照。請將權杖保留在應用程式受信任的工具中。請先修正時鐘漂移，再檢視存取權杖的生命週期與更新（refresh）處理機制。[權杖核發與輪替](./auth/token-issuance.md)

### CLI 指令沒有回傳任何內容 {#cli-command-returns-nothing}

請使用 `--json` 查看原始輸出。大多數指令在沒有內容可顯示時會抑制輸出。

```bash
omnitron --json status
```

### Pull Request 在無關的測試上造成 CI 失敗 {#pull-request-fails-ci-on-unrelated-test}

請檢查測試之間是否存在共享狀態。常見原因如下：
- 未還原 `vi.useFakeTimers()` —— 洩漏至下一個測試。
- 單例（singleton）mock 狀態 —— 請在 `beforeEach` 中呼叫 `vi.clearAllMocks()`。
- 未執行回滾的測試遺留了資料庫資料列。
- 在 `tmp/` 之外寫入了檔案系統檔案。

單獨執行失敗的測試：`vitest run path/to/file.test.ts -t 'test name'`。

## 接下來可以查看哪裡 {#where-to-look-next}

如果上述問題無法解決您的狀況：

| 症狀 | 頁面 |
| ---- | ---- |
| 特定模組問題 | 該模組的頁面 →「Anti-patterns」章節 |
| RPC／傳輸協定問題 | [Netron 傳輸層](./frontend/netron/transports.md) + [錯誤](./frontend/netron/errors.md) |
| 驗證問題 | [驗證與 RBAC](./omnitron/auth-rbac.md) |
| Daemon 無法啟動 | [Daemon](./omnitron/daemon.md) |
| 測試問題 | [測試](./testing/index.md) |
| 執行緩慢／CPU 使用率過高 | [可觀測性](./omnitron/observability.md) |
| 基礎設施（Postgres／Redis） | [基礎設施](./omnitron/infrastructure.md) |
| 元件渲染異常 | [Prism 元件](./frontend/prism/components.md) |
| 想貢獻修正程式 | [貢獻指南](./community/contributing.md) |

## 延伸閱讀 {#see-also}

- [比較](./comparison.md) —— 說明「為何採用此技術堆疊」的背景脈絡
- [最佳實踐](./omnitron/best-practices.md) —— 可避免上述多數問題的設計模式
- [架構](./foundations/architecture.md) —— 各層級如何組合運作
