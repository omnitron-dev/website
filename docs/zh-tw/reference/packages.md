---
sidebar_position: 1
id: "zh-tw/reference/packages"
slug: "/zh-tw/docs/reference/packages"
title: "套件索引"
description: "從 monorepo 發佈的所有套件，依角色分類。"
locale: "zh-tw"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# 套件索引 {#package-index}

這些套件來自[私有 Omnitron 登錄檔](../getting-started/package-registry.md)。執行安裝指令前，請先設定專案並確認讀取權限。

請根據您正在建構的系統部分選擇套件。[API 索引](./api-index.mdx)列出了該索引提交版本的公開進入點與符號宣告。若是原始碼 SDK 或混合版本應用程式，請參閱[相容性指南](./compatibility.md)與[組合邊界](../foundations/composition.md)。

## 伺服器端 / 後端 {#server-side--backend}

### 核心框架 {#core-framework}

| 套件 | 說明 | 是否必備？ |
| ---- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 後端框架 — 依賴注入（DI）、模組、生命週期、**內建全部 4 種傳輸協定（HTTP/WS/TCP/Unix）的伺服器端 Netron**、驗證與錯誤處理 | ✓ |

`@omnitron-dev/titan` 具備**自給自足**的特性。伺服器端 Netron（包含所有傳輸協定）已內建並透過子路徑匯出（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）提供，伺服器端不需額外安裝其他套件。

### 後端模組（選用） {#backend-modules-opt-in}

來自同一個 workspace 發佈版本的獨立可安裝套件。請為選定的後端安裝所宣告的同級相依套件（peer dependencies）與選用驅動程式；切勿依據套件邊界推斷獨立的版本相容性。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT 驗證（HS256 / RS256 / ES256、JWKS、權杖快取） |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 與選用的呼叫端提供 L2 配接器 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 資料表遷移（migrations）+ RLS 外掛程式 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基於 Redis 的服務探索 + 心跳機制 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 具備歷史紀錄的行程內事件匯流排 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康檢查與就緒探針（k8s 風格） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 分散式 Redis 鎖定（Lua 腳本、UUID 擁有權） |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | 由 Titan 託管的文件服務、存取過濾、即時編輯與 MCP 配接器 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服務、範本與選用的持久性 SQL 寄件佇列（outbox）背景工作程式 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生計數器 / 儀表（gauges） / 直方圖與時間序列儲存；選用的文字格式匯出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多通道傳遞 + 死信佇列（DLQ）+ rotif 訊息傳遞 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 行程管理器 / 工作程式集區 / 自動擴縮 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 權杖桶（Token-bucket）/ 滑動視窗 / 固定視窗 |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 用戶端（叢集、哨兵、具名執行個體） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本機與 S3 物件儲存配接器 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 支援持久化的 Cron / 間隔 / 逾時排程 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 先儲存後轉發的遙測資料傳輸（以 WAL 為後盾） |

## 瀏覽器端 / 前端 {#browser-side--frontend}

| 套件 | 框架 | 適用情境 |
| ---- | ---- | -------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **與框架無關** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 當您建構呼叫 Titan 後端的瀏覽器用戶端時 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **僅限 React** — 建構於 netron-browser 之上的選用層 | 當您的前端使用 React 時 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **僅限 React** — MUI v9 設計系統 | 當您的前端使用 React 且需要預先建構的元件時 |

**使用矩陣：**

| 前端技術堆疊 | 安裝套件 |
| ------------ | -------- |
| 原生 JS / TypeScript | 僅 `netron-browser` |
| Vue 3 | 僅 `netron-browser`（包裝於 `reactive`/`ref` 中） |
| Svelte | 僅 `netron-browser`（包裝於 stores 中） |
| Solid | 僅 `netron-browser`（包裝於 signals 中） |
| Angular | 僅 `netron-browser`（包裝於服務 / RxJS 中） |
| Lit | 僅 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 選用 `prism`） |
| Web Worker | 僅 `netron-browser` |

## 監督程式（選用） {#supervisor-opt-in}

| 套件 | 說明 |
| ---- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 應用程式監督程式 + CLI + 網頁主控台 + MCP 伺服器。此為選用項目。請參閱 [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)。 |

## 共用公用程式（與框架無關） {#shared-utilities-framework-agnostic}

功能專一的套件。供上述所有項目內部使用，亦可在非 Omnitron 專案中重複使用。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 無相依性的角色、權限目錄與編譯後的檢查邏輯 |
| [`@omnitron-dev/common`](../utilities/common.md) | 型別述詞（Type predicates）、Promise 輔助函式、物件工具、資料結構 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 抗碰撞且網址安全的唯一識別碼（ID） |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支援並行 / 循序 / 歸約（reduce）的非同步事件發射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 支援原生 JS 型別（Date、Map、Set、BigInt、Error）的可擴充 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知識庫框架（驅動 `omnitron kb mcp`） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨執行時期測試公用程式（Node + Bun + Deno） |

### 共用內部套件 {#shared-internals}

另外還有兩個已發佈的套件，但您無需安裝其中任何一個：`titan` 與 `netron-browser` 皆相依於它們，而這正是設計目的——每個套件都是單一定義，取代過去在網路通訊兩端各自維護而逐漸產生差異的兩份複本。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 網路封包（Wire packets）、服務定義、識別符與共用的錯誤階層結構。無相依性 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 與環境無關的 HTTP 基本元件 — 快取管理器、重試管理器、查詢建構器、可設定的請求代理 |

其版本會隨使用它們的套件一同變動；請鎖定上層套件的版本，而非這些內部套件。

關於這些套件，請參閱[協定與 HTTP 基本元件](./protocol.md)；所有已宣告的進入點則請參閱[API 索引](./api-index.mdx)。

## 授權條款 {#license}

所有套件皆採用 MIT 授權條款。

## 安裝矩陣 {#install-matrices}

### 僅後端服務 {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### 後端 + 瀏覽器用戶端（任何框架） {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### 後端 + React 前端 {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### 完整的 Omnitron 監督平台 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 延伸閱讀 {#see-also}

- [安裝](../getting-started/installation.md) — 詳細安裝路徑與子路徑匯入
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — 不含 Omnitron 時可執行的元件
- [架構](../foundations/architecture.md) — 各層級如何組合
- [比較](../comparison.md) — 與其他技術堆疊比較
