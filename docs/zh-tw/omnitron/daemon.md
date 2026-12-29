---
sidebar_position: 4
id: "zh-tw/omnitron/daemon"
slug: "/zh-tw/docs/omnitron/daemon"
title: "常駐程式"
description: "長期執行的監督程式 — 其生命週期、狀態與 RPC 介面。"
locale: "zh-tw"
canonicalId: "omnitron/daemon"
canonicalSha256: "1a378c6ff4b6e53f"
---

# 常駐程式 {#daemon}

後端負責服務 CLI、Console 與 mesh。在預設的耦合模式下，它也會持有應用程式處理程序。若啟用常駐執行（resident execution），則會將這些處理程序保留在獨立的擁有者（owner）中，使後端能在不重新啟動應用程式的情況下進行替換。關於初始維護視窗、支援環境、產物驗證與復原機制，請參閱[後端替換](./backend-handoff.md)。

下方的生命週期說明的是耦合模式。在常駐模式下，後端退場會保留擁有者；但明確執行關機仍會停止應用程式。

已依據 `src/daemon/` 驗證：

:::filetree{title="daemon/"}
- `daemon.ts` — 主常駐程式類別
- `daemon.rpc-service.ts` — 面向 Netron 的服務
- `daemon.module.ts` — Titan 模組接線
- `daemon-client.ts` — 具型別 RPC 用戶端（供 CLI 使用）
- `daemon-entry.ts` — 獨立進入點
- `daemon-scheduler.ts` — 週期性任務排程器
- `pid-manager.ts` — PID 檔案鎖定與存活掃描
- `daemon-state-store.service.ts` — 交易式 SQLite 狀態儲存
- `state-store.ts` — 應用程式快照與執行意圖
- `execution-owner.ts` — 獨立應用程式擁有者
- `backend-supervisor.ts` — 後端守護者（guardian）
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

master 會在 Titan 積極初始化提供者之前準備其控制平面資料庫。前景 CLI、背景分離 CLI 與原生監督都共用此路徑。若已設定 `OMNITRON_DATABASE_URL`，則會使用指定的資料庫而不建立本機 PostgreSQL 容器。`--no-infra` 會跳過 Docker 佈建，但仍會透過共用的 Kysera 遷移執行器初始化 master 結構描述（schema）。slave 會維持其 SQLite 生命週期，且不會連線至 PostgreSQL。

在後端交接期間，此階段僅驗證結構描述相容性；不會進行佈建或遷移。資料庫或遷移失敗會在認領常駐擁有者或發布監聽器之前停止啟動，並在開機診斷中保留具體原因。請在替換後端前先準備好結構描述變更。

`omnitron up` 會啟動一個背景分離的常駐程式，並同時釋放子處理程序與 IPC 事件迴圈參考。CLI 在完成就緒檢查後即結束，而常駐程式會持續執行。啟動過程中的 stderr 會附加至該指令回報的啟動日誌中，包括在 RPC 可用之前發生的失敗。

Nodes API 為每個已註冊的節點公開了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 與 `getNodeDaemonMetrics`。本機請求使用與 CLI 相同的即時常駐程式讀取器；遠端請求則使用經驗證的 mesh。`reachable: false` 會包含失敗原因且沒有回應結果。這並非健康狀態判定，而且遠端失敗絕不會退回使用本機節點的資料。

### 啟動期間的關機處理 {#shutdown-during-startup}

常駐程式會在 Titan 安裝其訊號處理常式之前註冊清理作業。如果在啟動期間收到 `SIGTERM` 或 `SIGINT`，它會停止開始新的啟動階段與已啟用的堆疊（stack）。Titan 的第一個關機任務會等待目前的啟動操作以及任何正在進行的健康監控產生（spawn）或重新啟動完成，之後清理作業才會關閉其資源。既有的 Titan 關機期限仍然適用：無法完成的操作會被回報為關機失敗，而非成功清理。

被中斷的啟動不會宣告 `daemon.started` 或替換後端的就緒狀態。如果在關機擱置期間實際操作發生失敗，啟動診斷仍會維持為錯誤狀態。當僅有後端終止時，常駐擁有者的應用程式會繼續執行；而明確執行 `omnitron down` 仍會請求關閉應用程式。事件迴圈監控與重新載入訊號處理常式會隨同後端一併釋放。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

負責管理常駐程式鎖定檔案 `~/.omnitron/daemon.pid`。職責包括：

- **啟動時取得（Acquire）**：以獨占開啟模式將 `process.pid` 寫入檔案。如果檔案已存在且其中的 PID 仍處於存活狀態，則中止啟動。
- **簽章驗證**：該檔案帶有處理程序啟動簽章（PID + 啟動時間指紋）。若過時 PID 的數值剛好與被回收再利用的新處理程序相同，系統能偵測出來並將其視為已終止。
- **存活掃描**：透過週期性檢查確保鎖定擁有者仍處於存活狀態；若持有者已當機且未釋放鎖定，則予以回收。
- **釋放（Release）**：於收到 `SIGTERM` / `SIGINT` 或正常結束時釋放鎖定。

當 `omnitron up` 回報「daemon already running」時，正是此項檢查觸發了該訊息。

## 狀態儲存區 — `state-store.ts` {#state-store--state-storets}

將常駐程式意圖持久化至**以 SQLite 為後端**的鍵/值資料列（`DaemonStateStore`，`state_kv` 鍵值為 `orchestrator:persisted-state`），並與常駐程式的其他狀態介面（PID 鎖定、專案登錄檔、節點登錄檔、備份索引）共存於同一位置。SQLite WAL 模式的交易消除了舊式 `fsync` 搭配原子重新命名 JSON 方案所需防範的部分寫入（torn-write）風險。寫入作業會透過內部的 Promise 鏈進行序列化，因此連續呼叫 `save()` 時絕不會交錯；呼叫端使用同步 API，而實際寫入會在背景等待完成。

每個已持久化的應用程式項目會記錄 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 與 `port`：

| 模式        | 時機                                                    | 配置結構                                               |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | 應用程式透過經典啟動器啟動（單一 fork）                 | 每個應用程式對應單一 PID 與狀態                        |
| `bootstrap` | 應用程式透過 PM 監督器啟動（依處理程序）                | 每個處理程序各有 PID 與狀態，由父應用程式進行彙總      |

**舊版遷移。**在以 SQLite 為後端的程式碼首次啟動時，如果存在舊的 `~/.omnitron/state.json`，系統會讀取一次該檔案、將其遷移至 SQLite 資料列，然後解除連結（unlink）。此後該 JSON 檔案不會再重新出現。

每次狀態轉換（啟動、停止、當機、重新啟動）時都會持久化狀態。常駐程式本身的當機會讓該資料列維持在一致的狀態 — 在下次啟動時，常駐程式會重新載入狀態（rehydrate）並重新啟動原本正在執行的應用程式。

### 檔案權限與 SQLite 鎖定 {#file-permissions-and-sqlite-locks}

在 POSIX 系統上，狀態、復原憑證與日誌記錄（log journal）會使用僅限擁有者存取的目錄（`0700`）與檔案（`0600`）。針對已開啟的 SQLite 資料庫進行權限檢查時，會直接檢視中繼資料而不開啟或關閉另一個檔案描述元（descriptor）。關閉指向同一 inode 的任何檔案描述元都可能取消該處理程序的 SQLite 鎖定，即使該描述元僅是為了收緊權限而開啟亦然（[SQLite 鎖定指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果現有權限需要修復，Omnitron 會在獨立的短生命週期 Node 處理程序中執行不追蹤連結（no-follow）且經擁有者檢查的操作，並驗證其結果。已經處於私密權限的資料庫則不需要啟動子處理程序。符號連結與額外的硬連結皆會被拒絕。Windows 上的同等保護取決於作業系統 ACL；POSIX 權限模式不會建立 Windows 存取控制。

請對運作中的資料庫使用 SQLite 的線上備份 API。切勿複製、替換或移除運作中資料庫的 WAL/SHM 檔案。僅保存在記憶體中的復原狀態並不足以作為啟用依據：結構描述轉換需要一份最新且可持久讀取的憑證，以識別正在執行的後端與擁有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 會針對編譯後的執行時期檢查跨處理程序寫入端互斥、重複讀取端、已提交的可見性與檔案權限；CI 建置會在接受變更前執行此測試。

## 常駐程式排程器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一組註冊於 `titan-scheduler` 且與常駐程式生命週期綁定的小型週期性作業。`registerDaemonJobs()` 會連接以下作業：

| 作業                 | 執行頻率                                         | 備註                                         |
| -------------------- | ------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（預設 5 秒）       | 輪詢應用程式狀態，透過 `titan-metrics` 記錄  |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分鐘                                           | 僅限 master（需要 auth 服務 / PG）           |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（預設 15 秒）  | 僅限 master（需要 PG）                       |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（預設 15 秒）  | 僅限 master（需要 PG）                       |

在未連接 auth / alert / fleet 服務的獨立單節點設定上，僅限 master 的作業會被跳過。

## 常駐程式設定 {#daemon-configuration}

常駐程式本身的設定（而非專案 / 生態系統設定）位於 `DEFAULT_DAEMON_CONFIG` 物件中 — 大多數維運人員無需更改它。預設值如下：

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
| `secrets.provider`                   | `file`（位於 SQLite `daemon-state.db` 的即時保存庫） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（舊版匯入路徑）       |
| `healthMonitor.intervalMs`           | `60 000`（每分鐘 1 次）                         |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（運作時間歷史記錄）                        |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每段長條 24 小時）                |

可透過 `omnitron up` 的 CLI 旗標或常駐程式設定檔覆寫（進階用途 — 不屬於專案生態系統設定的一部分）。

### Console 請求限制 {#console-request-limits}

常駐程式會在 HTTP 與 WebSocket 之間共用同一個 Netron 限制器。請在常駐程式設定中設定 `requestRateLimit`。其預設值為每 60 秒時間視窗內每個用戶端 3,000 次請求，總計 6,000 次請求。切換傳輸方式或開啟另一個分頁都會消耗相同的配額。舊版的 `httpRateLimit` 設定同樣涵蓋這兩個監聽器。如果兩個設定同時存在，則以 `requestRateLimit` 為優先。

Console 閘道器會覆寫 HTTP 與 WebSocket 上的 `X-Forwarded-For` 與 `X-Real-IP`。在預設的 `trustProxy: false` 下，位於同一個代理伺服器後方的用戶端會共用該代理的 socket 位址配額。僅當上游監聽器的存取已限制為僅允許該受信任的代理伺服器時，才應將 `trustProxy: true` 設為開啟。本機管理用的 Unix socket 擁有其自身的作業系統存取邊界。[Netron 請求配額](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 介面 — `OmnitronDaemon` 服務 {#rpc-surface--omnitrondaemon-service}

背景服務會在 Netron 匯流排上註冊 `@Service({ name: 'OmnitronDaemon' })`。已透過
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts) 驗證。

背景服務會針對每個請求檢查以下角色。

| 角色         | 成員                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面讀取 | `viewer`、`operator`、`admin`、已驗證的 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、已驗證的 `service_role` | `getEnv`（經遮罩處理的值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | 僅限 `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名         | 任何具備 Socket 存取權限者           | `ping` (allowAnonymous) |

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

`scale` 需要明確宣告的集區程序（pool process）與正的安全整數。
它會回傳既有的 `ProcessInfoDto`；請讀取 `processes` 以取得所選集區
觀測到的 `instances` 以及未變更的 `declaredInstances`。調整大小的結果會持續至
重新啟動為止，並維持啟用自動擴展。擁有者（owner）會強制執行集區所設定的
上下限，且必須宣告支援 `processPoolResize@1`；較舊的擁有者會在進行變更前
拒絕該操作。當擁有者維持不變時，這項選用能力不會阻礙後端更新。

`restartAfterChange` 是 SDK 監看模式所使用的自動原始碼重新整理操作。
請提供在 `getWatchStatus()` 中觀測到的標準應用程式名稱、世代（generation）與
宣告修訂版本。執行擁有者必須宣告支援 `sourceRefresh@1`；它會在重新啟動前
拒絕過時的繫結、已停用的監看以及釘選版本的應用程式。回應為擁有者精確的
`SourceRefreshReceipt`：`{ process, source }`。`process` 會確認新的上線
世代；`source` 則帶有該相同世代及其 `name`、`directory` 與
`definitionRevision`。不得以後續的清冊讀取（inventory read）替代此
確認回執。單純的建置成功並不能證明應用程式已載入該建置。
應用程式的健康檢查探測仍與重新整理回執分開處理。

#### 檢視（`viewer`） {#inspection-viewer}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 每個應用程式的已安裝產物證據 |
| `getDependencyGraph({ name })`                                  | 圖表物件（Graph object）         |
| `inspectSourceWatch({ name })` | 應用程式目前的原始碼觀測狀態與最後一筆擁有者回執 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 擁有者與環境變數檢視 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 會回傳
所觀測到之擁有者的乾淨建置戳記。節點會檢查其作用中的控制器租約。
針對舊版擁有者，它會先驗證受監管的程序與封裝執行時期，
再重新檢查租約。一般狀態輪詢不會執行磁碟掃描。
請參閱[應用程式發行准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 會回傳經遮罩處理的環境變數值。`revealEnv({ name })`
需要管理員權限，且僅在稽核資料庫確認寫入完成後才會釋出明文值。
沒有稽核儲存空間的節點仍可回傳遮罩處理的值。

#### 監看控制（`operator`） {#watch-control-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 暫停單一應用程式的觀測並回傳其回執 |
| `resumeSourceWatch` | 恢復由該回執所識別的註冊項目 |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理（`admin`） {#admin-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳檢測（匿名） {#heartbeat-anonymous}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底層通道（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（視被呼叫方法的回傳值而定） |

`omnitron exec api users findById u_42` 就是透過 `exec` 進行路由。
它**僅限管理員使用（admin-gated）**——在受管應用程式上呼叫任意方法
屬於特權操作。

## 驗證流程 {#auth-flow}

身分驗證刻意依傳輸方式區分：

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

Unix Socket 略過驗證是**刻意設計**的：檔案權限模式 `0o600`
代表只有該背景服務的 UID 能夠開啟它。只要作業系統信任您寫入
該 Socket，背景服務便信任該請求。TCP 與 HTTP 則一律需要 JWT。

## 背景服務用戶端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

操作人員 API 透過 `@omnitron-dev/omnitron/operations` 匯出具備型別的本機用戶端。
它會連線至背景服務擁有者的 Unix Socket，並擁有與本機 CLI 相同的權限。
請僅將其保留於操作人員主機上，切勿放入瀏覽器程式碼中。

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

本機與叢集 TCP 用戶端共用連線生命週期處理機制。並行呼叫會共用
同一個連線嘗試；保留的服務控制代碼會在後端替換後重新連線。
連線建立、可達性檢查與斷線清理各自具備獨立的邊界限制。
遺失的進行中回應會拒絕該次呼叫，而不會重播它。在升級會於後端替換期間
保留用戶端的應用程式之前，請先參閱[長生命週期 RPC 用戶端](./backend-handoff.md#long-lived-rpc-clients)。

## 自動重新啟動與退避機制 {#auto-restart-and-backoff}

應用程式會繼承生態系統的 `supervision` 設定。您可以透過 `apps[].restartPolicy`
為單一應用程式覆寫這些設定。預設情況下，在 60 秒的滾動視窗內最多可啟動五次
自動重新啟動。第一次重試會等待 1 秒。同一視窗內後續的重試會採用指數退避，
上限為 30 秒。若要停用自動重試，請在應用程式的重新啟動原則中設定
`maxRestarts: 0` 或 `enabled: false`。

若傳統指令碼耗盡其重試次數後再次失敗，擁有者會將其標記為
`crashed`、發出 `app:escalated` 事件，並等待十分鐘後再以全新的重試額度
重新嘗試。對於由 Titan 監管的子程序而言，耗盡重試額度會終止該子程序的
自動復原。關鍵子程序的失敗則會上報給其監管者。

在退避或冷卻期間，可使用 `omnitron stop <app>` 取消待執行的啟動。
該應用程式會維持停止狀態，直到收到新的啟動請求為止。準備就緒後，請執行
`omnitron start <app>`。若是已停止的堆疊，請使用
`omnitron stack start <project> <stack>` 一併恢復其所有應用程式。

## 失敗情境 {#failure-scenarios}

| 情境                                      | 背景服務的處理方式                                                |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 傳統應用程式於請求停止期間結束            | 將應用程式標記為已停止                                            |
| 傳統應用程式非預期結束                    | 記錄該次結束並套用設定的重新啟動原則                              |
| 子程序無回應（無心跳）                    | 健康檢查探測失敗；於寬限期過後重新啟動                            |
| 背景服務本身當機                          | 由 systemd / launchd 重新啟動；從持久化的 SQLite 狀態還原         |
| 鎖定檔案的 PID 仍存活但背景服務已無回應   | `omnitron kill` 強制移除該鎖定                                    |
| 兩個 `omnitron up` 發生競爭               | 第二個執行個體無法取得 PID 鎖定；隨即以錯誤結束                   |
| 持久化狀態時發生儲存失敗                  | 以 error 等級記錄日誌；記憶體內狀態繼續運作；於下次寫回時重試     |
| 磁碟已滿                                  | 狀態持久化與日誌寫入皆會明確回報失敗                              |
| 叢集腦裂（cluster.enabled）               | 兩端皆可能選出領導者；需透過手動執行 `step-down` 解決             |

## 操作手冊 {#operating-runbook}

| 目標 | 指令 |
| ------------------------------------- | ------------------------------------------------ |
| daemon 是否正在運作？ | `omnitron ping` |
| 目前正在執行哪些項目？ | `omnitron status` / `omnitron --json status` |
| 強制關閉 | `omnitron down`（正常關閉）或 `omnitron kill`（強制終止） |
| 套用變更後的 daemon 啟動原則 | 準備並檢閱[後端替換](./backend-handoff.md)，或排程重新啟動 |
| 查看鎖定持有者 | `cat ~/.omnitron/daemon.pid` |
| 檢查替換／復原狀態 | `omnitron backend status` |

請勿為了重設處理程序而刪除 `daemon-state.db`：該檔案保存了專案與節點註冊資訊、加密秘密儲存庫（`state_kv`）、執行意圖以及備份索引（任何舊版的 `secrets.enc` 檔案會在首次載入時匯入 `daemon-state.db` 並移除）。僅應在具備經過審核的資料遺失與回滾計畫下，從已驗證的備份復原這些儲存區。若要變更處理程序，請使用正常的應用程式與堆疊生命週期指令。

## 反模式 {#anti-patterns}

- **手動編輯 daemon 狀態資料庫。** 永續化狀態儲存在 SQLite 資料庫（`~/.omnitron/data/daemon-state.db`）中，而非可手動編輯的 JSON 檔案。資料庫結構可能會演進；若直接修改，可能會導致下次重新啟動失敗。請優先使用 CLI 來驅動狀態變更。
- **對同一個 `~/.omnitron/` 執行兩個 daemon。** 它們會爭搶鎖定。執行多個 daemon 需要各自使用不同的家目錄。
- **在沒有 JWT 密鑰的情況下公開 TCP 連接埠。** 任何能連線至該連接埠的人，在預設角色下至少都能進行檢視，甚至能進行操作或管理。在開啟 `9700` 連接埠之前，請務必先設定驗證機制。
- **將 `kill` 當作常規操作。** 強制終止會跳過正常關閉程序——待處理的日誌可能會遺失，子處理程序也可能會重新交由 init 接管。請先使用 `down`。
- **在 daemon 執行期間移除鎖定檔案。** 這會導致狀態不一致，進而讓兩個 daemon 得以同時啟動。

## 更新原始碼執行時期 {#updating-a-source-runtime}

在耦合模式下，daemon 會直接監管應用程式處理程序。替換它需要受控的維護時段。常駐擁有者（resident owner）則可在後端更新期間保留執行中的應用程式。在選擇[交接程序](./backend-handoff.md)之前，請先檢查回報的執行模式。

1. 記錄作用中的建置版本、已啟用的堆疊、應用程式狀態與遠端節點處理程序 ID。備份回滾所需的 daemon 設定、帳號資料庫、專案登錄檔、執行時期相依套件與建置產物。保留永續資料磁碟區與現有的實驗註冊資訊。
2. 獨立建置並驗證目標修訂版本。使用儲存庫確切指定的 `packageManager` 版本，並以已安裝服務所使用的 Node 執行檔測試原生相依套件。將套件管理器保留在該服務可存取的永久路徑中。
3. 在替換受監控的檢出目錄之前，先卸載作業系統監管程式。等待其擁有的應用程式處理程序停止。將乾淨的工作複本快轉更新，並從已驗證的 lockfile 進行安裝；保留其他分支與本機設定。
4. 從各自的凍結 lockfile 安裝每個原始碼應用程式的配接器與 Titan。它們必須解析為單一實體 Titan 套件。daemon 可使用其自身的 SDK。升級較舊的安裝版本時，請檢查作用中擁有者的能力。已發布的部署則會使用其釘選的框架構件。
5. 從相同的修訂版本建置 daemon 與 Console，然後恢復作業系統監管。根據先前儲存的基準線，檢查每個已啟用的堆疊及其子處理程序。daemon 開始回應並不代表其應用程式已完成啟動。
6. 重新載入 Console，並驗證[存取控制](./access.md)、[SSH 主機身分與工作階段](./terminal.md)、應用程式健康狀態與稽核紀錄。確認在本機升級期間，遠端節點處理程序維持不變。

當紀錄中的套件樹無法取得時，請保持不可變實驗資訊清單完整無缺。請復原原始環境，或建立另外註冊的實驗；變更舊的雜湊值會使其失去可重現性。

### 執行交接：架構邊界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制 daemon 擁有 Titan PM 監管程式、fork IPC 通道、背景工作執行緒（worker thread）與應用程式路由。Fork 工作程序會在父處理程序斷線時終止；父程序終止看門狗（parent-death watchdog）與冷啟動清理器（cold-start janitor）會強制執行該擁有權。單純停用 `stopAll` 或重複使用 PID，只會導致處理程序內的工作者遺失，或產生未受管理的處理程序。

在常駐模式下，由外部獨立監管的執行擁有者會使用 Titan PM，在跨後端替換期間管理應用程式處理程序、執行緒、重新啟動原則、日誌擷取、指標與子程序登錄表。Omnitron 則保留專案編排與 RBAC 權限控制，並透過經過驗證的本機 Netron RPC 進行通訊。控制器必須先完成私有 socket 與永續主機身分的驗證才能進行連結；僅憑 PID 存在並不足以作為身分證明。

擁有權轉移需要單調遞增的隔離紀元（fencing epoch）與單一作用中寫入者。先準備新的控制器，將其預期設定與主機的實際登錄表進行協調，然後以不可分割的方式轉移寫入者租約。指令會攜帶紀元與操作識別碼；主機會拒絕舊的寫入者並對重試進行去重複處理。控制器中斷時，現有工作仍會持續受監管，而新的變更操作會暫停，直到授權與擁有權獲得驗證為止。遙測資料具備有界且可觀測的緩衝區，並透過確認機制恢復傳輸，而非靜默遺失。

請使用[後端交接程序](./backend-handoff.md)來檢查能力、準備候選實例、切換控制器並驗證回滾。移轉現有的耦合模式工作程序需要一次受控的重新啟動；只有已由執行主機擁有的工作程序，才能在後續的控制 daemon 更新中存續。不可變的應用程式執行時期與實驗註冊資訊必須與控制器升級保持分離。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — daemon 在整體架構中的定位
- [編排器](./orchestrator.md) — daemon 將應用程式交接給誰處理
- [服務參考](./services-reference.md) — 全部 35 項 daemon RPC 服務（包含匯入的 `Health` 為 36 項，外加主機本機的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 所有與此 daemon 通訊的指令
