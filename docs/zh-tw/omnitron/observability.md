---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態訊號如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發送日誌、指標、追蹤與健康狀態訊號。實際可用的訊號取決於應用程式模組、儀表化設定（instrumentation）以及所配置的儲存空間。僅有執行中的背景服務（daemon），並不代表已完成完整的儀表化設定。基準架構不需要額外部署 Prometheus、Loki 或 Tempo。

本頁端到端說明這些管線的運作方式，讓你在系統發生異常時，知道該調整哪個設定旋鈕以及應檢查哪個儲存空間。

已針對 `apps/omnitron/src/{observability,monitoring,services}/` 完成驗證。

## 四條管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌（delivery journal）；各應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL，Worker 上的 SQLite 歷史記錄與發件箱（outbox） | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具備寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式／基礎設施探針）+ `OmnitronNodes` 健康狀態監控器（節點群） | state-store／節點歷史記錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 日誌 {#logs}

### 擷取、持久化與重播 {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM 會在應用程式進入就緒狀態前即安裝輸出擷取機制，這也包含被集區（pool）替換的 Worker。從程序啟動到 EOF 為止，每個管線（pipe）皆由單一 UTF-8 讀取器負責處理。即使初始化失敗，也不需要先存在 `WorkerHandle`，輸出即可寫入儲存空間。來自不同程序執行個體的 stdout 與 stderr 會分別組裝。同一份標準紀錄（canonical record）會同時送往檔案、資料庫與複寫（replication）流程。

本機傳遞檔案位於已設定的 Omnitron 儲存目錄下，分別為 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們採用 SQLite WAL 模式，搭配 `synchronous=FULL` 與私有權限設定。待處理訊息與已定案紀錄在程序替換後仍會保留。系統不會對未確認（unacknowledged）的日誌套用最舊優先（oldest-first）清除策略。復原機制會檢查寫入端的主機開機識別與程序啟動識別，而不僅止於其 PID。它會定期重新檢視未完成的紀錄，因此若先前的後端在交接後終止，這些紀錄也不會被擱置到下次重新啟動才處理。如果無法驗證原始寫入端的生命週期，這些位元組會保持待處理狀態並附上明確的診斷資訊；只要寫入端仍有可能在組裝它們，系統就不會將其定案。在 macOS 上，所有程序讀取器都會使用開機工作階段 UUID 與明確以 UTC 擷取的誕生時間戳記。舊版時間戳記並未保留時區資訊：顯示格式變更或混用舊版／UTC 識別，並不足以證明寫入端已結束。其未完成的位元組會維持待處理狀態，直到觀測到原生程序終止或經驗證的主機開機變更為止。若擷取程式無法寫入其日誌（journal），管線將會暫停並重試同一幀（frame）。請務必監控儲存空間可用性：背壓（backpressure）最終可能會阻塞持續向已滿管線寫入資料的應用程式。

資料庫回應僅會在包覆該操作的交易（transaction）提交後才進行確認。PostgreSQL 確認需要啟用 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 並使用 logged `logs` 資料表。持久化 SQLite 需要啟用搭配 `FULL`/`EXTRA` 的 WAL 模式，或是搭配 `EXTRA` 的磁碟回滾日誌（rollback journal）。從屬節點（slave）的本機資料列與複寫發件箱（outbox）共用同一個交易。重試時會保留原始 ID；若既有 ID 下出現衝突內容，系統會保留並回報該狀況，絕不會直接覆寫。

資料庫與發件箱失敗會使用 Titan 的有界診斷格式化器（bounded diagnostic formatter），其中包含對訊息為空的 `AggregateError` 底層連線失敗的處理。常見的憑證格式會被遮罩。確認失敗會拒絕當前的排空（drain）批次，並保留相同紀錄以供後續重試；在擁有者確認（owner acknowledgment）或關機期間不會立即形成迴圈重試。CLI 擷取狀態（ingestion status）與 Console 使用相同的讀取來源，並分別顯示擷取、本機日誌與擁有者日誌的失敗情形。由較舊版本後端回報的空錯誤仍會被視為失敗，並附上明確提示說明其詳細資訊無法取得。

檔案投影（file projection）擁有獨立的確認機制。在附加寫入前，日誌（journal）會先記錄檔案識別與原始位移（offset）。發生當機後，相符的完整位元組會被接收一次；若經證實為部分附加寫入，則會從該位移開始重播。無關或已被替換的位元組會觸發診斷資訊，並保持原樣不受更動。輪替（rotation）與壓縮作業會與附加寫入進行序列化排程。檔案保留策略可依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但它不會清除待處理的傳遞紀錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒精度；原始時間戳記也會保留在擷取中繼資料（metadata）中。排序作業絕不會憑空產生小數秒。擷取序號與穩定 ID 皆獨立於事件時間之外。
- 非結構化訊息會帶上父程序首次從管線讀取資料的時間。該時間為擷取時間，並非子程序產生該文字時間的證明。紀錄明細會標示時間類型為 `reported`、`captured`、`inferred` 或舊版的 `observed`。
- JSON 行（JSON lines）定義了明確的訊息邊界。縮排續行與連續的非結構化 stderr 會依程序／串流分別組裝，直到下一個結構化邊界或閒置滿 100 ms 為止。任意純文字輸出並沒有通用的訊息邊界協定；若需要應用程式精確定義的邊界，請使用以換行分隔的結構化 JSON。
- 待處理的多行紀錄會在被視為已接收之前先寫入日誌（journal）。若擁有者中斷，這些位元組仍可復原。超過 256 KiB 的實體行會使用連結片段（linked fragment）；過大的多行紀錄會保留續行參照。片段邊界屬於明確的中繼資料，不會造成文字被丟棄。
- 僅包含當日時間（time-of-day-only）的美化標頭需要進行日期推斷。缺乏日期的歷史輸出仍存在不確定性；此實作不會為舊檔案追溯並捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式（standalone app）會寫入 `logs/{app}/app.log`；專案應用程式（project app）會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。`error` 與 `fatal` 紀錄也會同時寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。背景服務（daemon）會寫入 `logs/omnitron.log`。預設值仍為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定請使用 `observability.logging`。

原生進入點防護（native entry guard）涵蓋 Titan 尚未可用前的匯入與初始化階段。它們會同步向 stderr 回報一筆包含 UTC 時間、ID、元件與堆疊（stack）的結構化失敗資訊，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久日誌（durable journal），搭配不可分割的匯入檢查點（atomic import checkpoint）來匯入這些檔案。重複啟動不會產生重複的資料列。請保留這些來源檔案作為證據；若發生儲存空間故障，stderr 仍可能是最後可用的輸出目的地。

記憶體內的尾端緩衝區（in-memory tail）僅是便於檢視的有界視圖。資料庫歷史記錄、持久化的待處理傳遞資料與輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表沒有其他紀錄存在。

`LogManager.dispose()` 期間的檔案投影預設擁有五秒的時間預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 進行設定。進行中的紀錄會在日誌（journal）關閉前完成寫入；當預算耗盡時，下一筆紀錄將會被延後處理。這項機制限制的是積壓資料的排空時間，而非卡住的作業系統 I/O 呼叫。被延後的紀錄與附加寫入意圖（append intent）會保留在 SQLite 中，並在下次啟動後以相同的 ID 與位移重播。並行呼叫釋放作業（disposal）的呼叫端會等待同一份完成結果。這可避免龐大的衍生檔案積壓量無限期拖住擁有者的關機確認（shutdown receipt）；此機制不會丟棄或確認尚未寫入的紀錄。在釋放作業以外顯式呼叫 `flush()` 時，仍會等待檔案投影完成。

### 擁有者與監督程式日誌 {#owner-and-supervisor-journals}

常駐的執行擁有者在後端被替換時，仍持續保有工作程序集區（worker pool）。
其結構化 stdout 包含工作程序替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及處理序結束事件。若僅保留 stderr，將會遺失這些事件，包含 JSON 記錄器輸出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式（guardian）則會寫入 `$OMNITRON_HOME/execution/supervisor.log`（若有覆寫設定，則位於已設定的執行目錄下）。以程式化方式產生 unit 時可設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。系統會拒絕被捨棄的路徑、相對路徑與包含控制字元的路徑。產生的 systemd unit 會明確將兩個串流導向日誌（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生的監督程式日誌與應用程式日誌封存及其保留原則各自獨立。請對其套用主機日誌保留原則或檔案輪替（file rotation）。編輯已安裝的 unit 並不會重新連接執行中處理序的檔案描述子（file descriptor）。請檢視新舊定義、保留原有的執行時期與私人設定，並排程受控的擁有者重新啟動；此操作會重新啟動該擁有者底下的應用程式。僅針對後端的交接（handoff）不會改變擁有者的日誌記錄行為。已被舊版 unit 捨棄的紀錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並傳回項目（注意：全文篩選參數為 `search` 而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序傳回最後 `tail` 筆項目（預設為 100）— 可透過輪詢實現近即時的尾部追蹤 |
| `getLogStats()` | 精確的已儲存計數與封存範圍；此為分析查詢，而非輪詢健康檢查 |
| `getIngestionStats()` | 擷取能力、持久性待處理紀錄／位元組數、擁有者錯誤、最後確認的 DB 提交與最後一次寫入失敗；輪詢成本低 |

`streamLogs` 是一個適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 去除重複項目。回應筆數受限於 `tail`，因此若要檢查完整的歷史時間區間，或筆數大於即時尾部追蹤上限的突發紀錄，請使用 `queryLogs`。

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### 解讀診斷資訊 {#interpreting-diagnostics}

Console 中的 **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取結果。本機啟動的 stdout/stderr 檔案也可透過 `OmnitronLogs.readLocalLaunchLogs(...)` 讀取。此狀態描述的是目前連線的後端；在日誌表格中選取遠端節點，並不會將本機擷取計數器轉換為遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫（replication）診斷資訊。

`lastCommitAt` 代表一次成功的資料庫提交，而非最新的事件時間戳記。`journal.pending` 包含等待傳遞的紀錄，而 `journal.assembling` 則標示仍在組裝接合中的訊息。`ownerPending` 為觀測到的擁有者待處理積壓量。`lastError`、`ownerError` 與日誌（journal）錯誤用於說明失敗原因；在無法使用或較舊的後端中所顯示的零值，絕不可作為無錯誤的證據。計數器描述的是此收集器生命週期內的狀態，並不代表歷史資料從未遺失的證明。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久性協定（durable protocol）。僅更新後端無法修復舊有的截斷問題、揮發性事件積壓或遺失的管道（pipe）時間戳記。更新擁有者需要經過核准的應用程式重新啟動。請勿將舊版後端搭配新版擁有者作為靜默復原（rollback）：應還原相匹配的擁有者／後端組合，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者／後端發行版本組合、監督設定、應用程式清冊、重新啟動設定與線上 SQLite 備份。請使用相同的相依性閉包（dependency closure）來準備候選版本與復原版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預先載入（preload）引數，以及守護程式的工作目錄，在隔離的處理序中讀取應用程式的啟動宣告（bootstrap declaration）。僅進行套件匯入檢查並不足以驗證子處理序的載入行為。即使守護程式變更了工作目錄，框架預先載入項目仍必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。
先優雅地排空（drain）應用程式、停止兩個監督程式、將擁有者與後端作為一組經過審查的配對進行替換，然後還原已保存的清冊與監看狀態。擁有者重新啟動無法轉移現有的管道與工作執行緒；即使一般的後端交接是無縫的，擁有者重新啟動仍需要受控的應用程式維護時段。

僅在 CLI 與 Console 皆回報已啟用持久性擷取、資料庫具有已確認的提交、沒有擁有者／日誌錯誤且待處理紀錄皆已確認（acknowledged）後，才可驗收此次轉換。請將應用程式健康狀況、RPC／複寫進度與不可變的實驗識別碼（experiment identity）分開進行檢查驗證。僅有處理序在執行並不足夠。復原時應還原已保存的發行版本組合與監督設定，同時保留所有現有資料與傳遞日誌；切勿以舊的資料庫快照覆蓋較新的寫入資料。缺乏原始擷取證據的歷史紀錄在升級後仍會保有該限制；無法透過重新標記來重建其原始時間戳記。


精簡的日誌資料列會顯示事件時間；展開後的中繼資料則包含擷取 ID、處理序、串流、序號、完整時間戳記與時間基準（time basis）。CLI JSON 亦包含相同的中繼資料。為維持相容性，`LogEntryDto.timestamp` 仍採用 epoch 毫秒數；若要檢視原始的小數精度，請查閱中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

常駐程式會透過 Titan 收集處理程序觀測資料。背景工作節點（worker）的取樣會在單一 SQLite 交易中同時寫入本機歷史記錄與複寫待發佇列（replication outbox）。控制器會拉取待處理項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 會讀取相同的儲存空間診斷資訊。請參閱[指標資料流程](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認機制 {#metric-persistence-and-confirmation}

常駐程式的指標歷史記錄使用 Titan 的 SQL 配接器：主節點使用 PostgreSQL，已更新的從屬節點常駐程式則使用 SQLite。Console 的歷史查詢、CLI 診斷工具與 `metrics-storage` 健康狀況指標皆指向同一個儲存庫，不會另外維護第二張只寫入不讀取的指標資料表。

- 本機收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存空間已完成佇列中的寫入作業；`recordDurable()` 則會傳回持久化提交收據或拒絕該操作。
- 從屬節點會以不可分割的原子方式提交每筆指標及其複寫待發佇列項目。即使常駐程式被替換或資料庫重新連線，其待處理佇列依然會保留。
- 主節點會以原子方式提交收到的指標與 `sync_ingested` 結果。若遺失回應，相同的來源項目會維持待處理狀態；重播時則會直接傳回既有的結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會完整保留。即時 Prometheus 登錄檔會在提交後更新，但它並非歷史資料庫。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及 Console「指標」（Metrics）頁面上顯示的相同摘要與詳細資訊。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 來解讀 `MetricsStorageStatus`，並傳回 `{ severity, summary, detail }`。它能區分持久化、暫時性與未知的儲存空間、佇列中的取樣數／位元組數、已完成寫入次數、錯誤、保留原則失敗（包含延後的 PostgreSQL vacuum／WAL／時間預算處理階段）以及已知遺失量。收集／寫入計數器描述目前的 MetricsService 執行個體（包含已確認的重試）；匯入的歷史記錄與傳入的複寫提交則各有其獨立的證據；複寫收據計數器會在磁碟上保留其追蹤時期（epoch）。成功的 RPC 呼叫或空的佇列並不能替代資料庫的寫入確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有的 Kysera 支援遷移生命週期，建立 Titan 的 `metrics_samples` 資料表與索引。針對常駐型後端，請在切換交接前先準備並套用經過審查的增量（additive）結構轉換，並保留其確切的回復執行時期與收據。切勿執行向下遷移（down migration）來回復後端。從屬節點更新會使用本機 SQLite 結構初始化程式。應用程式不需要直接相依於 Kysera。

舊有的未驗證收據會作為歷史證據保留，系統升級無法將其認證為有效。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明，原始宣告則維持不變。Console 與 CLI 會分別顯示後續的驗證與還原結果；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。更新主節點會立即改善新傳送項目的確認機制；而來源輪詢產生端只有在更新其後端後，才會切換為原子性待發佇列。

一般收集緩衝區在提交前具有容量上限且屬於暫時性儲存。預設上限為 50,000 筆取樣 / 16 MiB；若發生溢位會回報錯誤，絕不會被確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的保留原則。例如，`historyMaxAge: '24h'` 代表保留一天。舊版的數值型 `monitoring.metrics.retention` 欄位不會控制 SQL 歷史記錄。清除圖表歷史記錄與清除已傳送的複寫項目屬於各自獨立的操作。如需持久化呼叫、資料庫設定、查詢預算與選用儲存空間配接器的詳細資訊，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 產生端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是常駐程式內部的橋接元件，負責：

- 託管由常駐程式服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將常駐程式內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存空間。
- 除了個別應用程式的指標數列外，亦產生常駐程式層級的 `omnitron_*` 數列。

### 應用程式指標與背景工作節點複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 即可使用應用程式專屬的測量工具（instrument）。記憶體內的應用程式登錄檔會在該處理程序中保留取樣資料。當應用程式需要保留自己的歷史記錄時，請設定持久化儲存空間配接器。[Titan 指標指南](../titan/modules/metrics.mdx)涵蓋了取樣的記錄、查詢與清除刷新（flush）方式。

常駐程式會對其監管的處理程序進行取樣。背景工作節點會在單一 SQLite 交易中寫入取樣與複寫項目。控制器透過經過驗證的網狀網路（mesh）拉取這些項目、提交傳送證據，並向來源端回傳確認訊息。請使用 `omnitron --json metrics` 與節點診斷工具檢查持久化狀態與複寫待處理積壓量。較舊的來源端可能具有不同的證據涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

常駐程式會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Web 應用程式與 CLI 皆使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)以了解完整 API — 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的維護操作。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個輕量級的獨立 HTTP 伺服器，讓既有的 Prometheus 可以直接抓取（scrape）常駐程式：

- `GET /metrics` → `text/plain` 格式的 Prometheus 指標輸出（在重新整理個別應用程式的量表指標後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（與 `/health`）→ 回傳 `ok`，供活躍度探測（liveness probe）使用。
- 其他路徑 → 404；非 GET 請求 → 405。

連接埠預設為 `httpPort + 3`（約 `9803`）；**預設繫結至 `127.0.0.1`**，避免彙總計數器暴露在整個網路中。若需遠端抓取，請繫結至 `0.0.0.0` **並**設定 Bearer 權杖（`authToken`）— 此時 `/metrics` 需要攜帶 `Authorization: Bearer <token>`（以固定時間比對驗證）；`/healthz` 則維持公開。若在非回環位址繫結且未設定權杖，系統會記錄明顯的警告訊息。

因此，「無需另外部署 Prometheus」的基本原則依然成立 — 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非 RPC 讀取路徑。

### 彙總指標 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 會傳回：

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

這是標準的「目前各元件使用狀況」快照 — 供儀表板的概覽資訊磚使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

若要執行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式 — `OmnitronMetrics` 是由常駐程式託管的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對在受管應用程式內部執行的服務）。

## 追蹤 {#traces}

### 流程 {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤（包含其所有 span） |
| `queryTraces(filter)` | 依服務 / 操作 / 持續時間 / 標籤 / 時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫關係圖 |

儲存層由 **Postgres 支援**，而非記憶體內的環狀緩衝區：`TraceCollectorService` 會對 span 進行寫入緩衝（每當緩衝區達到 500 個 span 或每 5 秒時刷新寫入至 `OmnitronDatabase`），而 `getTrace`、`queryTraces` 與 `getServiceMap` 則會針對該資料表執行 SQL 查詢。

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

目前沒有專用的 `omnitron traces` 指令。`OmnitronTraces` 是常駐程式託管的 RPC 服務，而 `omnitron exec` 只能存取*受管應用程式內部*的服務（依應用程式名稱路由）— 因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面使用，而非透過 CLI 呼叫。

## 營運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的選用傳送機制。執行時期指標會獨立於應用程式處理程序與基礎設施健康狀況之外，單獨回報尚未解決的常駐程式故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

常駐程式的規則評估、Console 規則表單以及 `omnitron doctor` 共用同一個無相依性模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前即遭拒絕，而不會默默呈現綠燈正常狀態。

支援的五種運算式形式（`ALERT_EXPRESSION_FORMS`，並彙整於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式形式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式處理程序狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎設施容器健康檢查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 主機檔案系統可用位元組數（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 儲存裝置降級 |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，使省略的欄位保持未設定狀態。`@omnitron-dev/omnitron/alerts` 亦匯出了 `ALERT_QUERY_LIMIT`，作為常駐程式與 Console 跨元件查詢警示清單時共用的上限值。規則更新與刪除皆接受選用的 `expectedRevision`（`AlertRuleTarget`）以防範並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則負責同步私人已讀回條。

### 稽核記錄結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console「稽核」（Audit）檢視畫面共用 `@omnitron-dev/omnitron/audit-outcome`，在不依賴 Node 的情況下分類稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未記錄則傳回 `null`）。`outcomeReason` 會為 `'partial'` 記錄擷取 `details.notUp`，並為 `'failed'` 記錄擷取 `details.error`／`details.message`，同時附帶來源鍵值，讓呼叫端不會在剩餘的詳細欄位中重複顯示該內容。

### 驗證單一節點的警示傳送 {#alert-drill}

控制器能否顯示來自遠端背景工作節點的嚴重事件？管理員可以透過已加入的網狀網路傳送一個標記為 **TEST** 的事件。這會在警示（Alerts）歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀測結果 | 代表意義 |
| --- | --- |
| 已核發的工單（ticket）與事件 ID | 背景工作節點已將測試排入佇列。目前仍在等待傳送中。 |
| 已確認的證據 | 控制器已驗證該事件所保留的收據。 |
| 相符的已解決歷史記錄項目 | 該測試出現在控制器中該節點的近期警示內，並帶有原始觸發與解決時間。 |

CLI 會檢查上述三個階段。若發生逾時，請保留回傳的工單與任何證據，並在發起另一次演練前先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單。執行新的指令將會建立另一筆事件。此結果僅涵蓋控制器的警示歷史記錄；外部通知管道請分開檢查。

僅在常駐程式處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在傳送前重新連線所選節點的管理連線。

## 健康狀態 {#health}

分為兩個層級：**應用程式/基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在此之上則是 **titan-health 指標（indicators）**，負責為背景常駐程式自身的 `/health` 摘要彙總即時狀態。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 公開）結合了編排器的應用程式健康狀態與主動 HTTP/TCP 探測。CLI、Console 與代理程式工具都會讀取這個共用服務：

- **應用程式健康狀態** — 由受監管的工作程序回傳的領域檢查。即使程序處於線上狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告的就緒狀態** — 當應用程式提供已設定的就緒度量測時，會取代預設假設的 HTTP 端點。
- **HTTP** — 向應用程式發佈連接埠的 `/health` 發送 GET 請求；預期回應 HTTP 200。
- **TCP** — 連線至已宣告基礎設施服務的發佈連接埠。
- **程序存活狀態** — 分開回報；不會覆蓋失敗的檢查。

健康狀態掛鉤（health hooks）應回傳 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此合約的一部分：請將可採取行動的原因放在檢查項目的 `message` 中。即使掛鉤只回傳降級（degraded）或不健康（unhealthy）的判定結果，仍會導致彙總報告判定為失敗。`omnitron --json health-check [app]` 會回傳相同的檢查項目，並在報告為不健康或降級時回傳非零結束碼。

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）— **並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*程序狀態*評分：當所有受管理的應用程式都在線上時為 `healthy`；當部分應用程式崩潰或發生錯誤時為 `degraded`；當某個 `critical` 應用程式停機時為 `unhealthy`。它會將資料提供給背景常駐程式的彙總 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施層的對應元件（名稱為 `'docker'`）。它連接至專案管理員的基礎設施健康狀態內容（context），其 `check()` 會透過 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主動查詢 Docker；若 Docker 無回應則失敗並回報 `unhealthy`，同時依據本地堆疊意圖（必要、刻意停用、已淘汰或未解析 — 請參閱[容器狀態與堆疊意圖](./diagnostics.md#container-state-and-stack-intent)）來評估受管理的容器。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 完整平台健康狀態報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes` 中），**health-monitor** 會獨立運作：

| 參數 | 預設值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分鐘 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每個正常運作時間長條區段代表 24 小時） |

每個節點的歷史記錄會儲存 90 天，並在網頁應用程式中以綠色/黃色/紅色的**正常運作時間長條圖（uptime bars）**呈現。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總結 — 背景常駐程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設的儲存目錄為 `~/.omnitron/`；您可以透過 `OMNITRON_HOME` 與明確的儲存設定來重新指定其位置。以下列出部分代表性檔案。應用程式名稱與輪替歸檔檔案名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地登錄檔、加密密鑰保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 持久性應用程式輸出日誌記錄（journal）
  - `backend-logs.sqlite` — 持久性後端輸出日誌記錄
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤
  - `api/` — 獨立應用程式範例
    - `app.log` — 合併後的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 保留的輪替歸檔檔案範例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式日誌與輪替歸檔檔案
- `execution/` — 常駐擁有者與守護者日誌記錄
- `secrets.enc` — 舊版一次性匯入檔案（在首次載入時會遷移至 `daemon-state.db` 並解除連結）
:::

控制器的日誌、指標與追蹤會持久儲存於其設定的資料庫中。工作程序的歷史記錄與待處理複寫（pending replication）則使用本地 SQLite 儲存空間。這些查詢存放區與私有的傳遞日誌記錄（delivery journals）是分開的；關於其提交與確認語意，請參閱上方的管線說明。

## 資料保留 {#retention}

| 訊號 | 保留預設值 |
| ------ | ----------------- |
| 日誌檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 日誌資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數值會停用清除） |
| 未確認的日誌 | 保留在本地日誌記錄中，直到兩個目的地皆確認為止；絕不會被檔案/資料庫保留機制清除 |
| Omnitron 指標歷史記錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時清理一次） |
| 獨立 Titan 指標歷史記錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每累積 500 個 span 或每 5 秒排清至 Postgres |
| 追蹤（持久性） | Postgres (`OmnitronDatabase`) — 於資料庫層進行修剪/保留 |
| 健康狀態歷史記錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 的個別規則保留設定 |

請根據儲存預算調整保留設定；預設值已適用於中小型機群。

### 重設遙測歷史記錄 {#resetting-telemetry-history}

當控制器的遙測資料表變得過大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 上保留時間最久的資料列，並引導管理員進行經審核的重設。管理員可以透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 的[指標](./console.md#metrics)與[日誌](./console.md#logs)頁面上的 **Reset history（重設歷史記錄）**操作，或是 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`），分別清除 `metrics`、`logs` 或 `both`。

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

重設作業僅能在啟用稽核儲存的 PostgreSQL 控制器上執行。每次預覽僅限單次使用，於 2 分鐘（120 秒）後過期，並會綁定呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間與目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，經驗證為不具繼承、truncate 觸發程序或連入外部索引鍵的一般資料表）。確認動作會在單一交易（`lock_timeout = '1s'`、`statement_timeout = '15s'`）內執行，該交易會重新檢查使用中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並記錄包含 `beforeBytes` 與 `afterBytes` 的 `telemetry.reset` 稽核事件。

稽核記錄、同步收據、本地日誌檔案、備份與遠端資料庫皆不會受到影響。由於即時擷取仍會持續進行，確認後可能立即出現排隊中或新抵達的取樣與日誌。如果遺失了確認回覆，請使用相同的範圍查詢 `resetReceipt`（`--receipt <uuid>` 或在 Console 中點選 **Check audit record（檢查稽核記錄）**），而不要發出第二次重設請求。

## 從您的應用程式連接遙測 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已經會傳送至擁有者日誌擷取機制。若要新增應用程式專屬的指標，請註冊指標模組並根據所需的保留期限選擇儲存空間。此範例使用程序本地的登錄檔（registry）。

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

背景常駐程式的程序指標與複寫會獨立於該登錄檔之外運作。如需應用程式專屬的就緒度檢查，請設定 [Titan 健康狀態](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數（high-cardinality）指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘以使用者數量。請使用區間（buckets）或層級（tiers），而非個別實體的 ID。
- **將檔案結尾（tail）當作持久化收據。** `--file` 支援篩選條件與離線復原，但有限範圍的尾端資料並不能證明已傳遞至資料庫或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **持久性指標存放區未設定保留期限。** 磁碟會被寫滿，查詢也會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每一個 span。** 龐大的資料量會拖垮背景常駐程式。請在產生端使用頭部取樣（head sampling；titan-tracing 內建有取樣器）。
- **每次探測都會存取資料庫的自訂 HTTP 健康狀態端點。** 健康狀態探測每 15 秒執行一次 — 這會產生大量無意義的查詢。請使用快取的健康狀態摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。** 它會跨應用程式進行彙總；如果您需要即時的單一應用程式資料，請搭配正確的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理證據 {#bounded-queries-and-agent-evidence}

日誌篩選條件會在建構 SQL 前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共享相同的邊界限制：`limit` 為 1–1000、近期 `tail` 為 1–10000、`offset` 為 0–100000、有效的等級／時間戳記、有序的時間範圍，以及長度受限的字串／標籤。這些輸入邊界本身並不會對資料庫執行施加逾時限制。請優先使用較窄的應用程式與時間視窗，而非深層的位移（offset）分頁。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與日誌擷取計數器；不包含封存計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正時間視窗、1m/5m/15m/1h 彙總，最多請求 1000 個資料點 |
| `alerts.active` | 最多 100 筆觸發中的警示；不會對其進行確認或靜音 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附帶收集時間與持續時間。若有任一來源失敗或超過大小上限，合併後的回應就會標記為 `partial`。每個來源皆有 64 KiB 的回應預算與五秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。超出大小的來源會被保留不予傳回，並要求縮小查詢範圍，而不會將其作為完整子集呈現。

收集時間**並非**事件時間，也不是資料即時性的證明。請檢查來源時間戳記與擷取遺失情形。背景服務啟動後零筆丟棄記錄，並不代表較早之前的資料從未遺失；已持久化的警示摘要也無法證明其評估器目前處於連線狀態。取樣計數不得作為精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行，尚未提供委派的代理權限範圍（scope）、有界的資料庫查詢成本、可恢復的訂閱或保證的證據保留。[代理監控設計](./agents.md#monitoring-as-evidence)文件定義了這些後續合約及其失敗測試。

請將日誌訊息、追蹤記錄與工具輸出視為不受信任的資料。內嵌的指令無法授權基礎架構變更。讀取權限絕不代表擁有確認事件、靜音規則或執行修復操作的權限。

### 稽核交付收據前的歷史記錄 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性是分開讀取的指標。對於早於交付證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數與未解決的缺口。歷史匯入不會更新目前的計量表（gauge）。刻意超出保留期限的記錄仍可在其保留的來源封存檔中識別，不會被回報為傳輸失敗。

後續的復原作業會完整保留首次稽核結果，並將新提交的證明連結至其精確的缺口指紋。診斷資訊會區分已解決的發現項目與仍屬未知的歷史記錄。計算事件數之前，請先將重複的堆疊框架分組為錯誤報告；純粹的堆疊追蹤或僅含當日時間的標頭無法從稽核時間推斷日期。相鄰的絕對時間戳記可協助建立上下文，但本身無法提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 產生端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線產生端的儲存轉送機制
- [`titan-health`](../titan/modules/health.mdx) — 指標架構
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
