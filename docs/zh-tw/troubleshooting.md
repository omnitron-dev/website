---
sidebar_position: 4
id: "zh-tw/troubleshooting"
slug: "/zh-tw/docs/troubleshooting"
title: "常見問題與疑難排解"
description: "整個技術堆疊中常見的問題與障礙排解。"
locale: "zh-tw"
canonicalId: "troubleshooting"
canonicalSha256: "40d98bd36f424760"
---

# 常見問題與疑難排解 {#faq-troubleshooting}

若遇到 `E401`、缺少套件版本、鎖定檔案完整性問題或最低發行版本期限錯誤，請先參閱[套件登錄庫診斷](./getting-started/package-registry.md#troubleshooting)。

這裡彙整最常出現的問題與錯誤。各模組頁面皆設有「反模式」（Anti-patterns）章節，本頁則收錄跨模組的常見狀況。

## 常見問題 {#faq}

### 為什麼使用裝飾器？ {#why-decorators}

Titan 會從 TypeScript 裝飾器讀取服務、模組與注入宣告。針對已發布的組態設定，請啟用 `experimentalDecorators` 與 `emitDecoratorMetadata`，並在啟動引導前匯入 `reflect-metadata`。執行時期則透過明確的權杖來識別介面。[快速入門](./getting-started/quickstart.md) · [依賴注入](./titan/di/overview.md)

### 為什麼自建 DI 容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 負責在 Titan 內部管理提供者。權杖識別要解析的對象，提供者描述如何建構它，而作用域則控制執行個體的存留時間。資料庫連線池可以在應用程式的整個生命週期中維持存活，而請求上下文則僅屬於單次呼叫。[提供者宣告](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 為什麼連線傳輸採用 MessagePack 而非 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二進位協定使用 MessagePack。當某個值超出單純的數字、字串、物件或陣列時，通訊雙方必須對擴充型別達成一致。Titan 會為 `Date`、`Map` 與 `BigInt` 等型別註冊編解碼器。編碼後的大小取決於實際傳送的訊息內容。[傳輸型別與擴充代碼](./titan/netron/serialization.md)

### 為什麼使用單一背景服務，而非每個應用程式各配一個 Sidecar？ {#why-one-daemon-not-per-app-sidecars}

每個節點會為已註冊的應用程式提供單一控制平面。CLI 與 Console 透過 Netron 讀取狀態並請求生命週期操作。在常駐執行模式下，擁有者（owner）會持有應用程式處理程序，而守護者（guardian）則負責監督後端。這讓系統在替換後端時得以保留正在執行的應用程式。[節點架構圖解](./omnitron/architecture.md) · [後端替換](./omnitron/backend-handoff.md)

### 為什麼採用 Monorepo？ {#why-monorepo}

工作區能讓維護者同時修改服務合約、其用戶端以及對應的測試。位於獨立儲存庫中的應用程式可以將共用型別發布為套件。無論採用哪種結構，當用戶端與伺服器端獨立部署時，仍然需要相容性規劃。[工作區配置](./foundations/monorepo.md)

### Titan 已經適合用於正式環境了嗎？ {#is-titan-production-ready}

請評估您的應用程式所依賴的路徑。在具代表性的負載下測試啟動、優雅關機、相依服務失效、資料庫遷移與復原流程。就緒指南列出了檢查項目，而相容性頁面則說明支援的執行時期。[正式環境就緒指南](./deployment/production-readiness.md) · [相容性](./reference/compatibility.md)

### 為什麼沒有某個特定模組？ {#why-isnt-there-x-module}

[模組總覽圖](./titan/modules/module-map.mdx)列出了已發布的整合項目及其職責。針對特定應用程式才需要的功能，請將其提供者、相依性與生命週期宣告為 Titan 模組。[撰寫模組](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 嗎？ {#can-i-use-bun-or-deno}

Omnitron 背景服務執行於 Node.js 上。部分函式庫套件也會在 Bun 與 Deno 上測試特定 API。請檢查您的應用程式所匯入的套件與執行時期組合。[跨執行時期覆蓋率](./testing/cross-runtime.md) · [相容性](./reference/compatibility.md)

### 授權與定價方式為何？ {#how-does-pricing--licensing-work}

公開的 Omnitron 儲存庫採用 MIT 授權。該授權規範了使用與散布程式碼的條款。主機代管、網域以及您啟用的任何外部服務則屬於額外費用。[授權條款](https://github.com/omnitron-dev/omni/blob/v0.4.49/LICENSE)

### 什麼情況下不應該使用這套技術堆疊？ {#when-should-i-not-use-this-stack}

請依專案需求選擇需要的套件。Lumen 可將靜態網站發布至一般網頁主機。Xec 可獨立執行單一自動化任務。瀏覽器可透過 `netron-browser` 呼叫 Netron，無須搭配 React。當您需要為處理程序與基礎設施建立持續性的控制平面時，才需要用到監管服務（supervisor）。[Lumen 使用情境](./lumen/use-cases.md) · [專案範本](./omnitron/projects.md#choose-a-project) · [相容性](./reference/compatibility.md)

## 疑難排解 {#troubleshooting}

### 「Cannot resolve token X」 {#cannot-resolve-token-x}

容器找不到權杖 `X` 的提供者。常見原因如下：

| 原因 | 解決方式 |
| ----- | --- |
| 未匯入模組 | 將其加入父模組的 `imports: [...]` |
| 缺少提供者 | 將 `{provide: TOKEN, useClass: ...}` 加入 `providers: [...]` |
| 循環相依 | 檢查相依路徑，並抽離共用提供者或引入明確的邊界 |
| 安裝了兩個 `@omnitron-dev/titan` 版本 | 執行 `pnpm why @omnitron-dev/titan` — 應該只回報單一解析版本 |
| 模組參考錯誤（例如服務位於 `Bar` 卻匯入應用程式 `Foo`） | 使用 `app.resolve(TOKEN)` 進行內省檢視，再追蹤宣告位置 |

### 「Container class identity mismatch」 {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下啟動應用程式時，可能會看到此錯誤：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：應用程式鎖定了與 Daemon 不同的 `@omnitron-dev/titan` 版本，**或者**工作區中存在平行的 `node_modules`，導致模組解析結果不一致。

解決方式：先執行 `pnpm dedupe`，再執行 `pnpm why @omnitron-dev/titan` — 必須只回傳單一解析版本。若仍有多個版本，請對齊各套件的 peer-dependency 版本範圍。

### 應用程式啟動了，但第一個請求卡住 {#app-boots-but-first-request-hangs}

這通常是因為大型服務尚未完成初始化。請在 `afterCreate` 中預先載入：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

請參閱[最佳實踐 / 預先載入大型服務](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 開發環境中監看器持續觸發 {#watcher-fires-constantly-in-dev}

首先請確認觸發的是哪一種監看器。Bootstrap 應用程式使用 esbuild 的匯入圖譜；指令式應用程式則使用檔案系統監看器。測試檔案、相依套件與產生的輸出目錄預設都會被檔案系統監看器忽略，包含 `node_modules`、`dist`、`.turbo`、`coverage` 與 `.next`。

額外忽略的項目是**路徑區段（path segments）**，而非 glob 表示式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

請勿使用 `**/dist/**`：它不是符合規範的路徑區段。請檢查日誌中發生變更的路徑，並移除多餘的監看器，而不是讓系統監看 bootstrap 應用程式外部套件所產生的輸出。請參閱[共用工作區開發](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 讀取 bootstrap 定義時原始碼工作區套件失敗 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果匯出原始碼的套件匯入了僅以 TypeScript 存在的同層 `.js` 模組，單純使用 Node 載入並不足夠。定義讀取器必須採用與應用程式打包器相同的原則來編譯該工作區圖譜。裝飾器（decorators）與參數屬性（parameter properties）同樣需要編譯；僅僅修改匯入副檔名無法滿足該合約。

請使用 `omnitron backend status` 同時檢查作用中的擁有者（owner）與後端。後端交接會保留擁有者已載入的程式碼。在啟動工作負載之前，請先比對開發原始碼路徑與確切的擁有者執行時期；任何必要的擁有者替換都應納入具體的暫停與回滾計畫之中。切勿將 JavaScript 檔案複製到原始碼目錄中，或在聲稱已啟用後端原始碼監看的情況下改用固定發行版本。

### 「Daemon already running」 {#daemon-already-running}

執行 `omnitron backend status` 與 `omnitron status` 來識別目前提供服務的後端、其擁有者以及正在執行的應用程式。重新啟動後，單靠程序識別碼（PID）無法確定擁有權。若遇到中斷的執行時期更新，請使用 `omnitron runtime update status` 檢視已儲存的計畫；其回執會指出支援的復原操作。[Daemon 生命週期](./omnitron/daemon.md) · [執行時期更新](./omnitron/cli.md#local-runtime-updates)

### 心跳檢查 / 服務探索狀態反覆震盪 {#heartbeat--discovery-flapping}

請先識別回報連線遺失的層級。`omnitron node check` 會測試已註冊節點的連線。使用 Titan Discovery 的應用程式會在其註冊表（registry）中維護自己的心跳檢查與 TTL。在調整閾值之前，請先比較實際的心跳間隔、註冊表延遲與設定的 TTL。[Discovery TTL 調校](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 建置失敗並顯示「broken anchor」 {#build-fails-with-broken-anchor}

Lumen Markdown 連結使用的標題錨點 ID 是從標題自動產生的。如果你連結到 `#someAnchor`，但標題是 `## Some long heading`，那麼正確的錨點會是 `#some-long-heading`。

解決方式：對齊自動產生的 slug。執行建置時，警告訊息會顯示實際解析後的路徑。

### React 元件過於頻繁地重新渲染 {#react-component-re-renders-too-often}

請先使用瀏覽器的 Network 面板區分是 React 重新渲染還是實際發出了網路請求。Netron React 會根據服務、方法與序列化後的引數來推導快取鍵。即使傳入新配置（newly allocated）的陣列，只要內容值相同，仍會對應到同一個查詢。

如果請求重複發出，請檢查快取鍵、元件重新掛載（remount）、`staleTime`、快取失效（invalidation）與重新擷取（refetch）設定。如果快取鍵與請求次數都保持穩定，請使用 React profiler 找出發生變動的狀態或父元件渲染。[查詢快取與重新擷取選項](./frontend/netron/caching.md#cache-key)

### 伺服器變更後出現 TypeScript「Type X is not assignable to type Y」 {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

將呼叫端的引數與回傳型別和新版服務宣告進行比對。依據預期的合約更新使用端及其測試。如果用戶端與伺服器是分開部署的，請在強制要求新型態之前先引入相容的過渡方案。[服務合約](./titan/netron/services.md)

### 中介軟體發生「Maximum call stack exceeded」 {#maximum-call-stack-exceeded-in-middleware}

遞迴中介軟體 — 通常是中介軟體呼叫 `next()` 後又重新進入同一個中介軟體（遺漏防護條件或無限重試）。

解決方式：限制重試次數，並確保每次呼叫只執行一次 `next()`。

### 部署後 Web 應用程式顯示 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

使用者瀏覽器中快取的舊版 HTML 嘗試擷取先前建置版本中已被刪除的 JS chunk。

解決方式（建議兩者併用）：
1. **跨發行版本保留先前含有雜湊值的 chunk：** 透過 `omnitron --json fleet publish-assets`（或 `carryPreviousBuildForward` / `publishLocalAssets` — 請參閱[不可變靜態資源池](./omnitron/releases.md#immutable-static-asset-pools)）將先前建置的資源保留至主機的不可變靜態資源池中，並且對遺失的資源回傳帶有 `Cache-Control: no-store` 的真正 `404`，而不是回傳 SPA HTML fallback。
2. **在瀏覽器端優雅復原：** 使用 Prism 的 `useUpdateMonitor` / `isChunkLoadError`（或全域的 `error` / `unhandledrejection` 監聽器），在執行中的 bundle 已被新版取代時，每個工作階段重新載入頁面一次。

### 主機 Ingress 卡在 `recoveryPending` 或世代衝突 {#host-ingress-recovery-pending}

中斷的 `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover` 或 `remove` 會留下持久化的發布日誌，或者在你的套用動作執行前，另一位操作人員已經推進了主機 Ingress 世代。

- 請先檢查狀態：`omnitron --json infra ingress status`（查看 `generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- 如果在發生當機或重新載入失敗後 `recoveryPending` 為 `true`，請在重試任何部署之前，先執行 `omnitron --json infra ingress recover` 明確協調日誌狀態。
- 發生世代衝突時，請重新讀取狀態、使用新的 `expectedGeneration` 重新執行 `infra ingress validate`，並且僅套用屬於你的 `(project, stack, app)` 擁有者資訊清單（manifest）。請參閱[主機擁有的公開 Ingress](./omnitron/infrastructure.md#host-owned-public-ingress)。

### 中斷後後端升級或本地閘道器重新載入遭到阻擋 {#backend-upgrade-recovery}

- 如果候選後端在發布憑證後失敗，或在 `unconfirmed` 暫停狀態下退出，請使用 `omnitron backend installation --recovery` 與 `omnitron backend recover <checkpoint> --certified-candidate --check`（或 `omnitron backend recover --current-state --check`）檢視復原計畫，然後僅套用相符的審查摘要（`--review <digest>`）。請參閱[後端交接](./omnitron/backend-handoff.md)。
- 如果本地 Docker 重新啟動在未變更的 checkout 上破壞了閘道器上游連線設定，請使用 `omnitron stack revalidate <project> <stack> --checkout-restart` 預覽復原計畫，並套用相符的審查摘要（`--review <sha256>`）。若同時需要在兩個不同的完整 Git SHA 之間套用 `lua/*.lua` 變更，請使用 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` 預覽，並以 `--review <sha256>` 套用。

### 開發啟動時 Redis 出現「ECONNREFUSED」 {#redis-econnrefused-on-dev-boot}

基礎設施容器尚未啟動。你可以執行以下任一指令：

- `omnitron up`（會自動佈建基礎設施）。
- `omnitron infra up`（僅啟動基礎設施）。
- 使用 `omnitron infra status`（別名 `ps`）檢查狀態。

### 資料庫遷移遭鎖定 {#database-migration-locked}

執行器（runner）無法取得遷移鎖定。請檢查目前已在進行中的部署，並檢視同一個資料庫的遷移狀態。在 PostgreSQL 中，`pg_locks` 可識別諮詢鎖定（advisory lock）的持有者，而 `pg_stat_activity` 則可識別其工作階段。工作階段層級的諮詢鎖定會在持有連線結束時自動釋放。`pg_advisory_unlock_all()` 僅對呼叫它的工作階段生效。

請等待進行中的遷移完成，或使用所屬部署的復原程序。待鎖定持有者完成後，請在重試前先驗證遷移紀錄與校驗和（checksum）。[Omnitron 遷移](./omnitron/migrations.md) · [PostgreSQL advisory locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### 「Health probe times out」 {#health-probe-times-out}

健康檢查端點的回應時間超過 `health.timeout`（預設為 5 秒）。

原因：
- 探針直接執行了真實的資料庫查詢 — 應該使用快取的健康摘要。
- 某個健康指標卡住 — 請執行 `omnitron health-check <app>` 查看每個探針的詳細報告並找出緩慢的指標。

解決方式：預先快取健康檢查結果；為個別指標設定逾時時間。

### 剛登入就出現「JWT expired」 {#jwt-expired-but-i-just-signed-in}

請將驗證端（verifier）的時間與簽發服務比對，並將權杖的到期時間與生效起始時間宣告（claims）與設定的時鐘偏移容許值進行比較。請將權杖保留在應用程式受信任的工具中。請先修正時鐘飄移，再檢視存取權杖的有效期限與更新（refresh）處理邏輯。[Token 簽發與輪替](./auth/token-issuance.md)

### CLI 指令沒有任何回傳輸出 {#cli-command-returns-nothing}

加上 `--json` 以查看原始輸出。當沒有內容可顯示時，大多數指令會抑制輸出。

```bash
omnitron --json status
```

### Pull Request 在無關的測試上造成 CI 失敗 {#pull-request-fails-ci-on-unrelated-test}

請檢查測試之間是否共用了狀態。常見元兇包括：
- 未還原 `vi.useFakeTimers()` — 影響到下一個測試。
- 單例 mock 狀態 — 需在 `beforeEach` 中呼叫 `vi.clearAllMocks()`。
- 未回滾（non-rollback）的測試遺留了資料庫資料列。
- 將檔案寫入到 `tmp/` 以外的檔案系統路徑。

請單獨執行失敗的測試：`vitest run path/to/file.test.ts -t 'test name'`。

## 接下來該看哪裡 {#where-to-look-next}

如果上述問題無法解決你的狀況：

| 症狀 | 頁面 |
| ------- | ---- |
| 模組特定問題 | 該模組的頁面 →「反模式（Anti-patterns）」章節 |
| RPC / 通訊協定問題 | [Netron 傳輸層](./frontend/netron/transports.md) + [錯誤處理](./frontend/netron/errors.md) |
| 驗證授權問題 | [驗證與 RBAC](./omnitron/auth-rbac.md) |
| Daemon 無法啟動 | [Daemon](./omnitron/daemon.md) |
| 測試問題 | [測試](./testing/index.md) |
| 效能緩慢 / 高 CPU 使用率 | [可觀測性](./omnitron/observability.md) |
| 基礎設施（Postgres/Redis） | [基礎設施](./omnitron/infrastructure.md) |
| 元件渲染異常 | [Prism 元件](./frontend/prism/components.md) |
| 想要貢獻修復 | [貢獻指南](./community/contributing.md) |

## 延伸閱讀 {#see-also}

- [方案比較](./comparison.md) — 了解「為何選擇這套技術堆疊」的背景脈絡
- [最佳實踐](./omnitron/best-practices.md) — 能預防上述多數問題的設計模式
- [系統架構](./foundations/architecture.md) — 各層級如何組合運作
