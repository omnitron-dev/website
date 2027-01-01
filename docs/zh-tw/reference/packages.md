---
sidebar_position: 1
id: "zh-tw/reference/packages"
slug: "/zh-tw/docs/reference/packages"
title: "套件索引"
description: "從 monorepo 發佈的所有套件，依角色分類。"
locale: "zh-tw"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# 套件索引 {#package-index}

這些套件來自[私有 Omnitron 套件登錄庫](../getting-started/package-registry.md)。在執行安裝指令前，請先設定您的專案並確認讀取權限。

請依據您正在建置的系統部分來選擇套件。[API 索引](./api-index.mdx)列出了已索引提交中的公開進入點與符號宣告。若用於原始碼 SDK 或混合版本應用程式，請參閱[相容性指南](./compatibility.md)與[組合邊界](../foundations/composition.md)。

## 伺服端 / 後端 {#server-side--backend}

### 核心框架 {#core-framework}

| 套件 | 說明 | 是否必選？ |
| ---- | ---- | :--------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | 後端框架 — DI、模組、生命週期、**內建全部 4 種傳輸協定（HTTP/WS/TCP/Unix）的伺服端 Netron**、驗證、錯誤處理 | ✓ |

`@omnitron-dev/titan` **可獨立運作**。伺服端 Netron（包含所有傳輸協定）皆已內建其中，並作為子路徑匯出提供（`@omnitron-dev/titan/netron`、`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`）。伺服端無需安裝額外套件。

### 後端模組（選用） {#backend-modules-opt-in}

來自同一工作區發佈版本的獨立可安裝套件。請為所選後端安裝已宣告的對等相依套件與選用驅動程式；請勿從套件邊界推斷獨立的版本相容性。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS 驗證（HS256 / RS256 / ES256）、shared-session、session-authority 與 `service-token` 預設組態、Cookie/Bearer 權杖傳輸與擁有者復原 |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU 與選用由呼叫端提供的 L2 介面卡 |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + 資料庫遷移（migrations）+ RLS 外掛 |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | 基於 Redis 的服務探索 + 心跳機制 |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | 具備歷史紀錄的行程內事件匯流排 |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | 健康檢查與就緒探測（k8s 風格） |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | 分散式 Redis 鎖（Lua 指令碼、UUID 擁有權） |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan 託管的文件服務、存取過濾、即時編輯與 MCP 介面卡 |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP 服務、範本與選用的持久性 SQL 寄件佇列（outbox）背景工作者 |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | 原生計數器 / 量表 / 直方圖與時間序列儲存；選用純文字匯出 |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | 多通道傳遞 + DLQ + rotif 訊息傳遞 |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | 行程管理員 / 背景工作者集區 / 自動擴展 |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | 權杖桶（Token-bucket） / 滑動視窗（sliding-window） / 固定視窗（fixed-window） |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis 用戶端（叢集、Sentinel、具名執行個體） |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | 本機與 S3 物件儲存介面卡 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | 具備持久性的 Cron / 間隔 / 逾時排程 |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | 先存後轉（store-and-forward）遙測（由 WAL 支援） |

## 瀏覽器端 / 前端 {#browser-side--frontend}

| 套件 | 框架 | 適用情境 |
| ---- | ---- | -------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **不限框架** — 原生 JS、Vue、Svelte、Solid、Angular、Lit、React、Web Workers | 當您建置呼叫 Titan 後端的瀏覽器用戶端時 |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **僅限 React** — 建立於 netron-browser 之上的選用層 | 當您的前端使用 React 時 |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **僅限 React** — MUI v9 設計系統 | 當您的前端使用 React 且需要預先建置的元件時 |

**使用矩陣：**

| 前端技術堆疊 | 安裝項目 |
| ------------ | -------- |
| 原生 JS / TypeScript | 僅 `netron-browser` |
| Vue 3 | 僅 `netron-browser`（包裝於 `reactive`/`ref` 中） |
| Svelte | 僅 `netron-browser`（包裝於 stores 中） |
| Solid | 僅 `netron-browser`（包裝於 signals 中） |
| Angular | 僅 `netron-browser`（包裝於 services / RxJS 中） |
| Lit | 僅 `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react`（+ 選用 `prism`） |
| Web Worker | 僅 `netron-browser` |

## 文件與發佈（Lumen） {#documentation-and-publishing-lumen}

| 套件 | 角色 |
| ---- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | 靜態文件編譯器、語料圖譜、驗證閘門、Pagefind 搜尋與 CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX 解析器、具型別 AST、HTML/Markdown/Typst 轉換、語法突顯、圖表與 MCP 合約 |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | 文件版面配置、在地化搜尋對話方塊與選擇性孤島水合（selective island hydration）執行時期 |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus 內容遷移與路由／錨點合約比對 |

## 監控程式（選用） {#supervisor-opt-in}

| 套件 | 說明 |
| ---- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | 應用程式監控程式（supervisor）+ CLI + 網頁主控台 + MCP 伺服器。選用。請參閱 [Titan vs Omnitron](../foundations/titan-vs-omnitron.md)。 |

## 共用公用程式（不限框架） {#shared-utilities-framework-agnostic}

專注於單一職責的套件。內部供上述所有套件使用，亦可在非 Omnitron 專案中重複使用。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | 無外部相依的角色、權限目錄與編譯檢查 |
| [`@omnitron-dev/common`](../utilities/common.md) | 型別述詞、Promise 輔助函式、物件工具、資料結構 |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | 抗碰撞且網址安全的唯一 ID |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | 支援平行／循序／reduce 模式的非同步事件發射器 |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | 支援原生 JS 型別（Date、Map、Set、BigInt、Error）的可擴充 MessagePack |
| [`@omnitron-dev/kb`](../utilities/kb.md) | 知識庫框架（為 `omnitron kb mcp` 提供底層支援） |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | 跨執行時期測試公用程式（Node + Bun + Deno） |

### 共用內部套件 {#shared-internals}

另外還有兩個已存在且已發佈的套件，但您無需手動安裝：`titan` 與 `netron-browser` 皆相依於它們，而這正是其設計目的——它們各自代表一份單一定義，取代過去在網路傳輸兩端容易產生分歧的成對複本。

| 套件 | 用途 |
| ---- | ---- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | 傳輸封包、服務定義、識別碼與共用錯誤階層。無外部相依 |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | 與環境無關的 HTTP 原語 — 快取管理員、重試管理員、查詢建置器、可設定的請求代理 |

它們的版本會隨著使用它們的套件一同變動；請固定使用端的套件版本，而非這兩個套件。

關於這些套件請參閱[協定與 HTTP 原語](./protocol.md)，所有已宣告的進入點請參閱[API 索引](./api-index.mdx)。

## 授權條款 {#license}

所有套件皆採用 MIT 授權。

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

### 完整 Omnitron 監控平台 {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## 延伸閱讀 {#see-also}

- [安裝](../getting-started/installation.md) — 詳細的安裝路徑 + 子路徑匯入
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — 不使用 Omnitron 時可運作的項目
- [架構](../foundations/architecture.md) — 各層如何組合
- [比較](../comparison.md) — 與其他技術堆疊的比較
