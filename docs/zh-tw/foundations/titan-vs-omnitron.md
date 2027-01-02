---
sidebar_position: 4
id: "zh-tw/foundations/titan-vs-omnitron"
slug: "/zh-tw/docs/foundations/titan-vs-omnitron"
title: "Titan 與 Omnitron"
description: "Titan 可獨立運行；Omnitron 則是建構於其上、可依需求選用的高階平台。"
locale: "zh-tw"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan 與 Omnitron {#titan-vs-omnitron}

這是**兩個截然不同的層級**。大多數專案只需**單獨使用 Titan**——它本身就是一套完整的後端框架。**Omnitron 則是選用的**——它是建構於其上的高階平台，負責統一監管、部署與維運多個 Titan 應用程式。

本頁精確劃分兩者的界線，讓你知道該安裝哪些套件、略過哪些套件。

## 一覽 {#at-a-glance}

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

**Titan = 執行時期。** 建構後端、公開 RPC、執行服務。

**Omnitron = 維運平台。** 監管多個後端，並提供維運介面／CLI／代理程式介面。

## 單獨使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一套獨立運作的後端框架**。
你只需使用 Titan 加上所需的模組，就能建構完整的正式環境服務。沒有背景服務（daemon）、沒有額外執行時期、沒有維運管理負擔——就只是一個 Node 程序。

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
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

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

使用以下指令執行：

```bash
node dist/main.js
```

你將獲得**完整功能**：

| 功能 | 來源 |
| ------- | ------------------- |
| 裝飾器 DI | 核心 Titan |
| 支援全部 4 種傳輸協定的**伺服器端 Netron RPC**（HTTP/WS/TCP/Unix） | 核心 Titan（子路徑匯出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 伺服器端驗證中介軟體（JWT、RLS 上下文、速率限制） | 核心 Titan（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多後端伺服器端路由 | 核心 Titan（`titan/netron/multi-backend`） |
| 模組系統 | 核心 Titan |
| 生命週期掛勾（`onInit` / `onStart` / `onStop` / `onDestroy`） | 核心 Titan |
| 優雅關機 | 核心 Titan |
| 資料驗證 | 核心 Titan + zod |
| 跨網路傳輸的具型別錯誤 | 核心 Titan |
| 結構化日誌 | `LoggerModule`（內建） |
| 經結構描述驗證的組態設定 | `ConfigModule`（內建） |
| JWT 驗證 + JWKS | `titan-auth` |
| 資料庫 + RLS + 遷移 | `titan-database` |
| 多層級快取 | `titan-cache` |
| Cron / 定時區間 / 逾時排程 | `titan-scheduler` |
| 適用於 k8s 的健康檢查探針 | `titan-health` |
| 分散式鎖 | `titan-lock` |
| 速率限制 | `titan-ratelimit` |
| 工作者集區／程序管理 | `titan-pm` |
| 指標登錄檔、歷史紀錄與選用的文字匯出 | `titan-metrics` |
| 通知管道與擴充介面規範 | `titan-notifications` |
| 服務探索 | `titan-discovery` |
| 程序內事件匯流排 | `titan-events` |
| 受管 Redis 用戶端 | `titan-redis` |
| 本地與 S3 物件儲存 | `titan-storage` |
| SMTP 寄信程式與 SQL Outbox | `titan-mailer` |
| 文件服務與 MCP 配接器 | `titan-lumen` |
| 以 WAL 為基礎的遙測中繼 | `titan-telemetry-relay` |
| 跨分頁瀏覽器驗證 | `netron-browser` + `AuthenticationClient` |
| 適用於 RPC 的 React Hooks | `netron-react` |
| UI 設計系統 | `prism` |

**這是一套完整的技術堆疊。** 可以在任何程序監管工具下執行：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本質上就是一個 Node 程序。

## Omnitron 額外提供的功能 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**選用的高階平台**，其**內部使用 Titan**（本身就是一個 Titan 應用程式），並負責**監管其他 Titan 應用程式**。

在 Titan 已提供功能的**基礎上**，額外新增：

| 能力 | 說明 |
| ---------- | ------------ |
| **監管** | 在常駐模式下，owner 負責管理應用程式，而 guardian 負責監管後端。[角色邊界](../omnitron/architecture.md#component-map) |
| **多應用程式生命週期** | `omnitron up` 會依宣告式順序（`dependsOn`）啟動一整組 Titan 應用程式 |
| **75 個以上 CLI 子指令** | 針對任何應用程式執行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **網頁主控台（Omnitron Console）** | React + Vite + Prism UI：儀表板、日誌、指標、追蹤、機群檢視、Agent Studio、流程、部署、備份——位於 `http://localhost:9800` |
| **20 個以上管理 RPC 服務** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes`…… |
| **宣告式基礎設施** | 每個應用程式透過 `omnitronConfig` 宣告 Postgres/Redis/S3/自訂背景服務；協調器會在開發環境透過 Docker 或在正式環境透過裸機掛勾完成佈建 |
| **專案 + 堆疊模型** | 同時並排監管多個專案 × 多個環境（dev/staging/prod） |
| **叢集模式** | 支援多節點，具備基於 PostgreSQL 租約的領導者選舉（`leaseTtlMs` 15 秒、`heartbeatInterval` 2 秒）+ 狀態複寫 |
| **機群管理（Fleet）** | 遠端背景服務清單與跨節點操作 |
| **開發環境熱重載** | 檔案監看器會在存檔時自動重建並重啟應用程式 |
| **個別應用程式日誌彙整** | 輪替、保留期限、結構化查詢——`omnitron logs api -f -g error -l warn` |
| **持久化狀態** | 已選取的發行版本與管理性停止狀態在背景服務重啟後仍會保留。[堆疊管理](../omnitron/cli.md#stack-management) |
| **加密密鑰儲存區** | `omnitron secret set/get/list/delete`，支援靜態加密 |
| **備份服務** | 針對受管資料庫執行 `omnitron backup create/restore` |
| **部署工作流程** | 為已註冊的堆疊[預覽並驗證發行版本](../deployment/index.md#preview-the-change) |
| **CI/CD 管線** | 原生一級的管線定義與執行 |
| **Kubernetes 整合** | 從同一套 CLI 執行 `omnitron k8s pods/deploy scale` |
| **節點清單 + 健康監控** | 基於 SSH 的健康檢查與 90 天正常運作時間長條圖 |
| **供 AI 代理程式使用的 MCP 伺服器** | `omnitron kb mcp` 向代理程式公開 62 個具型別的工具（51 個背景服務工具 + 11 個知識庫工具） |
| **知識庫** | 對程式碼庫進行全文檢索與語意搜尋的混合式搜尋 |
| **API 閘道** | 選用的 OpenResty 閘道，具備 Lua 維護模式 |
| **Tor 隱藏服務** | 選用的 `.onion` 位址暴露功能，供維運介面使用 |

它並不是「加料版的 Titan」——而是一個獨立的平台，剛好*使用* Titan 作為它的執行時期基礎層。

## 何時需要 Omnitron {#when-you-need-omnitron}

只要符合以下**任一**情境，就可以考慮採用 Omnitron：

- 需要同時啟動、停止並檢視 **2 個以上 Titan 應用程式**。
- **多環境部署**——不想導入容器編排系統，卻需要在同一台主機上運行 dev / staging / prod 堆疊。
- **多節點機群**——從單一維運介面協調跨機器的應用程式。
- **網頁主控台**——你需要圖形化維運介面，而不僅僅是 CLI。
- **宣告式基礎設施**——只需設定 `omnitronConfig: { database: true, redis: true, s3: true }`，不必親自處理佈建細節。
- **AI 代理程式整合**——透過 `omnitron kb mcp` 讓代理程式操作整個平台。
- **維運層級 RBAC**——在應用程式本身的使用者驗證之上，額外提供三種角色（viewer / operator / admin）。

## 何時不需要 {#when-you-dont}

在以下情況，使用 Omnitron 會顯得**過於繁重**：

- 單台機器上只執行**單一 Titan 應用程式**——直接用 `node dist/main.js` 就夠了。
- **已經容器化**——如果已經由 Docker Compose / Kubernetes / Fly 擔任監管角色，Omnitron 的監管功能會與之重疊。直接在容器中執行 Titan 應用程式即可。
- **邊緣運算／無伺服器架構**——Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 背景服務假設運行環境具備 Node 與 Unix socket，不適用於這些執行時期。
- **單一用途微服務**——單一團隊、單一服務、單一部署。框架層級的額外開銷無法帶來足夠回報。
- **小型專案（≤ 2 個應用程式、單一團隊）**——直接使用 Titan 搭配你偏好的程序管理器會更簡單。

## 遷移路徑 {#migration-paths}

### 從單獨使用 Titan 開始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 之後加入 Omnitron {#add-omnitron-later}

同一個 Titan 應用程式**無須修改程式碼即可**在 Omnitron 下執行。只需加入生態系組態檔：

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

Titan 應用程式的原始碼——`@Service`、`@Module`、`@Public`、商業邏輯與各模組——**完全不需要更動**。原有的 Netron 端點照常運作，用戶端也不用修改任何程式碼就能繼續使用。

### 之後移除 Omnitron {#drop-omnitron-later}

反向操作也同樣簡單：把 `omnitron up` 換回 `node dist/main.js`（採用原本 `main.ts` 風格的啟動方式），或改交由容器編排系統接管。Titan 依然能正常運行。

## 成本比較 {#cost-comparison}

| 考量面向 | 單獨使用 Titan | Titan + Omnitron |
| ------- | ----------- | ---------------- |
| 執行時期套件常駐大小 | 每個應用程式約 ~5–15 MB | 額外 + 背景服務 ~50 MB |
| 啟動時間 | 數秒（視模組而定） | 額外 + 背景服務 ~1–2 秒 |
| 維運學習曲線 | 閱讀 Titan 文件 | 閱讀 Titan + Omnitron CLI 文件 |
| 維運介面 | 程序管理器 + DB/Redis 託管 | 背景服務 + 維運 UI |
| 開發環境熱重載 | `tsx watch` / `nodemon` | 內建於 `omnitron up` |
| 日誌彙整 | stdout → 日誌轉送器 | 內建環狀緩衝區 + 日誌輪替 |
| 多應用程式監管 | 由你的容器編排系統負責 | 內建 |
| 組態管理 | 不需要 `omnitron.config.ts` | 透過 `omnitron.config.ts` 宣告生態系 |

## 文件對各層級的涵蓋範圍 {#what-the-docs-cover-for-each}

| 章節 | 層級 |
| ------- | ----- |
| [Titan 概觀](../titan/overview.md) | Titan 核心 |
| [Titan 模組](../titan/modules) | 官方模組套件——全數皆可不依賴 Omnitron 單獨使用 |
| [前端 / Netron](../frontend/netron) | 瀏覽器端；無論後端是單獨使用 Titan 或由 Omnitron 監管皆可運作 |
| [Omnitron 概觀](../omnitron/overview.md) | Omnitron 專屬 |
| [Omnitron CLI](../omnitron/cli.md) | 75 個以上指令——僅在使用 Omnitron 時相關 |
| [部署指南](../deployment) | 涵蓋雙層級——分別說明單獨使用 Titan 與 Omnitron 監管的安裝路徑 |
| [教學課程](../tutorial) | 使用 Titan 建構應用；最後一步以 Docker Compose 部署，並使用 `@omnitron-dev/omnitron/migration` 執行獨立遷移（無須 Omnitron 背景服務） |

## 實際數據 {#real-numbers}

以下為小型專案的參考基準（單一 Titan 應用程式、單一 Postgres、兩個 HTTP 路由——進行容量規劃前請務必依據自身工作負載與硬體實測）：

| 配置方式 | 參考記憶體用量 | 參考啟動時間 | 組態行數 |
| ----- | -------------- | -------------------- | --------------- |
| 單獨使用 Titan，`node dist/main.js` | ~80 MB | ~1.5 秒 | ~15 行（`main.ts`） |
| Titan + Omnitron 背景服務 | ~130 MB（應用程式 + 背景服務） | ~2.5 秒 | + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

對於單一應用程式而言，背景服務的額外開銷相當明顯；但在同一台主機上運行多個應用程式時，單一背景服務即可統一監管所有應用程式，無須為每個服務各自重複建立監管機制。

## 懶人包 {#tldr}

**Titan 是框架。你多半需要它。**

**Omnitron 是平台。你一開始多半不需要它——直到需求出現為止。**

| 你的需求是…… | 建議採用 |
| --------- | --- |
| 單一 Titan 應用程式 | 單獨使用 Titan + 你的程序管理器 |
| 同一個儲存庫中有 2–5 個 Titan 應用程式 | Titan +（PM2 或 Docker Compose 或 Omnitron） |
| 多環境／多節點 | Omnitron |
| 需要維運 UI + CLI + 供代理程式使用的 MCP | Omnitron |
| 邊緣運算／無伺服器架構 | 單獨使用 Titan（Omnitron 不適用） |
| 極大規模架構 | Titan + Kubernetes（k8s 內部可視需求選用 Omnitron） |

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — Titan 如何進行組合
- [設計原則](./principles.md) — 兩層架構背後的設計準則
- [方案比較](../comparison.md) — 整套技術堆疊與其他替代方案的比較
- [Omnitron 概觀](../omnitron/overview.md) — 若你已決定要採用 Omnitron
- [部署](../deployment) — 兩種架構各自的發佈方式
