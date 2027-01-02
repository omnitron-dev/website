---
sidebar_position: 2
id: "zh-tw/reference/glossary"
slug: "/zh-tw/docs/reference/glossary"
title: "詞彙表"
description: "涵蓋整個技術堆疊的所有術語，並附有交叉參照。"
locale: "zh-tw"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# 詞彙表 {#glossary}

整個技術堆疊中所使用的術語。提供交叉參照；點擊即可前往更深入的說明頁面。

## A {#a}

**Application** — 由 `Application.create(module, options)` 建立的根 Titan 物件。擁有 DI 容器、Netron 傳輸層以及生命週期鉤子。
→ [Application](../titan/application)

**`@Auth(opts)`** — 來自 `@omnitron-dev/titan/decorators` 的方法裝飾器，依據角色／權限／原則來管控 Netron RPC 呼叫。例如 `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供了 `@RequireAuth` / `@RequireRole` 裝飾器。）
→ [Netron 驗證](../titan/netron/authentication.md)

**`AuthenticationClient`** — 瀏覽器端驗證狀態管理員（來自 `@omnitron-dev/netron-browser`）：儲存權杖、自動重新整理，並跨分頁同步。
→ [netron-browser 驗證](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm` 內建的工作程序池自動擴展器。根據 CPU／佇列深度／記憶體來調整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — 重試嘗試之間的指數退避延遲。`computeBackoff()` 是共用的基本函式。

**`BackendPool`** — 由 `MultiBackendClient`（`createMultiBackendClient`）使用的底層連線池管理員，負責延遲初始化後端、健康狀態／耗盡狀態與生命週期（`MultiBackendClient` 會透過 `ServiceRouter` 依服務名稱模式將呼叫路由至各個 Netron 伺服器）。
→ [多後端架構](../frontend/netron/multi-backend.md)

**Block** — 高階 Prism 複合元件——`AuthBlock`（`AuthBlock.Login`、`AuthBlock.Register` 等）、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 區塊](../frontend/prism/blocks.md)

**Bootstrap** — 匯出 `defineSystem({...})` 的個別應用程式進入點。編排器會匯入它以了解應用程式的程序拓撲。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` 使用的 `[service, method, args]` 快取鍵。參數會進行深度相等比較。

**`@Cacheable`** — 在 `titan-cache` 中記憶化方法的回傳值。

**`cuid`** — 抗碰撞且 URL 安全的 ID 產生器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — 在連續失敗 N 次後跳脫；於冷卻期間快速失敗。之後透過單次探測進入半開啟狀態。
→ [瀏覽器用戶端 / 流暢 HTTP 介面](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — 舊版的個別應用程式啟動模式（`mode: 'classic'`、`entry.script`），會在沒有 `bootstrap` / `defineSystem()` 的情況下分岔單一獨立指令碼。請與 **bootstrap mode**（`mode: 'bootstrap'`、`entry.bootstrap`）比較，後者會載入 `defineSystem()` 並監管個別程序與池化工作程序。

**Cluster** — 一組具備領導者選舉與狀態複寫的 Omnitron 常駐程式。不同於 **fleet**（無選舉機制）。
→ [Cluster 與 Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT 宣告，透過 HMAC 將短效存取權杖繫結至長效重新整理權杖 ID。當重新整理權杖鏈輪替時，會立即使該存取權杖失效。

**Codegen** — 伺服器與用戶端之間的程式碼產生／轉換步驟（例如 OpenAPI → TS、protobuf → TS）。本技術堆疊採用**零** codegen。

**Container** — DI 註冊表；負責解析並快取提供者。建構於 Nexus 基本元件之上。

**Container identity check** — 啟動時期檢查機制，確保應用程式模組所匯入的 `Container` 類別在實體上與常駐程式使用的是同一個類別。版本不同時會引發明確的錯誤，而非難以追查的異常失敗。

**Contextual injection** — 相同的 DI 權杖，依據每個請求脈絡選擇不同的提供者（適用於多租戶、多環境）。

**Contract** — TypeScript 服務介面。伺服器與用戶端之間的契約。

## D {#d}

**Daemon** — 長時間執行的 Omnitron 監管程序。永遠保持運作；其餘一切（CLI、Web 應用程式）皆為暫時性的。
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript 中繼資料語法。`@Service`、`@Public`、`@Inject` 等。驅動 DI 與 Netron 語法結構。
→ [裝飾器目錄](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — 在 `omnitron.config.ts` 中宣告生態系統（應用程式、堆疊、基礎設施、監管設定）的函式。

**`defineSystem(definition)`** — 在個別應用程式 `bootstrap.ts` 中宣告程序拓撲（`IProcessEntry[]`）的函式。

**DI** — 相依性注入。容器會解析透過建構函式或 `@Inject(token)` 宣告的相依性。

**Discovery** — 服務探索基本元件（`titan-discovery`）。基於 Redis 的註冊表，支援心跳檢測與多 Pod 感知。

**DLQ** — 死信佇列。失敗的通知會落入此處以供人工檢視。

**DTO** — 資料傳輸物件。由 RPC 方法回傳的具型別資料結構。

## E {#e}

**Ecosystem** — 頂層專案設定（`omnitron.config.ts`）。列出應用程式、堆疊、監管與基礎設施。

**Edge** — 專為靠近使用者的短生命週期請求而設計的執行時期（Cloudflare Workers、Deno Deploy）。Omnitron 常駐程式不支援（僅限 Node）。

**Event-bus** — 跨服務事件分發機制。`titan-events` 提供程序內匯流排；`titan-notifications` 則新增跨程序持久性傳遞。

## F {#f}

**Fan-out architecture** — 正式環境架構模式：一個身分驗證應用程式加上 N 個共用 JWT 與 Redis 工作階段註冊表的專業應用程式。

**`<Field>`** — Prism 繫結至 RHF 的表單欄位命名空間（`Field.Text`、`Field.Select` 等），搭配 `zodResolver` 及選用的 `<SchemaProvider>` 在地化驗證建構器使用。

**Fleet** — 依別名定址的遠端常駐程式清單。與 **cluster**（增加了領導者選舉）有所區別。

**`forFeature(...)`** — 模組工廠函式，用於在 `forRoot` 之後新增額外的個別功能設定（如儲存庫、指標、具名用戶端）。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 頂層模組工廠函式。分別對應同步與非同步設定。

**`forWorker(...)`** — `titan-notifications` 專用的工廠函式，用於工作程序 Pod（相對於生產者 Pod）。

## G {#g}

**Gateway** — 隨 Omnitron 隨附的 OpenResty/Lua 反向代理伺服器。依堆疊佈建；支援 Lua 維護模式。

**Glossary** — 本頁面。

## H {#h}

**Health probe** — 回傳服務狀態的存活／就緒檢查。由 `titan-health` 指標提供支援。

**Hook** — 宣告於 `IAppDefinition` / `IProcessEntry` 上的生命週期回呼函式（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem** — Omnitron 用於 Postgres / Redis / S3 / 自訂容器的宣告式佈建器。
→ [基礎設施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 裝飾器，標記參數或屬性以進行基於權杖的解析。

**`@Injectable()`** — 類別裝飾器，標記類別為可由 DI 實例化。

**`IProcessEntry`** — `defineSystem` 中的個別程序規格。會成為恰好一個分岔程序（若 `instances > 1` 則為 N 個）。

## J {#j}

**JWKS** — JSON Web Key Set。用於驗證 RS256 JWT 的公開金鑰；透過 URL 進行輪替。

**JWT** — JSON Web Token。預設的驗證憑證。

## K {#k}

**Kb** — 驅動 `omnitron kb mcp` 的知識庫框架。
→ [kb](../utilities/kb.md)

**Kysera** — 隨附於 `titan-database` 的 Kysely 外掛組合——包含 RLS、軟刪除、時間戳記與稽核功能。

## L {#l}

**L1 / L2 cache** — 雙層快取：L1 為程序內快取（LRU/LFU），L2 為 Redis 持久性快取。

**Leader election** — 叢集模式下基於 PostgreSQL 租約的協調機制（`discovery: 'postgres'`，`leaseTtlMs` 預設為 15 秒，`heartbeatInterval` 預設為 2 秒）。

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用於提供者；`onStart`/`onStop` 用於 `@Module` 類別與 `Application` 鉤子）。

**Logger** — 基於 pino 的結構化日誌記錄器；為內建模組。

**Lua maintenance flag** — Redis 中的閘道層級切換開關；切換後無須重啟即可回傳 503 狀態與維護頁面。

**Lumen** — 文件編譯器與發佈系統（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概觀](../lumen/overview.md)

## M {#m}

**MCP** — 模型上下文協定（Model Context Protocol）。供 AI 代理探索與呼叫工具的標準。Omnitron 的 MCP 伺服器公開了 62 個具型別工具（51 個常駐程式工具 + 11 個知識庫工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二進位序列化格式。Netron 的預設線路格式；可保留 Date / Map / Set / BigInt / Error。
→ [msgpack](../utilities/msgpack.md)

**Middleware** — 可插拔的個別呼叫鉤子。包含三個階段：請求前／回應後／錯誤。
→ [Middleware](../frontend/netron/middleware.md)

**Module** — 組合的基本單位。帶有 `@Module({...})` 的類別。宣告 providers + imports + exports。

**Module-worker mode** — 個別應用程式啟動模式，其中每個 `IProcessEntry` 都是獨立的分岔程序，僅匯入該程序的模組檔案。請與 **classic mode** 比較。

## N {#n}

**Nexus** — Titan 使用的自訂 DI 容器。基於類別權杖；支援脈絡注入。

**Netron** — Titan 的 RPC 平面。同一個 `@Service` 可透過四種傳輸層運作。→ [Netron](../titan/netron)

**Node** — 指 Node.js 程序或 Fleet 節點（機器）。依上下文區分。

**`NodeInfo`** — Discovery 的個別節點中繼資料：ID、位址、服務、時間戳記。

## O {#o}

**`OmnitronDaemon`** — 常駐程式的主要 RPC 服務。包含 32 個方法：start/stop/restart/scale/inspect/watch 等。
→ [服務參考](../omnitron/services-reference.md)

**Operator** — 透過 CLI / Console / MCP 操作平台的人員或代理。同時也是中階 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator** — 常駐程式內部的子系統，負責處理個別應用程式啟動（bootstrap 載入器、ts 編譯器、檔案監看器、相依性解析器等）。
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 雙重隨機選擇負載平衡。隨機挑選 2 個工作程序，將任務分派給負載較低者，可達到接近最佳的負載平衡。

**PaaS** — 平台即服務（Platform-as-a-Service）。如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 方法上的生命週期裝飾器。

**`@Process()`** — 將類別標記為 `titan-pm` 工作程序。

**`@Public()`** — 在 Netron（core）上公開方法；在 titan-auth 中作為驗證略過標記；在 titan-pm 中作為工作程序 IPC 標記。三個裝飾器有不同效果——透過匯入來源區分。

**Pillar** — 技術堆疊的頂層支柱：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 元件的根提供者；負責設定 MUI 主題、snackbar 等。

## Q {#q}

**Query cache** — netron-react 基於 QueryCache 建構的 React 感知快取。驅動 `useQuery` / `useMutation`。

## R {#r}

**RBAC** — 基於角色的存取控制（Role-Based Access Control）。內建三種角色：viewer、operator、admin。

**Reconciler** — 基礎設施子系統的協調迴圈：比對宣告的服務與實際容器；執行建立／重新建立／重啟／移除。

**RLS** — 資料列層級安全性（Row-Level Security）。Postgres 功能；`titan-database` 的 Kysera 外掛會在 SQL 層強制執行租戶隔離。

**Route** — 在 RPC 中：無此概念（服務擁有的是方法，而非 URL）。在 Web 應用程式中：react-router-dom 路徑。

## S {#s}

**Sandbox** — 個別脈絡的隔離 DI 作用域。用於多租戶請求處理。

**Schema-aware form** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。由 Schema 驅動輸入類型、必填與限制條件。

**Service** — 帶有 `@Service('name@version')` 的類別。透過 Netron 公開 `@Public()` 方法。

**Service descriptor** — 關於服務的執行時期中繼資料：名稱、版本、方法、Schema。由 `getServiceDescriptor` 回傳。

**Session** — 使用者驗證工作階段。在使用 `@omnitron-dev/titan-auth/preset/shared-session` 的 Titan 應用程式中，工作階段 ID 會儲存於 Redis 的 `omni:session:{sid}` 鍵下，並可透過刪除即時撤銷；Omnitron Console／常駐程式的人員工作階段則儲存於 PostgreSQL（`omnitron_sessions`）。

**Stack** — 專案中的具名環境（dev / staging / prod）。每個環境皆可擁有自己的基礎設施覆寫設定。

**Stale-while-revalidate** — 快取策略：先提供過期資料並在背景重新整理。`titan-cache` 中宣告了同名選項，但目前的實作並未取用這些選項。

## T {#t}

**TTL** — 存留時間（Time-to-live）。用於快取項目、工作階段記錄、服務探索心跳。

**`titan-X`** — 可獨立安裝的官方工作區套件（例如 `titan-auth`、`titan-cache`）。

**Topology** — 每個程序的 `expose` / `access` 宣告，用於控制跨程序服務網格。

**Transport** — 傳輸通訊協定／格式。Netron 支援四種傳輸層：HTTP、WS、TCP、Unix。

**Tutorial** — 6 步驟實作教學。
→ [教學](../tutorial)

## U {#u}

**Unix socket** — 本機 IPC 機制。Omnitron 常駐程式的預設管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（運行時間長條圖）** — 網頁應用程式中每個節點的 90 天綠／黃／紅狀態視覺化長條圖。

## V {#v}

**`@Validate({ input: schema })`** — 在方法主體執行前執行 zod 結構描述驗證的裝飾器。無效的輸入會拋出 `Errors.validation`。

**Viewer（檢視者）** — 權限最低的 RBAC 角色。僅具備唯讀權限：列出（list）／檢視（inspect）／狀態（status）／指標（metrics）／健康狀態（health）／日誌（logs）。

## W {#w}

**WAL** — 預寫式日誌（Write-Ahead Log）。由 `titan-telemetry-relay` 用於持久性緩衝。

**Worker pool（工作行程池）** — 採用 P2C 負載平衡的多執行個體行程群組；由 `titan-pm` 管理。

## Z {#z}

**Zod** — 結構描述（Schema）函式庫。全面用於驗證、組態設定與契約型別，並從 `@omnitron-dev/titan/validation` 重新匯出。

**Zero codegen（零程式碼生成）** — 此技術堆疊的核心特色：伺服器與用戶端之間不需產生任何程式碼；TypeScript 編譯器是唯一的真實來源。

## 延伸閱讀 {#see-also}

- [套件參考](./packages.md) — 所有 npm 套件
- [架構](../foundations/architecture.md) — 各元件的定位與職責
- [比較](../comparison.md) — 與其他替代方案對照下的術語說明
