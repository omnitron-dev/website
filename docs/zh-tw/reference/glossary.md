---
sidebar_position: 2
id: "zh-tw/reference/glossary"
slug: "/zh-tw/docs/reference/glossary"
title: "術語表"
description: "整個技術堆疊使用的所有術語，附帶交叉參照。"
locale: "zh-tw"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# 術語表 {#glossary}

整個技術堆疊中使用的術語。附帶交叉參照；點擊即可前往更深入的頁面。

## A {#a}

**Application** — 由 `Application.create(module, options)` 建立的根 Titan 物件。
擁有 DI 容器、Netron 傳輸層與生命週期掛勾。
→ [Application](../titan/application)

**`@Auth(opts)`** — 來自 `@omnitron-dev/titan/decorators` 的方法裝飾器，
依角色／權限／原則為 Netron RPC 呼叫把關。
`@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供
`@RequireAuth` / `@RequireRole` 裝飾器。）
→ [Netron 驗證](../titan/netron/authentication.md)

**`AuthenticationClient`** — 瀏覽器端驗證狀態管理器
（來自 `@omnitron-dev/netron-browser`）：儲存權杖、
自動重新整理、跨分頁同步。
→ [netron-browser 驗證](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` 內建的 Worker 集區自動擴縮器。
根據 CPU／佇列深度／記憶體調整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 重試嘗試之間的指數退避延遲。
`computeBackoff()` 是共用的基本函式。

**`BackendPool`** — `MultiBackendClient`（`createMultiBackendClient`）所使用的底層連線集區管理器，
負責延遲初始化後端、管理健康／排空狀態與生命週期（`MultiBackendClient`
會透過 `ServiceRouter` 依服務名稱模式將呼叫路由至 Netron 伺服器）。
→ [多後端](../frontend/netron/multi-backend.md)

**Block** — 高階 Prism 複合元件 — `AuthBlock`（`AuthBlock.Login`、
`AuthBlock.Register` 等）、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 區塊](../frontend/prism/blocks.md)

**Bootstrap** — 匯出 `defineSystem({...})` 的個別應用程式進入點。
協調器會匯入它以了解應用程式的行程拓撲。
→ [組態設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` 的 `[service, method, args]`。
引數會進行深度相等比較。

**`@Cacheable`** — 在 `titan-cache` 中記憶（memoise）方法的回傳值。

**`cuid`** — 具抗碰撞能力且網址安全的 ID 產生器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — 在連續失敗 N 次後跳脫；
在冷卻期間快速失敗。之後會先以一次探測進入半開狀態。
→ [瀏覽器用戶端／流暢 HTTP 介面](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 舊版的個別應用程式啟動模式（`mode: 'classic'`、`entry.script`），
會在沒有 `bootstrap` / `defineSystem()` 的情況下 fork 單一獨立指令碼。
相較於 **bootstrap mode**（`mode: 'bootstrap'`、`entry.bootstrap`），後者會載入
`defineSystem()` 並監督個別行程與集區化的 Worker。

**Cluster** — 具備領導者選舉與狀態複製的一組 Omnitron 守護程序。
與 **fleet**（無選舉機制）不同。
→ [叢集 + 機群](../omnitron/cluster.md)

**`cnf.fp`** — 透過 HMAC 將短期存取權杖繫結至長期重新整理權杖 ID 的 JWT 宣告。
當重新整理鏈輪替時，會立即使該存取權杖失效。

**Codegen** — 伺服器與用戶端之間的程式碼產生轉換步驟（例如
OpenAPI → TS、protobuf → TS）。此技術堆疊採用**零**程式碼產生。

**Container** — DI 登錄庫；負責解析並快取提供者。
建構於 Nexus 基本元件之上。

**Container identity check** — 啟動時期防護機制，確保應用程式模組匯入的
`Container` 類別在實體上與守護程序的是同一個類別。不同版本會觸發明確錯誤，
而非難以排查的神秘失敗。

**Contextual injection** — 相同的 DI 權杖，依據每個請求內容（多租戶、多環境）
選取不同的提供者。

**Contract** — TypeScript 服務介面。伺服器與用戶端之間的契約。

## D {#d}

**Daemon** — 長時間執行的 Omnitron 監督程序。
永遠保持啟動；其餘一切（CLI、Web 應用程式）皆為暫時性的。
→ [守護程序](../omnitron/daemon.md)

**Decorator** — TypeScript 中繼資料語法。`@Service`、
`@Public`、`@Inject` 等。驅動 DI + Netron 語法結構。
→ [裝飾器目錄](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` 中用於宣告生態系統
（應用程式、堆疊、基礎設施、監督設定）的函式。

**`defineSystem(definition)`** — 個別應用程式 `bootstrap.ts` 中用於宣告行程拓撲
（`IProcessEntry[]`）的函式。

**DI** — 相依性注入。容器會解析透過建構函式或
`@Inject(token)` 宣告的相依性。

**Discovery** — 服務探索基本元件（`titan-discovery`）。
以 Redis 為基礎、具備心跳機制的登錄庫；支援多 Pod 感知。

**DLQ** — 死信佇列。失敗的通知會落入此處以供人工檢查。

**DTO** — 資料傳輸物件。由 RPC 方法回傳的具型別結構。

## E {#e}

**Ecosystem** — 頂層專案組態（`omnitron.config.ts`）。
列出應用程式、堆疊、監督設定與基礎設施。

**Edge** — 專為靠近使用者的短生命週期請求所設計的執行時期
（Cloudflare Workers、Deno Deploy）。Omnitron 守護程序不支援
（僅限 Node）。

**Event-bus** — 跨服務事件發佈。`titan-events` 提供行程內匯流排；
`titan-notifications` 則新增跨行程的持久傳遞能力。

## F {#f}

**Fan-out architecture** — 正式環境架構形態：一個身分驗證應用程式
+ N 個專業應用程式，共同分享 JWT + Redis 工作階段登錄庫。

**`<Field>`** — Prism 繫結 RHF 的表單欄位命名空間（`Field.Text`、
`Field.Select` 等），搭配 `zodResolver` 與選用的 `<SchemaProvider>`
在地化驗證建構器使用。

**Fleet** — 依別名定址的遠端守護程序清冊。
有別於 **cluster**（會加上領導者選舉機制）。

**`forFeature(...)`** — 模組工廠函式，用於在 `forRoot` 之後新增額外的個別功能組態
（儲存庫、指標、具名用戶端）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
頂層模組工廠函式。分別對應同步與非同步組態設定。

**`forWorker(...)`** — `titan-notifications` 專用的工廠函式，
用於 Worker Pod（相對於 Producer Pod）。

## G {#g}

**Gateway** — 隨 Omnitron 搭售的 OpenResty/Lua 反向代理伺服器。
依每個堆疊佈建；支援 Lua 維護模式。

**Glossary** — 本頁面。

## H {#h}

**Health probe** — 回傳服務狀態的存活／就緒檢查。
由 `titan-health` 指標提供支援。

**Hook** — 宣告於 `IAppDefinition` / `IProcessEntry` 上的生命週期回呼
（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem** — Omnitron 的宣告式佈建器，
用於佈建 Postgres / Redis / S3 / 自訂容器。
→ [基礎設施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 裝飾器，標記參數或屬性以進行基於權杖的解析。

**`@Injectable()`** — 類別裝飾器，標記某個類別可由 DI 具現化。

**`IProcessEntry`** — `defineSystem` 中的個別行程規格。
會對應成為恰好一個 fork 行程（若 `instances > 1` 則為 N 個）。

## J {#j}

**JWKS** — JSON Web Key Set。用於驗證 RS256 JWT 的公開金鑰；
可透過 URL 輪替。

**JWT** — JSON Web Token。預設的驗證憑證。

## K {#k}

**Kb** — 驅動 `omnitron kb mcp` 的知識庫框架。
→ [kb](../utilities/kb.md)

**Kysera** — 隨 `titan-database` 提供的 Kysely + 外掛程式 —
包含 RLS、軟刪除、時間戳記與稽核功能。

## L {#l}

**L1 / L2 cache** — 兩層式快取：L1 為行程內快取（LRU/LFU），
L2 為 Redis 快取（具持久性）。

**Leader election** — 叢集模式下基於 PostgreSQL 租約的協調機制
（`discovery: 'postgres'`、`leaseTtlMs` 預設為 15 秒、`heartbeatInterval`
預設為 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`（提供者上為 `onInit`/`onDestroy`；`@Module` 類別與 `Application` 掛勾上為 `onStart`/`onStop`）。

**Logger** — 基於 pino 的結構化記錄器；為內建模組。

**Lua maintenance flag** — Redis 中的閘道層級切換旗標；
切換後無須重新啟動即可回傳 503 與維護頁面。

**Lumen** — 文件編譯與發佈系統（`@omnitron-dev/lumen`、
`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概觀](../lumen/overview.md)

## M {#m}

**MCP** — 模型上下文協定（Model Context Protocol）。供 AI 代理程式探索並呼叫工具的標準。
Omnitron 的 MCP 伺服器公開了 62 個具型別工具（51 個守護程序工具 + 11 個 KB 工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二進位序列化格式。Netron 的預設線路傳輸格式；
可保留 Date / Map / Set / BigInt / Error。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 可插拔的每次呼叫掛勾。包含三個階段：
pre-request / post-response / error。
→ [仲介軟體](../frontend/netron/middleware.md)

**Module** — 組合的基本單位。帶有 `@Module({...})` 的類別。
負責宣告提供者 + 匯入 + 匯出。

**Module-worker mode** — 個別應用程式啟動模式，其中每個 `IProcessEntry`
都是獨立的 fork 行程，且僅匯入該行程的模組檔案。可與 **classic mode** 比較。

## N {#n}

**Nexus** — Titan 使用的自訂 DI 容器。以類別權杖為基礎；
支援情境式注入。

**Netron** — Titan 的 RPC 平面。讓同一個 `@Service` 跨四種傳輸層運作。
→ [Netron](../titan/netron)

**Node** — 指 Node.js 行程或機群節點（主機）。
依上下文語境區分。

**`NodeInfo`** — 服務探索的個別節點中繼資料：ID、位址、服務、時間戳記。

## O {#o}

**`OmnitronDaemon`** — 守護程序的主要 RPC 服務。
包含 32 個方法：start/stop/restart/scale/inspect/watch 等。
→ [服務參考](../omnitron/services-reference.md)

**Operator** — 透過 CLI / 主控台 / MCP 操作平台的人類或代理程式。
同時也是中間層級的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator** — 守護程序內負責處理個別應用程式啟動的子系統
（bootstrap 載入器、ts 編譯器、檔案監看器、相依性解析器等）。
→ [協調器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二選一最佳化（Power-of-two-choices）負載平衡。隨機挑選 2 個 Worker，
並分派給負載較低者。可達成接近最佳化的負載平衡。

**PaaS** — 平台即服務（Platform-as-a-Service）。例如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 作用於方法上的生命週期裝飾器。

**`@Process()`** — 將類別標記為 `titan-pm` Worker 行程。

**`@Public()`** — 在 Netron（core）中公開方法；在 titan-auth 中作為驗證略過標記；
在 titan-pm 中作為 Worker IPC 標記。
三個裝飾器各自有不同的效果 — 透過匯入來源來區分。

**Pillar** — 技術堆疊的頂層架構支柱：Titan、Netron、
Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 元件的根提供者；負責設定 MUI 主題、
Snackbar 等。

## Q {#q}

**Query cache** — netron-react 建構於 QueryCache 之上的 React 感知快取。
驅動 `useQuery` / `useMutation`。

## R {#r}

**RBAC** — 角色型存取控制（Role-Based Access Control）。三種內建角色：
viewer、operator、admin。

**Reconciler** — 基礎設施子系統的協調迴圈：比對宣告的服務與實際容器；
執行建立 / 重新建立 / 重新啟動 / 移除。

**RLS** — 資料列層級安全性（Row-Level Security）。Postgres 功能；
`titan-database` 的 Kysera 外掛程式會在 SQL 層強制執行租戶隔離。

**Route** — 在 RPC 中：無此概念（服務擁有方法，而非 URL）。
在 Web 應用程式中：react-router-dom 路徑。

## S {#s}

**Sandbox** — 個別情境的隔離 DI 作用域。用於多租戶請求處理。

**Schema-aware form** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。
結構描述會驅動輸入類型、必填狀態與限制條件。

**Service** — 帶有 `@Service('name@version')` 的類別。透過 Netron 公開
`@Public()` 方法。

**Service descriptor** — 關於服務的執行時期中繼資料：名稱、版本、方法、
結構描述。由 `getServiceDescriptor` 回傳。

**Session** — 使用者驗證工作階段。在使用 `@omnitron-dev/titan-auth/preset/shared-session`
的 Titan 應用程式中，工作階段 ID 儲存在 Redis 的 `omni:session:{sid}` 下，
可透過刪除立即撤銷；Omnitron 主控台／守護程序的人員工作階段則儲存在
PostgreSQL（`omnitron_sessions`）中。

**Stack** — 專案中的具名環境（dev / staging / prod）。
每個環境皆可擁有各自的基礎設施覆寫設定。

**Stale-while-revalidate** — 快取策略：先提供過期資料並在背景重新整理。
此名稱的 `titan-cache` 選項雖已宣告，但目前實作尚未使用。

## T {#t}

**TTL** — 存留時間（Time-to-live）。用於快取項目、工作階段記錄與探索心跳。

**`titan-X`** — 可獨立安裝的官方工作區套件（例如 `titan-auth`、`titan-cache`）。

**Topology** — 控制跨行程服務網格的個別行程 `expose` / `access` 宣告。

**Transport** — 線路傳輸格式。Netron 支援四種：HTTP、WS、TCP、Unix。

**Tutorial** — 6 步驟的逐步教學。
→ [教學](../tutorial)

## U {#u}

**Unix socket** — 本地 IPC 機制。Omnitron 背景服務的預設管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（運行時間長條圖）** — 網頁應用程式中每個節點的 90 天綠／黃／紅視覺化長條圖。

## V {#v}

**`@Validate({ input: schema })`** — 方法裝飾器，用於附加由 `ValidationMiddleware`（會從 `@omnitron-dev/titan/validation` 拋出 `ValidationError`）取用的 Zod 驗證中繼資料。自動的 Netron 傳輸層驗證則使用類別層級的 `@Contract(...)`，並會拋出 `TitanError`（`ErrorCode.INVALID_ARGUMENT`）。

**Viewer** — 最低權限的 RBAC 角色。僅限唯讀權限：list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — Write-Ahead Log（預寫式日誌）。由 `titan-telemetry-relay` 用於持久化緩衝。

**Worker pool（Worker 集區）** — 採用 P2C 負載平衡的多執行個體程序群組；由 `titan-pm` 管理。

## Z {#z}

**Zod** — Schema 函式庫。全面用於驗證、組態設定與契約型別。由 `@omnitron-dev/titan/validation` 重新匯出。

**Zero codegen（零程式碼產生）** — 本技術堆疊的標誌性特性：伺服器與用戶端之間沒有自動產生的程式碼；TypeScript 編譯器是唯一的真實來源。

## 延伸閱讀 {#see-also}

- [套件參考](./packages.md) — 每個 npm 套件
- [架構](../foundations/architecture.md) — 各元件的定位與職責
- [比較](../comparison.md) — 與其他替代方案對照的相關術語
