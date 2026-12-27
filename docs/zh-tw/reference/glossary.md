---
sidebar_position: 2
id: "zh-tw/reference/glossary"
slug: "/zh-tw/docs/reference/glossary"
title: "詞彙表"
description: "技術堆疊中使用的所有術語，並附有交叉參照。"
locale: "zh-tw"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# 詞彙表 {#glossary}

整個技術堆疊中使用的術語，皆附有交叉參照；點擊連結即可深入閱讀對應頁面。

## A {#a}

**Application（應用程式）** — 由
`Application.create(module, options)` 建立的根 Titan 物件，
負責管理 DI 容器、Netron 傳輸層與生命週期勾點。
→ [應用程式（Application）](../titan/application)

**`@Auth(opts)`** — 來自 `titan-auth` 的方法裝飾器，
依角色限制 RPC 呼叫存取權限，例如 `@Auth({roles: ['admin']})`。
→ [Auth 裝飾器](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — 瀏覽器端驗證狀態管理員
（來自 `@omnitron-dev/netron-browser/auth`）：負責儲存權杖、
自動重新整理權杖，以及跨分頁同步狀態。
→ [netron-browser 驗證](../frontend/netron/auth.md)

**Autoscaler（自動擴縮器）** — `titan-pm` 內建的工作行程池擴縮器，
會根據 CPU、佇列深度與記憶體使用量調整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重試嘗試之間的指數延遲機制。
`computeBackoff()` 為共用的基礎原語。

**`BackendPool`** — 多後端 RPC 用戶端；依服務名稱模式
將呼叫路由至不同的 Netron 伺服器。
→ [多後端架構](../frontend/netron/multi-backend.md)

**Block（區塊）** — 高階 Prism 複合元件 — `<AuthBlock>`、
`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 區塊](../frontend/prism/blocks.md)

**Bootstrap（啟動引導）** — 每個應用程式的進入點，負責匯出
`defineSystem({...})`。編排器會匯入此檔案以取得應用程式的
行程拓撲。
→ [組態設定](../omnitron/configuration.md)

## C {#c}

**Cache key（快取鍵）** — `useQuery` 使用的 `[service, method, args]` 鍵值。
引數會進行深層相等（deep-equal）比較。

**`@Cacheable`** — 在 `titan-cache` 中對方法回傳值進行記憶化（memoise）快取的裝飾器。

**`cuid`** — 抗碰撞且 URL 安全的 ID 產生器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（斷路器）** — 連續失敗達 N 次後即觸發跳脫；
並在冷卻期間內快速失敗（fail-fast）。冷卻後會以單一探測請求進入半開狀態。
→ [瀏覽器用戶端 / 流暢 HTTP 介面](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（傳統模式）** — 單一應用程式的啟動模式，由單一分支行程
從頭到尾執行完整的啟動引導。可與**模組工作行程模式**對照比較。

**Cluster（叢集）** — 具備領導者選舉與狀態複寫機制的
Omnitron 常駐程式集合；不同於不具選舉機制的**機群**。
→ [叢集 + 機群](../omnitron/cluster.md)

**`cnf.fp`** — 一種 JWT 宣告，透過 HMAC 將短效存取權杖繫結至
長效重新整理權杖 ID；當重新整理鏈輪替時，存取權杖會立即失效。

**Codegen（程式碼產生）** — 伺服器與用戶端之間的程式碼轉譯步驟
（例如 OpenAPI → TS、protobuf → TS）。本技術堆疊採用**零**程式碼產生。

**Container（容器）** — DI 註冊表；負責解析與快取提供者，
建構於 Nexus 原語之上。

**Container identity check（容器識別檢查）** — 啟動時期的防護檢查，
確保應用程式模組所匯入的 `Container` 類別與常駐程式使用的是物理上
完全相同的類別。版本不一致時會直接拋出明確錯誤，而非發生難以追蹤的異常。

**Contextual injection（上下文注入）** — 使用相同的 DI 權杖，
依請求上下文（多租戶、多環境）選擇不同的提供者。

**Contract（契約）** — TypeScript 服務介面，作為伺服器與用戶端
之間的契約。

## D {#d}

**Daemon（常駐程式）** — 長時間執行的 Omnitron 監控行程，
始終保持運作；其餘元件（CLI、Web 應用程式）皆為暫時性執行。
→ [常駐程式](../omnitron/daemon.md)

**Decorator（裝飾器）** — TypeScript 中繼資料語法，如 `@Service`、
`@Public`、`@Inject` 等，用以驅動 DI 與 Netron 語法。
→ [裝飾器目錄](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — 位於 `omnitron.config.ts` 中的函式，
用於宣告整個生態系統（應用程式、堆疊環境、基礎設施、監控設定）。

**`defineSystem(definition)`** — 位於各應用程式 `bootstrap.ts` 中的函式，
用於宣告行程拓撲（`IProcessEntry[]`）。

**DI** — 相依性注入（Dependency Injection）。容器會解析透過建構子
或 `@Inject(token)` 宣告的相依項目。

**Discovery（服務探索）** — 服務探索原語（`titan-discovery`），
以 Redis 為後端並搭配心跳機制的註冊表，支援多 Pod 環境。

**DLQ** — 死信佇列（Dead-Letter Queue）。傳送失敗的通知會送至此處
以供人工檢視。

**DTO** — 資料傳輸物件（Data Transfer Object），由 RPC 方法回傳的
具型別資料結構。

## E {#e}

**Ecosystem（生態系統）** — 頂層專案組態（`omnitron.config.ts`），
列出應用程式、堆疊環境、監控設定與基礎設施。

**Edge（邊緣運算）** — 專為鄰近使用者的短生命週期請求所設計的執行時期
（如 Cloudflare Workers、Deno Deploy）。Omnitron 常駐程式不支援此環境
（僅限 Node）。

**Event-bus（事件匯流排）** — 跨服務事件分發機制。`titan-events`
提供行程內匯流排；`titan-notifications` 則進一步提供跨行程的
持久化傳遞。

## F {#f}

**Fan-out architecture（扇出架構）** — 正式環境的部署形態：由一個身分驗證應用程式
加上 N 個專職應用程式組成，共同共用 JWT 與 Redis 工作階段註冊表。

**`@Field`** — Prism 的結構感知表單欄位元件，會從 `<SchemaProvider>`
讀取 Zod 結構定義以決定型別、必填與驗證條件。

**Fleet（機群）** — 以別名定址的遠端常駐程式清單；
不同於額外具備領導者選舉機制的**叢集**。

**`forFeature(...)`** — 模組工廠函式，用於在 `forRoot` 之後
新增各功能專屬的組態設定（儲存庫、指標、具名用戶端）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
頂層模組工廠函式，分別對應同步與非同步組態設定。

**`forWorker(...)`** — `titan-notifications` 專用的工廠函式，
用於工作行程 Pod（相對於生產者 Pod）。

## G {#g}

**Gateway（閘道）** — 隨 Omnitron 內建提供的 OpenResty/Lua 反向代理伺服器，
依堆疊環境佈建，並支援 Lua 維護模式。

**Glossary（詞彙表）** — 即本頁面。

## H {#h}

**Health probe（健康探針）** — 回傳服務狀態的存活／就緒檢查，
由 `titan-health` 指標驅動。

**Hook（生命週期勾點）** — 宣告於 `IAppDefinition` / `IProcessEntry` 上的
生命週期回呼函式（如 `beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基礎設施子系統）** — Omnitron 針對
Postgres / Redis / S3 / 自訂容器的宣告式佈建工具。
→ [基礎設施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 裝飾器，用於標記參數或屬性
以進行基於權杖的解析。

**`@Injectable()`** — 類別裝飾器，用於標記類別
可由 DI 容器具現化。

**`IProcessEntry`** — `defineSystem` 中的單一行程規格；
會對應產生正好一個分支行程（若 `instances > 1` 則為 N 個）。

## J {#j}

**JWKS** — JSON Web Key Set，用於驗證 RS256 JWT 的公開金鑰集合，
透過 URL 進行金鑰輪替。

**JWT** — JSON Web Token，預設的身分驗證憑證格式。

## K {#k}

**Kb** — 驅動 `omnitron kb mcp` 的知識庫框架。
→ [kb](../utilities/kb.md)

**Kysera** — 隨 `titan-database` 提供的 Kysely 與其外掛程式套件組 —
包含 RLS、軟刪除、時間戳記與稽核記錄。

## L {#l}

**L1 / L2 cache（L1 / L2 快取）** — 雙層快取架構：L1 為行程內快取（LRU/LFU），
L2 為 Redis 持久化快取。

**Leader election（領導者選舉）** — 叢集模式採用的簡化版 Raft 變體演算法，
具備 5–15 秒選舉逾時與 2 秒心跳間隔。

**Lifecycle（生命週期）** — `onInit` → `onStart` → `onStop` → `onDestroy`，
依相依順序觸發執行。

**Logger（日誌記錄器）** — 基於 pino 的結構化日誌記錄器，為內建核心模組。

**Lua maintenance flag（Lua 維護旗標）** — 儲存在 Redis 中的閘道層級切換旗標；
切換後無需重新啟動即可回傳 503 狀態碼與維護頁面。

## M {#m}

**MCP** — Model Context Protocol，供 AI 代理探索與呼叫工具的標準協定。
Omnitron 的 MCP 伺服器公開了約 40 個工具。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二進位序列化格式，為 Netron 預設的網路傳輸格式，
可完整保留 Date / Map / Set / BigInt / Error。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中介軟體）** — 可插拔的單次呼叫勾點，包含三個階段：
請求前（pre-request）、回應後（post-response）與錯誤處理（error）。
→ [中介軟體](../frontend/netron/middleware.md)

**Module（模組）** — 組合的基本單位，為帶有 `@Module({...})` 的類別，
用於宣告提供者、匯入與匯出項目。

**Module-worker mode（模組工作行程模式）** — 單一應用程式的啟動模式，
每個 `IProcessEntry` 都會以獨立分支行程啟動，並僅匯入該行程自身的模組檔案。
可與**傳統模式**對照比較。

## N {#n}

**Nexus** — Titan 使用的自訂 DI 容器，基於類別權杖運作，
並支援上下文注入。

**Netron** — Titan 的 RPC 平面，讓同一個 `@Service` 可透過四種傳輸協定運作。
→ [Netron](../titan/netron)

**Node（節點）** — 可指 Node.js 行程，或指機群中的節點（機器），
需依上下文區分語意。

**`NodeInfo`** — 服務探索的單一節點中繼資料：ID、位址、服務清單與時間戳記。

## O {#o}

**`OmnitronDaemon`** — 常駐程式的主要 RPC 服務，提供 26 個方法：
start/stop/restart/scale/inspect 等。

**Operator（操作員）** — 透過 CLI / Console / MCP 操作平台的人員或代理；
同時也指中階 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（編排器）** — 常駐程式內部的子系統，負責處理各應用程式的啟動流程
（啟動引導載入器、ts-compiler、檔案監看器、相依性解析器……）。
→ [編排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices（二選一威力）負載平衡演算法：隨機挑選 2 個
工作行程並派發至負載較低者，可達到接近最佳的負載平衡效果。

**PaaS** — 平台即服務（Platform-as-a-Service），如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 套用於方法上的生命週期裝飾器。

**`@Process()`** — 將類別標記為 `titan-pm` 的工作行程。

**`@Public()`** — 在 Netron 核心中用於公開方法；在 `titan-auth` 中作為
驗證略過標記；在 `titan-pm` 中作為工作行程 IPC 標記。三者為不同裝飾器
且效果各異，需依匯入來源區分。

**Pillar（核心支柱）** — 技術堆疊的頂層架構層級：Titan、Netron、
Prism 與 Omnitron。

**`<PrismProvider>`** — Prism 元件的根提供者，
負責設定 MUI 主題、Snackbar 等全域環境。

## Q {#q}

**Query cache（查詢快取）** — `netron-react` 基於 QueryCache 建構的
React 感知快取，為 `useQuery` / `useMutation` 提供支援。

## R {#r}

**RBAC** — 角色存取控制（Role-Based Access Control），內建三種角色：
viewer、operator、admin。

**Reconciler（協調器）** — 基礎設施子系統的迴圈機制：比對宣告的服務與實際執行的容器狀態，
並執行建立 / 重建 / 重啟 / 移除操作。

**RLS** — 列層級安全性（Row-Level Security），為 Postgres 功能；`titan-database` 的
Kysera 外掛程式會在 SQL 層強制執行租戶隔離。

**Route（路由）** — 在 RPC 中不存在此概念（由服務擁有方法，而非 URL）；
在 Web 應用程式中則指 react-router-dom 的路徑。

## S {#s}

**Sandbox（沙箱）** — 各上下文隔離的 DI 作用域，用於處理多租戶請求。

**Schema-aware form（結構感知表單）** — Prism 的 `<SchemaProvider>` + `<Field>`
設計模式，由結構定義自動驅動輸入型別、必填狀態與驗證限制。

**Service（服務）** — 帶有 `@Service('name@version')` 裝飾器的類別，
透過 Netron 公開 `@Public()` 方法。

**Service descriptor（服務描述子）** — 服務的執行時期中繼資料：
名稱、版本、方法與結構定義，由 `getServiceDescriptor` 回傳。

**Session（工作階段）** — 使用者驗證工作階段。ID 儲存於 Redis 的
`omni:session:{sid}` 鍵下，刪除該鍵即可立即撤銷權限。

**Stack（堆疊環境）** — 專案中具名的環境（dev / staging / prod），
各自可擁有獨立的基礎設施覆寫設定。

**Stale-while-revalidate（過期同時重新驗證）** — 快取策略：先回傳過期資料，
同時在背景重新整理更新。`titan-cache` 目前已宣告此名稱的選項，但現行實作尚未採用。

## T {#t}

**TTL** — 存活時間（Time-to-live），用於快取項目、工作階段記錄與服務探索心跳。

**`titan-X`** — 可獨立安裝的官方工作區套件（例如 `titan-auth`、`titan-cache`）。

**Topology（拓撲）** — 各行程針對 `expose` / `access` 的宣告，
用於控制跨行程的服務網格。

**Transport（傳輸協定）** — 網路線傳輸格式。Netron 支援四種協定：HTTP、WS、TCP、Unix。

**Tutorial（教學指南）** — 包含 6 個步驟的實作導覽。
→ [教學指南](../tutorial)

## U {#u}

**Unix socket** — 本機 IPC 機制，也是 Omnitron 常駐程式預設的管理平面
（`~/.omnitron/daemon.sock`）。

**Uptime bar（可用時間長條圖）** — Web 應用程式中每個節點的 90 天綠／黃／紅
狀態視覺化長條圖。

## V {#v}

**`@Validate({ input: schema })`** — 在方法主體執行前先執行 Zod 結構驗證的裝飾器；
輸入無效時會拋出 `Errors.validation`。

**Viewer（檢視者）** — 權限最低的 RBAC 角色，僅具備唯讀權限：
list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — 預寫日誌（Write-Ahead Log），供 `titan-telemetry-relay` 用於持久化緩衝。

**Worker pool（工作行程池）** — 具備 P2C 負載平衡的多執行個體行程群組，
由 `titan-pm` 管理。

## Z {#z}

**Zod** — 結構驗證函式庫，廣泛用於驗證、組態與契約型別定義，
並從 `@omnitron-dev/titan/validation` 重新匯出。

**Zero codegen（零程式碼產生）** — 本技術堆疊的核心特色：伺服器與用戶端之間
無需產生任何中介程式碼，TypeScript 編譯器即為唯一的真實來源。

## 延伸閱讀 {#see-also}

- [套件參考](./packages.md) — 完整列出每個 npm 套件
- [架構概觀](../foundations/architecture.md) — 各元件的定位與整合方式
- [比較說明](../comparison.md) — 與其他替代方案比較下的術語脈絡
