---
sidebar_position: 4
id: "zh-tw/omnitron/daemon"
slug: "/zh-tw/docs/omnitron/daemon"
title: "守護行程"
description: "長期運行的監控程式——其生命週期、狀態與 RPC 介面。"
locale: "zh-tw"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# 守護行程 {#daemon}

後端同時服務 CLI、Console 與網狀網路（mesh）。在預設的耦合模式下，它也直接擁有應用程式程序。選擇啟用常駐執行（resident execution）會將這些程序保留在獨立的擁有者中，使後端在無需重新啟動這些程序的情況下進行替換。有關初始維護視窗、支援的環境、成品驗證與復原機制，請參閱[後端替換](./backend-handoff.md)。

下方說明的生命週期適用於耦合模式。在常駐模式下，後端退役時會保留該擁有者；但明確執行關機仍會停止應用程式。

已依據 `src/daemon/` 驗證：

:::filetree{title="daemon/"}
- `daemon.ts` — 主守護行程類別
- `daemon.rpc-service.ts` — 面向 Netron 的服務
- `daemon.module.ts` — Titan 模組接線
- `daemon-client.ts` — 強型別 RPC 客戶端（供 CLI 使用）
- `daemon-entry.ts` — 獨立進入點
- `daemon-scheduler.ts` — 週期性工作排程器
- `pid-manager.ts` — PID 檔案鎖定與存活掃描
- `daemon-state-store.service.ts` — 具交易特性的 SQLite 狀態儲存
- `state-store.ts` — 應用程式快照與執行意圖
- `execution-owner.ts` — 獨立應用程式擁有者
- `backend-supervisor.ts` — 後端監護程式
- `backend-upgrade.ts` — 經由驗證的後端交接
:::

## 生命週期 {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## 啟動與節點診斷 {#startup-and-node-diagnostics}

Master 節點會在 Titan 積極初始化提供者（provider）之前，先準備其控制平面資料庫。前景 CLI、分離式（detached）CLI 與原生監管皆共用此路徑。若設定了 `OMNITRON_DATABASE_URL`，則會直接使用指定的資料庫，而不會建立本地 PostgreSQL 容器。`--no-infra` 會略過 Docker 佈建，但仍會透過共用的 Kysera 遷移執行器初始化 master 結構（schema）。Slave 節點則維持其 SQLite 生命週期，不會連線至 PostgreSQL。

在後端交接期間，此階段僅會驗證結構相容性，不會進行佈建或遷移。若發生資料庫或遷移失敗，啟動程序會在取得常駐擁有者或發佈監聽器之前中止，並將具體原因保留在啟動診斷資訊中。請在替換後端之前先準備好結構變更。

`omnitron up` 會啟動一個分離式守護行程，並釋放子程序與 IPC 事件迴圈的參照。CLI 會在就緒檢查完成後結束，而守護行程會持續運行。啟動期間的 stderr 輸出會附加至指令回報的啟動日誌中，包含在 RPC 可用前所發生的失敗。

Nodes API 會為每個已註冊的節點公開 `getNodeDaemonStatus`、`getNodeDaemonHealth` 與 `getNodeDaemonMetrics`。本地請求會使用與 CLI 相同的即時守護行程讀取器；遠端請求則會透過經由驗證的網狀網路傳輸。`reachable: false` 會包含失敗原因且不附帶回應資料。這並非健康狀態的判定，且遠端請求失敗時絕不會回退使用本地節點的資料。

### 啟動期間的關閉處理 {#shutdown-during-startup}

守護行程會在 Titan 安裝其訊號處理常式之前先註冊清理邏輯。若在啟動期間收到 `SIGTERM` 或 `SIGINT`，系統會停止開啟新的啟動階段與已啟用的堆疊。Titan 的第一個關閉任務會等待目前的啟動作業以及任何進行中的健康監控產生或重新啟動完成，接著才會由清理流程關閉其資源。既有的 Titan 關閉期限依然適用：無法完成的作業會回報為關閉失敗，而非成功的清理。

遭到中斷的啟動不會廣播 `daemon.started` 或替代後端的就緒狀態。若在等待關閉期間有實際作業失敗，啟動診斷仍會維持為錯誤狀態。當僅有後端終止時，常駐擁有者所管理的應用程式會繼續運行；明確執行 `omnitron down` 仍會請求關閉應用程式。事件迴圈監控與重新載入訊號處理常式會隨同後端一併處置。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

負責管理守護行程鎖定檔案 `~/.omnitron/daemon.pid`。職責包括：

- **啟動時取得（Acquire）**：以獨佔開啟模式將 `process.pid` 寫入檔案。若檔案已存在且其中的 PID 仍在運行，則中止啟動。
- **簽章驗證**：PID 檔案記錄了 `${process.pid}\n${process.argv[1]}\n`（PID 加上進入點腳本路徑，即 `PidManager.currentSignature()`）。在向運行中的程序發送訊號（`SIGTERM`/`SIGKILL`）之前，`PidManager` 會驗證其即時 OS 程序存續時間（`readProcessLifetime(pid)`），確保不會誤向已被作業系統回收重複使用的 PID 發送訊號。
- **隨選過期清理**：`cleanupStale(socketPath)` 會依需求（例如在 `omnitron up` 與 `awaitExit` 期間）檢查程序存活性與 socket 可達性，並在先前的持有者崩潰而未釋放鎖定時回收該鎖定檔案。
- **釋放（Release）**：於收到 `SIGTERM`、`SIGINT` 或正常結束時釋放鎖定檔案。

當 `omnitron up` 回報「daemon already running」時，正是觸發了這項檢查。

## 狀態儲存 — `state-store.ts` {#state-store--state-storets}

將守護行程意圖持久化至**以 SQLite 為底層**的鍵值資料列（`DaemonStateStore`，`state_kv` 鍵為 `orchestrator:persisted-state`），並與守護行程的其他狀態介面（PID 鎖定、專案註冊表、節點註冊表、備份索引）存放於同一位置。SQLite WAL 模式的交易消除了過去以 `fsync` 搭配原子重新命名 JSON 方案所防範的部分寫入（torn-write）風險。寫入作業會透過內部 promise 鏈進行序列化，使連續呼叫的 `save()` 絕不會交錯執行；呼叫端使用的是同步 API，而實際寫入會在背景等待完成。

每個持久化的應用程式項目都會記錄 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 與 `port`：

| 模式        | 時機                                            | 版面配置                                       |
| ----------- | ----------------------------------------------- | ---------------------------------------------- |
| `classic`   | 應用程式透過傳統啟動器啟動（單一 fork）         | 每個應用程式對應單一 PID 與狀態                |
| `bootstrap` | 應用程式透過 PM 監控器啟動（依程序隔離）        | 依程序分別記錄 PID 與狀態，由父層應用程式彙整  |

**舊版遷移：** 在 SQLite 底層程式碼首次啟動時，若舊的 `~/.omnitron/state.json` 存在，系統會讀取一次並遷移至 SQLite 資料列中，隨後將其刪除（unlink）。此後該 JSON 檔案不會再出現。

每次狀態轉換（啟動、停止、崩潰、重新啟動）時都會持久化狀態。即使守護行程本身發生崩潰，該資料列仍會維持一致的狀態——在下次啟動時，守護行程會重新載入（rehydrate）狀態並重新啟動先前正在運行的應用程式。

### 檔案權限與 SQLite 鎖定 {#file-permissions-and-sqlite-locks}

在 POSIX 系統上，狀態、復原憑證與日誌紀錄（log journal）會使用僅限擁有者存取的目錄（`0700`）與檔案（`0600`）。對已開啟的 SQLite 資料庫進行權限檢查時，系統只會檢視中繼資料，不會開啟或關閉其他檔案描述元（descriptor）。關閉指向相同 inode 的任何描述元都可能取消該程序的 SQLite 鎖定，即便該描述元僅是為了收緊權限而開啟亦然（參閱 [SQLite 鎖定指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

若現有權限需要修復，Omnitron 會在獨立的短生命週期 Node 程序中執行不跟隨符號連結（no-follow）且經擁有者檢查的作業，並驗證執行結果。已具備私有權限的資料庫則無需啟動子程序。系統會拒絕符號連結與額外的硬連結。Windows 上的同等保護則仰賴作業系統的 ACL；POSIX 權限模式無法在 Windows 上建立存取控制。

請使用 SQLite 的線上備份 API 來備份運行中的資料庫。切勿複製、替換或移除運行中資料庫的 WAL/SHM 檔案。僅保存在記憶體中的復原狀態不足以作為啟用依據：結構轉換需要一份有效、可持續讀取且能識別運行中後端與擁有者的憑證。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 會針對已編譯的執行時期檢查跨程序寫入者互斥、重複讀取、已提交資料的可見性以及檔案權限；CI 建置會在接受變更前執行此測試。

## 守護行程排程器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一組註冊於 `titan-scheduler` 並與守護行程生命週期綁定的小型週期性工作。`registerDaemonJobs()` 會接線以下項目：

| 工作                 | 執行頻率                                         | 備註                                                                 |
| -------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（預設 5 秒）       | 輪詢應用程式狀態，透過 `titan-metrics` 記錄                          |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                                           |
| `session-cleanup`    | 5 分鐘                                           | 僅限 Master（需要 auth 服務 / PG）                                   |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（預設 15 秒）  | Master 與 slave（於准入時立即執行，之後依 `healthCheckInterval` 執行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（預設 15 秒）  | 僅限 Master（需要 PG）                                               |

在未接線 auth / alert / fleet 服務的獨立單節點配置中，僅限 master 的工作會被略過。

## 守護程序設定 {#daemon-configuration}

守護程序自身的設定（而非專案 / 生態系統設定）位於
`DEFAULT_DAEMON_CONFIG` 物件中——多數維運人員都不會去動它。設定值如下：

| 欄位                                 | 預設值                                          |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                     |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`（位於 SQLite `daemon-state.db` 中的即時保存庫） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（舊版匯入路徑）       |
| `healthMonitor.intervalMs`           | `60 000`（每分鐘 1 次）                         |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90`（正常運作時間歷史記錄）                    |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每個長條區段 24 小時）            |

可透過 `omnitron up` 的 CLI 旗標或守護程序設定檔進行覆寫（進階用法——不屬於專案生態系統設定的一部分）。

### Console 請求限制 {#console-request-limits}

守護程序會在 HTTP 與 WebSocket 之間共用同一個 Netron 限制器。請在守護程序設定中配置 `requestRateLimit`。其預設值為每 60 秒時間視窗內，每個用戶端 3,000 次請求、總計 6,000 次請求。切換傳輸層或開啟另一個分頁都會消耗相同的配額。舊版的 `httpRateLimit` 設定會同時涵蓋這兩個監聽器。若兩項設定同時存在，則以 `requestRateLimit` 為優先。

Console 閘道器會覆寫 HTTP 與 WebSocket 上的 `X-Forwarded-For` 與 `X-Real-IP`。在預設的 `trustProxy: false` 下，位於同一個代理伺服器後方的用戶端會共用該代理伺服器的 socket 位址配額。僅在已限制僅允許該受信任代理伺服器存取上游監聽器時，才應設定 `trustProxy: true`。本機管理用 Unix socket 則擁有自己的作業系統存取邊界。[Netron 請求配額](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 介面 — `OmnitronDaemon` 服務 {#rpc-surface--omnitrondaemon-service}

守護程序會在 Netron 匯流排上註冊 `@Service({ name: 'OmnitronDaemon' })`。已透過
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts)
驗證。

守護程序會針對每個請求檢查以下角色。

| 角色         | 成員                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面讀取 | `viewer`、`operator`、`admin`、已驗證的 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、已驗證的 `service_role` | `getEnv`（已遮罩的值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | 僅限 `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名         | 任何擁有 socket 存取權限者           | `ping` (`allowAnonymous`) |

### 依用途分類的方法 {#methods-by-intent}

#### 應用程式生命週期（`operator`） {#app-lifecycle-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`  | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` 需要明確宣告的集區程序與正安全整數。
它會回傳現有的 `ProcessInfoDto`；請讀取 `processes` 以取得所選集區觀察到的
`instances` 與未變更的 `declaredInstances`。調整大小的效果會持續到重新啟動為止，
並保持啟用自動擴縮。擁有者會強制執行集區所設定的邊界，且必須宣告
`processPoolResize@1`；較舊的擁有者會在變更之前拒絕操作。當擁有者維持不變時，
此選用能力不會阻礙後端更新。

`restartAfterChange` 是 SDK 監看模式所使用的自動原始碼重新整理操作。
請提供在 `getWatchStatus()` 中觀察到的標準應用程式名稱、世代（generation）與宣告修訂版（declaration revision）。
執行擁有者必須宣告 `sourceRefresh@1`；它會在重新啟動前拒絕過時的繫結、
已停用的監看以及固定版本的應用程式。回應為擁有者確切的
`SourceRefreshReceipt`：`{ process, source }`。`process` 會確認新的上線世代；
`source` 則帶有相同的世代及其 `name`、`directory` 與
`definitionRevision`。不可使用後續的清查讀取結果來取代此確認回條。
僅憑建置成功並無法證明應用程式已載入該變更。應用程式的健康狀況探測仍與重新整理回條各自獨立。

#### 檢查（`viewer`） {#inspection-viewer}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 每個應用程式的已安裝產物證據     |
| `getDependencyGraph({ name })`                                  | 圖形物件                         |
| `inspectSourceWatch({ name })`                                  | 應用程式目前的原始碼觀察狀態與最後一次擁有者回條 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 擁有者與環境檢查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 會回傳
所觀察到之擁有者的乾淨建置戳記。節點會檢查其作用中的控制器租約。
對於舊版擁有者，它會先驗證受監管的程序與封裝的執行時期，然後再次檢查租約。
一般的狀態輪詢不會執行磁碟掃描。請參閱[應用程式發行准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 會回傳已遮罩的環境變數值。`revealEnv({ name })`
需要管理員權限，且僅在稽核資料庫確認寫入後才會釋出明文值。
沒有稽核儲存空間的節點仍可回傳已遮罩的值。

#### 監看控制（`operator`） {#watch-control-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | 暫停單一應用程式的觀察並回傳其回條 |
| `resumeSourceWatch`                                             | 還原該回條所識別的註冊項目       |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理（`admin`） {#admin-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳（匿名） {#heartbeat-anonymous}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底層管線（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（所呼叫方法回傳的任何結果） |

`omnitron exec api users findById u_42` 就是透過 `exec` 進行路由。
此操作**僅限管理員（admin-gated）**——在受管應用程式上呼叫任意方法屬於特權操作。

## 驗證流程 {#auth-flow}

驗證機制刻意依傳輸層進行區分：

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Unix socket 繞過驗證的設計是**刻意為之**：檔案權限模式 `0o600`
代表只有守護程序的 UID 才能開啟它。只要作業系統信任您可以寫入該 socket，
守護程序就會信任該請求。TCP 與 HTTP 則一律需要 JWT。

## 守護程序用戶端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

操作者 API 透過 `@omnitron-dev/omnitron/operations` 公開具型別的本機用戶端。它會連線至守護程序擁有者的 Unix Socket，並具備與本機 CLI 相同的權限。請將其保留在操作者主機上，不要用於瀏覽器程式碼。

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

本機與叢集（fleet）TCP 用戶端共用連線生命週期處理機制。並行呼叫會共用同一個連線嘗試；保留的服務控制代碼會在後端替換後重新連線。連線、可達性與拆解各自設有獨立的上限。遺失傳輸中（in-flight）的回覆會拒絕該次呼叫，而不會重播它。`@omnitron-dev/omnitron/operations` 亦匯出 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning` 與 `compileCustomRoutes`，供主機自動化與功能檢查使用。在升級會跨後端替換保留用戶端的應用程式之前，請先參閱[長生命週期 RPC 用戶端](./backend-handoff.md#long-lived-rpc-clients)。

## 自動重新啟動與退避 {#auto-restart-and-backoff}

應用程式會繼承生態系統的 `supervision` 設定。若要針對單一應用程式覆寫設定，請使用 `apps[].restartPolicy`。預設情況下，在 60 秒的滾動時間視窗內最多可開始五次自動重新啟動。第一次重試會等待 1 秒；在同一視窗內的後續重試會採用指數退避，最長可達 30 秒。在應用程式的重新啟動原則中設定 `maxRestarts: 0` 或 `enabled: false` 即可停用自動重試。

如果傳統指令碼用盡重試次數後再次失敗，擁有者會將其標記為 `crashed`、發出 `app:escalated` 事件，並等待十分鐘後再以新的額度重試。對於受 Titan 監督的子程序，額度耗盡會結束該子程序的自動復原；關鍵子程序失敗時會上報給其監督者。

在退避或冷卻期間使用 `omnitron stop <app>` 可取消待執行的啟動。該應用程式會保持停止狀態，直到收到新的啟動要求為止。準備就緒後，執行 `omnitron start <app>`。對於已停止的堆疊（stack），請使用 `omnitron stack start <project> <stack>` 一併還原其應用程式。

## 失敗情境 {#failure-scenarios}

| 情境 | 守護程序的處理方式 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 傳統應用程式在要求停止期間結束 | 將應用程式標記為已停止 |
| 傳統應用程式非預期結束 | 記錄結束狀態並套用設定的重新啟動原則 |
| 子程序無回應（無心跳訊號） | 健康狀態探測失敗；於寬限期過後重新啟動 |
| 守護程序本身當機 | systemd / launchd 會重新啟動它；從保存的 SQLite 狀態重新載入 |
| 鎖定檔案 PID 仍存在但守護程序已無回應 | `omnitron kill` 會強制移除鎖定 |
| 兩個 `omnitron up` 發生競爭條件 | 第二個程序未能取得 PID 鎖定；顯示錯誤並結束 |
| 保存狀態時發生儲存失敗 | 記錄為 error 層級日誌；記憶體中的狀態繼續運作；於下次寫入時重試 |
| 磁碟已滿 | 狀態保存與日誌皆明確回報失敗 |
| 叢集網路分區（cluster.enabled） | 處於分區的控制器會失去其 PostgreSQL 租約權限並降級為跟隨者；工作節點會拒絕未受防護或過期紀元（stale-epoch）的操作（請參閱[叢集容錯移轉](./cluster.md#connectivity-loss-and-database-failover)） |

## 操作手冊 {#operating-runbook}

| 目標 | 指令 |
| ------------------------------------- | ------------------------------------------------ |
| 守護程序是否正在執行？ | `omnitron ping` |
| 目前正在執行哪些項目？ | `omnitron status` / `omnitron --json status` |
| 強制關閉 | `omnitron down`（正常關閉）或 `omnitron kill`（強制終止） |
| 套用變更後的守護程序啟動原則 | 準備並檢視[後端替換](./backend-handoff.md)，或排程重新啟動 |
| 查看鎖定持有者 | `cat ~/.omnitron/daemon.pid` |
| 檢查替換／復原狀態 | `omnitron backend status` |

請勿為了重設程序而刪除 `daemon-state.db`：該檔案儲存了專案與節點註冊資料、加密金鑰保存庫（`state_kv`）、執行意圖以及備份索引（任何舊版的 `secrets.enc` 檔案都會在首次載入時匯入 `daemon-state.db` 並移除）。僅在具備經過審查的資料遺失與復原計畫時，才從已驗證的備份還原這些儲存區。程序變更請使用正常的應用程式與堆疊生命週期指令。

## 反模式 {#anti-patterns}

- **手動編輯守護程序狀態資料庫。** 保存的狀態位於 SQLite 資料庫（`~/.omnitron/data/daemon-state.db`）中，而非可手動編輯的 JSON 檔案。結構描述可能會演進；直接修改可能會導致下次重新啟動失敗。請優先使用 CLI 來驅動狀態變更。
- **針對同一個 `~/.omnitron/` 執行兩個守護程序。** 它們會爭搶鎖定。多個守護程序需要各自不同的家目錄。
- **在未設定 JWT 密鑰的情況下公開 TCP 連接埠。** 任何連上該連接埠的使用者在預設角色下至少可進行檢查，並可能具備操作／管理權限。請在開啟 `9700` 連接埠前先設定驗證機制。
- **將 `kill` 當作日常操作。** 強制終止會跳過正常關閉流程——待寫入的日誌可能會遺失，子程序也可能會被重新指派給 init。請優先使用 `down`。
- **在守護程序執行期間移除鎖定檔案。** 這會導致狀態不一致，使兩個守護程序隨後可能同時啟動。

## 更新原始碼執行時期 {#updating-a-source-runtime}

在耦合模式下，守護程序會直接監督應用程式程序。替換它需要受控的維護視窗。常駐擁有者則可在後端更新期間保留正在執行的應用程式。在選擇[交接程序](./backend-handoff.md)之前，請先檢查回報的執行模式。

1. 記錄使用中的建置版本、已啟用的堆疊、應用程式狀態與遠端節點程序 ID。儲存守護程序設定、帳號資料庫、專案登錄檔、執行時期相依套件以及復原所需的建置產物。保留持續性資料磁碟區與現有的實驗註冊資料。
2. 個別建置並驗證目標修訂版本。使用儲存庫確切指定的 `packageManager` 版本，並使用已安裝服務所使用的 Node 執行檔測試原生相依套件。將套件管理工具保存在該服務可存取的永久路徑中。
3. 在替換受監看的工作複本之前，先卸載作業系統監督者。等待受擁有的應用程式程序停止。對乾淨的工作複本進行快轉（fast-forward）更新，並依據已驗證的鎖定檔案安裝套件；保留其他分支與本機設定。
4. 依據每個原始碼應用程式的凍結鎖定檔案安裝其配接器與 Titan。它們必須解析至同一個實體 Titan 套件。守護程序可使用其自身的 SDK。升級較舊的安裝時，請檢查目前使用中擁有者的功能。已發佈的部署會使用其鎖定的框架產物。
5. 從相同的修訂版本建置守護程序與 Console，然後還原作業系統監督。比對已儲存的基準線，檢查每個已啟用的堆疊及其子程序。守護程序有回應並不代表其應用程式已完成啟動。
6. 重新載入 Console 並驗證[存取控制](./access.md)、[SSH 主機身分與工作階段](./terminal.md)、應用程式健康狀態與稽核記錄。確認本機升級期間遠端節點程序維持不變。

當已記錄的套件樹無法取得時，請保持不可變的實驗資訊清單完整無誤。請還原原始環境或建立另外註冊的實驗；變更舊的雜湊值會使其實驗可重現性失效。


### 執行交接：架構邊界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守護程序擁有 Titan PM 監督者、fork IPC 通道、工作執行緒與應用程式路由。Fork 工作者會在父程序斷線時終止；父程序終止看門狗與冷啟動清理器會強制維持該擁有權。單純停用 `stopAll` 或重複使用 PID 會導致程序內工作者遺失，或產生不受管理的程序。

在常駐模式下，獨立受監督的執行擁有者會使用 Titan PM 跨後端替換來管理應用程式程序、執行緒、重新啟動原則、日誌擷取、指標與子程序登錄檔。Omnitron 會保留專案編排與 RBAC，並透過經驗證的本機 Netron RPC 進行通訊。控制器必須先驗證私有 Socket 與持續性主機身分才能附加；僅憑 PID 存在並不足以作為身分證據。

擁有權轉移需要單調遞增的防護紀元（fencing epoch）與單一活躍寫入者。先準備新的控制器，將其預期設定與主機的實際登錄檔進行協調，再以不可分割的方式轉移寫入者租約。指令會攜帶紀元與操作識別碼；主機會拒絕舊的寫入者並對重試進行去重。當控制器發生中斷時，現有工作仍會持續受到監督，而新的變更作業則會暫停，直到可驗證授權與擁有權為止。遙測資料具有有界且可觀測的緩衝區，並透過確認機制恢復傳輸，而非靜默遺失。

請使用[後端交接程序](./backend-handoff.md)來檢查功能、準備候選實例、切換控制器並驗證復原機制。移轉現有的耦合工作者需要一次受控的重新啟動；只有已由執行主機擁有的工作者才能在後續的控制守護程序更新中存活。不可變的應用程式執行時期與實驗註冊資料必須與控制器升級保持分離。

## 另請參閱 {#see-also}

- [架構](./architecture.md) — 守護程序在整體架構中的定位
- [編排器](./orchestrator.md) — 守護程序將應用程式交辦給何處
- [服務參考](./services-reference.md) — 全部 35 項守護程序 RPC 服務（包含匯入的 `Health` 為 36 項，另加主機本機的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 與此守護程序通訊的每項指令
