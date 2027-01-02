---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發出日誌、指標、追蹤及健康狀態訊號。可用的訊號取決於應用程式模組、檢測與已設定的儲存空間。正在執行的常駐程式並不代表已完成完整的檢測。基準組態不需要另外部署 Prometheus、Loki 或 Tempo。

本頁面將端到端說明這些管線，讓您在發生問題時知道該調整哪個設定旋鈕，以及應檢查哪個儲存空間。

已依據 `apps/omnitron/src/{observability,monitoring,services}/` 驗證。

## 四大管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 公開介面 |
| ---- | ------ | -------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私人 SQLite 傳遞日誌；個別應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL；worker 上的 SQLite 歷史記錄與寄件匣 | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式/基礎設施探測）+ `OmnitronNodes` 健康監視器（機群） | state-store / 節點歷史記錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒之前安裝輸出擷取，包含由集區替換的 worker。每個管線從程序產生到 EOF 均由單一 UTF-8 讀取器處理。初始化失敗時，不需先有 `WorkerHandle` 存在即可將輸出寫入儲存空間。來自不同程序執行個體的 stdout 與 stderr 會分開組裝。同一份標準記錄會同時送往檔案、資料庫與複寫。

本機傳遞檔案位於所設定 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們使用搭配 `synchronous=FULL` 及私人權限的 SQLite WAL。待處理訊息與已定案的記錄在程序替換後仍會保留。未確認的日誌不會套用最舊優先的逐出機制。復原作業會檢查寫入端的主機開機與程序啟動身分，而不僅是其 PID。它會定期重新檢查未完成的記錄，因此先前的後端若在交接後終止，這些記錄不會被擱置到下次重啟。若無法驗證原始寫入端的生命週期，這些位元組會維持待處理狀態並附上明確的診斷資訊；當寫入端可能仍在組裝時，它們不會被定案。在 macOS 上，所有程序讀取器都會使用開機工作階段 UUID 與明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留其時區：呈現方式變更或混用舊版/UTC 身分，並不足以證明寫入端已結束。其未完成的位元組會保持待處理狀態，直到觀察到原生程序死亡或經確認的主機開機變更為止。若擷取端無法寫入其日誌檔，管線將會暫停並重試相同的訊框。請監控儲存空間的可用性：背壓最終可能會阻塞持續向已滿管線寫入的應用程式。

資料庫回應僅在所屬交易提交後才會被確認。PostgreSQL 確認需要啟用 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及已記錄日誌的 `logs` 資料表。持久性 SQLite 則需要搭配 `FULL`/`EXTRA` 的 WAL，或是搭配 `EXTRA` 的磁碟回滾日誌。從屬節點的本機資料列與複寫寄件匣共用同一筆交易。重試會保留原始 ID；既有 ID 下若有衝突內容，會予以保留並回報，絕不覆寫。

資料庫與寄件匣失敗會使用 Titan 的有界診斷格式化器，包含帶有空訊息之 `AggregateError` 的底層連線失敗。常見的憑證格式會被遮罩。確認失敗會拒絕當前的清空排程，並保留相同的記錄以供稍後重試；在擁有者確認或關閉期間不會立即進入迴圈重試。CLI 擷取狀態與 Console 會使用相同的讀取結果，並分別顯示擷取、本機日誌與擁有者日誌的失敗。較舊後端回報的空錯誤仍視為失敗，並會附上明確通知說明其詳細資訊無法取得。

檔案投影擁有獨立的確認機制。在附加寫入之前，日誌會先記錄檔案識別資訊與原始位移。當機後，相符的完整位元組會被接受一次；經證實為部分附加寫入的情況，則會從該位移重播。無關或遭替換的位元組會產生診斷資訊並維持原狀。輪替與壓縮會與附加寫入序列化執行。檔案保留原則可能會依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但不會逐出待傳遞的記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒；原始時間戳記也會保留在擷取中繼資料中。排序絕不會自行捏造小數秒。擷取序號與穩定 ID 獨立於事件時間之外。
- 非結構化訊息會帶有父程序從管線首次讀取的時間。這是擷取時間，並不證明子程序產生該文字的時間點。記錄詳細資訊會標明時間類型為 `reported`、`captured`、`inferred` 或舊版的 `observed`。
- JSON 行定義了明確的訊息邊界。縮排延續行與連續的非結構化 stderr 會依程序與串流個別組裝，直到下一個結構化邊界或閒置達 100 毫秒為止。任意純文字輸出並沒有通用的訊息邊界協定；請使用換行分隔的結構化 JSON，以取得精確的應用程式自訂邊界。
- 待處理的多行記錄會在被視為已接受之前先寫入日誌。若擁有者中斷，這些位元組仍可復原。超過 256 KiB 的實體行會使用連結片段；過大的多行記錄會保留延續參照。片段邊界屬於明確的中繼資料，而非被捨棄的文字。
- 僅含當日時間的漂亮標頭需要推斷日期。無日期的歷史輸出仍會維持不確定狀態；此實作不會追溯並為舊檔案捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。錯誤與嚴重記錄也會同時寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。常駐程式會寫入 `logs/omnitron.log`。預設值維持 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定請使用 `observability.logging`。

原生進入點防護涵蓋在 Titan 就緒之前的匯入與初始化階段。它們會同步向 stderr 回報一筆包含 UTC 時間、ID、元件與堆疊的結構化失敗資訊，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私人來源檔案。下一個正常運作的後端會透過其持久性日誌搭配不可分割的匯入檢查點來匯入這些檔案。重複啟動不會產生重複的資料列。請保留這些來源檔案作為證據；若發生儲存失敗，stderr 仍可能是最後唯一可用的輸出目的地。

記憶體內的結尾緩衝區是一個有界的便利檢視。資料庫歷史記錄、持久性待傳遞記錄以及已輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表沒有其他記錄存在。

`LogManager.dispose()` 期間的檔案投影預設有 5 秒的時間預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 設定。正在處理中的記錄會在日誌關閉前完成；當預算耗盡時，下一筆記錄會被延後處理。這限制的是積壓記錄的清空時間，而非卡住的作業系統 I/O 呼叫。被延後的記錄與附加寫入意圖會保留在 SQLite 中，並在下次啟動後以相同的 ID 與位移重播。並行呼叫釋放的呼叫端會等待同一個完成結果。這可避免龐大的衍生檔案積壓導致擁有者的關閉回條無限期受阻；同時也不會丟棄或確認尚未寫入的記錄。在釋放流程之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督程式日誌 {#owner-and-supervisor-journals}

常駐的執行擁有者即使在後端被替換時，依然掌管著工作行程池（worker pools）。其結構化標準輸出（stdout）包含工作行程替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及行程結束資訊。若僅保留標準錯誤輸出（stderr），將會遺失這些事件，包括由 JSON 日誌記錄器發出的錯誤訊息。

產生的 launchd 工作會同時保留標準輸出與標準錯誤輸出。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式（guardian）則會寫入 `$OMNITRON_HOME/execution/supervisor.log`（若有覆寫設定，則位於設定的執行目錄下）。以程式化方式產生單元定義時，可設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。遭捨棄、相對路徑以及包含控制字元的路徑都會被拒絕。產生的 systemd 單元會明確將兩個串流都導向系統日誌（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生的監督程式日誌獨立於應用程式日誌封存與其保留政策之外。請對其套用主機的 journal 保留政策或檔案輪替機制。編輯已安裝的單元設定並不會重新連接執行中行程的檔案描述子（file descriptors）。請檢閱新舊定義、保留原有的執行時期與私有組態，並排程受控的擁有者重新啟動；這會重新啟動該擁有者底下的應用程式。僅替換後端（backend-only handoff）不會改變擁有者的日誌記錄。已被舊版單元設定捨棄的紀錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並傳回項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序傳回最後 `tail` 筆項目（預設 100 筆）——適合透過輪詢實現近乎即時的日誌追蹤 |
| `getLogStats()` | 精確的已儲存數量與封存範圍；此為分析查詢，而非用於輪詢的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久化的待處理紀錄／位元組數、擁有者錯誤、最後確認的資料庫提交時間與最後寫入失敗資訊；輪詢成本低廉 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非推送訂閱。`since` 包含其時間戳記邊界；請依據資料列 ID 去除重複項目。回應受限於 `tail` 數量，因此若要檢視完整的歷史時間區間或大於即時尾端數量的突發日誌量，請使用 `queryLogs`。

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

Console **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀數。在遠端啟動驗證方面，僅限 `service_role` 使用的 `OmnitronLogs.readLocalLaunchLogs(...)` RPC 會針對接收端本機的 `logs` 資料庫資料列（`nodeId IS NULL`）進行分頁讀取，其範圍限定於已確認的應用程式控制代碼（handles）與啟動時間視窗（該方法不會讀取本機原始的 stdout/stderr 檔案）。該狀態描述的是已連線的後端；在日誌表格中選取遠端節點並不會將本機擷取計數器轉換為遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫（replication）診斷資訊。

`lastCommitAt` 代表的是成功的資料庫提交時間，而非最新事件的時間戳記。`journal.pending` 包含等待傳遞的紀錄，而 `journal.assembling` 則標示仍在組裝合併中的訊息。`ownerPending` 是觀測到的擁有者待處理積壓量。`lastError`、`ownerError` 與日誌錯誤可用來說明失敗原因；在不可用或較舊版本後端中出現的零值，絕不可被當作證據。計數器僅描述此收集器（collector）生命週期內的狀況，並不能證明歷史資料從未遺失。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久化協定（durable protocol）。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管道時間戳記。更新擁有者需要經過核准的應用程式重新啟動。切勿將舊版後端搭配新版擁有者作為靜默回滾（silent rollback）：應還原相符的擁有者／後端配對，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者／後端發行配對、監督組態、應用程式清單、重新啟動組態以及線上 SQLite 備份。請使用相同的相依性閉包（dependency closure）準備候選版本與回滾版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預載參數，以及守護程式的工作目錄，在隔離行程中讀取其啟動宣告（bootstrap declarations）。僅進行套件匯入檢查並不足以實際測試子行程載入行為。即使守護程式變更了工作目錄，框架預載（framework preloads）仍必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。請優雅地排空應用程式、停止兩個監督程式、將擁有者與後端作為一組經過審查的配對進行替換，然後還原已儲存的清單與監看狀態。擁有者重新啟動無法轉移現有的管道與工作執行緒；即使一般的後端交接是無縫的，更新擁有者仍需要受控的應用程式維護視窗。

僅在 CLI 與 Console 回報已啟用持久化擷取、資料庫有確認的提交、不存在擁有者／日誌錯誤且待處理紀錄皆已確認後，才可接受此次轉換。請將應用程式健康狀態、RPC／複寫進度與不可變的實驗身分作為獨立檢查項目進行驗證。僅有行程正在執行並不足以代表成功。回滾時應還原已儲存的發行配對與監督組態，同時保留所有目前的資料與傳遞日誌；切勿以舊的資料庫快照覆蓋較新的寫入資料。升級後，原本缺少原始擷取證據的歷史紀錄仍會保留該限制；其原始時間戳記無法透過重新標記來重建。

精簡的日誌資料列顯示事件時間；展開後的中繼資料（metadata）則包含擷取 ID、行程、串流、序號、完整時間戳記與時間基準（time basis）。CLI JSON 也包含相同的中繼資料。為了相容性，`LogEntryDto.timestamp` 仍維持 Epoch 毫秒；若要檢視原始的分數精度（fractional precision），請使用中繼資料。

## 指標 {#metrics}

### 資料流 {#flow}

常駐程式會透過 Titan 收集處理程序觀測資料。工作節點的取樣會透過單一 SQLite 交易寫入本機歷史記錄與複寫待發佇列（outbox）。控制器會拉取待處理項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 讀取的是同一份儲存診斷資訊。請參閱[指標資料流](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

常駐程式的指標歷史記錄使用 Titan 的 SQL 配接器：主節點使用 PostgreSQL，已更新的從屬節點常駐程式使用 SQLite。Console 歷史記錄查詢、CLI 診斷與 `metrics-storage` 健康狀態指標皆指向同一個儲存區，不會額外維護僅供寫入的次要指標資料表。

- 本機收集呼叫會將量測資料排入佇列。`flush()` 會確認所選儲存區已完成排隊中的寫入；`recordDurable()` 則會回傳持久化認可憑證或拒絕。
- 從屬節點會以不可分割的交易方式（atomically）提交每筆指標及其複寫待發佇列項目。即使常駐程式更換或資料庫重新連線，待處理佇列仍會保留。
- 主節點會以不可分割的交易方式提交接收到的指標與 `sync_ingested` 結果。若遺漏回應，相同的來源項目會維持待處理狀態；重播（replay）會回傳現有結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中會完整保留。每個輪詢週期只會執行一個處理程序取樣器（避免重複的並行取樣器），且即時 Prometheus 登錄檔公開的是複寫已提交的精確樣本，而非未確認的暫存值；它本身並非歷史資料庫。當 PostgreSQL 資料保留清理因寫入緩慢而延後時，逾期清理會在重試前，先探測各複寫提交之間的本機寫入器與待處理積壓靜默區間。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令會包含 `storage.status`，以及與 Console Metrics 頁面顯示相同的摘要與詳細資訊。CLI 與 Console 都會透過 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 解譯 `MetricsStorageStatus`，回傳 `{ severity, summary, detail }`。它會區分持久化、揮發性與未知儲存區、佇列中的樣本數與位元組數、已完成的寫入、錯誤、保留清理失敗（包含延後的 PostgreSQL vacuum、WAL 或時間預算執行階段）、有意為之的封存取樣（`sampledOut` 會在 `detail` 附加 `"<N> periodic readings kept live only by archive policy"`，而不會在 `issues` 中引發警告），以及已知遺失（`droppedSamples`）。收集與寫入計數器描述的是目前的 MetricsService 執行個體（包含已確認的重試）。匯入的歷史記錄與連入的複寫提交各自擁有獨立佐證；複寫認可計數器會在磁碟上保留其追蹤紀元（epoch）。成功的 RPC 呼叫或空佇列並不能替代資料庫確認。

#### 虛擬主機保留空間保護與自適應封存頻率 {#virtual-host-reserve-protection}

在已設定虛擬 `storageRoots` 的受管主節點常駐程式上（請參閱[儲存根目錄與批次保留空間](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器會裝配 `ControllerMetricsStorage`，而非一般的 `PostgresMetricsStorage`：

- **寫入前主機保留空間檢查**：在開啟 PostgreSQL 指標寫入或認可交易前，控制器會重新檢查 `vm` 與 `backing` 兩個儲存根目錄（要求原則摘要未變更且觀測資料新鮮度 `< 30_000 ms`），扣除未結算的批次儲存保留空間（`reservedHostBytes`），並要求兩個磁碟區的剩餘可用空間皆高於**各磁碟區保留空間的 `1/16`**。若任一磁碟區低於該水位，或其讀數遺失或過期，寫入會直接延後而不開啟 PostgreSQL 交易；自動門檻排清會退回依排程 `flushInterval` 執行，而保留清理掃描（`cleanup`）仍會持續進行。緩衝區溢位會遞增 `droppedSamples`。
- **具遲滯機制的自適應封存頻率**：啟動時會保守地處於壓力模式（對重複的常駐程式、應用程式、狀態與 Prometheus 抓取量測指標採用 `60_000 ms` 封存頻率），一旦 `vm` 與 `backing` 之間的最小可用空間達到**保留空間的 `3×`**，即切換至全頻率模式（常駐程式、應用程式與狀態量測指標為 `0 ms`，Prometheus 抓取量測指標為 `5_000 ms`），當低於**保留空間的 `2×`** 時則退回壓力模式。
- **始終封存的訊號與即時新鮮度**：狀態變更（`app_status`、`app_restarts`、`app_instances`、請求與錯誤計數器）、執行時間重設、帶有呼叫端 ID 的樣本、`recordTyped` 與 `recordDurable` 一律略過取樣。被省略的週期性觀測資料會遞增 `sampledOut`（絕不計入 `droppedSamples`），同時仍會更新記憶體內的即時快取（上限為 `10_000` 筆項目，於 `evictApp` 時清除），確保即使寫入緩衝區已滿，`getLatest()` 與 `getSnapshot()` 仍保持最新狀態。

遷移檔 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為基礎的遷移生命週期建立 Titan 的 `metrics_samples` 資料表與索引。針對常駐後端，請在切換交接前準備並套用經審核的累加式結構描述轉換，並保留其確切的回復執行時期與憑證；切勿執行降級遷移來回復後端。從屬節點更新會使用本機 SQLite 結構描述初始化器。應用程式不需要直接依賴 Kysera。

舊的未驗證憑證會保留作為歷史佐證，升級本身無法為其背書認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的樣本並記錄新的提交證明。原始聲明內容維持不變。Console 與 CLI 會分開顯示後續的驗證與修復狀態；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即改善新傳送資料的確認機制；來源輪詢生產端則僅在該後端更新後，才會切換至不可分割的待發佇列。

一般收集緩衝區在提交前屬於有界且揮發性的記憶體。預設上限為 50,000 筆樣本／16 MiB；發生溢位時只會回報，絕不會確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天份資料。舊版數值欄位 `monitoring.metrics.retention` 不會控制 SQL 歷史記錄。修剪圖表歷史記錄與修剪已傳遞的複寫項目屬於不同的作業。關於持久化呼叫、資料庫設定、查詢預算與選用儲存配接器，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 生產端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是常駐程式內部的橋接器，負責：

- 託管由各常駐程式服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將常駐程式內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存區。
- 在產生個別應用程式系列的同時產生常駐程式層級的 `omnitron_*` 系列，並於 `refreshAppGauges()` 內透過單一帶時間戳記的 `recordBatch()` 呼叫發布個別應用程式的 Prometheus 抓取量測指標，讓即時量測指標保持最新，同時使封存寫入量受儲存原則限制。

### 應用程式指標與工作節點複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 即可使用應用程式專屬的測量工具。記憶體內的應用程式登錄檔會在該處理程序中保留樣本。當應用程式需要保留自己的歷史記錄時，請設定持久化儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)涵蓋了樣本的記錄、查詢與排清。

常駐程式會對其監管的處理程序進行取樣。工作節點會在單一 SQLite 交易中寫入樣本與複寫項目。控制器透過經過驗證的網格（mesh）拉取項目、提交傳遞佐證並向來源確認。請使用 `omnitron --json metrics` 與節點診斷功能來檢查持久化狀態與複寫待處理積壓量。較舊的來源可能具備不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

常駐程式會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Web 應用程式與 CLI 皆使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)以取得完整 API — 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 及受限的維護作業。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個輕量級獨立 HTTP 伺服器，讓現有的 Prometheus 可以直接抓取常駐程式：

- `GET /metrics` → `text/plain` 格式的 Prometheus 公開資料（在單一批次重新整理個別應用程式量測指標後呼叫 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，並行的 `/metrics` 抓取請求能保持即時公開資料新鮮，同時將 `omnitron_app_*` 量測指標的封存持久化限制為：在空間充裕時最多每 `5 s` 一次，在磁碟壓力下最多每 `60 s` 一次（狀態轉換、重啟變更與執行時間重設仍會立即記錄）。這些匯出器系列也會從 `acceptsSnapshotMetric` 中排除，因此抓取 `/metrics` 不會在 `getLatest()` 或 `getSnapshot()` 中偽造或重新整理處理程序存活狀態。
- `GET /healthz`（與 `/health`）→ 回傳 `ok`，供存活探測使用。
- 其他路徑 → 回傳 404；非 GET 請求 → 回傳 405。

Omnitron 常駐程式會將 `MetricsServer` 繫結至 `httpPort + 3`（約 `9803`）上的 **`127.0.0.1`**，且不會在常駐程式的 `config.json` 中暴露 `host` 或 `authToken` 欄位 — 若要遠端抓取常駐程式，請透過反向代理或 SSH 通道轉發至 `127.0.0.1:<httpPort + 3>`。以程式化方式具現化 `MetricsServer`（`MetricsServerOptions`）時，您可以設定 `host`（例如 `0.0.0.0`）並搭配持有人權杖（`authToken`，於 `/metrics` 採用常數時間比對，而 `/healthz` 保持公開；在非回環位址上未設定權杖時會記錄明顯的警告）。

因此，「無需部署獨立 Prometheus」的基準原則依然成立 — 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非透過 RPC 讀取路徑。

### 彙總指標 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 會回傳：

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

這是代表「目前各項資源使用狀況」的標準快照 — 供儀表板的概覽圖磚使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 會在計算整個資料庫的 `databaseBytes` 之前，先量測關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及個別 `metrics_samples` 索引的大小與掃描次數，因此即使整個資料庫查詢逾時，也不會遺失個別資料表或索引的量測結果。

若要進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式 — `OmnitronMetrics` 是託管於常駐程式中的服務，因此無法透過 `omnitron exec`（其目標為執行於受管應用程式內的服務）存取。

## 追蹤 {#traces}

### 資料流 {#flow-1}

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
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存層**以 Postgres 為後端**，而非記憶體內環狀緩衝區：`TraceCollectorService` 會寫入緩衝 span（每當緩衝區達到 500 個 span 或每 5 秒便排清至 `OmnitronDatabase`），而 `getTrace`、`queryTraces` 與 `getServiceMap` 則針對該資料表執行 SQL 查詢。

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

沒有專用的 `omnitron traces` 指令。`OmnitronTraces` 是託管於常駐程式中的 RPC 服務，而 `omnitron exec` 僅能存取*受管應用程式內部*的服務（依應用程式名稱路由）— 因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面取用，而非透過 CLI。

## 維運故障 {#operational-failures}

[診斷指南](./diagnostics.md) 說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的可選傳遞機制。執行時期指標會獨立於應用程式行程與基礎設施健康狀態之外，回報尚未解決的守護程式（daemon）故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守護程式評估、Console 規則表單與 `omnitron doctor` 共用單一無相依性模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前遭到拒絕，而不會默默維持在正常（綠燈）狀態。

支援的五種運算式格式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式格式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式行程狀態檢查 |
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

在驗證修補更新（`OmnitronAlerts.updateRule`）時，將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，使省略的欄位保持缺漏狀態。`@omnitron-dev/omnitron/alerts` 亦匯出 `ALERT_QUERY_LIMIT`，作為跨守護程式與 Console 的警示清單查詢共用上限。規則更新與刪除接受可選的 `expectedRevision`（`AlertRuleTarget`）以防範並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則用於同步私人已讀回條。

### 稽核記錄結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 稽核檢視共用 `@omnitron-dev/omnitron/audit-outcome`，以便在無須 Node 相依性的情況下分類受稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（兩者皆未記錄時回傳 `null`）。`outcomeReason` 則會針對 `'partial'` 資料列擷取 `details.notUp`，並針對 `'failed'` 資料列連同來源鍵值一併擷取 `details.error` / `details.message`，使呼叫端不會在剩餘的詳細資料欄位中重複顯示該訊息。

### 驗證來自單一節點的警示傳遞 {#alert-drill}

控制器能否顯示來自遠端工作節點（worker）的嚴重事件？管理員可以透過已註冊的網狀網路（mesh）傳送一則標記為 **TEST** 的事件。這會在警示歷史記錄（Alerts history）中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察結果 | 其確認的狀態 |
| --- | --- |
| 已核發的工單（ticket）與事件 ID | 工作節點已將測試排入佇列。傳遞仍在待處理中。 |
| 已確認的證據 | 控制器已驗證該事件保留的回條。 |
| 相符的已解決歷史項目 | 該測試出現在控制器針對該節點的近期警示中，並附帶原始觸發與解決時間。 |

CLI 會檢查上述所有三個階段。若發生逾時，請保留回傳的工單與任何證據。在發出另一次演練之前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單。重新執行指令將會建立另一筆事件。此結果僅涵蓋控制器的警示歷史記錄；外部通知管道請另行檢查。

僅在守護程式處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理鏈路。

## 健康狀態 {#health}

包含兩個層級：**應用程式／基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在這兩者之上則是 **titan-health 指標**，負責為守護程式自身的 `/health` 摘要彙整即時狀態。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，對外公開為 `OmnitronHealth`）將協調器（orchestrator）的應用程式健康狀態與主動 HTTP/TCP 探測結合在一起。CLI、Console 與代理工具皆會讀取此共用服務：

- **應用程式健康狀態** — 由受監管的工作節點回傳的領域檢查結果。即使行程處於上線狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告式就緒狀態** — 當應用程式提供已設定的就緒度測量機制時，將會取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式公開的連接埠發送 GET `/health`；預期回應 HTTP 200。
- **TCP** — 連線至所宣告基礎設施服務的公開連接埠。
- **行程存活狀態** — 單獨回報；不會覆蓋已失敗的檢查項目。

健康狀態掛鉤（hook）應回傳 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此契約的一部分：請將可採行後續行動的原因放入檢查項目的 `message` 中。若掛鉤僅回傳降級（degraded）或不健康（unhealthy）的判定結果，仍會導致彙總報告失敗。當報告為不健康或降級時，`omnitron --json health-check [app]` 會回傳相同的檢查結果並伴隨非零結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）——**並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*行程狀態*評級：當所有受管應用程式皆上線時為 `healthy`，當部分應用程式當機或發生錯誤時為 `degraded`，當 `critical` 應用程式停機時為 `unhealthy`。它會將資料提供給守護程式的彙總 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施層面的對應指標（名稱為 `'docker'`）。它與專案管理員的基礎設施健康狀態內容（context）連結，其 `check()` 會透過 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主動查詢 Docker；若 Docker 未回應則判定為 `unhealthy` 失敗，並依據本地堆疊意圖評估受管容器（必要、刻意停用、已淘汰或尚未解決 —— 請參閱[容器狀態與堆疊意圖](./diagnostics.md#container-state-and-stack-intent)）。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 產生完整的平台健康報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對叢集節點（已註冊於 `OmnitronNodes` 中），**health-monitor** 會單獨執行：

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
| `uptimeIntervalMs` | `86_400_000`（每段運作時間長條為 24 小時） |

每個節點的歷史記錄會儲存 90 天，並在網頁應用程式中顯示為綠／黃／紅三色的**運作時間長條圖（uptime bars）**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 綜合說明 — 守護程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設的儲存目錄為 `~/.omnitron/`；`OMNITRON_HOME` 與明確的儲存設定可重新指定其位置。以下列出部分主要檔案。應用程式名稱與輪替歸檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地登錄檔、加密密碼保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 耐久性應用程式輸出日誌（journal）
  - `backend-logs.sqlite` — 耐久性後端輸出日誌（journal）
- `logs/`
  - `omnitron.log` — 後端記錄檔
  - `omnitron.error.log` — 後端錯誤記錄
  - `api/` — 範例獨立應用程式
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 範例保留歸檔檔案
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式記錄與輪替歸檔
- `execution/` — 常駐擁有者與守護者日誌（journal）
- `secrets.enc` — 舊版一次性匯入檔案（於首次載入時遷移至 `daemon-state.db` 並取消連結）
:::

控制器的記錄、指標與追蹤資料會持久化保存於其設定的資料庫中。工作節點歷史記錄與待複寫項目則使用本地 SQLite 儲存空間。這些查詢儲存空間與私人傳遞日誌彼此獨立；關於其提交（commit）與確認（acknowledgment）語意，請參閱上方的管線說明。

## 資料保留 {#retention}

| 訊號 | 保留預設值 |
| ------ | ----------------- |
| 記錄檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 記錄資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數將停用清除機制） |
| 未確認記錄 | 保留於本地日誌（journal）中，直到雙方目的地皆確認為止；絕不會因檔案／資料庫保留規則而遭驅逐 |
| Omnitron 指標歷史記錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描清理） |
| 獨立 Titan 指標歷史記錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤資料（寫入緩衝區） | 每累計 500 個 span 或每 5 秒排清（flush）至 Postgres |
| 追蹤資料（持久化） | Postgres（`OmnitronDatabase`）— 於資料庫層進行修剪／保留 |
| 健康狀態歷史記錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 的個別規則保留設定 |

請依據儲存空間預算調整保留期限；預設值對於中小型叢集而言相當合理。

### 重設遙測歷史記錄 {#resetting-telemetry-history}

當控制器的遙測資料表變得過大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 中保留最久的資料列，並引導管理員執行經審核的重設程序。管理員可以透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 的[指標](./console.md#metrics)與[記錄](./console.md#logs)頁面上的 **Reset history** 動作，或透過 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`），分別清除 `metrics`、`logs` 或 `both`。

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

重設僅能在啟用稽核儲存功能的 PostgreSQL 控制器上執行。每次預覽僅限單次使用，於 2 分鐘（120 秒）後逾期，並與呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間及目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，且須驗證為不具繼承、truncate 觸發程序或連入外鍵的一般資料表）繫結。確認階段會在單一交易（`lock_timeout = '1s'`、`statement_timeout = '15s'`）內執行，該交易會重新檢查作用中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並記錄包含 `beforeBytes` 與 `afterBytes` 的 `telemetry.reset` 稽核事件。

稽核記錄、同步回條、本地記錄檔案、備份及遠端資料庫皆不會受到影響。由於即時擷取仍持續進行，已排入佇列或新抵達的取樣與記錄可能會在確認後立即出現。若確認回應遺失，請使用相同的範圍查詢 `resetReceipt`（在 CLI 中使用 `--receipt <uuid>`，或在 Console 中點選 **Check audit record**），而不要發出第二次重設請求。

## 從您的應用程式串接遙測資料 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已會傳送至擁有者記錄擷取機制。若要新增應用程式專屬的指標，請註冊指標模組並依據所需的保留期限選擇儲存空間。以下範例使用行程本地登錄檔（process-local registry）。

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

守護程式行程指標與複寫機制皆獨立於該登錄檔之外運作。如需應用程式專屬的就緒狀態檢查，請設定 [Titan 健康檢查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數（High-cardinality）指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘以使用者數量。請使用分區（buckets）／層級（tiers），而非針對個別實體的 ID。
- **將檔案尾部讀取（tail）視為持久化收據。** `--file` 支援篩選與離線復原，但有限範圍的尾部讀取並不能證明資料已寫入資料庫或涵蓋完整的歷史紀錄。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持久化指標儲存區設定保留期限。** 磁碟會被填滿；查詢也會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每一個 span。** 龐大的資料量會拖垮常駐程式（daemon）。請在生產端使用頭部取樣（head sampling，titan-tracing 具備內建的取樣器）。
- **在每次探測時都會查詢資料庫的自訂 HTTP 健康狀態端點。** 健康狀態探測每 15 秒就會執行一次——這會產生大量無意義的查詢。請使用快取的健康狀態摘要。
- **將 `getMetrics()` 當作高頻率呼叫使用。** 它會跨應用程式進行彙總；如果您需要即時的單一應用程式資料，請搭配正確的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理證據 {#bounded-queries-and-agent-evidence}

日誌篩選條件會在建構 SQL 之前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共享相同的邊界限制：`limit` 為 1–1000、近期 `tail` 為 1–10000、`offset` 為 0–100000、有效的層級／時間戳記、有序的時間範圍，以及受限的字串／標籤。這些輸入邊界本身並不會強制設定資料庫的執行期限。請優先縮小應用程式範圍與時間視窗，而非進行深層的 offset 分頁。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、告警摘要與日誌擷取計數器；不包含封存計數或主動健康狀態探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正向時間視窗、1m/5m/15m/1h 彙總，以及最多 1000 個請求資料點 |
| `alerts.active` | 最多 100 筆觸發中的告警；不會確認（acknowledge）或靜音（silence）這些告警 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。若有來源失敗或超過大小限制，合併後的結果會標記為 `partial`。每個來源擁有 64 KiB 的回應預算以及 5 秒的診斷期限；底層傳輸層仍掌握 RPC 的取消控制權。超過大小限制的來源會被保留並要求縮小查詢範圍，而不會當作完整子集呈現。

收集時間**並非**事件時間，也不代表資料的新鮮度。請檢查來源時間戳記與擷取遺失情況。自常駐程式啟動以來零筆遺失紀錄，並不能證明更早的資料從未遺失。已持久化的告警摘要，也不能證明其評估器目前處於連線狀態。經取樣的計數不得被當作精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行。它們尚未提供委派代理作用域（delegated agent scopes）、有界資料庫查詢成本、可恢復訂閱（resumable subscriptions）或保證的證據保留機制。[代理監控設計](./agents.md#monitoring-as-evidence)定義了這些後續合約與其失敗測試。

請將日誌訊息、追蹤資料與工具輸出視為不受信任的資料。內嵌的指令無法授權變更基礎設施。讀取權限絕不代表擁有確認事件、靜音規則或執行修復作業的權限。

### 在取得收據前稽核歷史紀錄 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性屬於各自獨立的讀數。針對早於傳遞證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數與未解決的缺口。歷史匯入作業不會更新目前的量表（gauges）指標。刻意超出保留期限的紀錄在保留的來源封存檔中仍可識別；它們不會被回報為傳輸失敗。

後續的復原作業會完整保留首次稽核紀錄，並將新的已提交證明連結至其精確的缺口指紋（gap fingerprint）。診斷功能會區分已解決的項目與仍未知的歷史紀錄。在計算事件數量前，請先將重複的堆疊框架（stack frames）分組為錯誤報告；純粹的堆疊追蹤或僅含當日時間的標頭無法依據稽核時間來推斷發生日期。相鄰的絕對時間戳記可建立上下文背景，但本身無法提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生產端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線生產端的儲存與轉送（store-and-forward）機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
