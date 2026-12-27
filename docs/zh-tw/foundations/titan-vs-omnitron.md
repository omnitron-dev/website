---
sidebar_position: 4
id: "zh-tw/foundations/titan-vs-omnitron"
slug: "/zh-tw/docs/foundations/titan-vs-omnitron"
title: "Titan 與 Omnitron 比較"
description: "Titan 可獨立執行；Omnitron 則是建構於其上的選用高階平台。"
locale: "zh-tw"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan 與 Omnitron 比較 {#titan-vs-omnitron}

這兩者是**兩個截然不同的層級**。多數專案會**單獨使用 Titan**——它本身就是一套完整的後端框架。**Omnitron 則是選用層**——一個用於同時監管、部署與維運多個 Titan 應用程式的高階平台。

本頁將清楚劃分兩者的界線，讓您知道該安裝哪些項目，以及可以略過哪些項目。

## 一覽概觀 {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = 執行時期（Runtime）。** 建構後端、開放 RPC 介面並執行服務。

**Omnitron = 維運平台（Operator）。** 監管多個後端服務，並提供維運者 UI、CLI 與 Agent 操作介面。

## 單獨使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一套獨立自足的後端框架**。僅靠 Titan 加上您所需的模組，就能建構完整的正式環境服務。不需要常駐程式（Daemon）、不需要額外的執行時期，也沒有維運平台的額外負擔——就只是一個單純的 Node 程序。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

執行指令：

```bash
node dist/main.js
```

您將獲得**完整的一切功能**：

| 功能 | 來源 |
| ------- | ------------------- |
| 裝飾器依賴注入（Decorator DI） | Titan 核心 |
| 支援全部 4 種傳輸協定的**伺服端 Netron RPC**（HTTP/WS/TCP/Unix） | Titan 核心（子路徑匯出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 伺服端驗證中介軟體（JWT、RLS 上下文、速率限制） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多後端伺服端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模組系統 | Titan 核心 |
| 生命週期掛鉤（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 優雅關閉（Graceful shutdown） | Titan 核心 |
| 資料驗證 | Titan 核心 + zod |
| 透過網路傳輸的型別化錯誤 | Titan 核心 |
| 結構化日誌記錄 | `LoggerModule`（內建） |
| 經 Schema 驗證的組態設定 | `ConfigModule`（內建） |
| JWT 驗證 + JWKS | `titan-auth` |
| 資料庫 + RLS + 遷移（Migrations） | `titan-database` |
| 多層快取 | `titan-cache` |
| Cron 排程 / 定時區間 / 逾時處理 | `titan-scheduler` |
| Kubernetes 健康檢查探針 | `titan-health` |
| 分散式鎖 | `titan-lock` |
| 速率限制（Rate limiting） | `titan-ratelimit` |
| 工作者集區（Worker pools）/ 程序管理 | `titan-pm` |
| 指標登錄、歷史紀錄與選用文字匯出 | `titan-metrics` |
| 通知管道與擴充合約 | `titan-notifications` |
| 服務探索（Service discovery） | `titan-discovery` |
| 程序內事件匯流排（Event bus） | `titan-events` |
| 跨分頁瀏覽器驗證 | `netron-browser` + `AuthenticationClient` |
| RPC 專用 React Hooks | `netron-react` |
| UI 設計系統 | `prism` |

**這是一套完整的技術堆疊。** 您可以將它交由任何程序監管工具執行：PM2、systemd、Docker、Kubernetes、Fly、Railway 或 Render——因為 Titan 本質上就是一個 Node 程序。

## Omnitron 提供的額外能力 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是一個**選用的高階平台**，其**內部使用 Titan**（它本身就是一個 Titan 應用程式），並負責**監管其他的 Titan 應用程式**。

在 Titan 既有功能的**基礎之上**，Omnitron 額外提供：

| 能力 | 說明 |
| ---------- | ------------ |
| **監管機制（Supervision）** | 在常駐模式下，Owner 負責管理應用程式，而 Guardian 負責監管後端服務。[角色邊界](../omnitron/architecture.md#component-map) |
| **多應用程式生命週期** | `omnitron up` 可依宣告式順序（`dependsOn`）啟動整組 Titan 應用程式 |
| **75 個以上的 CLI 子命令** | 可針對任何應用程式執行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **網頁主控台（Omnitron Console）** | React + Vite + Prism UI：包含儀表板、日誌、指標、追蹤、機群檢視與 MCP——位於 `http://localhost:9800` |
| **20 個以上的管理 RPC 服務** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **宣告式基礎架構** | 每個應用程式透過 `omnitronConfig` 宣告 Postgres/Redis/S3/自訂常駐程式；協調器（Reconciler）會透過 Docker（開發環境）或裸機掛鉤（正式環境）進行佈建 |
| **專案 + 堆疊（Stack）模型** | 多個專案 × 多種環境（dev/staging/prod）可並排受監管 |
| **叢集模式（Cluster mode）** | 支援多節點運作，具備簡化的 Raft 領袖選舉與狀態複寫機制 |
| **機群（Fleet）** | 遠端常駐程式清冊與跨節點操作 |
| **開發模式熱重載** | 檔案監看器會在存檔時自動重新建置並重啟應用程式 |
| **個別應用程式日誌彙整** | 日誌輪替、保留期限、結構化查詢——`omnitron logs api -f -g error -l warn` |
| **持久化狀態** | 已選定的發行版本與管理性停止狀態在常駐程式重啟後仍會保留。[堆疊管理](../omnitron/cli.md#stack-management) |
| **加密密鑰儲存庫** | `omnitron secret set/get/list/delete`，支援靜態加密（At-rest encryption） |
| **備份服務** | 針對受管資料庫執行 `omnitron backup create/restore` |
| **部署工作流程** | 為已註冊的堆疊[預覽並驗證發行版本](../deployment/index.md#preview-the-change) |
| **CI/CD 管線** | 原生支援管線定義與執行 |
| **Kubernetes 整合** | 使用同一套 CLI 即可執行 `omnitron k8s pods/deploy scale` |
| **節點清冊 + 健康監控** | 基於 SSH 的健康檢查與 90 天運行時間長條圖 |
| **AI Agent 專用 MCP 伺服器** | `omnitron kb mcp` 向 Agent 開放約 40 個型別化工具 |
| **知識庫** | 程式碼庫的混合式全文檢索與語意搜尋 |
| **API 閘道** | 選用的 OpenResty 閘道，具備 Lua 維護模式 |
| **Tor 隱藏服務** | 選用的 `.onion` 介面曝露功能，供維運管理介面使用 |

它並不是「加了額外功能的 Titan」——而是一個獨立的平台，剛好*使用* Titan 作為其執行時期基底。

## 何時需要 Omnitron {#when-you-need-omnitron}

只要符合下列**任一**條件，就適合採用 Omnitron：

- **需要同時啟動、停止與檢視 2 個以上的 Titan 應用程式**。
- **多環境部署**——想在沒有容器編排系統的情況下，於同一台主機上運作 dev / staging / prod 堆疊。
- **多節點機群**——希望透過單一維運介面協調跨多台機器的應用程式。
- **網頁主控台**——需要視覺化的維運 UI，而不只是 CLI。
- **宣告式基礎架構**——只需設定 `omnitronConfig: { database: true, redis: true, s3: true }`，無須煩惱環境佈建細節。
- **AI Agent 整合**——透過 `omnitron kb mcp` 讓 Agent 驅動整個平台。
- **維運層級 RBAC**——在您應用程式既有的使用者驗證之上，額外提供三種角色（viewer / operator / admin）。

## 何時不需要 {#when-you-dont}

在以下情況使用 Omnitron 屬於**殺雞用牛刀**：

- **單一主機上的單一 Titan 應用程式**——直接執行 `node dist/main.js` 就非常足夠。
- **已經容器化**——如果已經使用 Docker Compose / Kubernetes / Fly 作為監管者，Omnitron 的監管能力就會重疊。請直接在容器中執行 Titan 應用程式。
- **邊緣運算 / 無伺服器環境（Edge / serverless）**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 常駐程式假設執行環境為 Node 與 Unix Sockets，並不適用於這類執行時期。
- **單一用途微服務**——單一團隊、單一服務、單一部署時，引入整個平台的負擔並不符合成本效益。
- **小型專案（≤ 2 個應用程式、單一團隊）**——Titan 搭配您習慣的程序管理器會更單純。

## 遷移路徑 {#migration-paths}

### 從單獨使用 Titan 開始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 日後加入 Omnitron {#add-omnitron-later}

同一個 Titan 應用程式**無須修改即可在 Omnitron 下運作**。只要新增生態系組態檔案即可：

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

將 `main.ts` 轉換為 `bootstrap.ts`：

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

執行：

```bash
omnitron up                      # starts daemon + api
```

Titan 應用程式的原始碼——包含 `@Service`、`@Module`、`@Public`、商業邏輯與各模組——**完全不需要修改**。原本的 Netron 端點依然能正常運作，用戶端無須任何改動就能繼續連線。

### 日後移除 Omnitron {#drop-omnitron-later}

反向遷移也同樣輕鬆：將 `omnitron up` 替換回 `node dist/main.js`（改回原本 `main.ts` 風格的啟動方式）或交由您的容器編排系統管理即可，Titan 會繼續如常運行。

## 成本比較 {#cost-comparison}

| 考量項目 | 單獨使用 Titan | Titan + Omnitron |
| ------- | ----------- | ---------------- |
| 執行時期記憶體佔用 | 每個應用程式約 5–15 MB 常駐 | 額外加上常駐程式約 50 MB |
| 啟動時間 | 數秒（視模組而定） | 額外加上常駐程式約 1–2 秒 |
| 維運學習曲線 | 閱讀 Titan 文件即可 | 需閱讀 Titan + Omnitron CLI 文件 |
| 維運介面 | 程序管理器 + DB/Redis 託管 | 常駐程式 + 維運 UI |
| 開發期熱重載 | `tsx watch` / `nodemon` | 內建於 `omnitron up` |
| 日誌彙整 | stdout → 日誌轉送工具 | 內建環狀緩衝區（Ring buffer）+ 輪替機制 |
| 多應用程式監管 | 由您的容器編排系統負責 | 內建 |
| 組態管理 | 不需要 `omnitron.config.ts` | 由 `omnitron.config.ts` 宣告整體生態系 |

## 文件對兩者的涵蓋範圍 {#what-the-docs-cover-for-each}

| 章節 | 層級 |
| ------- | ----- |
| [Titan 概觀](../titan/overview.md) | Titan 核心 |
| [Titan 模組](../titan/modules) | 官方模組套件——皆可不依賴 Omnitron 獨立使用 |
| [前端 / Netron](../frontend/netron) | 瀏覽器端；無論後端是單獨執行的 Titan 或由 Omnitron 監管皆適用 |
| [Omnitron 概觀](../omnitron/overview.md) | Omnitron 專屬 |
| [Omnitron CLI](../omnitron/cli.md) | 超過 75 個指令——僅在使用 Omnitron 時相關 |
| [部署指南](../deployment) | 涵蓋兩者——包含單獨部署 Titan 與由 Omnitron 監管的安裝路徑 |
| [教學課程](../tutorial) | 以 Titan 建構；最後一步僅加入 Docker（不含 Omnitron） |

## 實際數據 {#real-numbers}

以一個小型專案為例（單一 Titan 應用程式、單一 Postgres、兩個 HTTP 路由）：

| 配置 | 記憶體（RAM） | 啟動時間 | 組態行數 |
| ----- | --- | --------- | --------------- |
| 單獨使用 Titan，`node dist/main.js` | 約 80 MB | 1.5 秒 | 約 15 行（`main.ts`） |
| Titan + Omnitron 常駐程式 | 約 130 MB（80 + 常駐程式 50） | 2.5 秒 | 多約 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

對於 1 個應用程式來說，這樣的比例並不划算；但對於 5 個應用程式而言，同樣只需一個常駐程式，總計僅約 150 MB，遠低於每個應用程式各自複製監管機制的 5 × 80 = 400 MB。

## 總結（TL;DR） {#tldr}

**Titan 是框架，您多半需要它。**

**Omnitron 是平台，您多半不需要它——直到實際規模需要為止。**

| 您的需求情境… | 建議方案 |
| --------- | --- |
| 單一 Titan 應用程式 | 單獨使用 Titan + 您習慣的程序管理器 |
| 單一儲存庫中有 2–5 個 Titan 應用程式 | Titan +（PM2、Docker Compose 或 Omnitron） |
| 多環境 / 多節點 | Omnitron |
| 需要維運 UI + CLI + Agent 專用 MCP | Omnitron |
| 邊緣運算 / 無伺服器環境 | 單獨使用 Titan（Omnitron 不適用） |
| 極大規模部署 | Titan + Kubernetes（k8s 內部可視需求選用 Omnitron） |

## 延伸閱讀 {#see-also}

- [架構設計](./architecture.md) — Titan 如何組合與建構
- [設計原則](./principles.md) — 兩個層級背後的設計準則
- [方案比較](../comparison.md) — 整套技術堆疊與其他替代方案的比較
- [Omnitron 概觀](../omnitron/overview.md) — 如果您已決定要使用 Omnitron
- [部署指南](../deployment) — 無論選擇哪種方式該如何上線部署
