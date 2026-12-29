---
sidebar_position: 2
id: "zh-tw/reference/glossary"
slug: "/zh-tw/docs/reference/glossary"
title: "詞彙表"
description: "技術堆疊中使用的所有術語，附帶交叉參照。"
locale: "zh-tw"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# 詞彙表 {#glossary}

整個技術堆疊中使用的術語。提供交叉參照，點擊連結即可深入閱讀對應頁面。

## A {#a}

**Application（應用程式）** — 透過 `Application.create(module, options)` 建立的根 Titan 物件。擁有 DI 容器、Netron 傳輸層與生命週期勾點。
→ [應用程式](../titan/application)

**`@Auth(opts)`** — 來自 `@omnitron-dev/titan/decorators` 的方法裝飾器，依據角色／權限／原則管制 Netron RPC 呼叫。例如 `@Auth({ roles: ['admin'] })`。（`@omnitron-dev/titan-auth` 另外提供獨立的 `@RequireAuth` / `@RequireRole` 裝飾器。）
→ [Netron 驗證](../titan/netron/authentication.md)

**`AuthenticationClient`** — 瀏覽器端的驗證狀態管理器（來自 `@omnitron-dev/netron-browser`）：儲存權杖、自動重新整理，並在分頁間同步。
→ [netron-browser 驗證](../frontend/netron/auth.md)

**Autoscaler（自動擴縮器）** — `titan-pm` 內建的工作程序池擴縮器。依據 CPU／佇列深度／記憶體調整 `instances`。
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff（退避）** — 重試嘗試之間的指數延遲。`computeBackoff()` 為共用的基本函式。

**`BackendPool`** — 多後端 RPC 用戶端；依服務名稱模式將呼叫路由至不同的 Netron 伺服器。
→ [多後端](../frontend/netron/multi-backend.md)

**Block（區塊）** — 高階 Prism 複合元件，例如 `<AuthBlock>`、`<DashboardBlock>`、`<DataGridBlock>`。
→ [Prism 區塊](../frontend/prism/blocks.md)

**Bootstrap（啟動引導）** — 匯出 `defineSystem({...})` 的個別應用程式進入點。編排器會匯入它以了解應用程式的程序拓撲。
→ [設定](../omnitron/configuration.md)

## C {#c}

**Cache key（快取鍵）** — 用於 `useQuery` 的 `[service, method, args]`。`args` 會以深度相等（deep-equal）方式比較。

**`@Cacheable`** — 在 `titan-cache` 中記憶化（memoise）方法的回傳值。

**`cuid`** — 具抗碰撞特性的網址安全 ID 產生器。
→ [cuid](../utilities/cuid.md)

**Circuit breaker（斷路器）** — 在連續失敗 N 次後跳脫；於冷卻期間快速失敗，之後透過單次探測進入半開啟狀態。
→ [瀏覽器用戶端 / 流暢 HTTP 介面](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode（經典模式）** — 個別應用程式的啟動模式，由單一分支程序（fork）端對端執行完整的啟動引導。可與**模組工作程序模式（module-worker mode）**對照。

**Cluster（叢集）** — 具備領導者選舉與狀態複寫功能的 Omnitron 常駐程式集合。不同於**機群（fleet）**（無選舉機制）。
→ [叢集 + 機群](../omnitron/cluster.md)

**`cnf.fp`** — 透過 HMAC 將短期存取權杖繫結至長期重新整理權杖 ID 的 JWT 聲明。當重新整理鏈輪替時，會立即使存取權杖失效。

**Codegen（程式碼產生）** — 伺服器與用戶端之間的轉換步驟（例如 OpenAPI → TS、protobuf → TS）。本技術堆疊採用**零**程式碼產生。

**Container（容器）** — DI 註冊表；負責解析並快取提供者。建構於 Nexus 原語之上。

**Container identity check（容器身分檢查）** — 啟動時期的防護機制，確保應用程式模組所匯入的 `Container` 類別在實體上與常駐程式使用的是同一個類別。版本不一致會引發明確錯誤，而非難以追蹤的神祕失敗。

**Contextual injection（情境式注入）** — 相同的 DI 權杖，依每個請求的情境選取不同的提供者（多租戶、多環境）。

**Contract（契約）** — TypeScript 服務介面。作為伺服器與用戶端之間的契約。

## D {#d}

**Daemon（常駐程式）** — 長時間執行的 Omnitron 監控程序。保持常駐運作；其他所有元件（CLI、Web 應用程式）皆為暫時性。
→ [常駐程式](../omnitron/daemon.md)

**Decorator（裝飾器）** — TypeScript 中繼資料語法，例如 `@Service`、`@Public`、`@Inject` 等，用來驅動 DI 與 Netron 語法。
→ [裝飾器目錄](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — 在 `omnitron.config.ts` 中宣告生態系統（應用程式、堆疊、基礎設施、監控機制）的函式。

**`defineSystem(definition)`** — 在個別應用程式的 `bootstrap.ts` 中宣告程序拓撲（`IProcessEntry[]`）的函式。

**DI（相依性注入）** — Dependency injection。容器會解析透過建構函式或 `@Inject(token)` 宣告的相依項目。

**Discovery（服務探索）** — 服務探索原語（`titan-discovery`）。以 Redis 為後端、具備心跳機制的註冊表，可感知多 Pod 環境。

**DLQ（死信佇列）** — Dead-letter queue。失敗的通知會落入此處以供人工檢視。

**DTO（資料傳輸物件）** — Data Transfer Object。由 RPC 方法回傳的具型別結構。

## E {#e}

**Ecosystem（生態系統）** — 頂層專案設定（`omnitron.config.ts`）。列出應用程式、堆疊、監控機制與基礎設施。

**Edge（邊緣運算環境）** — 專為接近使用者的短生命週期請求所設計的執行時期（如 Cloudflare Workers、Deno Deploy）。Omnitron 常駐程式不支援此環境（僅限 Node）。

**Event-bus（事件匯流排）** — 跨服務事件分發機制。`titan-events` 提供程序內匯流排；`titan-notifications` 則新增跨程序的持久可靠傳遞。

## F {#f}

**Fan-out architecture（扇出架構）** — 正式環境架構形式：一個身分驗證應用程式加上 N 個專責應用程式，共用 JWT 與 Redis 工作階段註冊表。

**`<Field>`** — Prism 繫結 RHF 的表單欄位命名空間（`Field.Text`、`Field.Select`…），搭配 `zodResolver` 與選用的 `<SchemaProvider>` 在地化驗證建構器使用。

**Fleet（機群）** — 以別名定址的遠端常駐程式清冊。與**叢集（cluster）**（額外包含領導者選舉）不同。

**`forFeature(...)`** — 在 `forRoot` 之後新增額外個別功能設定（repository、健康指標、具名用戶端）的模組工廠函式。

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — 頂層模組工廠函式。分別對應同步與非同步設定。

**`forWorker(...)`** — `titan-notifications` 專用的工廠函式，用於工作程序 Pod（相對於生產者 Pod）。

## G {#g}

**Gateway（閘道器）** — 隨 Omnitron 搭售的 OpenResty/Lua 反向代理。針對每個堆疊佈建，並支援 Lua 維護模式。

**Glossary（詞彙表）** — 即本頁面。

## H {#h}

**Health probe（健康探針）** — 傳回服務狀態的存活／就緒檢查。由 `titan-health` 指標提供支援。

**Hook（勾點）** — 宣告於 `IAppDefinition` / `IProcessEntry` 上的生命週期回呼函式（`beforeStart`、`afterStart`、`onHealthCheck` 等）。

## I {#i}

**Infrastructure subsystem（基礎設施子系統）** — Omnitron 用於佈建 Postgres / Redis / S3 / 自訂容器的宣告式佈建器。
→ [基礎設施](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI 裝飾器，用於標記參數或屬性以進行基於權杖的解析。

**`@Injectable()`** — 類別裝飾器，用於標記類別可由 DI 具現化。

**`IProcessEntry`** — `defineSystem` 中的個別程序規格。會成為恰好一個分支程序（若 `instances > 1` 則為 N 個）。

## J {#j}

**JWKS** — JSON Web Key Set。用於驗證 RS256 JWT 的公開金鑰集；透過 URL 進行輪替。

**JWT** — JSON Web Token。預設的身分驗證憑證。

## K {#k}

**Kb** — 驅動 `omnitron kb mcp` 的知識庫框架。
→ [kb](../utilities/kb.md)

**Kysera** — 隨附於 `titan-database` 的 Kysely 加上外掛程式 —— 提供 RLS、軟刪除、時間戳記與稽核功能。

## L {#l}

**L1 / L2 cache（L1 / L2 快取）** — 雙層快取：L1 為程序內快取（LRU/LFU），L2 為 Redis 快取（持久化）。

**Leader election（領導者選舉）** — 用於叢集模式的 PostgreSQL 租約協調機制（`discovery: 'postgres'`、`leaseTtlMs` 預設為 15 秒、`heartbeatInterval` 預設為 2 秒）。

**Lifecycle（生命週期）** — `onInit` → `onStart` → `onStop` → `onDestroy`（`onInit`/`onDestroy` 用於提供者；`onStart`/`onStop` 用於 `@Module` 類別與 `Application` 勾點）。

**Logger（日誌記錄器）** — 基於 pino 的結構化日誌記錄器；為內建模組。

**Lua maintenance flag（Lua 維護旗標）** — 位於 Redis 中的閘道器層級切換開關；切換後無需重新啟動即可傳回 503 狀態碼與維護頁面。

**Lumen** — 文件編譯器與發布系統（`@omnitron-dev/lumen`、`lumen-ast`、`lumen-ui`、`lumen-migrate`、`titan-lumen`）。
→ [Lumen 概覽](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol（模型上下文協定）。讓 AI 代理探索與呼叫工具的標準。Omnitron 的 MCP 伺服器公開 60 個具型別工具（49 個常駐程式工具 + 11 個知識庫工具）。
→ [MCP](../omnitron/mcp.md)

**MessagePack** — 二進位序列化格式。Netron 的預設傳輸格式；可保留 Date / Map / Set / BigInt / Error。
→ [msgpack](../utilities/msgpack.md)

**Middleware（中介軟體）** — 可插拔的單次呼叫勾點。包含三個階段：請求前／回應後／錯誤。
→ [中介軟體](../frontend/netron/middleware.md)

**Module（模組）** — 組合的基本單位。帶有 `@Module({...})` 的類別，宣告提供者＋匯入＋匯出。

**Module-worker mode（模組工作程序模式）** — 個別應用程式的啟動模式，其中每個 `IProcessEntry` 皆為獨立的分支程序，僅匯入該程序的模組檔案。可與**經典模式（classic mode）**對照。

## N {#n}

**Nexus** — Titan 使用的自訂 DI 容器。基於類別權杖，並支援情境式注入。

**Netron** — Titan 的 RPC 平面。同一個 `@Service` 可透過四種傳輸方式運作。→ [Netron](../titan/netron)

**Node（節點）** — 可指 Node.js 程序，或指機群節點（機器）。依上下文區分其含義。

**`NodeInfo`** — 服務探索的個別節點中繼資料：ID、位址、服務清單與時間戳記。

## O {#o}

**`OmnitronDaemon`** — 常駐程式的主要 RPC 服務。包含 32 個方法：啟動／停止／重啟／擴縮／檢視／監看等。
→ [服務參考](../omnitron/services-reference.md)

**Operator（操作者）** — 透過 CLI／主控台／MCP 操作平台的人員或代理。同時也是中間層級的 RBAC 角色（`viewer < operator < admin`）。

**Orchestrator（編排器）** — 常駐程式內部的子系統，負責處理個別應用程式的啟動（啟動引導載入器、ts 編譯器、檔案監看器、相依性解析器……）。
→ [編排器](../omnitron/orchestrator.md)

## P {#p}

**P2C** — 二選一負載平衡（Power-of-two-choices）。隨機挑選 2 個工作程序，並分派給負載較低者，可達到接近最佳的負載平衡。

**PaaS** — 平台即服務（Platform-as-a-Service），例如 Fly.io / Railway / Render。

**`@PostConstruct`** / **`@PreDestroy`** — 套用於方法上的生命週期裝飾器。

**`@Process()`** — 將類別標記為 `titan-pm` 工作程序。

**`@Public()`** — 在 Netron 上公開方法（core）；驗證略過標記（titan-auth）；工作程序 IPC 標記（titan-pm）。這是三個不同作用的裝飾器 —— 依匯入來源區分。

**Pillar（核心支柱）** — 技術堆疊的頂層架構：Titan、Netron、Prism、Lumen、Omnitron。

**`<PrismProvider>`** — Prism 元件的根提供者；負責設定 MUI 主題、snackbar 等。

## Q {#q}

**Query cache（查詢快取）** — netron-react 基於 QueryCache 建構的 React 感知快取。為 `useQuery` / `useMutation` 提供支援。

## R {#r}

**RBAC** — 基於角色的存取控制（Role-Based Access Control）。提供三個內建角色：viewer、operator、admin。

**Reconciler（協調器）** — 基礎設施子系統的迴圈：比對宣告的服務與實際容器，並執行建立／重建／重啟／移除。

**RLS** — 資料列層級安全性（Row-Level Security）。PostgreSQL 的功能；`titan-database` 的 Kysera 外掛程式會在 SQL 層強制執行租戶隔離。

**Route（路由）** — 在 RPC 中無此概念（服務擁有的是方法，而非 URL）。在 Web 應用程式中則指 react-router-dom 路徑。

## S {#s}

**Sandbox（沙盒）** — 每個情境獨立隔離的 DI 範疇。用於多租戶請求處理。

**Schema-aware form（結構描述感知表單）** — Prism 的 `<SchemaProvider>` + `<Field>` 模式。由結構描述驅動輸入類型、必填狀態與限制條件。

**Service（服務）** — 帶有 `@Service('name@version')` 的類別。透過 Netron 公開 `@Public()` 方法。

**Service descriptor（服務描述子）** — 關於服務的執行時期中繼資料：名稱、版本、方法、結構描述。由 `getServiceDescriptor` 回傳。

**Session（工作階段）** — 使用者驗證工作階段。ID 以 `omni:session:{sid}` 鍵名儲存於 Redis 中；刪除即可立即撤銷。

**Stack（堆疊）** — 專案中具名的環境（dev / staging / prod）。每個堆疊皆可擁有各自獨立的基礎設施覆寫設定。

**Stale-while-revalidate（過期同時重新驗證）** — 快取策略：先回傳過期資料並在背景重新整理。`titan-cache` 中已宣告此名稱的選項，但目前的實作尚未採用。

## T {#t}

**TTL** — 存留時間（Time-to-live）。用於快取項目、工作階段記錄與服務探索心跳。

**`titan-X`** — 可獨立安裝的官方工作區套件（例如 `titan-auth`、`titan-cache`）。

**Topology（拓撲）** — 個別程序中控制跨程序服務網格的 `expose` / `access` 宣告。

**Transport（傳輸層）** — 通訊線格式。Netron 支援四種傳輸方式：HTTP、WS、TCP、Unix。

**Tutorial（教學指南）** — 6 步驟的入門指引。
→ [教學指南](../tutorial)

## U {#u}

**Unix socket（Unix 通訊端）** — 本機 IPC 機制。Omnitron 常駐程式的預設管理平面（`~/.omnitron/daemon.sock`）。

**Uptime bar（正常運作時間長條圖）** — Web 應用程式中每個節點的 90 天綠／黃／紅視覺化狀態條。

## V {#v}

**`@Validate({ input: schema })`** — 在方法主體執行前先執行 zod 結構描述驗證的裝飾器。無效的輸入會擲出 `Errors.validation`。

**Viewer（檢視者）** — 最低權限的 RBAC 角色。僅限唯讀操作：list / inspect / status / metrics / health / logs。

## W {#w}

**WAL** — 預寫式日誌（Write-Ahead Log）。由 `titan-telemetry-relay` 用於持久性緩衝。

**Worker pool** — 具備 P2C 負載平衡的多執行個體程序群組；由 `titan-pm` 管理。

## Z {#z}

**Zod** — 結構描述（Schema）函式庫。全面用於驗證、組態與合約型別。自 `@omnitron-dev/titan/validation` 重新匯出。

**Zero codegen** — 此技術堆疊的指標性特色：伺服器與用戶端之間沒有任何產生的程式碼；TypeScript 編譯器是唯一的真實來源。

## 延伸閱讀 {#see-also}

- [套件參考](./packages.md) — 所有 npm 套件
- [架構](../foundations/architecture.md) — 各元件的定位與配置
- [比較](../comparison.md) — 對應至替代方案情境中的術語說明
