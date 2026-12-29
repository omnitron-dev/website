---
sidebar_position: 4
id: "zh-tw/foundations/titan-vs-omnitron"
slug: "/zh-tw/docs/foundations/titan-vs-omnitron"
title: "Titan 與 Omnitron 的比較"
description: "Titan 可獨立執行；Omnitron 則是建構於其上的選用高階平台。"
locale: "zh-tw"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan 與 Omnitron 的比較 {#titan-vs-omnitron}

這兩者是**截然不同的兩個層級**。多數專案只會單獨使用 **Titan**——它本身就是一套完整的後端框架。而 **Omnitron 則是選用（opt-in）的**——一個用來統一監管、部署與維運多個 Titan 應用程式的高階平台。

本頁將明確劃分兩者的界線，讓您清楚知道哪些需要安裝、哪些可以略過。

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

**Titan = 執行時期核心。** 建置後端、公開 RPC 介面並執行服務。

**Omnitron = 維運平台。** 監管多個後端服務，並提供維運介面 UI / CLI / 代理程式介面。

## 單獨使用 Titan（不含 Omnitron） {#titan-alone-no-omnitron}

`@omnitron-dev/titan` 是一套**自給自足的後端框架**。您只需使用 Titan 搭配所需的模組，即可建置完整的正式環境服務。無須常駐程式（daemon）、無須額外執行時期、也無維運架構負擔——就只是一個單純的 Node 程序。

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

執行方式：

```bash
node dist/main.js
```

您將獲得**完整功能**：

| 功能 | 來源 |
| ---- | ---- |
| 裝飾器 DI（相依性注入） | 核心 Titan |
| **伺服器端 Netron RPC**，完整支援 4 種傳輸協定（HTTP/WS/TCP/Unix） | 核心 Titan（子路徑匯出：`titan/netron`、`titan/netron/transport/{http,websocket,tcp,unix}`） |
| 伺服器端驗證中介軟體（JWT、RLS 上下文、速率限制） | 核心 Titan（`titan/netron/auth`、`titan/netron/transport/http/middleware`） |
| 多後端伺服器端路由 | 核心 Titan（`titan/netron/multi-backend`） |
| 模組系統 | 核心 Titan |
| 生命週期掛鉤（`onInit` / `onStart` / `onStop` / `onDestroy`） | 核心 Titan |
| 優雅關機 | 核心 Titan |
| 資料驗證 | 核心 Titan + zod |
| 跨網路傳輸的強型別錯誤 | 核心 Titan |
| 結構化日誌 | `LoggerModule`（內建） |
| 經 Schema 驗證的設定管理 | `ConfigModule`（內建） |
| JWT 驗證 + JWKS | `titan-auth` |
| 資料庫 + RLS + 資料庫遷移 | `titan-database` |
| 多層級快取 | `titan-cache` |
| Cron 排程 / 間隔 / 逾時任務 | `titan-scheduler` |
| 適用於 k8s 的健康狀態探針 | `titan-health` |
| 分散式鎖 | `titan-lock` |
| 速率限制 | `titan-ratelimit` |
| 工作者集區 / 程序管理 | `titan-pm` |
| 指標登錄檔、歷史紀錄與選用純文字匯出 | `titan-metrics` |
| 通知管道與擴充合約 | `titan-notifications` |
| 服務探索 | `titan-discovery` |
| 程序內事件匯流排 | `titan-events` |
| 受管 Redis 用戶端 | `titan-redis` |
| 本機與 S3 物件儲存 | `titan-storage` |
| SMTP 寄信器與 SQL Outbox | `titan-mailer` |
| 文件服務與 MCP 配接器 | `titan-lumen` |
| WAL 備援的遙測中繼器 | `titan-telemetry-relay` |
| 跨分頁瀏覽器身分驗證 | `netron-browser` + `AuthenticationClient` |
| 用於 RPC 的 React Hooks | `netron-react` |
| UI 設計系統 | `prism` |

**這是一套完整的技術堆疊。** 您可以將它交由任何程序監管工具執行：PM2、systemd、Docker、Kubernetes、Fly、Railway、Render——Titan 本質上就是一個單純的 Node 程序。

## Omnitron 所增加的能力 {#what-omnitron-adds}

`@omnitron-dev/omnitron` 是一個**選用的高階平台**，其**內部同樣使用 Titan**（它本身就是一個 Titan 應用程式），並負責**監管其他 Titan 應用程式**。

在 Titan 原有功能的**基礎之上**，額外提供：

| 能力 | 說明 |
| ---- | ---- |
| **監管架構** | 在常駐模式（resident mode）下，由 owner 管理應用程式，並由 guardian 監管後端服務。[角色邊界](../omnitron/architecture.md#component-map) |
| **多應用程式生命週期** | `omnitron up` 可依照宣告式相依順序（`dependsOn`）啟動一整組 Titan 應用程式 |
| **75+ 個 CLI 子命令** | 針對任意應用程式執行 `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web 主控台（Omnitron Console）** | React + Vite + Prism UI：儀表板、日誌、指標、追蹤、機群檢視、MCP——位於 `http://localhost:9800` |
| **20+ 個管理 RPC 服務** | `OmnitronDaemon`、`OmnitronAuth`、`OmnitronDeploy`、`OmnitronFleet`、`OmnitronSecrets`、`OmnitronBackups`、`OmnitronPipelines`、`OmnitronKubernetes`、`OmnitronLogs`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronAlerts`、`OmnitronNodes`…… |
| **宣告式基礎設施** | 每個應用程式的 `omnitronConfig` 可宣告 Postgres/Redis/S3/自訂常駐程式；協調器會透過 Docker（開發環境）或裸機掛鉤（正式環境）自動佈建 |
| **專案 + 堆疊模型** | 在同一處並排監管多個專案 × 多個環境（dev/staging/prod） |
| **叢集模式** | 支援多節點架構，具備基於 PostgreSQL 租約的領袖選舉（`leaseTtlMs` 15 秒、`heartbeatInterval` 2 秒）與狀態複寫 |
| **機群管理（Fleet）** | 遠端常駐程式清冊與跨節點操作 |
| **開發模式熱重載** | 檔案監看器會在存檔時自動重建並重啟應用程式 |
| **個別應用程式日誌彙整** | 日誌輪替、保留原則與結構化查詢——`omnitron logs api -f -g error -l warn` |
| **持久化狀態** | 已選定的發行版本與管理員手動停止狀態在常駐程式重啟後仍會保留。[堆疊管理](../omnitron/cli.md#stack-management) |
| **加密密鑰儲存區** | `omnitron secret set/get/list/delete`，具備靜態加密保護 |
| **備份服務** | 針對受管資料庫執行 `omnitron backup create/restore` |
| **部署工作流程** | 為已註冊的堆疊[預覽並驗證發行版本](../deployment/index.md#preview-the-change) |
| **CI/CD 管線** | 原生的一級管線定義與執行能力 |
| **Kubernetes 整合** | 透過同一套 CLI 執行 `omnitron k8s pods/deploy scale` |
| **節點清冊 + 健康監控** | 基於 SSH 的健康檢查、90 天運作時間長條圖 |
| **AI 代理程式專用 MCP 伺服器** | `omnitron kb mcp` 向代理程式公開 60 個強型別工具（49 個常駐程式工具 + 11 個知識庫工具） |
| **知識庫** | 結合全文檢索與語意搜尋的程式碼庫混合搜尋 |
| **API 閘道器** | 選用的 OpenResty 閘道器，支援 Lua 維護模式 |
| **Tor 隱藏服務** | 選用透過 `.onion` 位址公開維運介面 |

它並不是「加料版的 Titan」，而是一個獨立的平台，只是剛好*採用* Titan 作為其執行時期底層基礎。

## 何時需要 Omnitron {#when-you-need-omnitron}

當符合以下**任一**情境時，建議採用 Omnitron：

- **≥ 2 個 Titan 應用程式**需要一起啟動、停止與檢視。
- **多環境管理**——希望在同一部主機上運行 dev / staging / prod 堆疊，而無須引入容器編排系統。
- **多節點機群**——從單一維運介面協調跨機器的應用程式。
- **Web 主控台**——除了 CLI 之外，您還需要視覺化的維運介面。
- **宣告式基礎設施**——只需設定 `omnitronConfig: { database: true, redis: true, s3: true }`，即可免去手動佈建的繁瑣步驟。
- **AI 代理程式整合**——透過 `omnitron kb mcp` 讓代理程式直接操作平台。
- **維運層級的 RBAC**——在您應用程式原有的使用者權限驗證之上，額外提供三種角色（viewer / operator / admin）。

## 何時不需要 Omnitron {#when-you-dont}

以下情境使用 Omnitron 會**過度設計（overkill）**：

- **單一 Titan 應用程式**運行在單一主機上——直接執行 `node dist/main.js` 就足夠了。
- **已經容器化**——如果您的監管工具已是 Docker Compose / Kubernetes / Fly，Omnitron 的監管機制會與之重疊；請直接在容器中執行 Titan 應用程式即可。
- **邊緣運算 / 無伺服器（Serverless）**——如 Cloudflare Workers、Deno Deploy、AWS Lambda。Omnitron 常駐程式假設執行環境具備 Node 與 Unix Socket，並不適合這類執行時期。
- **單一用途微服務**——一個團隊、一個服務、單一部署，引入平台的負擔無法回收效益。
- **小型專案（≤ 2 個應用程式、單一團隊）**——直接搭配您偏好的程序管理工具使用 Titan 會更簡單。

## 遷移路徑 {#migration-paths}

### 從單獨使用 Titan 開始 {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### 事後加入 Omnitron {#add-omnitron-later}

同一個 Titan 應用程式**無須修改程式碼即可**在 Omnitron 下運行，只需補上生態系設定檔：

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

Titan 應用程式的原始碼——包含 `@Service`、`@Module`、`@Public`、商業邏輯與各模組——**完全不需要更動**。原有的 Netron 端點照常運作，用戶端也無須任何修改即可繼續連線。

### 事後移除 Omnitron {#drop-omnitron-later}

反向遷移同樣簡單：只要將 `omnitron up` 換回 `node dist/main.js`（採用原本 `main.ts` 風格的啟動方式），或改用您的容器編排工具，Titan 就能繼續正常運作。

## 成本比較 {#cost-comparison}

| 考量項目 | 單獨使用 Titan | Titan + Omnitron |
| -------- | -------------- | ---------------- |
| 執行時期資源佔用 | 每個應用程式常駐約 5–15 MB | + 常駐程式約 50 MB |
| 啟動時間 | 數秒（視模組數量而定） | + 常駐程式約 1–2 秒 |
| 維運學習曲線 | 閱讀 Titan 文件即可 | 需閱讀 Titan + Omnitron CLI 文件 |
| 維運介面 | 程序管理工具 + DB/Redis 託管 | 常駐程式 + 維運 UI |
| 開發環境熱重載 | `tsx watch` / `nodemon` | `omnitron up` 內建支援 |
| 日誌彙整 | stdout → 日誌轉送工具 | 內建環狀緩衝區與輪替機制 |
| 多應用程式監管 | 仰賴您的容器編排工具 | 內建支援 |
| 設定管理 | 不需要 `omnitron.config.ts` | 透過 `omnitron.config.ts` 宣告整個生態系 |

## 各章節文件涵蓋範圍 {#what-the-docs-cover-for-each}

| 章節 | 層級 |
| ---- | ---- |
| [Titan 概觀](../titan/overview.md) | Titan 核心 |
| [Titan 模組](../titan/modules) | 官方模組套件——皆可不依賴 Omnitron 獨立使用 |
| [前端 / Netron](../frontend/netron) | 瀏覽器端；無論後端是單獨使用 Titan 或由 Omnitron 監管皆適用 |
| [Omnitron 概觀](../omnitron/overview.md) | Omnitron 專屬 |
| [Omnitron CLI](../omnitron/cli.md) | 75+ 個命令——僅在使用 Omnitron 時適用 |
| [部署指南](../deployment) | 涵蓋雙層級——包含單獨使用 Titan 與 Omnitron 監管的安裝路徑 |
| [教學課程](../tutorial) | 以 Titan 建置；最後一步使用 Docker Compose 部署，並透過 `@omnitron-dev/omnitron/migration` 執行獨立資料庫遷移（不含 Omnitron 常駐程式） |

## 實測參考數據 {#real-numbers}

以下為小型專案的參考基準（單一 Titan 應用程式、單一 Postgres、兩個 HTTP 路由——規劃規格前請務必依據實際工作負載與硬體環境實測）：

| 部署配置 | 參考記憶體用量 | 參考啟動時間 | 設定檔行數 |
| -------- | -------------- | ------------ | ---------- |
| 單獨使用 Titan，`node dist/main.js` | 約 80 MB | 約 1.5 秒 | 約 15 行（`main.ts`） |
| Titan + Omnitron 常駐程式 | 約 130 MB（應用程式 + 常駐程式） | 約 2.5 秒 | + 20 行（`omnitron.config.ts` + `bootstrap.ts`） |

對於單一應用程式而言，常駐程式的額外開銷相當明顯；但在同一部主機上運行多個應用程式時，只需一個常駐程式即可統一監管所有服務，而不必為每個服務重複建立監管機制。

## 重點摘要 {#tldr}

**Titan 是框架，您多半會需要它。**

**Omnitron 是平台，您通常不需要它——直到真正需要為止。**

| 您的情境… | 建議方案 |
| --------- | -------- |
| 單一 Titan 應用程式 | 單獨使用 Titan + 您的程序管理工具 |
| 同一個儲存庫中有 2–5 個 Titan 應用程式 | Titan +（PM2 或 Docker Compose 或 Omnitron） |
| 多環境 / 多節點 | Omnitron |
| 需要維運 UI + CLI + 供代理程式使用的 MCP | Omnitron |
| 邊緣運算 / 無伺服器 | 單獨使用 Titan（Omnitron 不適用） |
| 極大規模架構 | Titan + Kubernetes（k8s 內部可選用 Omnitron） |

## 延伸閱讀 {#see-also}

- [架構設計](./architecture.md) — Titan 如何進行組合架構
- [核心原則](./principles.md) — 兩個層級背後的設計準則
- [方案比較](../comparison.md) — 整套技術堆疊與其他替代方案的比較
- [Omnitron 概觀](../omnitron/overview.md) — 若您已決定採用 Omnitron
- [部署指南](../deployment) — 兩種架構各自的部署發佈方式
