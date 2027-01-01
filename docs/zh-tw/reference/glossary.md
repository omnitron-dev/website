---
sidebar_position: 2
id: "zh-tw/reference/glossary"
slug: "/zh-tw/docs/reference/glossary"
title: "詞彙表"
description: "涵蓋整個技術堆疊的所有術語，並附有交叉參照。"
locale: "zh-tw"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# 詞彙表 {#glossary}

整個技術堆疊所使用的術語。皆附有交叉參照；可點擊進入
更深入的說明頁面。

## A {#a}

**Application** — 由 `Application.create(module, options)` 建立的
根 Titan 物件。擁有 DI 容器、Netron 傳輸與生命週期勾點。
→ [Application](../titan/application)

**`@Auth(opts)`** — 來自 `@omnitron-dev/titan/decorators` 的方法裝飾器，
依角色／權限／原則限制 Netron RPC 呼叫。
`@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供
`@RequireAuth`／`@RequireRole` 裝飾器。）
→ [Netron 驗證](../titan/netron/authentication.md)

**`AuthenticationClient`** — 瀏覽器端驗證狀態管理器
（來自 `@omnitron-dev/netron-browser`）：儲存權杖、
自動重新整理，並在分頁間同步。
→ [netron-browser 驗證](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` 內建的工作者集區自動擴縮器。
依據 CPU／佇列深度／記憶體調整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 重試嘗試之間的指數退避延遲。
`computeBackoff()` 是共用的基礎函式。

**`BackendPool`** — 多後端 RPC 用戶端；依服務名稱模式
將呼叫路由至不同的 Netron 伺服器。
→ [多後端](../frontend/netron/multi-backend.md)

**Block** — 高階 Prism 複合元件 — `<AuthBlock>`、
`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 區塊](../frontend/prism/blocks.md)

**Bootstrap** — 各應用程式的進入點，會匯出
`defineSystem({...})`。協調器會匯入該檔案以取得
應用程式的程序拓撲。
→ [組態設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` 使用的 `[service, method, args]`。
會對參數進行深度相等（deep-equal）比較。

**`@Cacheable`** — 在 `titan-cache` 中記憶化方法的回傳值。

**`cuid`** — 抗碰撞、URL 安全的 ID 產生器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — 連續失敗 N 次後觸發斷路；
在冷卻期間快速失敗（fail-fast）。半開狀態時會送出一個探針請求。
→ [瀏覽器用戶端／流暢 HTTP 介面](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 各應用程式的啟動模式，由單一分支程序
端到端執行完整的引導。可與**模組工作者模式（module-worker mode）**比較。

**Cluster** — 具備領導者選舉與狀態複寫的
一組 Omnitron 常駐程式。不同於 **fleet**（無選舉機制）。
→ [Cluster 與 Fleet](../omnitron/cluster.md)

**`cnf.fp`** — 透過 HMAC 將短期存取引杖繫結至
長期重新整理權杖 ID 的 JWT 宣告。當重新整理鏈輪替時，
會立即使存取引杖失效。

**Codegen** — 伺服器與用戶端之間的程式碼產生轉換步驟（例如
OpenAPI → TS、protobuf → TS）。本技術堆疊採用**零**程式碼產生。

**Container** — DI 登錄庫；負責解析並快取提供者。
建構於 Nexus 基礎原語之上。

**Container identity check** — 啟動時期防護檢查，確保
應用程式模組所匯入的 `Container` 類別與常駐程式所使用的是
實體上完全相同的類別。版本不同時會拋出明確錯誤，而非產生難以追查的異常失敗。

**Contextual injection** — 相同的 DI 權杖，依請求內容
選取不同的提供者（多租戶、多環境）。

**Contract** — TypeScript 服務介面。伺服器與用戶端之間的
契約。

## D {#d}

**Daemon** — 長期執行的 Omnitron 監管程序。
永遠保持執行；其餘元件（CLI、Web 應用程式）皆為暫時性。
→ [常駐程式](../omnitron/daemon.md)

**Decorator** — TypeScript 中繼資料語法。`@Service`、
`@Public`、`@Inject` 等。驅動 DI 與 Netron 語法結構。
→ [裝飾器目錄](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — 在 `omnitron.config.ts` 中
用來宣告生態系統（應用程式、堆疊、基礎設施、監管設定）的函式。

**`defineSystem(definition)`** — 在各應用程式 `bootstrap.ts` 中
用來宣告程序拓撲（`IProcessEntry[]`）的函式。

**DI** — 相依性注入（Dependency injection）。容器會解析
透過建構子或 `@Inject(token)` 宣告的相依項目。

**Discovery** — 服務探索基礎原語（`titan-discovery`）。
以 Redis 為後端、支援心跳偵測的登錄庫，並能感知多 Pod 部署。

**DLQ** — 死信佇列（Dead-letter queue）。失敗的通知會落入此處
以便人工檢視。

**DTO** — 資料傳輸物件（Data Transfer Object）。由 RPC 方法回傳的
具型別資料結構。

## E {#e}

**Ecosystem** — 頂層專案組態（`omnitron.config.ts`）。
列出應用程式、堆疊、監管與基礎設施設定。

**Edge** — 專為貼近使用者的短期請求所設計的執行時期
（Cloudflare Workers、Deno Deploy）。Omnitron 常駐程式不支援
（僅支援 Node）。

**Event-bus** — 跨服務事件分發機制。`titan-events`
內建程序內事件匯流排；`titan-notifications` 則提供跨程序的
持久化遞送。

## F {#f}

**Fan-out architecture** — 正式環境架構形態：一個身分驗證應用程式
加上 N 個專業領域應用程式，共同共用 JWT 與 Redis 工作階段登錄庫。

**`<Field>`** — Prism 繫結 RHF 的表單欄位命名空間（`Field.Text`、
`Field.Select`、…），可搭配 `zodResolver` 及選用的 `<SchemaProvider>`
在地化驗證建構器使用。

**Fleet** — 以別名定址的遠端常駐程式清冊。
與 **cluster**（額外包含領導者選舉）不同。

**`forFeature(...)`** — 在 `forRoot` 之後新增各功能專屬組態
（資料倉儲、指標、具名用戶端）的模組工廠函式。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
頂層模組工廠函式。分別對應同步與非同步組態設定。

**`forWorker(...)`** — `titan-notifications` 專用於
工作者 Pod（相對於生產者 Pod）的工廠函式。

## G {#g}

**Gateway** — 隨附於 Omnitron 的 OpenResty/Lua 反向代理伺服器。
依堆疊佈建；支援 Lua 維護模式。

**Glossary** — 本頁面。

## H {#h}

**Health probe** — 回傳服務狀態的存活／就緒檢查。
由 `titan-health` 指標提供支援。

**Hook** — 宣告於 `IAppDefinition` / `IProcessEntry` 上的
生命週期回呼（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem** — Omnitron 的宣告式佈建器，
用於 Postgres / Redis / S3 / 自訂容器。
→ [基礎設施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 裝飾器，標記參數或屬性
以透過權杖進行相依解析。

**`@Injectable()`** — 類別裝飾器，標記類別可由
DI 容器具現化。

**`IProcessEntry`** — `defineSystem` 中的單一程序規格。
會對應成為恰好一個分支程序（若 `instances > 1` 則為 N 個）。

## J {#j}

**JWKS** — JSON Web Key Set。用於驗證 RS256 JWT 的
公開金鑰組；可透過 URL 進行輪替。

**JWT** — JSON Web Token。預設的驗證憑證格式。

## K {#k}

**Kb** — 驅動 `omnitron kb mcp` 的知識庫框架。
→ [kb](../utilities/kb.md)

**Kysera** — 隨附於 `titan-database` 的 Kysely 及其外掛程式集合 —
支援 RLS、軟刪除、時間戳記與稽核記錄。

## L {#l}

**L1 / L2 cache** — 雙層快取架構：L1 為程序內快取（LRU/LFU），
L2 為 Redis 快取（持久化）。

**Leader election** — 叢集模式中基於 PostgreSQL 租約的協調機制
（`discovery: 'postgres'`、`leaseTtlMs` 預設 15 秒、`heartbeatInterval`
預設 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用於提供者；`onStart`/`onStop` 用於 `@Module` 類別與 `Application` 勾點）。

**Logger** — 基於 pino 的結構化日誌記錄器；為內建模組。

**Lua maintenance flag** — Redis 中的閘道層級切換旗標；
切換後無需重新啟動即可回傳 503 與維護頁面。

**Lumen** — 文件編譯器與發佈系統（`@omnitron-dev/lumen`、
`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概觀](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol。供 AI 代理程式探索並呼叫工具的
標準協定。Omnitron 的 MCP 伺服器共公開 62 個具型別工具
（51 個常駐程式工具 + 11 個 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二進位序列化格式。Netron 預設的
傳輸格式；可保留 Date / Map / Set / BigInt / Error 型別。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 可插拔的單次呼叫勾點。包含三個階段：
請求前／回應後／錯誤。
→ [中介軟體](../frontend/netron/middleware.md)

**Module** — 組合的基本單位。帶有 `@Module({...})` 的類別。
宣告 providers + imports + exports。

**Module-worker mode** — 各應用程式的啟動模式，其中每個
`IProcessEntry` 皆為獨立的分支程序，僅匯入該程序的模組檔案。
可與**經典模式（classic mode）**比較。

## N {#n}

**Nexus** — Titan 使用的自訂 DI 容器。基於類別權杖，
並支援情境式注入。

**Netron** — Titan 的 RPC 平面。同一個 `@Service` 可跨四種
傳輸協定提供服務。→ [Netron](../titan/netron)

**Node** — 視上下文而定，可指 Node.js 程序或機群節點（機器）。

**`NodeInfo`** — 服務探索的各節點中繼資料：ID、位址、
服務清單、時間戳記。

## O {#o}

**`OmnitronDaemon`** — 常駐程式的主要 RPC 服務。
包含 32 個方法：start/stop/restart/scale/inspect/watch 等。
→ [服務參考](../omnitron/services-reference.md)

**Operator** — 透過 CLI / 主控台 / MCP 操作平台的使用者／代理程式。
同時也是中間層級的 RBAC 角色
（`viewer < operator < admin`）。

**Orchestrator** — 常駐程式內部的子系統，負責處理
各應用程式的啟動（引導載入器、ts-compiler、檔案監看器、
相依性解析器等）。
→ [協調器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices 負載平衡演算法。隨機挑選 2 個
工作者，並派送給負載較低者。可達成接近最佳化的負載平衡。

**PaaS** — 平台即服務（Platform-as-a-Service）。Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 套用於方法上的
生命週期裝飾器。

**`@Process()`** — 將類別標記為 `titan-pm` 工作者
程序。

**`@Public()`** — 在 Netron（core）上公開方法；
在 titan-auth 中作為驗證略過標記；在 titan-pm 中作為工作者 IPC 標記。
三個裝飾器效果各異 — 依匯入來源區分。

**Pillar** — 技術堆疊的頂層支柱：Titan、Netron、
Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 元件的根提供者；
負責設定 MUI 主題、snackbar 等。

## Q {#q}

**Query cache** — netron-react 建構於 QueryCache 之上的
React 感知快取。為 `useQuery` / `useMutation` 提供動力。

## R {#r}

**RBAC** — 角色型存取控制（Role-Based Access Control）。三種內建角色：
viewer、operator、admin。

**Reconciler** — 基礎設施子系統的調節迴圈：比對宣告的
服務與實際容器狀態；執行建立／重建／重新啟動／移除作業。

**RLS** — 資料列層級安全性（Row-Level Security）。Postgres 的內建功能；
`titan-database` 的 Kysera 外掛會在 SQL 層級強制執行租戶隔離。

**Route** — 在 RPC 中：無此概念（服務擁有的是方法，而非 URL）。
在 Web 應用程式中：react-router-dom 路徑。

## S {#s}

**Sandbox** — 依內容隔離的 DI 作用域。用於處理
多租戶請求。

**Schema-aware form** — Prism 的 `<SchemaProvider>` + `<Field>`
模式。由結構描述驅動輸入類型、必填狀態與限制條件。

**Service** — 帶有 `@Service('name@version')` 的類別。透過 Netron
公開 `@Public()` 方法。

**Service descriptor** — 服務的執行時期中繼資料：
名稱、版本、方法、結構描述。由 `getServiceDescriptor` 回傳。

**Session** — 使用者驗證工作階段。ID 儲存於 Redis 的
`omni:session:{sid}` 鍵下；刪除即可立即撤銷。

**Stack** — 專案中的具名環境（dev / staging /
prod）。每個堆疊皆可擁有各自獨立的基礎設施覆寫設定。

**Stale-while-revalidate** — 快取策略：先回傳過期資料並在背景
重新驗證更新。目前 `titan-cache` 已宣告此名稱的選項，但現行
實作尚未使用。

## T {#t}

**TTL** — 存留時間（Time-to-live）。用於快取項目、工作階段
記錄、服務探索心跳。

**`titan-X`** — 可獨立安裝的官方工作區套件（例如
`titan-auth`、`titan-cache`）。

**Topology** — 各程序對 `expose` / `access` 的宣告，
用以控制跨程序服務網格。

**Transport** — 傳輸協定格式。Netron 支援四種：HTTP、WS、TCP、
Unix。

**Tutorial** — 6 步驟實作教學指南。
→ [教學指南](../tutorial)

## U {#u}

**Unix socket** — 本機行程間通訊機制。Omnitron 常駐程式的
預設管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar** — 在 Web 應用程式中針對每個節點顯示的 90 天
綠／黃／紅執行時間長條圖。

## V {#v}

**`@Validate({ input: schema })`** — 在方法主體執行前先執行
zod 結構描述驗證的裝飾器。無效輸入會拋出 `Errors.validation`。

**Viewer** — 最低權限的 RBAC 角色。唯讀權限：list / inspect /
status / metrics / health / logs。

## W {#w}

**WAL** — 預寫式日誌（Write-Ahead Log）。由 `titan-telemetry-relay` 用於持久性緩衝。

**Worker pool（工作行程集區）** — 具備 P2C 負載平衡的多執行個體行程群組；由 `titan-pm` 管理。

## Z {#z}

**Zod** — 結構描述（Schema）函式庫。全面用於驗證、組態與合約型別。從 `@omnitron-dev/titan/validation` 重新匯出。

**Zero codegen（零程式碼產生）** — 本技術堆疊的指標性特性：伺服器與用戶端之間沒有產生的程式碼；TypeScript 編譯器是唯一的真實來源。

## 另請參閱 {#see-also}

- [套件參考](./packages.md) — 每個 npm 套件的說明
- [架構](../foundations/architecture.md) — 各元件的定位與搭配方式
- [比較](../comparison.md) — 在替代方案脈絡下的相關術語
