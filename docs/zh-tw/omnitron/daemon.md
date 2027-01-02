---
sidebar_position: 4
id: "zh-tw/omnitron/daemon"
slug: "/zh-tw/docs/omnitron/daemon"
title: "常駐程式"
description: "長期執行的監督程式——包含其生命週期、狀態與 RPC 介面。"
locale: "zh-tw"
canonicalId: "omnitron/daemon"
canonicalSha256: "a21a76ec61fea635"
---

# 常駐程式 {#daemon}

後端服務會為 CLI、Console 與網格（mesh）提供服務。在預設的耦合模式（coupled mode）中，它同時也擁有應用程式行程。選擇啟用常駐執行（resident execution）時，會將這些行程保留在獨立的擁有者（owner）中，使後端得以在無須重新啟動應用程式的情況下進行替換。關於初始維護視窗、支援的環境、成品（artifact）驗證與復原流程，請參閱[後端替換](./backend-handoff.md)。

下方的生命週期說明的是耦合模式。在常駐模式（resident mode）中，後端退場時會保留擁有者；但明確執行關閉時仍會停止應用程式。

已針對 `src/daemon/` 驗證：

:::filetree{title="daemon/"}
- `daemon.ts` — 主常駐程式類別
- `daemon.rpc-service.ts` — 面向 Netron 的服務
- `daemon.module.ts` — Titan 模組接線
- `daemon-client.ts` — 具型別的 RPC 用戶端（供 CLI 使用）
- `daemon-entry.ts` — 獨立進入點
- `daemon-scheduler.ts` — 週期性工作排程器
- `pid-manager.ts` — PID 檔案鎖定與存活掃描
- `daemon-state-store.service.ts` — 交易式 SQLite 狀態儲存空間
- `state-store.ts` — 應用程式快照與執行意圖
- `execution-owner.ts` — 獨立應用程式擁有者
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

master 節點會在 Titan 急切（eager）初始化提供者之前準備其控制平面資料庫。前景 CLI、分離式 CLI 與原生監督機制皆共用此路徑。若已設定 `OMNITRON_DATABASE_URL`，則會使用所提供的資料庫而不會建立本機 PostgreSQL 容器。`--no-infra` 會略過 Docker 佈建，但仍會透過共用的 Kysera 遷移執行器初始化 master 結構描述（schema）。slave 節點則維持其 SQLite 生命週期，不會連線至 PostgreSQL。

在後端交接期間，此階段僅會驗證結構描述相容性，不會執行佈建或遷移。資料庫或遷移失敗會在宣告常駐擁有者或發布監聽器之前停止啟動，並將具體原因保留於啟動診斷資訊中。請在替換後端之前預先準備結構描述變更。

`omnitron up` 會啟動分離的常駐程式，並釋放子行程與 IPC 事件迴圈的參考。CLI 會在完成就緒檢查後結束，而常駐程式則持續執行。啟動期間的 stderr 會附加至該指令所回報的啟動日誌中，包括在 RPC 變為可用前發生的失敗。

Nodes API 為每個已註冊節點公開 `getNodeDaemonStatus`、`getNodeDaemonHealth` 與 `getNodeDaemonMetrics`。本機請求使用與 CLI 相同的即時常駐程式讀取器；遠端請求則使用經過驗證的網格。`reachable: false` 會包含失敗原因且不附帶回應資料。它並非健康狀態判定結果，且遠端失敗絕不會退回使用本機節點的資料。

### 啟動期間的關閉 {#shutdown-during-startup}

常駐程式會在 Titan 安裝其訊號處理常式之前註冊清理作業。若在啟動期間收到 `SIGTERM` 或 `SIGINT`，它會停止開始新的啟動階段與已啟用的堆疊。Titan 的第一個關閉工作會等待目前的啟動作業，以及任何進行中的健康監視器產生（spawn）或重新啟動完成後，才由清理程序關閉其資源。既有的 Titan 關閉期限依然適用：無法完成的作業會回報為關閉失敗，而非成功清理。

遭到中斷的啟動不會宣告 `daemon.started` 或替代後端的就緒狀態。若在待處理關閉期間有實際作業失敗，啟動診斷仍會維持為錯誤狀態。當僅有後端終止時，常駐擁有者的應用程式會繼續執行；但明確執行 `omnitron down` 仍會請求關閉應用程式。事件迴圈監控與重新載入訊號處理常式會隨後端一併處置釋放。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

負責管理常駐程式鎖定檔案 `~/.omnitron/daemon.pid`。職責包括：

- **啟動時取得**：以獨佔開啟方式將 `process.pid` 寫入檔案。若檔案已存在且其中的 PID 仍處於存活狀態，則中止。
- **簽章驗證**：PID 檔案會記錄 `${process.pid}\n${process.argv[1]}\n`（PID 加上進入點指令碼路徑，`PidManager.currentSignature()`）。在向執行中的行程發送訊號（`SIGTERM`/`SIGKILL`）之前，`PidManager` 會驗證其即時作業系統行程存續時間（`readProcessLifetime(pid)`），以確保絕不會誤向已被回收重用的 PID 發送訊號。
- **隨需過期清理**：`cleanupStale(socketPath)` 會依需求檢查存活狀態與通訊端（socket）可達性（例如在 `omnitron up` 與 `awaitExit` 期間），並在前一個持有者未釋放鎖定即當機時回收該鎖定。
- **釋放**：於收到 `SIGTERM` / `SIGINT` 或正常結束時釋放。

當 `omnitron up` 回報「daemon already running」時，正是此檢查觸發的結果。

## 狀態儲存區 — `state-store.ts` {#state-store--state-storets}

將常駐程式的意圖持久化至**以 SQLite 為後盾**的鍵/值資料列（`DaemonStateStore`、`state_kv` 鍵 `orchestrator:persisted-state`），並與常駐程式的其他狀態介面（PID 鎖定、專案登錄檔、節點登錄檔、備份索引）共存於同一位置。SQLite WAL 模式的交易機制消除了舊版 `fsync` 搭配原子性重新命名 JSON 作法所防範的部分寫入損毀（torn-write）風險。寫入作業會透過內部 Promise 鏈進行序列化，因此連續呼叫 `save()` 絕不會彼此交錯；呼叫端使用同步 API，而實際寫入則會在背景中等待完成。

每個已持久化的應用程式項目會記錄 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 與 `port`：

| 模式        | 時機                                                    | 配置                                                   |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | 應用程式透過傳統啟動器啟動（單一 fork）                 | 每個應用程式對應一個 PID 與狀態                        |
| `bootstrap` | 應用程式透過 PM 監督程式啟動（逐行程管理）              | 每個行程各自擁有 PID 與狀態，由父應用程式彙總          |

**舊版遷移。**在以 SQLite 為後盾的程式碼首次啟動時，若存在舊的 `~/.omnitron/state.json`，會讀取一次該檔案、將其遷移至 SQLite 資料列，然後解除連結刪除。此後該 JSON 檔案便不會再出現。

每次狀態轉換（啟動、停止、當機、重新啟動）時都會持久化狀態。常駐程式本身當機仍會使資料列維持在一致狀態——下次啟動時，常駐程式會重新載入還原（rehydrate）並重新啟動原本正在執行的應用程式。

### 檔案權限與 SQLite 鎖定 {#file-permissions-and-sqlite-locks}

在 POSIX 系統上，狀態、復原憑證與日誌記錄檔（journal）使用僅限擁有者存取的目錄（`0700`）與檔案（`0600`）。對已開啟的 SQLite 資料庫進行權限檢查時，只會檢查中繼資料而不會開啟或關閉其他描述元。關閉同一 inode 的任何描述元都可能取消該行程的 SQLite 鎖定，即使該描述元僅是為了收緊權限而開啟亦然（[SQLite 鎖定指引](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

若現有權限需要修復，Omnitron 會在獨立的短生命週期 Node 行程中執行不追蹤符號連結（no-follow）且經擁有者檢查的操作，並驗證結果。已經具備私密權限的資料庫則無須啟動子行程。系統會拒絕符號連結與額外的硬連結。Windows 上的同等保護仰賴作業系統 ACL；POSIX 權限模式不會建立 Windows 存取控制。

針對即時運作中的資料庫，請使用 SQLite 的線上備份 API。切勿複製、替換或移除運作中資料庫的 WAL/SHM 檔案。僅保留在記憶體中的復原狀態不足以作為啟用依據：結構描述轉換需要一份最新且可持久讀取的憑證，用以識別執行中的後端與擁有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 會針對編譯後的執行時期檢查跨行程寫入互斥、重複讀取、已提交的可見性與檔案權限；CI 建置會在接受變更前執行該測試。使用 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 的受信任批次排程器會套用相同的 `0700`/`0600` 單一連結不變量以及 SQLite 防禦模式（`enableDefensive`）。

## 常駐程式排程器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一組註冊於 `titan-scheduler` 並與常駐程式生命週期綁定的小型週期性工作。`registerDaemonJobs()` 會接線下列工作：

| 工作                 | 週期                                           | 備註                                         |
| -------------------- | ---------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（預設 5 秒）     | 輪詢應用程式狀態並透過 `titan-metrics` 記錄（在具備虛擬 `storageRoots` 的受管 master 節點上，受 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) 閘控） |
| `log-rotation`       | 60 秒                                          | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分鐘                                         | 僅限 master 節點（需要驗證服務 / PG）        |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（預設 15 秒） | master 與 slave 節點皆適用（於准入時立即執行，之後依 `healthCheckInterval` 週期執行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（預設 15 秒） | 僅限 master 節點（需要 PG）                  |

在未接線驗證 / 警示 / 機群服務的獨立單節點配置上，僅限 master 節點的工作會被略過。

## 守護程序設定 {#daemon-configuration}

守護程序本身的設定（非專案或生態系統設定）位於 `DEFAULT_DAEMON_CONFIG` 物件中 — 大多數維運人員不會接觸到它。預設值如下：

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
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`（位於 SQLite `daemon-state.db` 的即時保存庫） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（舊版匯入路徑）  |
| `healthMonitor.intervalMs`           | `60 000`（每分鐘 1 次）                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（運行時間歷史紀錄）                           |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每個長條區段 24 小時）             |

可透過 `omnitron up` 的 CLI 旗標或守護程序設定檔進行覆寫（進階用法 — 不屬於專案生態系統設定）。

### Console 請求限制 {#console-request-limits}

守護程序會在 HTTP 與 WebSocket 之間共用同一個 Netron 限流器。可在守護程序設定中配置 `requestRateLimit`。其預設值為每 60 秒時間視窗內，單一用戶端 3,000 次請求、總計 6,000 次請求。切換傳輸協定或開啟其他分頁會共用同一個額度。舊版的 `httpRateLimit` 設定同時涵蓋兩個監聽器。若兩者同時存在，則優先採用 `requestRateLimit`。

Console 閘道會在 HTTP 與 WebSocket 上覆寫 `X-Forwarded-For` 與 `X-Real-IP`。在預設的 `trustProxy: false` 下，位於同一代理伺服器後方的用戶端會共用該代理的 Socket 位址額度。僅當上游監聽器的存取權限已限制為僅允許該受信任的代理伺服器時，才應設定 `trustProxy: true`。本機管理用的 Unix Socket 則具備獨立的作業系統存取邊界。[Netron 請求預算](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 介面 — `OmnitronDaemon` 服務 {#rpc-surface--omnitrondaemon-service}

守護程序會在 Netron 匯流排上註冊 `@Service({ name: 'OmnitronDaemon' })`。此介面已透過 [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/src/daemon/daemon.rpc-service.ts) 驗證。

守護程序會針對每項請求檢查以下角色權限。

| 角色         | 成員                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面讀取 | `viewer`、`operator`、`admin`、已驗證的 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、已驗證的 `service_role` | `getEnv`（已遮罩的值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | 僅限 `admin`                         | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名         | 任何具備 Socket 存取權者            | `ping`（allowAnonymous） |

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
| `scale({ name, process, instances })`                                    | `ProcessInfoDto`                 |

`scale` 需要明確指定已宣告的集區程序以及正安全整數。它會回傳既有的 `ProcessInfoDto`；請讀取 `processes` 以取得所選集區實際觀測到的 `instances` 與維持不變的 `declaredInstances`。調整大小會持續生效直到重新啟動為止，並保留自動擴縮啟用狀態。擁有者會強制執行集區所設定的上下限，且必須宣告 `processPoolResize@1` 能力；較舊版本的擁有者會在變更狀態前拒絕請求。這項選用能力在擁有者維持不變時，不會阻礙後端更新。

`restartAfterChange` 是 SDK 監看模式所使用的自動原始碼重新整理操作。請提供在 `getWatchStatus()` 中觀測到的標準應用程式名稱、世代（generation）與宣告修訂版（definitionRevision）。執行擁有者必須宣告 `sourceRefresh@1` 能力；在重新啟動之前，它會拒絕過時的繫結、已停用監看以及固定發行版（pinned release）的應用程式。回應內容為擁有者回傳的精確 `SourceRefreshReceipt`：`{ process, source }`。`process` 會確認新的線上世代；`source` 則夾帶該相同世代及其 `name`、`directory` 與 `definitionRevision`。切勿以事後的清單讀取取代此確認回執。單純建置成功並不能證明應用程式已載入該建置結果。應用程式的健康探測仍與重新整理回執分開處理。

#### 檢視與診斷（`viewer`） {#inspection-viewer}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（每個應用程式項目皆包含選用的 `observedAt`） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 每個應用程式的已安裝產物證明 |
| `getDependencyGraph({ name })`                                  | 相依性圖譜物件                     |
| `inspectSourceWatch({ name })` | 應用程式目前的原始碼觀測狀態與最後一次擁有者回執 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 擁有者與環境檢視 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 會回傳所觀測擁有者的乾淨建置戳記（clean build stamp）。節點會檢查其有效的控制器租約（controller lease）。針對舊版擁有者，它會先驗證受監管的程序與封裝執行時期（sealed runtime），再重新檢查租約。一般狀態輪詢不會執行磁碟掃描。請參閱[應用程式發行准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 會回傳經遮罩處理的環境變數值。`revealEnv({ name })` 需要管理員權限，且僅在稽核資料庫確認寫入完成後才會釋出明文值。沒有稽核儲存空間的節點仍可回傳經遮罩的值。

#### 監看控制（`operator`） {#watch-control-operator}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 暫停單一應用程式的原始碼觀測並回傳其回執 |
| `resumeSourceWatch` | 恢復該回執所識別的監看註冊 |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理員操作（`admin`） {#admin-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳檢測（匿名） {#heartbeat-anonymous}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底層管線（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 回傳值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（視所呼叫方法的回傳值而定） |

`omnitron exec api users findById u_42` 正是透過 `exec` 進行路由。此方法受到**管理員權限管控** — 在受管理的應用程式上呼叫任意方法屬於高權限操作。

## 驗證流程 {#auth-flow}

驗證機制依傳輸層刻意區分如下：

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

Unix Socket 略過驗證是**刻意設計**的：檔案權限模式 `0o600` 代表只有守護程序所屬的 UID 才能開啟它。只要作業系統信任您有權寫入該 Socket，守護程序就會信任該請求。TCP 與 HTTP 則一律需要 JWT。

## 守護行程用戶端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

操作端 API 透過 `@omnitron-dev/omnitron/operations` 公開具型別的本機用戶端。它連線至守護行程擁有者的 Unix socket，並具有與本機 CLI 相同的權限。請將其保留在操作端主機上，切勿放入瀏覽器程式碼中。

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

本機與機群（fleet）TCP 用戶端共用連線生命週期處理機制。並行呼叫會共用同一個連線嘗試；保留的服務控制代碼在後端替換後會重新連線。連線、可達性與中斷清理各有獨立的上限。傳輸途中遺失的回覆會直接拒絕該次呼叫，而不會重送。`@omnitron-dev/omnitron/operations` 亦匯出 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes` 與 `verifyLocalAssets`（`LocalAssetProof`），用於主機自動化、靜態資產驗證與能力檢查。在升級會跨後端替換保留用戶端的應用程式前，請先參閱[長生命週期 RPC 用戶端](./backend-handoff.md#long-lived-rpc-clients)。

## 自動重啟與退避 {#auto-restart-and-backoff}

應用程式會繼承生態系統的 `supervision` 設定。若要為單一應用程式覆寫設定，請使用 `apps[].restartPolicy`。預設情況下，在滾動的 60 秒時間視窗內最多可啟動五次自動重啟。第一次重試會等待 1 秒。同一視窗內的後續重試會採用指數退避，最長可達 30 秒。在應用程式的重啟原則中設定 `maxRestarts: 0` 或 `enabled: false` 即可停用自動重試。

如果傳統指令碼用盡重試次數後再次失敗，擁有者會將其標記為 `crashed`、發出 `app:escalated`，並等待十分鐘後再以全新額度重試。對於由 Titan 監管的子程序而言，額度用盡會終止該子程序的自動復原。關鍵子程序失敗時，會上報給其監管程式。

在退避或冷卻期間使用 `omnitron stop <app>` 可取消待執行的啟動。該應用程式會維持停止狀態，直到收到新的啟動請求為止。準備就緒後，請執行 `omnitron start <app>`。對於已停止的堆疊（stack），請使用 `omnitron stack start <project> <stack>` 一併恢復其應用程式。

## 故障情境 {#failure-scenarios}

| 情境                                      | 守護行程的處理方式                                                |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 傳統應用程式在要求停止期間結束            | 將應用程式標記為已停止                                            |
| 傳統應用程式非預期結束                    | 記錄結束狀態並套用設定的重啟原則                                  |
| 子程序無回應（無心跳訊號）                | 健康探測失敗；於寬限期後重啟                                      |
| 守護行程本身崩潰                          | 由 systemd / launchd 重新啟動；從保存的 SQLite 狀態重新還原       |
| 鎖定檔案的 PID 仍存活但守護行程已卡死     | 執行 `omnitron kill` 強制移除鎖定                                 |
| 兩個 `omnitron up` 同時競爭               | 第二個會無法取得 PID 鎖定，並回傳錯誤後結束                       |
| 寫入狀態時發生儲存失敗                    | 記錄為 error 等級日誌；記憶體中狀態繼續運作；於下次寫入排清時重試 |
| 磁碟空間已滿                              | 狀態持久化與日誌皆會明確失敗並回報                                |
| 叢集分割（cluster.enabled）               | 遭分割的控制器會失去其 PostgreSQL 租約權限並降級為跟隨者；工作節點會拒絕未設防護（unfenced）或過時世代（stale-epoch）的操作（請參閱[叢集容錯移轉](./cluster.md#connectivity-loss-and-database-failover)） |

## 維運手冊 {#operating-runbook}

| 目標                                  | 指令                                                     |
| ------------------------------------- | -------------------------------------------------------- |
| 守護行程是否正在運作？                | `omnitron ping`                                          |
| 目前有哪些項目正在執行？              | `omnitron status` / `omnitron --json status`             |
| 強制關閉                              | `omnitron down`（優雅關閉）或 `omnitron kill`（強制終止） |
| 套用變更後的守護行程啟動原則          | 準備並檢視[後端替換](./backend-handoff.md)，或排程重啟   |
| 查看鎖定持有者                        | `cat ~/.omnitron/daemon.pid`                             |
| 檢視替換／復原狀態                    | `omnitron backend status`                                |

切勿透過刪除 `daemon-state.db` 來重設程序：該檔案存放了專案與節點註冊資料、加密金鑰保存庫（`state_kv`）、執行意圖以及備份索引（任何舊版 `secrets.enc` 檔案都會在首次載入時匯入至 `daemon-state.db` 並移除）。僅應在具備經過審核的資料遺失與復原計畫的前提下，從已驗證的備份還原這些存放區。程序變更請使用正常的應用程式與堆疊生命週期指令。

## 反模式 {#anti-patterns}

- **手動編輯守護行程狀態資料庫。** 持久化狀態存放在 SQLite 資料庫（`~/.omnitron/data/daemon-state.db`）中，而非可手動編輯的 JSON 檔案。資料結構可能會演進；直接修改可能會導致下次重啟失敗。請優先使用 CLI 來驅動狀態變更。
- **針對同一個 `~/.omnitron/` 執行兩個守護行程。** 它們會彼此爭搶鎖定。多個守護行程需要使用不同的主目錄。
- **在未設定 JWT 密鑰的情況下公開 TCP 連接埠。** 任何能連線至該連接埠的人，至少都能檢視狀態，並在預設角色下進行操作或管理。在開放連接埠 `9700` 前，請務必先設定驗證機制。
- **將 `kill` 當作日常操作。** 強制終止會跳過優雅關閉流程——尚未寫入的日誌可能會遺失，子程序也可能會被重新託管至 init。請先使用 `down`。
- **在守護行程仍在執行時移除鎖定檔案。** 這會造成狀態不一致，使兩個守護行程之後得以同時啟動。

## 更新原始碼執行時期 {#updating-a-source-runtime}

在耦合模式（coupled mode）下，守護行程會直接監管應用程式程序。替換守護行程需要受控的維護視窗。常駐擁有者（resident owner）則可在後端更新期間保留正在執行的應用程式。在選擇[交接程序](./backend-handoff.md)之前，請先確認回報的執行模式。

1. 記錄目前作用中的建置版本、已啟用的堆疊、應用程式狀態及遠端節點程序 ID。備份守護行程設定、帳號資料庫、專案登錄庫、執行時期相依套件，以及復原所需的建置產物。保留持久化資料卷與既有的實驗註冊資料。
2. 另外建置並驗證目標修訂版本。請使用儲存庫指定的確切 `packageManager` 版本，並使用已安裝服務所採用的 Node 執行檔來測試原生相依套件。將套件管理器保留在該服務可存取的永久路徑中。
3. 在替換受監看的檢出目錄前，先卸載作業系統監管程式。等待其擁有的應用程式程序停止。對乾淨的工作複本進行 fast-forward 更新，並從已驗證的 lockfile 安裝相依套件；保留其他分支與本機設定。
4. 從各個原始碼應用程式的凍結 lockfile 安裝其配接器（adapter）與 Titan。它們必須解析為同一個實體 Titan 套件。守護行程可使用其自身的 SDK。升級較舊的安裝版本時，請檢查目前擁有者的能力。已發佈的部署則使用其鎖定的框架產物。
5. 從同一個修訂版本建置守護行程與 Console，然後恢復作業系統監管。根據先前儲存的基準線，檢查每個已啟用的堆疊及其子程序。守護行程有回應並不代表其應用程式已完成啟動。
6. 重新載入 Console，並驗證[存取控制](./access.md)、[SSH 主機身分與工作階段](./terminal.md)、應用程式健康狀態及稽核記錄。確認在本機升級期間，遠端節點程序維持不變。

當所記錄的套件樹無法取得時，請保持不可變實驗清單（manifest）完整無缺。請復原原始環境或建立另外註冊的實驗；更改舊雜湊值會破壞其可重現性。


### 執行交接：架構邊界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守護行程擁有 Titan PM 監管程式、fork IPC 通道、工作執行緒與應用程式路由。當父程序斷線時，fork 工作程序會隨之終止；父程序終止監看程式與冷啟動清理程式會強制執行該擁有權。單純停用 `stopAll` 或重用 PID，都會導致同程序內的工作程序遺失，或產生不受管理的程序。

在常駐模式下，由獨立監管的執行擁有者使用 Titan PM 來管理跨後端替換的應用程式程序、執行緒、重啟原則、日誌擷取、指標與子程序登錄庫。Omnitron 則保留專案編排與 RBAC，並透過經過驗證的本機 Netron RPC 進行通訊。控制器掛接前必須先驗證私有 socket 與持久化的主機身分；僅憑 PID 存在並不足以作為身分證明。

擁有權轉移需要單調遞增的防護世代（fencing epoch）與單一有效寫入者。先準備新的控制器，將其期望設定與主機的實際登錄庫對齊，再以原子方式轉移寫入者租約。指令會攜帶世代與操作識別資訊；主機會拒絕舊寫入者並對重試進行去重。當控制器中斷時，現有工作仍會持續受監管，而新的變更操作則會停止，直到驗證授權與擁有權為止。遙測資料具備有界且可觀測的緩衝區，並透過確認機制恢復傳輸，而非靜默遺失。

請使用[後端交接程序](./backend-handoff.md)來檢視能力、準備候選實例、切換控制器並驗證復原。既有耦合工作程序的遷移需要一次受控重啟；唯有已由執行主機擁有的工作程序，才能在後續的控制守護行程更新中存活下來。不可變的應用程式執行時期與實驗註冊資料必須與控制器升級保持分離。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 守護行程在整體架構中的定位
- [編排器](./orchestrator.md) — 守護行程將應用程式交託給誰管理
- [服務參考](./services-reference.md) — 全部 35 項守護行程 RPC 服務（包含匯入的 `Health` 則為 36 項，另加主機本機的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 所有與此守護行程通訊的指令
