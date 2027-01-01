---
sidebar_position: 1
id: "zh-tw/omnitron/overview"
slug: "/zh-tw/docs/omnitron/overview"
title: "維運概觀"
description: "使用監督程式在您掌控的基礎架構上執行專案、管理節點、自動化工作與復原應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# 使用 Omnitron 進行維運 {#operating-with-omnitron}

Omnitron 的監督程式負責管理您掌控的機器上的專案、程序、發行版本與基礎架構。其 CLI、Console 與代理程式整合皆使用同一個控制平面。Titan 應用程式也可以直接在 Node.js 下執行。[執行時期與監督程式職責](../foundations/titan-vs-omnitron.md)

在常駐（resident）模式下，backend、owner 與 guardian 各司其職。[圖解架構](./architecture.md)將追蹤一道指令如何流經它們、說明 Console 的執行欄位，並展示節點如何組成私有節點群（fleet）。[所有權指南](../foundations/privacy.md)則說明了資料邊界。

[套件登錄庫允許公開讀取](../getting-started/package-registry.md#access)。若要進行全域安裝，請明確傳入登錄庫位址。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

若您已經有正在執行的控制器，請先從[唯讀狀態檢查](./cli.md#check-a-running-node)開始。若是全新安裝，請在執行 `omnitron up` 之前先檢視其設定。啟動常駐程式（daemon）時也可能會一併啟動已設定的堆疊（stack）。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

當 [Web Console](./console.md) 執行中時，請使用 `omnitron webapp open` 將其開啟。若要即時監看新的日誌項目，請在 logs 指令加上 `--follow`。

## 您將獲得的功能 {#what-you-get}

| 層級 | 職責 |
| ----- | -------------- |
| **CLI** | 單一 `omnitron` 進入點，用於管理應用程式、堆疊、部署、基礎架構、診斷與後端更新。 |
| **常駐程式（Daemon）** | 具備持久本地狀態的強型別 Netron 控制平面。耦合（coupled）模式會直接擁有應用程式；常駐（resident）模式則將其保留在獨立的 owner 中。 |
| **編排器（Orchestrator）** | 針對每個應用程式的啟動管線：TS 編譯／模組載入／fork 程序／連接 DI／啟動生命週期／於開發模式下監看檔案 |
| **程序樹（Process tree）** | 您宣告的每個 `IProcessEntry` 對應一個 OS 程序；每個程序可有多個實例（≥ 1）；具備指數退避（exponential backoff）的自動重啟機制 |
| **服務（Services）** | 受角色保護的常駐程式 RPC，負責驗證、部署、節點群清冊、密鑰、基礎架構與診斷。可用性取決於常駐程式角色。 |
| **Agent Studio** | 將轉接器（adapter）連線至專案室、指派工作並保留共享筆記。[與團隊協作](./studio.md#team-room) |
| **Flows** | 預覽事件、檢視圖形修訂版本並檢查其傳遞紀錄。[建置磁碟空間監控](./flows.md#disk-space) |
| **Webapp** | React + Vite 單頁式 Console — 使用相同的 RPC 介面；位於 `apps/omnitron/webapp/` |
| **基礎架構（Infrastructure）** | 透過 Docker（開發環境）或裸機掛鉤（正式環境）佈建 Postgres／Redis／S3 相容／自訂容器 |
| **MCP** | 內建的 Model Context Protocol 介面 — 讓代理程式（IDE 助理、CI 機器人）讀取狀態並觸發操作 |

## 何時使用 Omnitron {#when-you-reach-for-omnitron}

- **執行專案。** 註冊儲存庫（repository）、選擇其應用程式，並為每個環境宣告堆疊。[專案與堆疊](./projects.md)
- **管理節點或節點群。** 追蹤生命週期指令如何經過 backend 與 owner，然後檢查實際執行該指令的主機。[節點架構](./architecture.md)
- **委派或自動化工作。** 在 [Studio](./studio.md#team-room) 中為專案團隊指派有界限的任務，或將主機事件連線至經過明確審查的 [Flow](./flows.md)。
- **調查故障。** [在 Console 中追蹤健康狀態警告](./console.md#read-a-warning)，並將應用程式與其最新的觀測紀錄進行比對。[維運診斷](./diagnostics.md)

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

此圖展示了**常駐模式（resident mode）**：當 guardian 替換 backend 時，owner 會保留應用程式的執行。在預設的耦合模式（coupled mode）下，backend 同時擁有應用程式的生命週期。從耦合模式切換至常駐模式需要進行一次初始應用程式重啟；之後相容的 backend 交接便可保留這些程序。請參閱[後端替換](./backend-handoff.md)。

一般的 CLI 呼叫屬於短生命週期的 RPC 用戶端。而 follow 與 watch 類型的指令則會依維運人員的需求，持續維持連線或輪詢迴圈。

## 檔案系統配置 {#filesystem-layout}

預設情況下，Omnitron 會將其控制平面檔案儲存於 `~/.omnitron/`。設定 `OMNITRON_HOME` 可選擇其他實例目錄。以下為主要配置概覽：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理 Socket
- `daemon.pid` — 後端程序識別（PID）
- `data/`
  - `daemon-state.db` — 登錄庫、加密密鑰保存庫（`state_kv`）、執行意圖與持久化狀態
  - `application-logs.sqlite` — 應用程式日誌傳遞日誌（delivery journal）
  - `backend-logs.sqlite` — 後端日誌傳遞日誌
- `runtime/`
  - `releases/` — 經驗證並安裝的後端執行時期
- `execution/` — 常駐 owner 與 guardian 控制檔案
- `secrets.enc` — 舊版單次密鑰匯入檔案（會在首次載入時遷移至 `daemon-state.db` 並取消連結）
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤日誌
- `projects/` — 專案與堆疊狀態，包含應用程式日誌封存檔
- `backups/` — 資料庫傾印（dump）與擷取的資源封存檔
:::

目前的狀態存放區為 SQLite；`state.json` 僅作為舊版安裝的匯入來源。備份會使用所選 `OMNITRON_HOME` 底下的 `backups/`，沒有另外的備份目錄設定。專案建置產物、容器磁碟區（volume）與原生服務定義各有其獨立位置。[可觀測性指南](./observability.md#putting-it-together--what-the-daemon-stores)詳細區分了查詢儲存、傳遞日誌與日誌封存檔的差異。

## 預設端點 {#default-endpoints}

| 平面 | 端點 | 用途 |
| ----- | -------- | ------- |
| 管理平面 | `unix://~/.omnitron/daemon.sock`（權限 `0o600`，僅限擁有者） | CLI ↔ daemon — `OmnitronDaemon` 服務與其餘內建服務 |
| TCP | 預設為 `tcp://127.0.0.1:9700` | 經驗證的常駐程式 RPC；若需遠端存取請設定繫結位址 |
| Console | 預設為 `http://localhost:9800` | 瀏覽器介面；發佈與後端端點依設定的閘道器（gateway）而定 |

Unix socket 即為**信任邊界**——僅限擁有者存取的檔案權限使本地 CLI 呼叫具備隱含驗證（implicit-auth）。TCP 與 HTTP 則需要 JWT 驗證。

## 最精簡的 `omnitron.config.ts` {#a-minimal-omnitronconfigts}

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

每個應用程式的 `bootstrap.ts` 會匯出一個 `defineSystem(...)`，用來宣告**程序（processes）**（每個 `IProcessEntry` 對應一個 OS 程序）。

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

在 `defineSystem(...)` 中宣告的每個 `IProcessEntry` 都會剛好成為一個 fork 程序（當 `instances > 1` 時則為程序池）。子程序**僅**匯入該模組的檔案——不會重新載入完整的 bootstrap——因此相依性得以保持程序隔離。

## 多專案／多堆疊 {#multi-project--multi-stack}

一個**專案（project）**擁有一或多個**堆疊（stack）**。每個堆疊會為特定環境選擇應用程式設定、基礎架構與配置位置（placement）：

| 專案 | 堆疊 | 應用程式 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

支援堆疊的指令（`omnitron stack status <project> <stack>`）會針對該特定堆疊執行操作。不同環境可以共用同一個節點，或指定至不同的節點；它們仍屬於同一個專案底下的設定。關於配置位置與生命週期指令，請參閱[專案與堆疊](./projects.md)。

## 內建可觀測性 {#built-in-observability}

監督程式會擷取程序狀態與輸出。其他訊號則取決於應用程式的遙測植入（instrumentation）與已設定的收集器（collector）：

| 訊號 | 位置 |
| ------ | ----- |
| 應用程式輸出與結構化日誌 | 持久化擷取與依應用程式輪替的檔案；請參閱[日誌](./observability.md#logs) |
| 單一程序指標（metrics） | 由常駐程式彙總，並透過 RPC 與 Prometheus 文字格式公開 |
| 健康狀態探針（Health probes） | 應用程式提供的檢查與宣告的就緒探針（readiness probes） |
| 異常終止追蹤（Crash tracking） | 重啟次數、最後錯誤訊息、退避狀態 |
| 分散式追蹤（Distributed traces） | 已設定的應用程式追蹤與收集器 |

CLI 與 webapp 皆透過常駐程式讀取這些資訊——無須另外部署獨立的指標代理程式。

## Webapp（Omnitron Console） {#webapp-omnitron-console}

Console 是一個基於 React + Vite + MUI 的單頁式應用程式（SPA），位於 `apps/omnitron/webapp/`，並透過 `@omnitron-dev/prism/netron`（`createMultiBackendClient`）與常駐程式通訊。它提供以下功能：

- 專案與堆疊檢視，包含個別應用程式的狀態卡片
- 支援篩選的即時日誌串流
- 指標圖表（CPU／RSS／事件迴圈延遲／RPC 延遲）
- 健康狀態探針與重啟歷史紀錄
- 基礎架構清冊（Docker 容器）
- 跨遠端常駐程式的節點群檢視

（加密保存庫中的密鑰是透過 CLI 的 `omnitron secret` 或本地 MCP 進行管理，而非使用瀏覽器編輯器。）

已發佈的套件包含 Console 靜態資源。`omnitron webapp start` 會協調並啟動服務閘道器；`omnitron webapp open` 會開啟設定的網址。`omnitron webapp build` 則用於原始碼檢出（source checkout）環境。若要進行開發，請在 `apps/omnitron/webapp/` 中執行 `pnpm dev` 以啟動支援 HMR 的 Vite 開發伺服器。

→ 完整 Webapp 參考文件：[Console](./console.md)。

## 相容性 {#compatibility}

| 元件 | 需求 |
| --------- | ----------- |
| Node.js | 請使用[相容性參考文件](../reference/compatibility.md)中支援的執行時期；原生相依套件已針對目標 Node 與作業系統進行驗證 |
| 作業系統 | macOS、Linux。Windows 可用於 CLI 與非監督程式指令；常駐程式預設需要 Unix socket |
| Docker | 執行 `infra` 指令（佈建 Postgres／Redis 等）時為必備 |
| Bun / Deno | 個別應用程式可執行於 Bun／Deno 上，但常駐程式預期執行環境為 Node |

## 下一步 {#where-to-go-next}

- **深入探索架構：** [架構](./architecture.md) — 每個元件、每個平面、每條資料流。
- **CLI 參考文件：** [CLI](./cli.md) — 每個指令、每個旗標。
- **常駐程式內部機制：** [常駐程式](./daemon.md) — PID、狀態存放區、排程器、生命週期。
- **編排器：** [編排器](./orchestrator.md) — bootstrap、檔案監看器、相依性解析器。
- **RPC 服務：** [服務參考文件](./services-reference.md) — 所有內建服務與其方法。
- **Console UI：** [Console](./console.md)。
