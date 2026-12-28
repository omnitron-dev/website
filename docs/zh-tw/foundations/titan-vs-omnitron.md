---
sidebar_position: 4
id: "zh-tw/foundations/titan-vs-omnitron"
slug: "/zh-tw/docs/foundations/titan-vs-omnitron"
title: "Titan 與 Omnitron"
description: "Titan 可獨立執行。Omnitron 則是建構於其上的可選高階平台。"
locale: "zh-tw"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan 與 Omnitron {#titan-vs-omnitron}

這是**兩個截然不同的層級**。大多數專案僅需**單獨使用 Titan**——它本身就是一套完整的後端框架。**Omnitron 則是可選用的**——它是一個高階平台，用來協同監管、部署與維運多個 Titan 應用程式。

本頁面將明確劃分兩者的界線，讓您清楚知道該安裝哪些元件、又可以略過哪些部分。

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

**Titan = 執行時期（Runtime）。**建構後端服務、公開 RPC 介面並執行。

**Omnitron = 維運平台（Operator）。**監管多個後端服務，並提供維運介面／CLI／代理程式介面。

## 單獨使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是**一套自給自足的後端框架**。您只需使用 Titan 搭配所需的模組，即可建構完整的正式環境服務。無需守護程序、無需額外執行時期，也沒有維運管理層的負擔——就只是一個單純的 Node 程序。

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
process.on('SIGTERM', () => app.stop());
```

執行方式：

```bash
node dist/main.js
```

您將獲得**完整的功能**：

| 功能 | 來源 |
| ------- | ------------------- |
| 裝飾器相依注入（Decorator DI） | Titan 核心 |
| **伺服器端 Netron RPC**，包含全部 4 種傳輸層（HTTP/WS/TCP/Unix） | Titan 核心（子路徑匯出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 伺服器端驗證中介軟體（JWT、RLS 上下文、速率限制） | Titan 核心（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多後端伺服器端路由 | Titan 核心（`titan/netron/multi-backend`） |
| 模組系統 | Titan 核心 |
| 生命週期掛勾（`onInit` / `onStart` / `onStop` / `onDestroy`） | Titan 核心 |
| 優雅關機（Graceful shutdown） | Titan 核心 |
| 資料驗證 | Titan 核心 + zod |
| 透過網路傳輸的強型別錯誤 | Titan 核心 |
| 結構化日誌記錄 | `LoggerModule`（內建） |
| 經過結構描述驗證的組態設定 | `ConfigModule`（內建） |
| JWT 驗證 + JWKS | `titan-auth` |
| 資料庫 + RLS + 遷移 | `titan-database` |
| 多層級快取 | `titan-cache` |
| 排程工作 / 定時區間 / 逾時控制 | `titan-scheduler` |
| 適用於 k8s 的健康狀態探針 | `titan-health` |
| 分散式鎖 | `titan-lock` |
| 速率限制 | `titan-ratelimit` |
| 工作執行緒池 / 程序管理 | `titan-pm` |
| 指標登錄、歷史紀錄與可選的文字匯出 | `titan-metrics` |
| 通知管道與擴充合約 | `titan-notifications` |
| 服務探索 | `titan-discovery` |
| 程序內事件匯流排 | `titan-events` |
| 跨分頁瀏覽器驗證 | `netron-browser` + `AuthenticationClient` |
| RPC 專用 React hooks | `netron-react` |
| UI 設計系統 | `prism` |

**這是一套完整的技術堆疊。**您可以將它運行在任何程序監管器之下：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本質上就是一個 Node 程序。

## Omnitron 提供的額外功能 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是**一個可選的高階平台**，其**內部使用 Titan**（它本身就是一個 Titan 應用程式），並負責**監管其他 Titan 應用程式**。

在 Titan 已提供的能力**之上**，Omnitron 額外增加了：

| 能力 | 說明 |
| ---------- | ------------ |
| **監管機制** | 在常駐模式下，由 owner 管理應用程式，並由 guardian 監管後端服務。[角色邊界](../omnitron/architecture.md#component-map) |
| **多應用程式生命週期** | `omnitron up` 會依據宣告式相依順序（`dependsOn`）啟動一整組 Titan 應用程式 |
| **75+ 個 CLI 子命令** | 可對任何應用程式執行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 控制台（Omnitron Console）** | React + Vite + Prism UI：提供儀表板、日誌、指標、追蹤、機群檢視與 MCP——位於 `http://localhost:9800` |
| **20+ 個管理用 RPC 服務** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes` 等 |
| **宣告式基礎設施** | 每個應用程式的 `omnitronConfig` 可宣告 Postgres/Redis/S3/自訂守護程序；協調器會透過 Docker（開發環境）或裸機掛勾（正式環境）進行佈建 |
| **專案 + 堆疊模型** | 在同一環境中並行監管多個專案 × 多個環境（dev/staging/prod） |
| **叢集模式** | 支援多節點，具備簡化版 Raft 領導者選舉與狀態複製 |
| **機群（Fleet）** | 遠端守護程序清冊與跨節點操作 |
| **開發模式熱重載** | 檔案監看器會在儲存變更時自動重新建置並重啟應用程式 |
| **各應用程式日誌彙整** | 輪替、保留原則與結構化查詢——`omnitron logs api -f -g error -l warn` |
| **持久化狀態** | 選定的發布版本與管理性停止狀態在守護程序重啟後依然保留。[堆疊管理](../omnitron/cli.md#stack-management) |
| **加密密鑰儲存區** | `omnitron secret set/get/list/delete`，具備靜態加密保護 |
| **備份服務** | 為受管資料庫提供 `omnitron backup create/restore` |
| **部署工作流程** | 為已註冊的堆疊提供[預覽並驗證發布版本](../deployment/index.md#preview-the-change) |
| **CI/CD 管線** | 一級公民等級的管線定義與執行能力 |
| **Kubernetes 整合** | 從同一套 CLI 執行 `omnitron k8s pods/deploy scale` |
| **節點清冊 + 健康監控** | 基於 SSH 的健康檢查與 90 天正常運作時間長條圖 |
| **供 AI 代理使用的 MCP 伺服器** | `omnitron kb mcp` 向代理程式公開 62 個強型別工具（51 個守護程序工具 + 11 個知識庫工具） |
| **知識庫** | 程式碼庫的混合式全文檢索與語意搜尋 |
| **API 閘道** | 可選的 OpenResty 閘道，具備 Lua 維護模式 |
| **Tor 隱藏服務** | 可選的 `.onion` 介面暴露，用於維運管理平面 |

它並不是「加了額外功能的 Titan」——而是一個獨立的平台，恰好*使用* Titan 作為其執行時期基底。

## 何時需要 Omnitron {#when-you-need-omnitron}

當符合以下**任一**情況時，請選用 Omnitron：

- **≥ 2 個 Titan 應用程式**需要同時啟動、停止與檢視。
- **多環境**——需要在同一台主機上運行 dev / staging / prod 堆疊，而不想引入容器編排系統。
- **多節點機群**——需要從單一維運介面協調跨機器的應用程式。
- **Web 控制台**——您需要視覺化的維運介面，而不僅僅是 CLI。
- **宣告式基礎設施**——透過 `omnitronConfig: { database: true, redis: true, s3: true }` 即可完成設定，無須手動處理佈建。
- **AI 代理整合**——透過 `omnitron kb mcp` 讓代理程式驅動整個平台。
- **維運層級 RBAC**——在您應用程式原有的使用者驗證之上，額外提供三種角色（viewer / operator / admin）。

## 何時不需要 {#when-you-dont}

在以下情況中，使用 Omnitron 屬於**過度設計**：

- **單一 Titan 應用程式**運行於單台主機——使用 `node dist/main.js` 就已足夠。
- **已經容器化**——若您已使用 Docker Compose / Kubernetes / Fly 作為監管層，Omnitron 的監管功能會與之重疊。直接將 Titan 應用程式運行於容器中即可。
- **邊緣運算 / 無伺服器（Serverless）**——Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 守護程序假設環境具備 Node 與 Unix sockets，並不適用於這些執行時期。
- **單一用途微服務**——單一團隊、單一服務、單一部署。平台本身帶來的額外開銷不符合效益。
- **小型專案（≤ 2 個應用程式、單一團隊）**——使用 Titan 搭配您偏好的程序管理器會更簡單。

## 遷移路徑 {#migration-paths}

### 從單獨使用 Titan 開始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 日後加入 Omnitron {#add-omnitron-later}

同一個 Titan 應用程式**無需修改程式碼即可**在 Omnitron 下運行。只需加入生態系組態檔：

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

Titan 應用程式的原始碼——`@Service`、`@Module`、`@Public`、商業邏輯與各模組——**完全不需要更動**。相同的 Netron 端點照常運作，用戶端也無需修改即可繼續使用。

### 日後移除 Omnitron {#drop-omnitron-later}

反向遷移同樣輕鬆：將 `omnitron up` 替換為 `node dist/main.js`（使用原本 `main.ts` 風格的啟動方式），或改用您的容器編排器即可。Titan 會照常持續運行。

## 成本比較 {#cost-comparison}

| 考量項目 | 單獨使用 Titan | Titan + Omnitron |
| ------- | ----------- | ---------------- |
| 執行時期套件大小 | 每個應用程式常駐約 5–15 MB | 額外加上守護程序約 50 MB |
| 啟動時間 | 數秒（視模組而定） | 額外加上守護程序約 1–2 秒 |
| 維運學習曲線 | 閱讀 Titan 文件 | 閱讀 Titan + Omnitron CLI |
| 維運操作介面 | 程序管理器 + DB/Redis 代管 | 守護程序 + 維運 UI |
| 開發熱重載 | `tsx watch` / `nodemon` | 內建於 `omnitron up` |
| 日誌彙整 | stdout → 日誌轉送器 | 內建環狀緩衝區 + 日誌輪替 |
| 多應用程式監管 | 您既有的容器編排器 | 內建 |
| 組態管理 | 不需要 `omnitron.config.ts` | 由 `omnitron.config.ts` 宣告整個生態系 |

## 文件對兩者的涵蓋範圍 {#what-the-docs-cover-for-each}

| 章節 | 層級 |
| ------- | ----- |
| [Titan 概觀](../titan/overview.md) | Titan 核心 |
| [Titan 模組](../titan/modules) | 官方模組套件——皆可不依賴 Omnitron 單獨使用 |
| [前端 / Netron](../frontend/netron) | 瀏覽器端；無論後端是單獨使用 Titan 還是由 Omnitron 監管皆可運作 |
| [Omnitron 概觀](../omnitron/overview.md) | Omnitron 專屬 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ 個命令——僅在使用 Omnitron 時相關 |
| [部署指南](../deployment) | 涵蓋兩層——包含單獨 Titan 與受 Omnitron 監管的安裝路徑 |
| [教學](../tutorial) | 使用 Titan 建置；最後一步加入 Docker（不含 Omnitron） |

## 實際數據 {#real-numbers}

以一個小型專案為例（單一 Titan 應用程式、單一 Postgres、兩個 HTTP 路由）：

| 配置 | 記憶體（RAM） | 啟動時間 | 組態程式碼行數 |
| ----- | --- | --------- | --------------- |
| 單獨使用 Titan，`node dist/main.js` | 約 80 MB | 1.5 秒 | 約 15 行（`main.ts`） |
| Titan + Omnitron 守護程序 | 約 130 MB（80 + 50 守護程序） | 2.5 秒 | 額外 + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

若只有 1 個應用程式：這樣的比例並不划算。但若有 5 個應用程式：只需同一個守護程序，總計約 150 MB，相較之下若每個應用程式各自重複建立監管機制則需要 5 × 80 = 400 MB。

## 總結 {#tldr}

**Titan 是框架。您很可能需要它。**

**Omnitron 是平台。您很可能不需要它——直到真正需要為止。**

| 您的情境… | 建議選用 |
| --------- | --- |
| 單一 Titan 應用程式 | 單獨使用 Titan + 您的程序管理器 |
| 單一儲存庫中有 2–5 個 Titan 應用程式 | Titan +（PM2 或 Docker Compose 或 Omnitron） |
| 多環境 / 多節點 | Omnitron |
| 需要維運 UI + CLI + 供代理程式使用的 MCP | Omnitron |
| 邊緣運算 / Serverless | 單獨使用 Titan（Omnitron 不適用） |
| 最大化規模需求 | Titan + Kubernetes（k8s 內部可選用 Omnitron） |

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) —— Titan 如何組合運作
- [設計原則](./principles.md) —— 兩個層級背後的設計準則
- [比較](../comparison.md) —— 整套技術堆疊與其他替代方案的比較
- [Omnitron 概觀](../omnitron/overview.md) —— 當您決定採用 Omnitron 時
- [部署](../deployment) —— 兩種方式各自的發布流程
