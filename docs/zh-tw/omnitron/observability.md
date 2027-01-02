---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發送日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、遙測植入與設定的儲存空間。運作中的背景服務並不代表已完成完整的遙測植入。基準組態不需要額外部署 Prometheus、Loki 或 Tempo。

本頁將從頭到尾說明這些管線，讓您在發生問題時知道該調整哪個設定，以及該檢查哪個儲存空間。

已依據 `apps/omnitron/src/{observability,monitoring,services}/` 驗證。

## 四條管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌；各應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL、工作節點上的 SQLite 歷史紀錄與寄件匣 | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式/基礎架構探測）+ `OmnitronNodes` 健康監視器（機群） | 狀態存放區／節點歷史紀錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒狀態之前安裝輸出擷取，包含由集區替換的工作程序。每個管線從程序產生到 EOF 皆由單一 UTF-8 讀取器處理。初始化失敗時，輸出無須等到 `WorkerHandle` 存在即可送達儲存空間。來自不同程序執行個體的 stdout 與 stderr 會分開組裝。同一份標準紀錄會同步饋送至檔案、資料庫與複寫機制。

本機傳遞檔案位於已設定的 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們使用搭配 `synchronous=FULL` 與私有權限的 SQLite WAL。待處理訊息與已定案紀錄在程序替換後仍會保留。未確認的日誌不會套用最舊優先逐出機制。復原機制會檢查寫入器的主機開機與程序啟動識別資訊，而不僅是其 PID。它會定期重新檢查未完成的紀錄，因此前一個在交接後中止的後端不會讓這些紀錄一直擱置到下次重新啟動。若無法驗證原寫入器的生命週期，這些位元組會保持待處理狀態並附上明確的診斷訊息；在寫入器仍可能正在組裝它們時，不會將其定案。在 macOS 上，所有程序讀取器都會使用開機工作階段 UUID 與明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留其時區：顯示格式的變更或混合舊版／UTC 識別資訊並不能證明寫入器已結束。其未完成的位元組會保持待處理狀態，直到偵測到原生程序死亡或經驗證的主機開機變更為止。若擷取端無法寫入其日誌檔，管線將會暫停並重試同一訊框。請監控儲存空間可用性：背壓最終可能會阻塞持續寫入已滿管線的應用程式。

只有在外層交易提交後，系統才會確認資料庫回應。PostgreSQL 確認需要 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及已啟用日誌的 `logs` 資料表。持久化 SQLite 需要搭配 `FULL`／`EXTRA` 的 WAL，或搭配 `EXTRA` 的磁碟復原日誌。從屬節點的本機資料列與複寫寄件匣共用同一個交易。重試會保留原始 ID；既有 ID 下若有衝突內容，將會保留並回報，絕不覆寫。

資料庫與寄件匣失敗會使用 Titan 的有限制診斷格式化工具，其中包含具有空訊息的 `AggregateError` 底層連線失敗資訊。常見的憑證格式會被遮罩。確認失敗會拒絕當前的排空作業並保留相同紀錄以供稍後重試；在擁有者確認或關機期間不會立即進入迴圈。CLI 擷取狀態與 Console 使用相同的讀取來源，並分別顯示擷取、本機日誌與擁有者日誌失敗。較舊後端回報的空錯誤仍視為失敗，並附帶明確的提示說明無法取得其詳細資訊。

檔案投影擁有自己的確認機制。在附加寫入之前，日誌會記錄檔案識別資訊與原始位移量。發生當機後，相符的完整位元組會被接受一次；經證實的部分附加寫入會從該位移量重播。無關或已替換的位元組會產生診斷訊息並保持原樣。輪替與壓縮會與附加寫入序列化執行。檔案保留原則可依據 `maxSize`／`maxFiles` 移除已確認的歷史封存檔；但不會逐出待處理的傳遞紀錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 儲存微秒；原始時間戳記也會保留在擷取中繼資料中。排序絕不會憑空製造小數秒。擷取序號與穩定 ID 與事件時間分開處理。
- 非結構化訊息會帶入父程序首次從管線讀取的時間。那是擷取時間，而非子程序產生該文字時間的證明。紀錄詳細資訊會標明 `reported`、`captured`、`inferred` 或舊版的 `observed` 時間。
- JSON 行定義了明確的邊界。縮排延續行與連續的非結構化 stderr 會依程序／串流組裝，直到下一個結構化邊界或 100 ms 的閒置時間為止。任意純文字輸出沒有通用的訊息邊界協定；請使用換行分隔的結構化 JSON 來取得應用程式定義的精確邊界。
- 待處理的多行紀錄在被視為已接受之前會先寫入日誌。中斷的擁有者會讓這些位元組保持可復原狀態。超過 256 KiB 的實體行會使用連結片段；過大的多行紀錄會保留延續參照。片段邊界是明確的中繼資料，而非被捨棄的文字。
- 僅含當日時間的美化標頭需要進行日期推斷。歷史未標註日期的輸出仍具不確定性；此實作不會為舊檔案追溯性地編造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。Error 與 fatal 紀錄也會寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。背景服務會寫入 `logs/omnitron.log`。預設值維持 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；各應用程式的覆寫設定請使用 `observability.logging`。

原生進入點防護涵蓋在 Titan 可用之前的匯入與初始化階段。它們會同步將一筆包含 UTC 時間、ID、元件與堆疊的結構化失敗訊息回報至 stderr，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久性日誌與不可分割的匯入檢查點來匯入這些檔案。重複啟動不會產生重複的資料列。請保留這些來源檔案作為證據；儲存空間失敗仍可能讓 stderr 成為最後可用的目的地。

記憶體內的尾部檢視只是一個有限制的便利檢視。資料庫歷史紀錄、持久性待處理傳遞紀錄與已輪替檔案各自擁有不同的保留期與可用性；已滿的即時視窗並不代表沒有其他紀錄存在。

`LogManager.dispose()` 期間的檔案投影預設有五秒的預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 設定。正在寫入中的紀錄會在日誌關閉前完成；預算到期時，下一筆紀錄將會延後處理。這限制的是積壓資料的排空時間，而非卡住的作業系統 I/O 呼叫。延後的紀錄與附加寫入意圖仍保留在 SQLite 中，並在下次啟動後以相同的 ID 與位移量重播。並行呼叫 dispose 的呼叫端會等待同一個完成作業。這可防止龐大的衍生檔案積壓無限期地卡住擁有者的關機回執；它不會捨棄或確認尚未寫入的紀錄。在處置之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監管程式日誌 {#owner-and-supervisor-journals}

即使後端被替換，常駐執行擁有者仍擁有背景工作集區。其結構化 stdout 包含工作程序替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及程序結束事件。若僅保留 stderr，將會遺失這些事件，包括 JSON 記錄器發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式會寫入 `$OMNITRON_HOME/execution/supervisor.log`（若已覆寫執行目錄，則位於所設定的執行目錄下）。程式化單元轉譯可能會設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。被捨棄的路徑、相對路徑以及含控制字元的路徑將被拒絕。產生的 systemd 單元會明確將兩個串流導向日誌（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監管程式日誌與應用程式日誌封存及其保留政策各自獨立。請為其套用主機日誌保留政策或檔案輪替機制。編輯已安裝的單元並不會重新連接執行中程序的檔案描述子。請檢視新舊定義、保留原始執行時期與私有組態，並排程受控的擁有者重新啟動；這會重新啟動擁有者的應用程式。僅進行後端交接會維持擁有者日誌記錄不變。已被較舊單元捨棄的記錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並傳回項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序傳回最後 `tail` 筆項目（預設 100 筆）——可透過輪詢實現近即時追蹤（tailing） |
| `getLogStats()` | 精確的已儲存計數與封存範圍；屬於分析查詢，而非輪詢健康檢查 |
| `getIngestionStats()` | 擷取能力、持久性待處理記錄/位元組數、擁有者錯誤、最後確認的資料庫認可時間及最後寫入失敗；輪詢成本低 |

`streamLogs` 是一個適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 去除重複。回應受限於 `tail` 數量，因此若要檢查完整歷史時間區間或大於即時尾端數量的突發流量，請使用 `queryLogs`。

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

Console **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀數。針對遠端啟動驗證，僅限 `service_role` 使用的 `OmnitronLogs.readLocalLaunchLogs(...)` RPC 會分頁讀取接收端本機的 `logs` 資料庫資料列（`nodeId IS NULL`），範圍限定於已確認的應用程式控制代碼與啟動時間視窗（它不會讀取原始本機 stdout/stderr 檔案）。此狀態描述的是目前連線的後端；在日誌表格中選取遠端節點並不會將本機擷取計數器轉換為遠端證據。請檢查節點複寫診斷資訊以確認遠端傳遞路徑。

`lastCommitAt` 代表成功的資料庫認可時間，而非最新事件的時間戳記。`journal.pending` 包含等待傳遞的記錄，而 `journal.assembling` 則標示仍在組裝合併中的訊息。`ownerPending` 是觀測到的擁有者積壓量。`lastError`、`ownerError` 與日誌錯誤可用於說明失敗原因；絕不可將無法連線或較舊後端中的零值視為無錯誤的證據。計數器描述的是此收集器在生命週期內的狀況，並不代表歷史資料從未遺失的證明。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久性協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管道時間戳記。更新擁有者需要經過核准的應用程式重新啟動。切勿將舊版後端與新版擁有者混用作為靜默回溯：請還原成對匹配的擁有者/後端組合，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者/後端發行版配對、監管組態、應用程式清冊、重新啟動組態及線上 SQLite 備份。請使用相同的相依性閉包準備候選版本與回溯版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預先載入引數，以及守護程式的工作目錄，在隔離程序中讀取其啟動宣告（bootstrap declarations）。僅進行套件匯入檢查並不會演練子程序載入。即使守護程式變更了工作目錄，框架預先載入仍必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。
依序優雅地排空應用程式、停止兩個監管程式、將擁有者與後端作為一組經審查的配對進行替換，然後還原已保存的清冊與監看狀態。擁有者重新啟動無法轉移現有的管道與工作執行緒；即使一般的後端交接可無縫進行，擁有者重新啟動仍需要受控的應用程式維護視窗。

僅在 CLI 與 Console 均回報持久性擷取、資料庫具備已確認的認可、沒有擁有者/日誌錯誤，且待處理記錄皆已確認後，才可接受此次轉換。請另行檢查並驗證應用程式健康狀況、RPC/複寫進度以及不可變實驗識別碼。僅有執行中的程序並不足以作為驗收依據。回溯會還原已保存的發行版配對與監管組態，同時保留所有目前資料與傳遞日誌；切勿以舊的資料庫快照覆蓋較新的寫入資料。在升級前缺少原始擷取證據的歷史記錄於升級後仍會保留該限制；無法透過重新標記來重建其原始時間戳記。


精簡日誌資料列會顯示事件時間；展開後的中繼資料包含擷取 ID、程序、串流、序號、完整時間戳記與時間基準。CLI JSON 包含相同的中繼資料。為維持相容性，`LogEntryDto.timestamp` 仍維持以紀元毫秒（epoch milliseconds）表示；若需檢視原始小數精度，請查閱中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

守護行程透過 Titan 收集行程觀測資料。背景工作程式的取樣會在單一 SQLite 交易中同時寫入本機歷史記錄與複寫寄件匣（replication outbox）。控制器會拉取待處理項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 讀取相同的儲存空間診斷資訊。請參閱[指標資料流](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

守護行程的指標歷史記錄使用 Titan 的 SQL 配接器：主節點上使用 PostgreSQL，已更新的從屬守護行程則使用 SQLite。Console 歷史查詢、CLI 診斷工具與 `metrics-storage` 健康狀態指標皆參照該同一個存放區，不會額外維護第二張唯寫指標資料表。

- 本機收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存空間已完成佇列中的寫入；`recordDurable()` 會傳回持久化提交收據或拒絕。
- 從屬節點會以不可分割（atomic）的方式同時提交每項指標與其複寫寄件匣項目。即使守護行程被替換或資料庫重新連線，其待處理佇列仍會保留。
- 主節點會以不可分割的方式提交收到的指標與 `sync_ingested` 結果。若遺失回應，相同的來源項目會維持待處理狀態；重播時會傳回既有的結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會完整保留。每個輪詢週期只會執行一個行程取樣器（避免重複的並行取樣器），且即時 Prometheus 登錄檔會公開複寫實際提交的精確取樣，而非未確認的暫存值；它本身並非歷史資料庫。當 PostgreSQL 資料保留作業因寫入緩慢而延遲時，逾期的清理作業會在重試前，於複本提交之間探測本機寫入器與待處理積壓（backlog）的空閒區間。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及與 Console Metrics 頁面顯示相同的摘要與詳細資訊。CLI 與 Console 皆透過來自 `@omnitron-dev/omnitron/metrics-storage-reading` 的 `metricsStorageReading(status, now?)` 解析 `MetricsStorageStatus`，並傳回 `{ severity, summary, detail }`。它會區分持久化、揮發性與未知的儲存空間、佇列中的取樣數／位元組數、已完成寫入數、錯誤、保留清理失敗（包含延遲的 PostgreSQL vacuum/WAL/時間預算階段）、刻意封存取樣（`sampledOut` 會在 `detail` 附加 `"<N> periodic readings kept live only by archive policy"`，但不會在 `issues` 中產生警告），以及已知遺失（`droppedSamples`）。收集／寫入計數器描述的是目前 MetricsService 執行個體的狀態，包含已確認的重試。匯入的歷史記錄與傳入的複寫提交皆各自保有獨立證據；複寫收據計數器會在磁碟上保留其追蹤紀元（tracking epoch）。成功的 RPC 呼叫或空的佇列都不能取代資料庫的寫入確認。

#### 虛擬主機保留空間保護與自適應封存頻率 {#virtual-host-reserve-protection}

在已設定虛擬 `storageRoots` 的受管理主節點守護行程上（請參閱[儲存根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器會改為接線 `ControllerMetricsStorage`，而非一般的 `PostgresMetricsStorage`：

- **寫入前主機保留空間防護**：在開啟 PostgreSQL 指標寫入或收據交易之前，控制器會重新檢查 `vm` 與 `backing` 兩個儲存根目錄（要求原則摘要未變更且觀測資料足夠新鮮 `< 30_000 ms`），扣除尚未結算的批次儲存保留量（`reservedHostBytes`），並要求兩個磁碟區的剩餘可用空間皆高於**各自保留量的 `1/16`**。若任一磁碟區低於該水位線，或其讀數遺失或過期，系統會延後寫入而不會開啟 PostgreSQL 交易；自動閾值排清會退避（back off）至排定的 `flushInterval`，同時保留空間清掃（`cleanup`）仍會繼續執行。緩衝區溢位時會遞增 `droppedSamples`。
- **具遲滯機制（hysteresis）的自適應封存頻率**：初始會保守地以壓力模式啟動（針對重複的守護行程、應用程式、狀態與 Prometheus 抓取計量器採用 `60_000 ms` 的封存頻率），一旦 `vm` 與 `backing` 之間的最小剩餘可用空間達到**保留量的 `3×`**，便切換為全速頻率（守護行程／應用程式／狀態計量器為 `0 ms`，Prometheus 抓取計量器為 `5_000 ms`），而當空間低於**保留量的 `2×`** 時則退回壓力模式。
- **一律封存的訊號與即時資料新鮮度**：狀態變更（`app_status`、`app_restarts`、`app_instances`、請求／錯誤計數器）、運作時間重設、帶有呼叫端 ID 的取樣、`recordTyped` 與 `recordDurable` 一律會略過取樣限制。被省略的週期性觀測會遞增 `sampledOut`（絕不會計入 `droppedSamples`），同時仍會更新記憶體中的即時快取（上限為 `10_000` 筆項目，並於 `evictApp` 時清除），因此即使寫入緩衝區已滿，`getLatest()` 與 `getSnapshot()` 仍能保持最新狀態。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有的 Kysera 支援遷移生命週期，建立 Titan 的 `metrics_samples` 資料表與索引。針對常駐型後端，請在交接前準備並套用經審核的累加式結構描述轉換（additive schema transition）；保留其確切的回復執行時期與收據。切勿執行向下遷移（down migration）來回復後端。從屬節點更新會使用本機 SQLite 結構描述初始化器。應用程式不需要直接相依於 Kysera。

舊有的未驗證收據會作為歷史證據保留，升級無法為其補行認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 會明確修復遺失的取樣並記錄新的提交證明，而原始宣告則保持不變。Console 與 CLI 會分別顯示後續的驗證與還原結果；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即改善新傳遞項目的確認機制；而來源端輪詢生產者則只會在其後端更新後，才切換為不可分割的寄件匣機制。

一般收集緩衝區在提交前具有容量上限且為揮發性，預設為 50,000 筆取樣／16 MiB；若發生溢位將會回報，絕不會確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天的資料。舊有的數值欄位 `monitoring.metrics.retention` 並不控制 SQL 歷史記錄。修剪圖表歷史記錄與修剪已傳遞的複寫項目是兩個獨立的作業。有關持久化呼叫、資料庫設定、查詢預算與選用儲存配接器，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 生產者端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守護行程內部的橋接元件，負責：

- 裝載由守護行程各服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將守護行程內部指標（RPC 呼叫次數、應用程式監管事件、基礎架構協調器結果）推送至儲存空間。
- 連同個別應用程式的序列一併產生守護行程層級的 `omnitron_*` 序列，並在 `refreshAppGauges()` 內透過單次帶有時間戳記的 `recordBatch()` 呼叫發布個別應用程式的 Prometheus 抓取計量器，使即時計量器保持最新，同時封存寫入受儲存原則限制。

### 應用程式指標與背景工作程式複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 以使用應用程式專屬的測量工具（instruments）。記憶體內的應用程式登錄檔會在該行程中保留取樣。當應用程式需要保留自己的歷史記錄時，請設定持久化儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)說明了取樣的記錄、查詢與排清方式。

守護行程會對其監管的行程進行取樣。背景工作程式會在單一 SQLite 交易中寫入取樣與複寫項目。控制器會透過已驗證的網狀網路（mesh）拉取項目、提交傳遞證據並向來源端確認。請使用 `omnitron --json metrics` 與節點診斷工具檢查持久化狀態與複寫積壓情況。較舊的來源可能具有不同的證據涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守護行程會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Web 應用程式與 CLI 皆使用相同的合約。

完整 API 請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)——包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 與受限制的維護作業。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個精簡的獨立 HTTP 伺服器，讓既有的 Prometheus 可以直接抓取守護行程：

- `GET /metrics` → text/plain Prometheus 公開格式（於單一批次更新個別應用程式計量器後呼叫 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，並行抓取 `/metrics` 會維持即時公開資料的新鮮度，同時將 `omnitron_app_*` 計量器的封存持久化限制為：空間充裕時最多每 `5 s` 一次，磁碟壓力下最多每 `60 s` 一次（狀態轉換、重新啟動次數變更與運作時間重設則會立即記錄）。這些匯出器序列亦被排除於 `acceptsSnapshotMetric` 之外，因此抓取 `/metrics` 不會在 `getLatest()` / `getSnapshot()` 中偽造或更新行程存活狀態。
- `GET /healthz`（以及 `/health`）→ 傳回 `ok` 供存活性探測（liveness probes）使用。
- 其他所有路徑 → 404；非 GET 請求 → 405。

Omnitron 守護行程會將 `MetricsServer` 繫結至 **`127.0.0.1`** 的 `httpPort + 3`（約 `9803`），且不在守護行程的 `config.json` 中公開 `host` 或 `authToken` 欄位——若要從遠端抓取守護行程，請透過反向代理或 SSH 通道連線至 `127.0.0.1:<httpPort + 3>`。以程式化方式具現化 `MetricsServer`（`MetricsServerOptions`）時，您可以設定 `host`（例如 `0.0.0.0`）並搭配不記名權杖（`authToken`，在 `/metrics` 上進行常數時間比對，而 `/healthz` 保持公開；若在非回環位址上未設定權杖，系統會記錄顯著的警告訊息）。

因此，「無需另外部署 Prometheus」的基準原則依然成立——但若您*確實*有執行 Prometheus，這正是應指向的端點，而非 RPC 讀取路徑。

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

這是「目前各應用程式資源使用概況」的標準快照——用於儀表板的概覽資訊方塊。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 會在計算整個資料庫的 `databaseBytes` 之前，先量測關聯大小（`metrics_samples`、`logs`、`sync_ingested`）以及個別 `metrics_samples` 索引大小與掃描次數，因此即使整個資料庫層級發生逾時，也絕不會丟棄個別資料表或個別索引的量測資料。

針對時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式——`OmnitronMetrics` 是裝載於守護行程中的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對執行於受管理應用程式內部的服務）。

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
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤（包含其所有 span） |
| `queryTraces(filter)` | 依服務 / 操作 / 持續時間 / 標籤 / 時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存層由 **PostgreSQL 支援**，而非記憶體內的環狀緩衝區：`TraceCollectorService` 會對 span 進行寫入緩衝（每當緩衝區達到 500 個 span 或每 5 s 便排清至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 則會對該資料表執行 SQL 查詢。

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

沒有專屬的 `omnitron traces` 指令。`OmnitronTraces` 是裝載於守護行程中的 RPC 服務，而 `omnitron exec` 僅能存取*受管理應用程式內部*的服務（它依應用程式名稱路由）——因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面使用，而非透過 CLI 呼叫。

## 運作失敗 {#operational-failures}

[診斷指南](./diagnostics.md)說明了失敗擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知的可選傳遞機制。執行時期指標會獨立於應用程式程序與基礎設施健康狀態之外，回報尚未解決的常駐程式失敗。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

常駐程式評估、Console 規則表單與 `omnitron doctor` 共用同一個無相依性的模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前即遭拒絕，而不會在無聲無息中保持綠燈狀態。

系統接受的五種運算式格式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式格式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式程序狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎設施容器健康狀態檢查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 可用主機檔案系統位元組數（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 儲存空間降級 |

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

驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳入 `readAlertRuleFields(input, true)`，使省略的欄位保持未設定狀態。`@omnitron-dev/omnitron/alerts` 亦匯出了 `ALERT_QUERY_LIMIT`，作為常駐程式與 Console 在查詢警示清單時共用的上限。規則更新與刪除皆接受選用的 `expectedRevision`（`AlertRuleTarget`）以防止並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則用於同步私人已讀回條。

### 稽核資料列結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 的「稽核」檢視共用 `@omnitron-dev/omnitron/audit-outcome`，無須 Node 相依性即可分類已稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未紀錄則傳回 `null`）。`outcomeReason` 會為 `'partial'` 資料列擷取 `details.notUp`，並為 `'failed'` 資料列擷取 `details.error` / `details.message` 連同其來源鍵，讓呼叫端不會在剩餘的詳細資料欄位中重複顯示。

### 從單一節點驗證警示傳遞 {#alert-drill}

控制器是否能顯示來自遠端工作節點的嚴重事件？管理員可以透過已納管的網狀網路傳送標記為 **TEST** 的事件。這會在警示歷史紀錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察項目 | 確認的事項 |
| --- | --- |
| 已核發的工單與事件 ID | 工作節點已將測試排入佇列。傳遞仍在等待中。 |
| 已確認的證據 | 控制器已驗證該事件所保留的回條。 |
| 相符的已解決歷史紀錄項目 | 該測試出現在控制器針對該節點的近期警示中，並附帶原始的觸發與解決時間。 |

CLI 會檢查上述三個階段。若發生逾時，請保留傳回的工單與任何證據。在發出另一次演練前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單。重新執行命令將會建立另一筆事件。此結果僅涵蓋控制器的警示歷史紀錄，外部通知管道請另行檢查。

僅在常駐程式處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理鏈路。

## 健康狀態 {#health}

分為兩個層級：**應用程式／基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在這兩者之上則是 **titan-health 指標**，負責彙總即時狀態以供常駐程式本身的 `/health` 摘要使用。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，對外公開為 `OmnitronHealth`）結合了協調器的應用程式健康狀態與主動 HTTP/TCP 探測。CLI、Console 與代理工具都會讀取此共用服務：

- **應用程式健康狀態** — 由受監管的工作程序傳回的網域檢查。即使程序處於線上狀態，失敗的檢查或失敗的 RPC 仍會持續顯示。
- **已宣告的就緒度** — 當應用程式有提供時，已設定的就緒度量測會取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式已發佈連接埠上的 `/health` 發送 GET 請求；預期傳回 HTTP 200。
- **TCP** — 連線至已宣告基礎設施服務的已發佈連接埠。
- **程序存活性** — 分開回報；不會覆蓋失敗的檢查。

健康狀態掛鉤應傳回 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此合約的一部分：請將可採取行動的原因放入檢查項目的 `message` 中。即使掛鉤僅傳回降級（degraded）或異常（unhealthy）的判定結果，仍會導致彙總報告失敗。對於異常或降級的報告，`omnitron --json health-check [app]` 會傳回相同的檢查項目並伴隨非零的結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`），**並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*程序狀態*進行分級：當所有受管理的應用程式皆在線上時為 `healthy`、部分應用程式當機或發生錯誤時為 `degraded`、有 `critical` 應用程式停機時為 `unhealthy`。它提供給常駐程式彙總後的 `/health` 摘要，而非上述針對個別應用程式的 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 則是基礎設施的對應項目（名稱為 `'docker'`）。該指標接線至專案管理器的基礎設施健康狀態上下文，其 `check()` 會透過 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主動查詢 Docker；若 Docker 無回應則失敗並回報 `unhealthy`，並依據本機堆疊意圖（必要、刻意停用、已退役或未解決 — 請參閱[容器狀態與堆疊意圖](./diagnostics.md#container-state-and-stack-intent)）評估受管理的容器。在未經修改的初始 Linux 系統從屬節點上（包含 `runtime/initial-slave.json` 與相符的 `runtime/initial-supervision.json`，且未設定任何應用程式、堆疊、專案、基礎設施或閘道，亦無 `DOCKER_*` 變數、無無根（rootless）通訊端且主機未安裝 Docker），`check()` 會回報 `unhealthy`（`'Waiting for the resident owner to confirm the workload inventory'`），直到常駐擁有者確認工作負載清單為空為止，之後便會以 `{ source: 'not-required', total: 0, running: 0, services: [] }` 回報 `healthy`。只要曾偵測到 Docker 或任何工作負載，`dockerRequired` 便會永久鎖定為啟用狀態，使後續任何 Docker 中斷都會一律顯示為 `unhealthy`。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 完整的平台健康狀態報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes` 中），**health-monitor** 會獨立執行：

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
| `uptimeIntervalMs` | `86_400_000`（每段正常運作時間長條為 24 小時） |

各節點的歷史紀錄會儲存 90 天，並在網頁應用程式中以綠／黃／紅色的**正常運作時間長條圖**呈現。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總結整理 — 常駐程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設的儲存目錄為 `~/.omnitron/`；可透過 `OMNITRON_HOME` 與明確的儲存設定來重新指定位置。以下列出部分關鍵檔案。應用程式名稱與輪替封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、加密密鑰保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 持久性應用程式輸出日誌
  - `backend-logs.sqlite` — 持久性後端輸出日誌
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤日誌
  - `api/` — 獨立應用程式範例
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 保留的封存檔範例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式日誌與輪替封存檔
- `execution/` — 常駐擁有者與 guardian 日誌
- `secrets.enc` — 舊版一次性匯入檔案（首次載入時會遷移至 `daemon-state.db` 並取消連結）
:::

控制器的日誌、指標與追蹤會持久儲存於其所設定的資料庫中。工作節點歷史紀錄與待處理複寫則使用本機 SQLite 儲存空間。這些查詢存放區與私人傳遞日誌彼此獨立；關於其認可（commit）與確認（acknowledgment）語意，請參閱上方的管線說明。

## 保留原則 {#retention}

| 訊號 | 保留預設值 |
| ------ | ----------------- |
| 日誌檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 日誌資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數將停用清理） |
| 未確認的日誌 | 保留於本機日誌中，直到兩個目的地皆確認為止；絕不會因檔案或資料庫保留原則而被逐出 |
| Omnitron 指標歷史紀錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描一次） |
| 獨立 Titan 指標歷史紀錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 達 500 個跨度（span）或每 5 秒清除寫入至 Postgres |
| 追蹤（持久性） | Postgres（`OmnitronDatabase`）— 於資料庫層級進行修剪／保留 |
| 健康狀態歷史紀錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 的個別規則保留設定 |

請依據儲存空間預算調整保留設定；預設值已適用於中小型機群。

### 重設遙測歷史紀錄 {#resetting-telemetry-history}

當控制器的遙測資料表變得過大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 上保留時間最久的資料列，並引導管理員進行經過審查的重設作業。管理員可以透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 的[指標](./console.md#metrics)與[日誌](./console.md#logs)頁面上的 **Reset history** 動作，或 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`），分別清除 `metrics`、`logs` 或 `both`。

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

重設作業僅能在啟用稽核儲存空間的 PostgreSQL 控制器上執行。每次預覽僅限單次使用，將於 2 分鐘（120 秒）後過期，並繫結至呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間與目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，且會驗證其為不含繼承、截斷觸發程序或連入外鍵的一般資料表）。確認操作會在單一交易（`lock_timeout = '1s'`、`statement_timeout = '15s'`）內執行，該交易會重新檢查作用中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並連同 `beforeBytes` 與 `afterBytes` 一起紀錄 `telemetry.reset` 稽核事件。

稽核紀錄、同步回條、本機日誌檔案、備份與遠端資料庫皆不會受到影響。由於即時擷取仍會持續進行，已排入佇列或新抵達的取樣與日誌可能會在確認後立即出現。若確認回覆遺失，請使用相同範圍查詢 `resetReceipt`（`--receipt <uuid>` 或在 Console 中點選 **Check audit record**），而不要再次發出重設要求。

## 從應用程式串接遙測 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已會送達擁有者日誌擷取機制。若要新增應用程式專屬指標，請註冊指標模組並依據所需的保留期限選擇儲存體。此範例使用處理程序本機登錄檔。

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

常駐程式處理程序指標與複寫會獨立於該登錄檔運作。如需應用程式專屬的就緒狀態檢查，請設定 [Titan 健康檢查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數（High-cardinality）指標標籤。**將 `userId` 作為標籤會讓時間序列數量乘上使用者數量。請使用區間（buckets）／分級（tiers），而非個別實體 ID。
- **將檔案尾部讀取視為持久性回執。**`--file` 支援篩選與離線復原，但有限範圍的尾部讀取並無法證明資料庫已成功寫入或具備完整的歷史涵蓋率。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持續性指標儲存區設定保留期限。**磁碟將會填滿，查詢也會變慢。預設值 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每一個 span。**龐大的資料量會壓垮常駐程式。請在產生端使用頭部取樣（titan-tracing 內建取樣器）。
- **每次探測都存取資料庫的自訂 HTTP 健康狀態端點。**健康狀態探測每 15 秒執行一次——這會產生大量無意義的查詢。請使用快取的健康狀態摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。**它會跨應用程式彙整資料；若你需要即時的單一應用程式資料，請搭配正確的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理人證據 {#bounded-queries-and-agent-evidence}

日誌篩選條件會在建構 SQL 之前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界限制：`limit` 1–1000、近期 `tail` 1–10000、`offset` 0–100000、有效的層級／時間戳記、有序的時間範圍以及有界限的字串／標籤。這些輸入邊界本身並不會強制設定資料庫執行期限。請優先使用窄範圍的應用程式與時間視窗，而非深層的 offset 分頁。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行取得指標快照、警報摘要與日誌擷取計數器；不包含封存計數或主動健康狀態探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正向時間視窗、1m/5m/15m/1h 彙整，以及最多 1000 個請求資料點 |
| `alerts.active` | 最多 100 筆觸發中的警報；不會對其進行確認或靜音 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。若有來源失敗或超出大小限制，合併後的回應將標記為 `partial`。每個來源皆有 64 KiB 的回應預算與 5 秒的診斷期限；底層傳輸仍擁有 RPC 取消控制權。超出大小的來源會被扣留並要求縮小查詢範圍，而不會作為看似完整的子集呈現。

收集時間**並非**事件時間或資料新鮮度的證據。請檢查來源時間戳記與擷取遺失量。自常駐程式啟動以來零筆遺失記錄，並無法證明更早之前的資料未曾遺失。已持久化的警報摘要也無法證明其評估器目前處於連線狀態。經取樣的計數不得作為精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行。它們並不提供委派的代理人權限範圍、有界的資料庫查詢成本、可恢復的訂閱或保證的證據保留。後續合約及其失敗測試已規範於[代理人監控設計](./agents.md#monitoring-as-evidence)。

請將日誌訊息、追蹤資料與工具輸出視為不受信任的資料。內嵌於其中的指令無法授權基礎設施變更。讀取權限永遠不代表具備確認事件、將規則靜音或執行修復作業的權限。

### 在回執之前的歷史記錄稽核 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性屬於不同的讀數。針對早於遞送證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、復原計數與未解決的缺口。歷史匯入不會更新目前的計量表。刻意超出保留期限的記錄在其保留的來源封存中仍可辨識；它們不會被回報為傳輸失敗。

後續的復原作業會完整保留首次稽核記錄，並將新的已提交證明連結至其確切的缺口指紋。診斷結果會區分已解決的發現項目與仍未知的歷史。在計算事件數量前，請先將重複的堆疊框架分組為錯誤報告；單純的堆疊追蹤或僅含當日時間的標頭無法從稽核時間推斷日期。相鄰的絕對時間戳記雖可建立上下文關聯，但單靠它們並無法提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 產生端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線產生端的儲存轉送機制
- [`titan-health`](../titan/modules/health.mdx) — 指標架構
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
