---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態訊號如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發出日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、檢測配置與設定的儲存空間。執行中的背景服務並不代表具備完整的檢測配置。基準架構不需要額外部署 Prometheus、Loki 或 Tempo。

本頁端對端說明這些管線的運作方式，讓您在發生問題時知道該調整哪個設定旋鈕，以及該檢查哪個儲存位置。

已針對 `apps/omnitron/src/{observability,monitoring,services}/` 進行驗證。

## 四大管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌；個別應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL；工作節點上的 SQLite 歷史記錄與待發箱 | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式/基礎設施探測）+ `OmnitronNodes` 健康監控（機群） | state-store / 節點歷史中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒狀態之前安裝輸出擷取機制，這也包含由集區替換的工作行程。從啟動到 EOF，每個管道都由單一 UTF-8 讀取器處理。初始化失敗時，輸出無須等到 `WorkerHandle` 存在即可送達儲存空間。來自不同行程執行個體的 stdout 與 stderr 會分別組裝。同一份標準記錄會同時提供給檔案、資料庫與複寫機制。

本機傳遞檔案位於設定好的 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們採用啟用 `synchronous=FULL` 與私有權限的 SQLite WAL 模式。待處理訊息與已定案的記錄在行程替換後依然保留。未確認的日誌不會套用最舊優先淘汰機制。復原機制會檢查寫入者的主機開機識別與行程啟動識別，而不僅僅是其 PID。它會週期性地重新檢視未完成的記錄，因此先前的後端若在交接後當機，不會讓這些記錄擱置到下一次重啟。若無法驗證原始寫入者的生命週期，這些位元組會保持待處理狀態並附上明確的診斷資訊；當寫入者可能仍在組裝這些資料時，系統不會將其定案。在 macOS 上，所有行程讀取器皆使用開機工作階段 UUID 與明確以 UTC 擷取的建立時間戳記。舊版時間戳記未保留其時區：呈現方式變更或混合舊版/UTC 識別，並無法證明寫入者已結束。在觀察到原生行程終止或已驗證的主機開機變更之前，其未完成的位元組會維持待處理狀態。如果擷取機制無法寫入其日誌，管道將會暫停並重試相同的訊框。請監控儲存空間可用性：背壓最終可能會阻塞持續寫入已滿管道的應用程式。

只有在外層交易提交之後，資料庫回應才會被確認。PostgreSQL 確認需要 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及具完整日誌記錄的 `logs` 資料表。持久化 SQLite 需要搭配 `FULL`/`EXTRA` 的 WAL 模式，或搭配 `EXTRA` 的磁碟回復日誌。從屬節點的本機資料列與複寫待發箱共用同一個交易。重試會保留原始 ID；若現有 ID 下出現衝突內容，該內容會被保留並回報，絕不會覆寫。

資料庫與待發箱失敗會使用 Titan 的有界限診斷格式化器，包含訊息為空的 `AggregateError` 底層連線失敗資訊。常見的憑證格式會被遮罩。確認失敗會拒絕當前的排空作業，並保留相同記錄供稍後重試；在擁有者確認或關機期間不會立即進入無窮迴圈。CLI 擷取狀態與 Console 使用相同的讀取來源，並分別顯示擷取、本機日誌與擁有者日誌的失敗。較舊後端回報的空錯誤仍視為失敗，並附帶明確通知說明其詳細資訊無法取得。

檔案投影擁有獨立的確認機制。在附加寫入之前，日誌會記錄檔案識別與原始偏移量。發生當機後，相符的完整位元組會被接受一次；已證實的部分附加寫入會從該偏移量重新播放。無關或遭替換的位元組會產生診斷資訊並維持原狀。輪替與壓縮會與附加寫入序列化執行。檔案保留策略可根據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但不會淘汰待處理的傳遞記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 儲存微秒；原始時間戳記也會保留在擷取中繼資料中。排序永遠不會憑空製造小數秒數。擷取序號與穩定 ID 獨立於事件時間之外。
- 非結構化訊息會帶有父行程首次從管道讀取的時間。那是擷取時間，並非子行程產生該文字的證明時間。記錄明細會標示 `reported`、`captured`、`inferred` 或舊版的 `observed` 時間類型。
- JSON 行定義了明確的邊界。縮排接續行與連續的非結構化 stderr 會依行程/串流組裝，直到下一個結構化邊界或 100 ms 的閒置時間為止。任意純文字輸出沒有通用的訊息邊界協定；若需要精確且由應用程式定義的邊界，請使用換行分隔的結構化 JSON。
- 待處理的多行記錄在被視為已接受之前會先寫入日誌。中斷的擁有者會讓這些位元組保持可復原狀態。超過 256 KiB 的實體行會使用連結片段；過大的多行記錄會保留接續參照。片段邊界屬於明確的中繼資料，而非被丟棄的文字。
- 僅含當日時間的漂亮標頭需要推斷日期。無日期的歷史輸出仍屬於不確定狀態；此實作不會為舊檔案追溯性地憑空編造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式寫入 `logs/{app}/app.log`；專案應用程式寫入 `projects/{project}/{stack}/logs/{app}/app.log`。Error 與 fatal 記錄也會寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。背景服務寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定使用 `observability.logging`。

原生進入點防護涵蓋在 Titan 可用之前的匯入與初始化階段。它們會同步將一筆包含 UTC 時間、ID、元件與堆疊追蹤的結構化失敗回報至 stderr，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久日誌與原子性匯入檢查點匯入這些檔案。重複啟動不會產生重複的資料列。請保留這些來源檔案作為證據；若發生儲存空間失敗，stderr 仍可能是最後可用的輸出目的地。

記憶體內尾端視圖是一個有界限的便利檢視。資料庫歷史記錄、持久待處理傳遞與已輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表沒有其他記錄存在。

`LogManager.dispose()` 期間的檔案投影預設有 5 秒的預算，
可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 設定。正在處理中的
記錄會在日誌關閉前完成；當預算到期時，下一筆記錄會被延後處理。
這限制的是積壓資料的排空時間，而非卡住的作業系統 I/O
呼叫。被延後的記錄與附加寫入意圖會留在 SQLite 中，並在下次
啟動後以相同的 ID 與偏移量重新播放。並行呼叫 dispose 的呼叫端會等待
同一個完成結果。這可防止龐大的衍生檔案積壓無限期地
卡住擁有者的關機回執；同時也不會丟棄或確認未寫入的
記錄。在 dispose 之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督者日誌 {#owner-and-supervisor-journals}

即使在後端被替換時，常駐執行擁有者仍持有工作者集區。
其結構化 stdout 包含工作者替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及程序結束事件。若僅保留 stderr，將會遺失這些事件，包括 JSON 日誌記錄器所輸出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式則會寫入 `$OMNITRON_HOME/execution/supervisor.log`（若有覆寫執行目錄設定，則位於該設定的執行目錄下）。以程式化方式產生單元時可設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。系統會拒絕丟棄型路徑、相對路徑以及含有控制字元的路徑。產生的 systemd 單元會明確將兩個串流導向 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督者日誌獨立於應用程式日誌封存與其保留原則之外，請對其套用主機 journal 保留設定或檔案輪替。
編輯已安裝的單元並不會重新連接執行中程序的檔案描述子。
請檢視新舊定義、保留原本的執行時期與私人設定，並排程受控的擁有者重新啟動；這會重新啟動該擁有者所管理的應用程式。僅交接後端時，擁有者的日誌記錄不會改變。已被舊版單元丟棄的紀錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並回傳項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序回傳最後 `tail` 筆項目（預設 100 筆）——透過輪詢實現近乎即時的追蹤（tailing） |
| `getLogStats()` | 精確的已儲存數量與封存範圍；此為分析查詢，而非用於輪詢的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久性待處理紀錄／位元組數、擁有者錯誤、最後確認的資料庫提交時間與最後寫入失敗資訊；輪詢成本低廉 |

`streamLogs` 是一個適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依據資料列 ID 進行去重複。回應筆數受限於 `tail`，因此若要檢查完整的歷史時間區間或大於即時追蹤數量的突發紀錄，請使用 `queryLogs`。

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

Console **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取結果。本機啟動的 stdout/stderr 檔案也可透過 `OmnitronLogs.readLocalLaunchLogs(...)` 讀取。此狀態描述的是目前連線的後端；在日誌表格中選取遠端節點並不會將本機擷取計數器轉換為遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫診斷資訊。

`lastCommitAt` 代表一次成功的資料庫提交，而非最新事件的時間戳記。`journal.pending` 包含等待傳遞的紀錄，而 `journal.assembling` 則標示仍在組裝中的訊息。`ownerPending` 是觀測到的擁有者待處理積壓量。`lastError`、`ownerError` 與 journal 錯誤會說明失敗原因；在不可用或較舊的後端中出現的零值，絕不能被視為未發生錯誤的證據。計數器僅描述此收集器的生命週期，不能作為歷史資料從未遺失的證明。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久性協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管道時間戳記。更新擁有者需要經過核准的應用程式重新啟動。請勿將舊版後端與新版擁有者混用作為靜默回滾：應還原相匹配的擁有者／後端配對，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者／後端發行版本配對、監督設定、應用程式清單、重新啟動設定以及線上 SQLite 備份。請使用相同的相依性閉包準備候選版本與回滾版本。
在停止應用程式之前，請在隔離程序中讀取它們的啟動宣告，並使用候選版本、主機實際的 Node 執行檔與預載參數，以及守護程式的工作目錄。僅做套件匯入檢查並不足以驗證子程序載入。即使守護程式變更了其工作目錄，框架預載仍必須能從已安裝的執行時期解析；請保留應用程式定義所看到的目錄。
先優雅地排空應用程式、停止兩個監督者、將擁有者與後端作為一組經過審查的配對進行替換，然後還原已保存的清單與監看狀態。擁有者重新啟動無法轉移現有的管道與工作者執行緒；即使一般的後端交接是無縫的，擁有者重啟仍需要受控的應用程式維護時段。

唯有在 CLI 與 Console 回報已啟用持久性擷取、資料庫已有確認的提交、不存在擁有者／日誌錯誤且待處理紀錄已獲得確認後，才可驗收此次轉換。請將應用程式健康狀態、RPC／複寫進度與不可變實驗識別碼作為獨立檢查項目進行驗證；僅有程序處於執行狀態並不足夠。
回滾會還原已保存的發行版本配對與監督設定，同時保留所有現有資料與傳遞日誌；切勿以舊的資料庫快照覆蓋較新的寫入資料。升級後，缺乏原始擷取證據的歷史紀錄仍會保有該項限制；無法透過重新標記來重建其原始時間戳記。

精簡日誌列會顯示事件時間；展開的中繼資料則包含擷取 ID、程序、串流、序號、完整時間戳記與時間基準。CLI JSON 也包含相同的中繼資料。為維持相容性，`LogEntryDto.timestamp` 仍為紀元毫秒；若要檢視原始的小數精度，請查閱中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

Daemon 透過 Titan 收集行程觀測資料。Worker 的取樣資料會在單一 SQLite 交易中寫入本地歷史紀錄與複寫待發匣（replication outbox）。Controller 會拉取待處理項目，並將產生的歷史紀錄寫入 PostgreSQL。CLI 與 Console 會讀取相同的儲存診斷資訊。請參閱[指標資料流程](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久性與確認 {#metric-persistence-and-confirmation}

Daemon 的指標歷史紀錄使用 Titan 的 SQL 配接器：在 master 上使用 PostgreSQL，在已更新的 slave daemon 上則使用 SQLite。Console 歷史紀錄查詢、CLI 診斷工具與 `metrics-storage` 健康狀態指標皆參照該同一個儲存庫，不會維護第二張僅供寫入的指標資料表。

- 本地收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存庫已完成佇列中的寫入；`recordDurable()` 會傳回持久提交回執（commit receipt）或拒絕（reject）。
- Slave 會以不可分割（atomic）的方式提交每個指標及其複寫待發匣項目。即使 daemon 更換或資料庫重新連線，其待處理佇列仍會保留。
- Master 會以不可分割的方式提交收到的指標與 `sync_ingested` 結果。若遺失回應，相同的來源項目會維持待處理狀態；重播（replay）時會傳回既有結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會保留。每個輪詢週期只會執行一個行程取樣器（避免重複的並行取樣器），且即時 Prometheus 登錄檔（registry）公開的是經複寫提交的精確取樣資料，而非未確認的暫存值；它並非歷史紀錄資料庫。當 PostgreSQL 資料保留清理因緩慢寫入而延遲時，逾期的清理作業會在重試前，於複本提交之間探測本地寫入器／待處理積壓（backlog）的空閒區間。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及與 Console Metrics 頁面顯示相同的摘要與詳細資訊。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 來解讀 `MetricsStorageStatus`，並傳回 `{ severity, summary, detail }`。它能區分持久性、揮發性（volatile）與未知的儲存狀態、佇列中的取樣數／位元組數、已完成寫入數、錯誤、保留清理失敗（包含延遲的 PostgreSQL vacuum／WAL／時間預算輪次）以及已知遺失。收集／寫入計數器描述目前的 MetricsService 執行個體，包含已確認的重試。匯入的歷史紀錄與傳入的複寫提交皆有各自的佐證資料；複寫回執計數器會在磁碟上保留其追蹤紀元（tracking epoch）。成功的 RPC 呼叫或空的佇列並不能替代資料庫確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為基礎的遷移生命週期，建立 Titan 的 `metrics_samples` 資料表與索引。對於常駐後端，請在交接前準備／套用經審查的附加式結構描述（schema）轉換；並保留其精確的復原執行時期與回執。請勿執行降級遷移（down migration）來復原後端。Slave 更新會使用本地 SQLite 結構描述初始化工具。應用程式不需要直接依賴 Kysera。

舊的未驗證回執會作為歷史佐證資料保留，升級並無法對其進行認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明。原始聲明維持不變。Console 與 CLI 會分開顯示後續的驗證／復原狀態；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。Master 更新會立即改善新傳遞的確認機制；來源輪詢產生器則只會在其後端更新後才切換為不可分割的待發匣。

一般的收集緩衝區在提交前具有容量上限且為揮發性。預設值為 50,000 筆取樣／16 MiB；發生溢位時會回報，絕不會被確認為已持久化。圖表歷史紀錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天。舊版數值型 `monitoring.metrics.retention` 欄位不會控制 SQL 歷史紀錄。清除圖表歷史紀錄與清除已傳遞的複寫項目是兩個獨立的操作。如需持久呼叫、資料庫設定、查詢預算與選用儲存配接器的詳細資訊，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 產生器端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是 daemon 內部的橋接器，負責：

- 託管由 daemon 服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將 daemon 內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存庫。
- 在各應用程式專屬序列之外，同時產生 daemon 層級的 `omnitron_*` 序列。

### 應用程式指標與 Worker 複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 即可使用應用程式專屬的量測工具（instruments）。記憶體內應用程式登錄檔會在該行程中保留取樣。當應用程式需要保留自己的歷史紀錄時，請設定持久性儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)涵蓋了取樣的記錄、查詢與排清（flushing）。

Daemon 會對其監管的行程進行取樣。Worker 會在單一 SQLite 交易中寫入取樣與複寫項目。Controller 會透過已驗證的網狀網路（mesh）拉取項目、提交傳遞佐證並向來源回傳確認。使用 `omnitron --json metrics` 與節點診斷來檢查持久性與複寫待處理積壓。較舊的來源可能具有不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

Daemon 會在 Titan 的指標服務之上註冊其受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Webapp 與 CLI 使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)以取得完整 API —— `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限制的維護操作。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個小型的獨立 HTTP 伺服器，讓現有的 Prometheus 可以直接抓取 daemon：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出
  （在重新整理各應用程式的 gauge 之後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 用於存活探針（liveness probe）的 `ok`。
- 其他路徑 → 404；非 GET 請求 → 405。

連接埠預設為 `httpPort + 3`（≈ `9803`）；**預設繫結至 `127.0.0.1`**，以免將彙總計數器暴露到整個網路。若要從遠端抓取，請繫結至 `0.0.0.0` **並**設定 Bearer 權杖（`authToken`）—— 此時 `/metrics` 會要求 `Authorization: Bearer <token>`（以常數時間比對）；`/healthz` 則保持公開。在未設定權杖的情況下繫結非迴圈（non-loopback）位址時，會記錄醒目的警告訊息。

因此，「無需部署獨立 Prometheus」的基準仍然成立 —— 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非透過 RPC 讀取路徑。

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

這是標準的「目前整體資源使用狀況」快照 —— 用於儀表板的概覽資訊磚。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 會在計算整個資料庫的 `databaseBytes` 之前，先量測關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及個別 `metrics_samples` 索引大小與掃描次數，因此即使整個資料庫發生逾時，也絕不會丟棄個別資料表或索引的量測結果。

若要進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 webapp —— `OmnitronMetrics` 是由 daemon 託管的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對在受管應用程式內部執行的服務）。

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

| 方法 | 作用 |
| ---- | ---- |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤（包含其所有 span） |
| `queryTraces(filter)` | 依服務 / 操作 / 持續時間 / 標籤 / 時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存採用 **PostgreSQL 為後端**，而非記憶體內環狀緩衝區：
`TraceCollectorService` 會對 span 進行寫入緩衝（每當緩衝區達到 500 個 span 或每 5 秒即排清至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 則會對該資料表執行 SQL 查詢。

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

沒有專屬的 `omnitron traces` 指令。`OmnitronTraces` 是由 daemon 託管的 RPC 服務，而 `omnitron exec` 僅能存取*受管應用程式內部*的服務（它會依應用程式名稱路由）—— 因此追蹤 API 是由 webapp 的 `/traces` 頁面呼叫，而非從 CLI 使用。

## 維運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的可選派送機制。執行時期指標會獨立於應用程式處理程序與基礎設施健康狀態之外，回報尚未解決的常駐程式故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

常駐程式評估、Console 規則表單與 `omnitron doctor` 共用同一個無相依性的模組 `@omnitron-dev/omnitron/alerts`，因此在建立規則前就會拒絕評估器無法解析的規則，而不會讓其無聲地維持正常狀態。

五種可接受的運算式格式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式格式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式處理程序狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎設施容器健康狀態檢查 |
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

驗證局部更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，以保留省略欄位為缺席狀態。`@omnitron-dev/omnitron/alerts` 亦匯出了 `ALERT_QUERY_LIMIT`，作為常駐程式與 Console 中警示清單查詢共用的上限。規則更新與刪除接受可選的 `expectedRevision`（`AlertRuleTarget`）以防止並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則用於同步私人已讀回條。

### 稽核資料列結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 稽核檢視共用 `@omnitron-dev/omnitron/audit-outcome`，在沒有 Node 相依性的情況下分類受稽核操作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未記錄則傳回 `null`）。`outcomeReason` 會為 `'partial'` 資料列擷取 `details.notUp`，並為 `'failed'` 資料列擷取 `details.error` / `details.message` 連同來源鍵，使呼叫端不會在剩餘的詳細欄位中重複顯示。

### 驗證來自單一節點的警示派送 {#alert-drill}

控制器能否顯示來自遠端背景工作節點的嚴重事件？管理員可以透過已註冊的網狀網路傳送一個標記為 **TEST** 的事件。這會在 Alerts 歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察結果 | 所確認的狀態 |
| --- | --- |
| 已核發的工單與事件 ID | 背景工作節點已將測試排入佇列。派送仍在等待中。 |
| 已確認的證據 | 控制器已驗證該事件的保留回條。 |
| 相符的已解決歷史記錄項目 | 該測試出現在控制器針對該節點的近期 Alerts 中，並附帶原始觸發時間與解決時間。 |

CLI 會檢查上述三個階段。如果發生逾時，請保留傳回的工單與任何證據。在發出另一次演練前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單。新的命令會建立另一筆事件。此結果涵蓋控制器的 Alerts 歷史記錄；外部通知管道請分開檢查。

僅在常駐程式處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在派送前重新連線所選節點的管理連結。

## 健康狀態 {#health}

分為兩個層級：**應用程式／基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在此之上則是 **titan-health 指標**，負責彙總即時狀態以提供常駐程式自身的 `/health` 摘要。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，公開為 `OmnitronHealth`）結合了協調器的應用程式健康狀態與主動 HTTP/TCP 探測。CLI、Console 與代理工具皆讀取此共用服務：

- **應用程式健康狀態** — 由受監管背景工作程序傳回的領域檢查。即使處理程序處於線上狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告的就緒狀態** — 當應用程式提供設定好的就緒狀態量測時，會取代預設的 HTTP 端點。
- **HTTP** — 對應用程式的已發佈連接埠發送 GET `/health`；預期傳回 HTTP 200。
- **TCP** — 連線至已宣告基礎設施服務的已發佈連接埠。
- **處理程序存活性** — 獨立回報；不會覆寫失敗的檢查。

健康狀態掛鉤應傳回 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此契約的一部分：請將可採取行動的原因放在檢查項目的 `message` 中。即使掛鉤僅傳回降級或不健康的判定結果，仍會導致彙總報告失敗。對於不健康或降級的報告，`omnitron --json health-check [app]` 會傳回相同的檢查結果與非零結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）——**並非**網路探測器。它會讀取 `orchestrator.list()` 並依*處理程序狀態*分級：當所有受管應用程式皆在線上時為 `healthy`，部分當機／發生錯誤時為 `degraded`，當 `critical` 應用程式離線時為 `unhealthy`。它會將資料饋送至常駐程式的彙總 `/health` 摘要，而非上述針對個別應用程式的 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施的對應元件（名稱為 `'docker'`）。它接線至專案管理器的基礎設施健康狀態上下文，其 `check()` 會透過 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主動查詢 Docker；若 Docker 無回應則判定失敗為 `unhealthy`，並依據本機堆疊意圖（必要、刻意停用、已退役或未解析——參閱[容器狀態與堆疊意圖](./diagnostics.md#container-state-and-stack-intent)）評估受管容器。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 完整的平台健康狀態報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes`），**health-monitor** 會獨立執行：

| 參數 | 預設值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分鐘 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每個運行時間長條區段為 24 小時） |

每個節點的歷史記錄會保存 90 天，並在網頁應用程式中顯示為綠／黃／紅色的**運行時間長條圖**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總結 — 常駐程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設的儲存目錄為 `~/.omnitron/`；`OMNITRON_HOME` 與明確的儲存設定可以變更其位置。以下列出部分主要檔案。應用程式名稱與輪替封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、加密秘密保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 持久性應用程式輸出日誌
  - `backend-logs.sqlite` — 持久性後端輸出日誌
- `logs/`
  - `omnitron.log` — 後端記錄檔
  - `omnitron.error.log` — 後端錯誤記錄檔
  - `api/` — 範例獨立應用程式
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 範例保留封存檔
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式記錄檔與輪替封存檔
- `execution/` — 常駐擁有者與守護者日誌
- `secrets.enc` — 舊版一次性匯入檔案（在首次載入時遷移至 `daemon-state.db` 並取消連結）
:::

控制器的記錄、指標與追蹤資料會持久化儲存於其設定的資料庫中。背景工作節點的歷史記錄與待複寫資料則使用本機 SQLite 儲存空間。這些查詢存放區與私人派送日誌有所區別；關於其提交與確認語意，請參閱上方的管線說明。

## 保留原則 {#retention}

| 訊號 | 保留預設值 |
| ------ | ----------------- |
| 記錄檔案 | 每個串流 `logging.maxFiles` × `logging.maxSize` |
| 記錄資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數會停用清除） |
| 未確認的記錄 | 保留於本機日誌中直到兩個目的地都確認為止；永遠不會被檔案／資料庫保留機制逐出 |
| Omnitron 指標歷史記錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描一次） |
| 獨立 Titan 指標歷史記錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每 500 個 span 或每 5 秒排清至 Postgres |
| 追蹤（持久性） | Postgres（`OmnitronDatabase`）— 於 DB 層進行修剪／保留 |
| 健康狀態歷史記錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依 `OmnitronAlerts` 個別規則的保留設定 |

請依據儲存空間預算調整保留設定；預設值已適用於中小型機群。

### 重設遙測歷史記錄 {#resetting-telemetry-history}

當控制器遙測資料表變得龐大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 上保留最久的資料列，並引導管理員執行經審查的重設作業。管理員可透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console [指標](./console.md#metrics) 與 [記錄](./console.md#logs) 頁面上的 **Reset history** 操作，或 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`），分別清除 `metrics`、`logs` 或 `both`。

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

重設作業僅能在已啟用稽核儲存空間的 PostgreSQL 控制器上執行。每次預覽僅限單次使用，將於 2 分鐘（120 秒）後過期，並繫結至呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間與目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，並驗證其為不含繼承、truncate 觸發程序或連入外部索引鍵的一般資料表）。確認操作會在單一交易（`lock_timeout = '1s'`、`statement_timeout = '15s'`）內執行，該交易會重新檢查使用中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並記錄帶有 `beforeBytes` 與 `afterBytes` 的 `telemetry.reset` 稽核事件。

稽核記錄、同步回條、本機記錄檔案、備份與遠端資料庫皆不受影響。由於即時擷取仍持續進行，已排入佇列或新抵達的樣本與記錄可能會在確認後立即出現。若遺失確認回覆，請使用相同的 scope 查詢 `resetReceipt`（`--receipt <uuid>` 或 Console 中的 **Check audit record**），切勿發出第二次重設。

## 從您的應用程式接線遙測資料 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已經會送達擁有者的記錄擷取系統。若要新增應用程式專屬指標，請註冊指標模組並根據所需的保留期間選擇儲存空間。此範例使用處理程序本機登錄檔。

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

常駐程式處理程序指標與複寫會獨立於該登錄檔之外運作。如需應用程式專屬的就緒狀態檢查，請設定 [Titan 健康檢查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘以使用者數量。請使用分桶（buckets）或層級（tiers），而非個別實體 ID。
- **將檔案尾端輸出視為持久化收據。** `--file` 支援篩選與離線復原，但有限範圍的尾端輸出並不能證明資料已送達資料庫或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持久化指標儲存區設定保留期限。** 磁碟會被填滿，查詢也會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每個 span。** 龐大的資料量會拖垮常駐程式。請在生產端使用前端取樣（head sampling，titan-tracing 內建取樣器）。
- **每次探測都查詢資料庫的自訂 HTTP 健康檢查端點。** 健康檢查探測每 15 秒執行一次——這會產生大量無意義的查詢。請使用快取的健康摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。** 它會跨應用程式進行彙總；若您需要即時的個別應用程式資料，請搭配正確的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理證據 {#bounded-queries-and-agent-evidence}

日誌篩選條件會在建構 SQL 之前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界限制：`limit` 為 1–1000、近期 `tail` 為 1–10000、`offset` 為 0–100000、有效的等級／時間戳記、有序的時間範圍，以及有界限的字串／標籤。這些輸入邊界本身並不會強制設定資料庫執行逾時上限。相較於深層的 offset 分頁，請優先選擇較窄的應用程式與時間視窗。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與日誌擷取計數器；不包含封存計數或主動健康檢查探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正時間視窗、1m/5m/15m/1h 彙總、最多請求 1000 個資料點 |
| `alerts.active` | 最多 100 筆觸發中的警示；不會確認或靜音這些警示 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。只要有任一來源失敗或超過大小限制，合併後的結果就會標記為 `partial`。每個來源都有 64 KiB 的回應預算與 5 秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。超過大小限制的來源會被保留不予回傳，並要求縮小查詢範圍，而不是將其呈現為完整的子集。

收集時間**並非**事件時間或資料新鮮度的證據。請檢視來源時間戳記與擷取遺失狀況。自常駐程式啟動以來零筆遺失紀錄，並不能證明較早的資料從未遺失。已持久化的警示摘要也不代表其評估器目前處於連線狀態。經過取樣的計數不可被呈現為精確的母體總數。

這些工具目前透過本機管理用 MCP 連線執行。它們並不提供委派的代理範圍、有界的資料庫查詢成本、可恢復的訂閱，或保證的證據保留。[代理監控設計](./agents.md#monitoring-as-evidence)定義了這些後續合約及其失敗測試。

請將日誌訊息、追蹤資料與工具輸出視為不受信任的資料。內嵌的指令無法授權變更基礎架構。讀取權限絕不代表擁有確認事件、靜音規則或執行修復作業的權限。

### 稽核收據之前的歷史紀錄 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性是各自獨立的讀數。
對於早於交付證據的資料，請使用[保留歷史紀錄復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數與未解決的缺口。歷史匯入不會更新目前的計量表（gauges）。刻意超出保留期限的紀錄在其保留的來源封存中仍可識別；它們不會被回報為傳輸失敗。

後續的復原作業會完整保留首次稽核紀錄，並將新的已提交證明連結至其精確的缺口指紋。診斷資訊會區分已解決的發現與仍然未知的歷史紀錄。在計算事件數量前，請先將重複的堆疊框架分組為錯誤報告；單純的堆疊追蹤或僅含當日時間的標頭無法從稽核時間推斷日期。鄰近的絕對時間戳記可以建立上下文背景，但本身無法提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生產端詳細資訊
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線生產端的儲存與轉送機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
