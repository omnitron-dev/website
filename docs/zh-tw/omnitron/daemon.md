---
sidebar_position: 4
id: "zh-tw/omnitron/daemon"
slug: "/zh-tw/docs/omnitron/daemon"
title: "常駐程式"
description: "長期執行的監管程式——其生命週期、狀態與 RPC 介面。"
locale: "zh-tw"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# 常駐程式（Daemon） {#daemon}

後端負責為 CLI、Console 與網狀網路（mesh）提供服務。在預設的耦合模式（coupled mode）下，它同時也擁有應用程式行程。選擇啟用常駐執行（resident execution）時，會將這些行程保留在獨立的擁有者（owner）中，使後端得以在不重新啟動這些行程的情況下進行替換。有關初始維護視窗、支援環境、成品驗證與復原機制，請參閱[後端替換](./backend-handoff.md)。

以下生命週期說明的是耦合模式。在常駐模式下，後端退役時會保留擁有者；但明確執行關機仍會停止應用程式。

已根據 `src/daemon/` 驗證：

:::filetree{title="daemon/"}
- `daemon.ts` — 主要常駐程式類別
- `daemon.rpc-service.ts` — 面向 Netron 的服務
- `daemon.module.ts` — Titan 模組接線
- `daemon-client.ts` — 具型別的 RPC 用戶端（供 CLI 使用）
- `daemon-entry.ts` — 獨立進入點
- `daemon-scheduler.ts` — 週期性任務排程器
- `pid-manager.ts` — PID 檔案鎖定與存活狀態掃描
- `daemon-state-store.service.ts` — 交易式 SQLite 狀態儲存
- `state-store.ts` — 應用程式快照與執行意圖
- `execution-owner.ts` — 獨立的應用程式擁有者
- `backend-supervisor.ts` — 後端守護程式
- `backend-upgrade.ts` — 經驗證的後端交接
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

主節點（master）會在 Titan 積極初始化提供者（provider）之前先準備好其控制平面資料庫。前景 CLI、分離式 CLI 與原生監管皆共用此路徑。若已設定 `OMNITRON_DATABASE_URL`，則會直接使用所提供的資料庫，而不會建立本機 PostgreSQL 容器。`--no-infra` 會略過 Docker 佈建，但仍會透過共用的 Kysera 遷移執行器初始化主節點結構描述（schema）。從節點（slave）則維持其 SQLite 生命週期，不會連線至 PostgreSQL。

在後端交接期間，此階段僅會驗證結構描述相容性，不會進行佈建或遷移。若資料庫或遷移發生失敗，啟動流程會在宣告常駐擁有者或發布監聽器之前停止，並將具體原因保留在啟動診斷中。請在替換後端之前先準備好結構描述變更。

`omnitron up` 會啟動分離式常駐程式，並釋放子行程與 IPC 事件迴圈的參照。CLI 在完成就緒檢查後即會結束，而常駐程式則持續執行。啟動時的標準錯誤輸出（stderr）會附加至該指令回報的啟動日誌中，包括在 RPC 可用之前發生的失敗。

Nodes API 會為每個已註冊節點公開 `getNodeDaemonStatus`、`getNodeDaemonHealth` 與 `getNodeDaemonMetrics`。本機請求會使用與 CLI 相同的即時常駐程式讀取器；遠端請求則透過已驗證的網狀網路傳送。`reachable: false` 會包含失敗原因且不附帶回應結果。這並非健康狀態判定，且遠端請求失敗時絕不會退回使用本機節點的資料。

### 啟動期間關機 {#shutdown-during-startup}

常駐程式會在 Titan 安裝其訊號處理常式之前先註冊清理作業。若在啟動期間收到 `SIGTERM` 或 `SIGINT`，它會停止展開新的啟動階段與已啟用的堆疊。Titan 的第一個關機任務會等待目前的啟動作業以及任何進行中的健康監控器衍生（spawn）或重啟完成，再由清理作業關閉其資源。既有的 Titan 關機期限仍然適用：無法完成的作業會回報為關機失敗，而非成功清理。

遭到中斷的啟動不會宣告 `daemon.started` 或替換後端的就緒狀態。若在關機等待期間有實際作業失敗，啟動診斷仍會維持錯誤狀態。當僅有後端終止時，常駐擁有者的應用程式會繼續執行；而明確執行 `omnitron down` 仍會請求關閉應用程式。事件迴圈監控與重新載入訊號處理常式會隨同後端一併處置（dispose）。

## PID 管理員 — `pid-manager.ts` {#pid-manager--pid-managerts}

負責管理常駐程式鎖定檔案 `~/.omnitron/daemon.pid`。職責包括：

- **啟動時取得**：以獨占開啟（exclusive open）方式將 `process.pid` 寫入檔案。若檔案已存在且其中的 PID 仍處於存活狀態，則中止啟動。
- **簽章驗證**：PID 檔案會記錄 `${process.pid}\n${process.argv[1]}\n`（PID 加上進入點指令碼路徑，即 `PidManager.currentSignature()`）。在向執行中的行程發送訊號（`SIGTERM`/`SIGKILL`）之前，`PidManager` 會驗證其即時作業系統行程存續時間（`readProcessLifetime(pid)`），確保絕不會誤向已回收重用的 PID 發送訊號。
- **隨需過期清理**：`cleanupStale(socketPath)` 會按需求（例如在 `omnitron up` 與 `awaitExit` 期間）檢查存活狀態與 socket 可達性，若先前的持有者未釋放鎖定即崩潰，便會回收該鎖定。
- **釋放**：於收到 `SIGTERM` / `SIGINT` 或正常結束時釋放鎖定。

當 `omnitron up` 回報「daemon already running」時，觸發的正是這項檢查。

## 狀態儲存 — `state-store.ts` {#state-store--state-storets}

將常駐程式意圖持久化至**以 SQLite 為基礎**的鍵/值資料列（`DaemonStateStore`，`state_kv` 鍵名為 `orchestrator:persisted-state`），並與常駐程式的其他狀態儲存介面（PID 鎖定、專案登錄檔、節點登錄檔、備份索引）置於同一位置。SQLite WAL 模式的交易消除了舊版 `fsync` 搭配原子性重新命名 JSON 方案所要防範的寫入撕裂（torn-write）風險。寫入作業會透過內部的 promise 鏈序列化，因此連續的 `save()` 呼叫絕不會交錯執行；呼叫端使用同步 API，而實際寫入會在背景中等待完成。

每個持久化的應用程式項目會記錄 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 與 `port`：

| 模式        | 時機                                                    | 配置結構                                               |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | 應用程式透過傳統啟動器（單一 fork）啟動                 | 每個應用程式對應一個 PID 與狀態                        |
| `bootstrap` | 應用程式透過 PM 監管程式（逐行程）啟動                  | 逐行程記錄 PID 與狀態，由父應用程式彙總                |

**舊版遷移。** 在採用 SQLite 儲存的程式碼首次啟動時，若存在舊的 `~/.omnitron/state.json`，系統會讀取一次並遷移至 SQLite 資料列，隨後將該檔案移除（unlink）。之後該 JSON 檔案將不再出現。

每次狀態轉換（啟動、停止、崩潰、重啟）時都會持久化狀態。即使常駐程式本身崩潰，資料列仍會維持一致狀態——在下次啟動時，常駐程式會重新還原（rehydrate）並重新啟動原本正在執行的項目。

### 檔案權限與 SQLite 鎖定 {#file-permissions-and-sqlite-locks}

狀態、復原憑證與日誌記錄在 POSIX 系統上均使用僅限擁有者存取的目錄（`0700`）與檔案（`0600`）。對已開啟的 SQLite 資料庫執行權限檢查時，只會檢視中繼資料，而不會開啟或關閉其他檔案描述子。關閉同一 inode 的任何描述子都可能取消行程的 SQLite 鎖定，即使開啟該描述子只是為了收緊權限亦然（參閱 [SQLite 鎖定指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

若現有權限需要修復，Omnitron 會在獨立的短生命週期 Node 行程中執行不追蹤符號連結（no-follow）且經擁有者檢查的操作，並驗證結果。已經設為私有的資料庫不需要啟動子行程。符號連結與額外的硬連結（hard link）均會遭到拒絕。Windows 上的對等保護取決於作業系統 ACL；POSIX 權限模式不會在 Windows 上建立存取控制。

對運作中的資料庫請使用 SQLite 的線上備份 API。請勿複製、替換或移除運作中資料庫的 WAL/SHM 檔案。僅保存在記憶體中的復原狀態不足以作為啟用依據：結構描述轉換需要一份最新且可持久讀取的憑證，以識別正在執行的後端與擁有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 會針對編譯後的執行時期檢查跨行程寫入者互斥、重複讀取者、已提交資料的可見性與檔案權限；CI 建置會在接受變更前執行此測試。

## 常駐程式排程器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一組註冊於 `titan-scheduler` 且與常駐程式生命週期綁定的小型週期性工作。`registerDaemonJobs()` 會接線以下項目：

| 工作                 | 執行頻率                                         | 備註                                                                             |
| -------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（預設 5 秒）       | 輪詢應用程式狀態，透過 `titan-metrics` 記錄                                      |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                                                       |
| `session-cleanup`    | 5 分鐘                                           | 僅限主節點（需要驗證服務 / PG）                                                  |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（預設 15 秒）  | 主節點與從節點（於准入時立即執行，之後依 `healthCheckInterval` 執行）            |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（預設 15 秒）  | 僅限主節點（需要 PG）                                                            |

在未接線驗證 / 警示 / 機群（fleet）服務的獨立單節點設定上，僅限主節點的工作將會略過。

## Daemon 設定 {#daemon-configuration}

Daemon 本身的設定（而非專案 / 生態系設定）位於
`DEFAULT_DAEMON_CONFIG` 物件中 — 多數維運人員從不更動它。數值如下：

| 欄位                                 | 預設值                                          |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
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
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（正常運作時間歷史記錄）                    |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每段長條代表 24 小時）            |

可透過 `omnitron up` 的 CLI 旗標或 Daemon 設定檔覆寫（進階選項 —
不屬於專案生態系設定）。

### Console 請求限制 {#console-request-limits}

Daemon 在 HTTP 與 WebSocket 之間共用同一個 Netron 限制器。可在 Daemon 設定中設定 `requestRateLimit`。其預設值為每 60 秒時間視窗內每位用戶端 3,000 次請求、總計 6,000 次請求。切換傳輸協定或開啟另一個分頁會消耗相同的配額。舊版的 `httpRateLimit` 設定會同時涵蓋兩個監聽器；若兩項設定同時存在，則以 `requestRateLimit` 優先。

Console 閘道會在 HTTP 與 WebSocket 上覆寫 `X-Forwarded-For` 與 `X-Real-IP`。在預設的 `trustProxy: false` 設定下，位於同一代理伺服器後的用戶端會共用該代理伺服器的 socket 位址配額。僅當對上游監聽器的存取已限制為僅來自該受信任的代理伺服器時，才將 `trustProxy: true` 設為啟用。本機管理的 Unix socket 則擁有其自身的作業系統存取邊界。[Netron 請求配額](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 介面 — `OmnitronDaemon` 服務 {#rpc-surface--omnitrondaemon-service}

Daemon 會在 Netron 匯流排上註冊 `@Service({ name: 'OmnitronDaemon' })`。
驗證來源：[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts)。

Daemon 會針對每個請求檢查以下角色。

| 角色         | 成員                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面讀取 | `viewer`、`operator`、`admin`、已驗證的 `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus`、`inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、已驗證的 `service_role` | `getEnv`（已遮罩的值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch`、`suspendSourceWatch`、`resumeSourceWatch` |
| `admin`      | 僅限 `admin`                         | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv` |
| 匿名         | 任何具備 socket 存取權限者           | `ping`（allowAnonymous） |

### 依用途分類的方法 {#methods-by-intent}

#### 應用程式生命週期（`operator`） {#app-lifecycle-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` 需要明確宣告的集區程序（pool process）與正安全整數。
它會回傳現有的 `ProcessInfoDto`；請讀取 `processes` 以取得所選集區實際觀察到的
`instances` 以及未變更的 `declaredInstances`。調整大小的結果會持續至重新啟動為止，
並維持自動擴展為啟用狀態。擁有者（owner）會強制執行該集區所設定的上下限，
且必須宣告 `processPoolResize@1`；較舊的擁有者會在變更之前拒絕操作。
當擁有者維持不變時，此選用功能不會阻礙後端更新。

`restartAfterChange` 是 SDK 監看模式所使用的自動原始碼重新整理操作。
請提供在 `getWatchStatus()` 中觀察到的標準應用程式名稱、世代（generation）與宣告修訂版本（declaration revision）。
執行擁有者必須宣告 `sourceRefresh@1`；它在重新啟動前會拒絕過時的繫結、
已停用的監看以及固定發行版（pinned release）應用程式。回應內容為擁有者的確切
`SourceRefreshReceipt`：`{ process, source }`。`process` 會確認新的線上世代；
`source` 則帶有該相同世代及其 `name`、`directory` 與 `definitionRevision`。
不可使用後續的清查讀取來取代此確認回執。單靠建置成功並不能證明應用程式已載入它。
應用程式健康探測仍與重新整理回執分開處理。

#### 檢視（`viewer`） {#inspection-viewer}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（個別應用程式項目包含選用的 `observedAt`） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 各應用程式已安裝的成品（artifact）證據 |
| `getDependencyGraph({ name })`                                  | 圖表物件                         |
| `inspectSourceWatch({ name })`                                  | 應用程式目前的原始碼觀察狀態與最後一次擁有者回執 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 擁有者與環境檢查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 會回傳
所觀察到之擁有者的乾淨建置戳記（clean build stamp）。節點會檢查其使用中的控制器租約（controller lease）。
對於舊版擁有者，它會先驗證受監管的程序與密封執行時期，再重新檢查租約。
正常的狀態輪詢不會執行磁碟掃描。
請參閱[應用程式發行准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 會回傳已遮罩的環境變數值。`revealEnv({ name })`
需要管理員權限，且僅在稽核資料庫確認寫入後才會釋出明文值。
沒有稽核儲存空間的節點仍可回傳已遮罩的值。

#### 監看控制（`operator`） {#watch-control-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | 暫停單一應用程式的觀察並回傳其回執 |
| `resumeSourceWatch`                                             | 還原該回執所識別的註冊項目     |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理員（`admin`） {#admin-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳（匿名） {#heartbeat-anonymous}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 管線（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（視被呼叫方法的回傳值而定） |

`exec` 是 `omnitron exec api users findById u_42` 所經由的路由通道。
它受到 **admin 權限管制** — 在受管應用程式上呼叫任意方法屬於高權限操作。

## 驗證流程 {#auth-flow}

身分驗證刻意依傳輸協定區分：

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

Unix socket 的驗證略過是**刻意設計**：檔案權限模式 `0o600`
表示只有該 Daemon 的 UID 才能開啟它。只要作業系統信任您可以寫入該 socket，
Daemon 就會信任該請求。TCP 與 HTTP 則一律需要 JWT。

## 守護程序用戶端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

維運 API 透過 `@omnitron-dev/omnitron/operations` 公開具型別的本機用戶端。它會連線至守護程序擁有者的 Unix socket，並具備與本機 CLI 相同的權限。請將其保留在維運主機上，勿放入瀏覽器程式碼中。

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

本機與叢集 TCP 用戶端共用連線生命週期處理機制。並行呼叫會共用同一個連線嘗試；保留的服務控制代碼會在後端替換後重新連線。連線、可達性與中斷清理各有獨立的時間上限。遺失的進行中回覆會直接拒絕該次呼叫，而不會重播。`@omnitron-dev/omnitron/operations` 亦匯出 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes` 與 `verifyLocalAssets`（`LocalAssetProof`），用於主機自動化、靜態資產驗證與能力檢查。在升級會跨後端替換保留用戶端的應用程式前，請參閱[長生命週期 RPC 用戶端](./backend-handoff.md#long-lived-rpc-clients)。

## 自動重啟與退避 {#auto-restart-and-backoff}

應用程式會繼承生態系統的 `supervision` 設定。若要針對單一應用程式覆寫，請使用 `apps[].restartPolicy`。預設情況下，在 60 秒的滾動時間視窗內最多可啟動五次自動重啟。第一次重試會等待 1 秒。同一時間視窗內的後續重試會採用指數退避，最長可達 30 秒。若要停用自動重試，請在應用程式的重啟原則中設定 `maxRestarts: 0` 或 `enabled: false`。

若傳統指令碼耗盡重試次數後再次失敗，擁有者會將其標記為 `crashed`，發出 `app:escalated` 事件，並等待十分鐘後再以重設的重試配額重新嘗試。對於由 Titan 監管的子程序而言，耗盡重試配額會終止該子程序的自動復原。關鍵子程序的失敗會上報至其監管程序。

在退避或冷卻期間，可使用 `omnitron stop <app>` 取消待執行的啟動。該應用程式會保持停止狀態，直到收到新的啟動請求為止。準備好後，請執行 `omnitron start <app>`。對於已停止的堆疊，請使用 `omnitron stack start <project> <stack>` 一併還原其下的應用程式。

## 故障情境 {#failure-scenarios}

| 情境 | 守護程序的處理方式 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 傳統應用程式於請求停止期間結束執行 | 將應用程式標記為已停止 |
| 傳統應用程式非預期結束執行 | 記錄結束狀態並套用已設定的重啟原則 |
| 子程序無回應（無心跳訊號） | 健康狀態探測失敗；於寬限期過後重啟 |
| 守護程序本身當機 | systemd / launchd 會重新啟動；從持久化的 SQLite 狀態重新載入 |
| 鎖定檔案 PID 仍存活但守護程序已停止回應 | `omnitron kill` 強制移除鎖定檔案 |
| 兩個 `omnitron up` 發生競爭 | 第二個程序無法取得 PID 鎖定並以錯誤結束 |
| 寫入持久化狀態時發生儲存失敗 | 以 error 等級記錄日誌；記憶體中狀態持續運作；於下次寫入時重試 |
| 磁碟空間已滿 | 狀態持久化與日誌皆會明確失敗並回報錯誤 |
| 叢集分割（cluster.enabled） | 被隔離的控制器會失去其 PostgreSQL 租約權限並降級為跟隨者；工作節點會拒絕未經隔離保護或過期 epoch 的操作（參閱[叢集容錯移轉](./cluster.md#connectivity-loss-and-database-failover)） |

## 操作手冊 {#operating-runbook}

| 目標 | 指令 |
| ------------------------------------- | ------------------------------------------------ |
| 確認守護程序是否運作中 | `omnitron ping` |
| 查看目前正在運作的項目 | `omnitron status` / `omnitron --json status` |
| 強制關閉 | `omnitron down`（優雅關閉）或 `omnitron kill`（強制終止） |
| 套用變更後的守護程序啟動原則 | 準備並審查[後端替換](./backend-handoff.md)，或排程重啟 |
| 查看鎖定持有者 | `cat ~/.omnitron/daemon.pid` |
| 檢查替換／復原狀態 | `omnitron backend status` |

請勿透過刪除 `daemon-state.db` 來重設程序：該檔案保存了專案與節點註冊資訊、加密密鑰保存庫（`state_kv`）、執行意圖以及備份索引（任何舊版的 `secrets.enc` 檔案皆會在首次載入時匯入 `daemon-state.db` 並隨即移除）。僅應在具備經過審查的資料遺失評估與回復計畫時，才從已驗證的備份還原這些資料存放區。程序變更請使用正常的應用程式與堆疊生命週期指令。

## 反模式 {#anti-patterns}

- **手動編輯守護程序狀態資料庫。** 持久化狀態存放於 SQLite 資料庫（`~/.omnitron/data/daemon-state.db`）中，而非可手動編輯的 JSON 檔案。資料結構可能會演進；直接修改可能會導致下次重啟失敗。請優先使用 CLI 來驅動狀態變更。
- **對同一個 `~/.omnitron/` 同時執行兩個守護程序。** 它們會相互爭搶鎖定。多個守護程序需要各自不同的家目錄。
- **在未設定 JWT 密鑰的情況下公開 TCP 連接埠。** 任何能連線至該連接埠的人員在預設角色設定下至少都能夠檢視狀態，甚至進行操作／管理。請務必在開放 `9700` 連接埠前先設定驗證機制。
- **將 `kill` 當成例行操作。** 強制終止會跳過優雅關閉流程——尚未寫入的日誌可能會遺失，子程序也可能會被重新指派給 init 接管。請先嘗試使用 `down`。
- **在守護程序運作期間移除鎖定檔案。** 這會導致狀態不一致，使後續可能啟動兩個守護程序。

## 更新原始碼執行時期 {#updating-a-source-runtime}

在耦合模式下，守護程序會直接監管應用程式程序。替換守護程序需要受控的維護時段。常駐擁有者則能在後端更新期間保留運作中的應用程式。在選擇[交接程序](./backend-handoff.md)之前，請先檢查回報的執行模式。

1. 記錄作用中的建置版本、已啟用的堆疊、應用程式狀態以及遠端節點程序 ID。儲存回復所需的守護程序設定、帳號資料庫、專案登錄檔、執行時期相依套件與建置產物。保留持久化資料磁碟區與現有的實驗註冊紀錄。
2. 另外建置並驗證目標修訂版本。請使用儲存庫確切指定的 `packageManager` 版本，並使用已安裝服務所使用的 Node 執行檔測試原生相依套件。請將套件管理器保留在該服務可存取的永久路徑中。
3. 在替換受監控的檢出目錄之前，先卸載作業系統監管程序。等待受擁有的應用程式程序停止。以快進方式更新乾淨的工作複本，並從已驗證的鎖定檔案進行安裝；保留其他分支與本機設定。
4. 從各原始碼應用程式的凍結鎖定檔案安裝其配接器與 Titan。它們必須解析至同一個實體 Titan 套件。守護程序可使用自身的 SDK。升級舊版安裝時，請檢查作用中擁有者的能力。已發佈的部署則會使用其釘選的框架構件。
5. 從同一修訂版本建置守護程序與 Console，然後還原作業系統監管。根據先前的基準紀錄，檢查每個已啟用的堆疊及其子程序。守護程序開始回應並不代表其應用程式已完成啟動。
6. 重新載入 Console，並驗證[存取控制](./access.md)、[SSH 主機身分與工作階段](./terminal.md)、應用程式健康狀態與稽核紀錄。確認本機升級期間遠端節點程序維持不變。

當記錄的套件樹無法取得時，請保持不可變實驗清單的完整。請還原原始環境或建立另外註冊的實驗；更改舊的雜湊值將會使其實驗可重現性失效。


### 執行交接：架構邊界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守護程序擁有 Titan PM 監管程序、fork IPC 通道、工作執行緒與應用程式路由。Fork 工作程序會在父程序斷線時終止；父程序終止看門狗與冷啟動清理程序會強制維持這項擁有權。單純停用 `stopAll` 或重複使用 PID，只會導致同程序內的工作執行緒遺失，或產生不受管理的孤立程序。

在常駐模式下，獨立受監管的執行擁有者會使用 Titan PM，在後端替換期間跨版本管理應用程式程序、執行緒、重啟原則、日誌擷取、指標與子程序登錄檔。Omnitron 則保留專案編排與 RBAC，並透過經身分驗證的本機 Netron RPC 進行通訊。控制器必須先驗證私有 socket 與持久化主機身分，才能進行附加；單憑 PID 存在並不足以作為身分證明。

擁有權轉移需要單調遞增的隔離 epoch 以及單一作用中的寫入者。請先準備新控制器，將其預期設定與主機的實際登錄檔對帳協調，然後以不可分割的方式轉移寫入者租約。指令會攜帶 epoch 與操作識別碼；主機將拒絕舊的寫入者並對重試進行去重複處理。控制器中斷時，現有工作仍會持續受到監管，而新的變更操作則會暫停，直到授權與擁有權再次獲得驗證為止。遙測資料具備有界且可觀測的緩衝區，並在恢復連線後透過確認機制繼續傳送，而非靜默遺失。

請使用[後端交接程序](./backend-handoff.md)來檢查能力、準備候選實例、切換控制器並驗證回復。遷移現有的耦合工作程序需要進行一次受控重啟；唯有已經由執行主機擁有的工作程序，才能在後續的控制守護程序更新中存活下來。不可變應用程式執行時期與實驗註冊必須與控制器升級保持分離。

## 另請參閱 {#see-also}

- [架構](./architecture.md) — 守護程序在整體架構中的定位
- [編排器](./orchestrator.md) — 守護程序將應用程式交給誰執行
- [服務參考](./services-reference.md) — 全部 35 項守護程序 RPC 服務（包含匯入的 `Health` 則為 36 項，另加主機本機的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 所有與此守護程序通訊的指令
