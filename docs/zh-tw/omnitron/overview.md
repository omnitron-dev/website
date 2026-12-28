---
sidebar_position: 1
id: "zh-tw/omnitron/overview"
slug: "/zh-tw/docs/omnitron/overview"
title: "維運概觀"
description: "使用監督程式在您掌控的基礎設施上執行專案、管理節點、自動化作業並復原應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# 使用 Omnitron 進行維運 {#operating-with-omnitron}

Omnitron 的監督程式可在您掌控的機器上管理專案、處理程序、版本發佈與基礎設施。其 CLI、Console 與代理程式整合皆使用相同的控制平面。Titan 應用程式也可直接在 Node.js 下執行。[執行時期與監督程式職責](../foundations/titan-vs-omnitron.md)

在常駐模式下，後端（backend）、擁有者（owner）與守護者（guardian）各有獨立職責。[圖解架構](./architecture.md)追蹤了一道指令如何流經這些元件、說明 Console 的執行欄位，並展示節點如何組成私有機群。[所有權指南](../foundations/privacy.md)則說明了資料邊界。

[套件登錄庫允許公開讀取](../getting-started/package-registry.md#access)。進行全域安裝時，請明確傳入登錄庫位址。

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

若您已有執行中的控制器，請先從[唯讀狀態檢查](./cli.md#check-a-running-node)開始。若是全新安裝，請在執行 `omnitron up` 前先檢視其設定。啟動守護程式（daemon）時也可同時啟動已設定的堆疊。

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

當[網頁主控台](./console.md)執行中時，可使用 `omnitron webapp open` 開啟它。若要即時監看新的日誌項目，請在 logs 指令加上 `--follow`。

## 核心功能一覽 {#what-you-get}

| 層級 | 職責 |
| ----- | -------------- |
| **CLI** | 單一 `omnitron` 進入點，涵蓋應用程式、堆疊、部署、基礎設施、診斷與後端更新。 |
| **Daemon** | 具型別的 Netron 控制平面，具備持久化的本機狀態。耦合模式（coupled mode）直接擁有應用程式；常駐模式（resident mode）則將其保留於獨立的擁有者中。 |
| **Orchestrator** | 針對個別應用程式的啟動管線：TS 編譯 / 模組載入 / fork 處理程序 / 接線 DI / 啟動生命週期 / 開發模式下監看檔案 |
| **Process tree** | 您宣告的每個 `IProcessEntry` 對應一個作業系統處理程序；每個處理程序可設定 ≥ 1 個執行個體；並具備指數退避自動重啟機制 |
| **Services** | 受角色保護的守護程式 RPC，提供驗證、部署、機群清冊、密鑰、基礎設施與診斷功能。可用性取決於守護程式角色。 |
| **Agent Studio** | 將配接器連線至專案室、指派工作並保留共享筆記。[與團隊協作](./studio.md#team-room) |
| **Flows** | 預覽事件、檢視圖表修訂版並檢查其傳遞狀態。[建置磁碟空間監控](./flows.md#disk-space) |
| **Webapp** | React + Vite 單頁式主控台 — 使用相同的 RPC 介面；位於 `apps/omnitron/webapp/` |
| **Infrastructure** | 透過 Docker（開發環境）或裸機掛鉤（生產環境）佈建 Postgres / Redis / S3 相容 / 自訂容器 |
| **MCP** | 內建 Model Context Protocol 介面 — 讓代理程式（IDE 助理、CI 機器人）讀取狀態並觸發操作 |

## 何時使用 Omnitron {#when-you-reach-for-omnitron}

- **執行專案。** 註冊儲存庫、選擇其應用程式，並為每個環境宣告一個堆疊。[專案與堆疊](./projects.md)
- **管理單一節點或機群。** 追蹤生命週期指令如何經過後端與擁有者，再檢查實際執行該指令的主機。[節點架構](./architecture.md)
- **委派或自動化工作。** 在 [Studio](./studio.md#team-room) 中給予專案團隊邊界明確的任務，或將主機事件連接至經過明確審核的[流程](./flows.md)。
- **調查故障。** [在 Console 中追蹤健康狀態警告](./console.md#read-a-warning)，並將應用程式與其最新的觀測資料進行比對。[維運診斷](./diagnostics.md)

## 核心概念模型 {#the-mental-model}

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

上圖顯示的是**常駐模式（resident mode）**：在守護者替換後端的同時，擁有者仍保留著應用程式。在預設的耦合模式下，後端同時也擁有應用程式的生命週期。從耦合模式切換至常駐模式時需要進行一次初始的應用程式重啟；之後若進行相容的後端交接，即可保留這些處理程序。請參閱[後端替換](./backend-handoff.md)。

一般的 CLI 呼叫屬於短生命週期的 RPC 用戶端。而 follow 與 watch 指令則會在操作人員需要期間持續維持連線或輪詢迴圈。

## 檔案系統配置 {#filesystem-layout}

預設情況下，Omnitron 會將其控制平面檔案儲存在 `~/.omnitron/`。可透過 `OMNITRON_HOME` 選擇其他執行個體目錄。以下為部分配置結構：

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — 私有管理 Socket
- `daemon.pid` — 後端處理程序識別碼
- `data/`
  - `daemon-state.db` — 登錄資訊、加密密鑰保險庫（`state_kv`）、執行意圖與持久化狀態
  - `application-logs.sqlite` — 應用程式日誌傳遞日誌（delivery journal）
  - `backend-logs.sqlite` — 後端日誌傳遞日誌
- `runtime/`
  - `releases/` — 已經過驗證並安裝的後端執行時期
- `execution/` — 常駐擁有者與守護者控制檔案
- `secrets.enc` — 舊版一次性密鑰匯入檔案（於首次載入時遷移至 `daemon-state.db` 並取消連結）
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤日誌
- `projects/` — 專案與堆疊狀態，包含應用程式日誌封存
- `backups/` — 資料庫傾印檔與擷取的資源封存檔
:::

目前的狀態儲存庫為 SQLite；`state.json` 僅作為舊版安裝的匯入來源。備份會使用所選 `OMNITRON_HOME` 下的 `backups/` 目錄；並無獨立的備份目錄設定。專案建置產物、容器磁碟區與原生服務定義各自有其儲存位置。[可觀測性指南](./observability.md#putting-it-together--what-the-daemon-stores)說明了查詢儲存庫、傳遞日誌與日誌封存之間的區別。

## 預設端點 {#default-endpoints}

| 平面 | 端點 | 用途 |
| ----- | -------- | ------- |
| 管理平面 | `unix://~/.omnitron/daemon.sock`（權限 `0o600`，僅限擁有者） | CLI ↔ daemon — `OmnitronDaemon` 服務與其餘內建服務 |
| TCP | 預設為 `tcp://127.0.0.1:9700` | 經身分驗證的守護程式 RPC；設定繫結位址以供遠端存取 |
| Console | 預設為 `http://localhost:9800` | 瀏覽器介面；發佈與後端端點遵循所設定的閘道器 |

Unix socket 是**信任邊界** — 僅限擁有者的檔案權限使本機 CLI 呼叫具備隱含驗證。TCP 與 HTTP 則需要 JWT。

## 最簡化的 `omnitron.config.ts` {#a-minimal-omnitronconfigts}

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

每個應用程式的 `bootstrap.ts` 都會匯出一個 `defineSystem(...)`，用以宣告**處理程序**（每個 `IProcessEntry` 對應一個作業系統處理程序）。

## 應用程式如何啟動 {#how-an-app-launches}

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
  D-->>Op: { status: 'running', pid: 1234, ... }
```

在 `defineSystem(...)` 中宣告的每個 `IProcessEntry` 都會確切對應到一個 fork（當 `instances > 1` 時則為一個處理程序池）。子處理程序**僅會**匯入該模組的檔案 — 不會重新載入完整的 bootstrap — 因此相依性得以維持處理程序隔離。

## 多專案 / 多堆疊 {#multi-project--multi-stack}

一個**專案**擁有一或多個**堆疊**。每個堆疊會為特定環境選擇應用程式設定、基礎設施與配置位置：

| 專案 | 堆疊 | 應用程式 |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

支援堆疊的指令（`omnitron stack status <project> <stack>`）會針對該堆疊執行操作。不同環境可共用同一個節點或指向不同的節點；它們仍屬於同一個專案的設定。關於配置位置與生命週期指令，請參閱[專案與堆疊](./projects.md)。

## 內建可觀測性 {#built-in-observability}

監督程式會擷取處理程序狀態與輸出。其他訊號則取決於應用程式的檢測埋點（instrumentation）與已設定的收集器：

| 訊號 | 位置 |
| ------ | ----- |
| 應用程式輸出與結構化日誌 | 持久化擷取與依應用程式輪替的日誌檔案；請參閱[日誌](./observability.md#logs) |
| 個別處理程序指標 | 由守護程式彙整，透過 RPC 與 Prometheus 文字格式公開 |
| 健康探針 | 應用程式提供的檢查與已宣告的就緒探針（readiness probes） |
| 當機追蹤 | 重啟次數、最後錯誤、退避狀態 |
| 分散式追蹤 | 已設定的應用程式追蹤與收集器 |

CLI 與網頁應用程式皆透過守護程式讀取這些資訊 — 無需部署額外的指標代理程式。

## 網頁應用程式（Omnitron Console） {#webapp-omnitron-console}

此主控台是一個位於 `apps/omnitron/webapp/` 的 React + Vite + MUI 單頁式應用程式（SPA），透過 `@omnitron-dev/netron-react` 整合套件與瀏覽器用戶端與守護程式通訊。它提供以下功能：

- 專案與堆疊檢視，附帶個別應用程式狀態卡片
- 支援篩選的即時日誌串流
- 指標圖表（CPU / RSS / 事件迴圈延遲 / RPC 延遲）
- 健康探針與重啟歷史紀錄
- 基礎設施清冊（Docker 容器）
- 密鑰編輯器（對應守護程式的加密儲存庫）
- 跨遠端守護程式的機群檢視

已發佈的套件包含 Console 靜態資源。`omnitron webapp start` 會協調提供服務的閘道器；`omnitron webapp open` 會開啟已設定的位址。`omnitron webapp build` 則適用於原始碼簽出版本。進行開發時，請在 `apps/omnitron/webapp/` 目錄下執行 `pnpm dev` 以啟動支援 HMR 的 Vite 開發伺服器。

→ 完整網頁應用程式參考：[console](./console.md)。

## 相容性 {#compatibility}

| 元件 | 需求 |
| --------- | ----------- |
| Node.js | 請使用[相容性參考](../reference/compatibility.md)中支援的執行時期；原生相依套件已針對目標 Node 與作業系統完成驗證 |
| 作業系統 | macOS、Linux。Windows 可用於 CLI 與非監督程式指令；守護程式預設使用 Unix socket |
| Docker | 執行 `infra` 指令（佈建 Postgres / Redis 等）時為必備項目 |
| Bun / Deno | 應用程式可個別執行於 Bun/Deno 上，但守護程式需要 Node |

## 後續閱讀 {#where-to-go-next}

- **深入探討架構：** [架構](./architecture.md) — 深入解析每個元件、每個平面與每條資料流。
- **CLI 參考：** [CLI](./cli.md) — 完整收錄所有指令與旗標。
- **守護程式內部機制：** [Daemon](./daemon.md) — PID、狀態儲存庫、排程器與生命週期。
- **協調器：** [Orchestrator](./orchestrator.md) — 啟動引導、檔案監看器與相依性解析器。
- **RPC 服務：** [服務參考](./services-reference.md) — 所有內建服務與其方法。
- **主控台介面：** [Console](./console.md)。
