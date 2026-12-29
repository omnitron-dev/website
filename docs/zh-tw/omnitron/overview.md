---
sidebar_position: 1
id: "zh-tw/omnitron/overview"
slug: "/zh-tw/docs/omnitron/overview"
title: "維運概覽"
description: "使用監控程式在您掌控的基礎設施上執行專案、管理節點、自動化工作並復原應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# 使用 Omnitron 進行維運 {#operating-with-omnitron}

Omnitron 的監控程式可在您掌控的機器上管理專案、程序、發行版本與基礎設施。其 CLI、Console 與代理程式整合皆使用同一個控制平面。Titan 應用程式也可以直接在 Node.js 下執行。[執行時期與監控程式職責](../foundations/titan-vs-omnitron.md)

在常駐模式（resident mode）下，後端（backend）、擁有者（owner）與守護程式（guardian）各自負責不同工作。[架構圖解](./architecture.md)會追蹤命令在它們之間的流向、說明 Console 的執行欄位，並展示節點如何組成私有叢集。[所有權指南](../foundations/privacy.md)則說明了資料邊界。

[套件登錄庫允許公開讀取](../getting-started/package-registry.md#access)。若要進行全域安裝，請明確指定該登錄庫。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

如果您已經有正在執行的控制器，請先從[唯讀狀態檢查](./cli.md#check-a-running-node)開始。若是全新安裝，請在執行 `omnitron up` 前檢視其設定。啟動背景服務時，也可能會同時啟動已設定的堆疊（stack）。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

當 [Web 主控台](./console.md)正在執行時，請使用 `omnitron webapp open` 開啟它。若要即時查看新的日誌項目，請在日誌命令加上 `--follow`。

## 功能一覽 {#what-you-get}

| 層級 | 職責 |
| ----- | -------------- |
| **CLI** | 單一 `omnitron` 進入點，用於管理應用程式、堆疊、部署、基礎設施、診斷與後端更新。 |
| **Daemon** | 具備持久化本地狀態的強型別 Netron 控制平面。耦合模式（coupled mode）直接擁有應用程式；常駐模式則將其保留在獨立的擁有者中。 |
| **協調器（Orchestrator）** | 每個應用程式的啟動管線：TS 編譯 / 模組載入 / fork 程序 / 連接 DI / 啟動生命週期 / 開發模式下監看檔案 |
| **程序樹（Process tree）** | 您宣告的每個 `IProcessEntry` 對應一個作業系統程序；每個程序具備 ≥ 1 個執行個體；支援指數退避自動重啟 |
| **服務（Services）** | 受角色保護的 daemon RPC，提供驗證、部署、叢集清冊、機密資訊、基礎設施與診斷功能。可用性取決於 daemon 角色。 |
| **Agent Studio** | 將配接器連線至專案聊天室、指派工作並保留共享筆記。[與團隊協作](./studio.md#team-room) |
| **Flows** | 預覽事件、審查圖表修訂版本並檢查其傳遞狀態。[建置磁碟空間監控](./flows.md#disk-space) |
| **Webapp** | React + Vite 單頁式主控台 — 採用相同的 RPC 介面；位於 `apps/omnitron/webapp/` |
| **基礎設施（Infrastructure）** | 透過 Docker（開發環境）或裸機掛鉤（正式環境）佈建 Postgres / Redis / S3 相容 / 自訂容器 |
| **MCP** | 內建 Model Context Protocol 介面 — 讓代理程式（IDE 助理、CI 機器人）讀取狀態並觸發操作 |

## 何時使用 Omnitron {#when-you-reach-for-omnitron}

- **執行專案。** 註冊儲存庫、選擇其應用程式，並為每個環境宣告堆疊。[專案與堆疊](./projects.md)
- **管理節點或叢集。** 追蹤生命週期命令如何經過後端與擁有者，然後檢查實際執行該命令的主機。[節點架構](./architecture.md)
- **委派或自動化工作。** 在 [Studio](./studio.md#team-room) 中為專案團隊指派明確範圍的任務，或將主機事件連線至經過明確審查的 [Flow](./flows.md)。
- **調查故障。** [在 Console 中追蹤健康狀態警告](./console.md#read-a-warning)，並將應用程式與其最新觀測紀錄進行比較。[維運診斷](./diagnostics.md)

## 心智模型 {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

此圖表顯示**常駐模式（resident mode）**：由擁有者保留應用程式，同時由守護程式替換後端。在預設的耦合模式（coupled mode）中，後端也同時擁有應用程式的生命週期。從耦合模式切換至常駐模式需要進行一次初始應用程式重啟；之後相容的後端交接便能保留這些程序。請參閱[後端替換](./backend-handoff.md)。

一般的 CLI 呼叫屬於短生命週期的 RPC 用戶端。而追蹤（follow）與監看（watch）命令則會在操作者需要的期間內持續維持其連線或輪詢迴圈。

## 檔案系統配置 {#filesystem-layout}

預設情況下，Omnitron 會將其控制平面檔案儲存在 `~/.omnitron/`。設定 `OMNITRON_HOME` 可選取其他執行個體目錄。以下為部分配置結構：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理 Socket
- `daemon.pid` — 後端程序識別碼
- `data/`
  - `daemon-state.db` — 登錄資訊、加密機密保存庫（`state_kv`）、執行意圖與持久化狀態
  - `application-logs.sqlite` — 應用程式日誌傳遞日誌
  - `backend-logs.sqlite` — 後端日誌傳遞日誌
- `runtime/`
  - `releases/` — 經過驗證並已安裝的後端執行時期
- `execution/` — 常駐擁有者與守護程式控制檔案
- `secrets.enc` — 舊版一次性機密資訊匯入檔案（於首次載入時遷移至 `daemon-state.db` 並取消連結）
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤日誌
- `projects/` — 專案與堆疊狀態，包含應用程式日誌封存
- `backups/` — 資料庫傾印與擷取的資源封存
:::

目前的狀態儲存為 SQLite；`state.json` 僅作為舊版安裝的匯入來源。備份會使用所選 `OMNITRON_HOME` 下的 `backups/`，沒有另外的備份目錄設定。專案建置、容器磁碟區（volume）與原生服務定義則各有其位置。[可觀測性指南](./observability.md#putting-it-together--what-the-daemon-stores)說明了查詢儲存、傳遞日誌與日誌封存之間的區別。

## 預設端點 {#default-endpoints}

| 平面 | 端點 | 用途 |
| ----- | -------- | ------- |
| 管理（Management） | `unix://~/.omnitron/daemon.sock`（權限模式 `0o600`，僅限擁有者） | CLI ↔ daemon — `OmnitronDaemon` 服務與其餘內建服務 |
| TCP | 預設為 `tcp://127.0.0.1:9700` | 經驗證的 daemon RPC；可設定繫結位址以供遠端存取 |
| Console | 預設為 `http://localhost:9800` | 瀏覽器介面；發佈與後端端點遵循所設定的閘道 |

Unix socket 是**信任邊界** — 僅限擁有者存取的檔案權限使本機 CLI 呼叫具備隱式驗證（implicit-auth）。TCP 與 HTTP 則需要 JWT。

## 最小化的 `omnitron.config.ts` {#a-minimal-omnitronconfigts}

位於儲存庫根目錄的單一設定檔：

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

每個應用程式的 `bootstrap.ts` 都會匯出一個 `defineSystem(...)`，用來宣告**程序**（每個 `IProcessEntry` 對應一個作業系統程序）。

## 應用程式的啟動方式 {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'online', pid: 1234, ... }
```

在 `defineSystem(...)` 中宣告的每個 `IProcessEntry` 都會成為恰好一個 fork 程序（或在 `instances > 1` 時成為一個程序集區）。子程序**只會**匯入該模組的檔案，而不會重新載入完整的引導程序（bootstrap），因此相依套件能保持程序隔離。

## 多專案 / 多堆疊 {#multi-project--multi-stack}

一個**專案**擁有一或多個**堆疊**。每個堆疊會為特定環境選擇應用程式設定、基礎設施與配置位置：

| 專案 | 堆疊 | 應用程式 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

支援堆疊的命令（`omnitron stack status <project> <stack>`）會針對該堆疊進行操作。各個環境可以共用同一個節點，也可以指定不同節點；它們仍屬於同一個專案的設定。關於配置位置與生命週期命令，請參閱[專案與堆疊](./projects.md)。

## 內建可觀測性 {#built-in-observability}

監控程式會擷取程序狀態與輸出。其他訊號則取決於應用程式的檢測（instrumentation）與所設定的收集器：

| 訊號 | 位置 |
| ------ | ----- |
| 應用程式輸出與結構化日誌 | 持久化擷取與依應用程式輪替的檔案；請參閱[日誌](./observability.md#logs) |
| 每個程序的指標 | 由 daemon 彙總，透過 RPC 與 Prometheus 文字格式公開 |
| 健康檢查探針 | 應用程式提供的檢查與已宣告的就緒探針（readiness probe） |
| 當機追蹤 | 重啟次數、最後錯誤、退避狀態 |
| 分散式追蹤 | 已設定的應用程式追蹤與收集器 |

CLI 與 Webapp 皆透過 daemon 讀取這些資料 — 不需要額外部署獨立的指標代理程式。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

Console 是一個位於 `apps/omnitron/webapp/` 的 React + Vite + MUI 單頁式應用程式（SPA），透過 `@omnitron-dev/netron-react` 整合套件與瀏覽器用戶端和 daemon 通訊。它提供以下功能：

- 專案與堆疊檢視，附帶每個應用程式的狀態卡片
- 支援篩選的即時日誌串流
- 指標圖表（CPU / RSS / 事件迴圈延遲 / RPC 延遲）
- 健康檢查探針與重啟歷史紀錄
- 基礎設施清冊（Docker 容器）
- 機密資訊編輯器（連線至 daemon 的加密儲存庫）
- 跨遠端 daemon 的叢集檢視

已發佈的套件包含 Console 靜態資源。`omnitron webapp start` 會協調並啟動服務閘道；`omnitron webapp open` 會開啟已設定的位址。`omnitron webapp build` 則用於原始碼簽出版本。進行開發時，請在 `apps/omnitron/webapp/` 中執行 `pnpm dev`，以啟動支援 HMR 的 Vite 開發伺服器。

→ 完整 Webapp 參考文件：[Console](./console.md)。

## 相容性 {#compatibility}

| 元件 | 需求 |
| --------- | ----------- |
| Node.js | 請使用[相容性參考](../reference/compatibility.md)中支援的執行時期；原生相依套件已針對目標 Node 與作業系統完成驗證 |
| 作業系統 | macOS、Linux。Windows 可使用 CLI 與非監控程式相關命令；daemon 假設使用 Unix socket |
| Docker | 執行 `infra` 命令（佈建 Postgres / Redis 等）時為必要項目 |
| Bun / Deno | 應用程式可個別在 Bun/Deno 上執行，但 daemon 預期使用 Node |

## 下一步 {#where-to-go-next}

- **架構深入解析：**[架構](./architecture.md) — 涵蓋每個元件、每個平面與每條資料流。
- **CLI 參考：**[CLI](./cli.md) — 每個命令與每個旗標。
- **Daemon 內部機制：**[Daemon](./daemon.md) — PID、狀態儲存、排程器、生命週期。
- **協調器：**[協調器](./orchestrator.md) — 引導程序、檔案監看程式、相依性解析器。
- **RPC 服務：**[服務參考](./services-reference.md) — 所有內建服務及其方法。
- **Console UI：**[Console](./console.md)。
