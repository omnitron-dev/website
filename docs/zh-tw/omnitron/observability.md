---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態訊號如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發出日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、遙測植入與已設定的儲存空間。執行中的常駐程式並不代表已具備完整的遙測植入。基準架構不需要獨立部署 Prometheus、Loki 或 Tempo。

本頁將從頭到尾說明這些管線，讓您在發生問題時知道該調整哪個參數，以及該檢查哪個儲存空間。

已依據 `apps/omnitron/src/{observability,monitoring,services}/` 驗證。

## 四大管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 存取介面 |
| ------ | ----- | ------- | -------- |
| **Logs（日誌）** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌；各應用程式獨立檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **Metrics（指標）** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器端為 PostgreSQL，工作節點端為 SQLite 歷史紀錄與寄件匣 | CLI 與 Console 查詢 `OmnitronMetrics` |
| **Traces（追蹤）** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **Health（健康狀態）** | `OmnitronHealth`（應用程式／基礎設施探針）+ `OmnitronNodes` 健康監控（機群） | state-store／節點歷史紀錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒前安裝輸出擷取機制，包含由集區替換的工作者。從程序建立到 EOF 期間，每個管道皆由一個 UTF-8 讀取器負責處理。即使初始化失敗，也不需要先存在 `WorkerHandle`，輸出即可送達儲存空間。來自不同程序執行個體的 stdout 與 stderr 會分開組裝。同一份標準記錄會同步供應給檔案、資料庫與複寫機制。

本機傳遞檔案位於所設定 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們採用搭配 `synchronous=FULL` 與私有權限的 SQLite WAL 模式。待處理訊息與已完成記錄在程序替換後仍會保留。系統不會對未確認的日誌套用最舊優先清除（eviction）。復原程序會檢查寫入者的主機開機識別與程序啟動身分，而不僅僅是 PID。它會定期重新檢查未完成的記錄，因此先前在交接後終止的後端不會將這些記錄擱置到下一次重新啟動。若無法驗證原始寫入者的生命週期，這些位元組會維持待處理狀態並附上明確的診斷資訊；只要寫入者仍可能在組裝它們，就不會將其標記為已完成。在 macOS 上，所有程序讀取器都會使用開機工作階段 UUID 與明確以 UTC 擷取的程序建立時間戳記。舊版時間戳記並未保留時區資訊：顯示格式變更或混用舊版／UTC 身分並不能證明寫入者已結束。其未完成的位元組會維持待處理狀態，直到觀察到原生程序終止或已驗證的主機開機變更為止。若擷取程序無法寫入其日誌，管道會暫停並重試相同的訊框。請監控儲存空間可用性：背壓最終可能會阻塞持續寫入已滿管道的應用程式。

只有在所屬交易完成提交（commit）後，資料庫回應才會被確認。PostgreSQL 確認需要 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及已記錄日誌的 `logs` 資料表。持久化 SQLite 則需要搭配 `FULL`/`EXTRA` 的 WAL，或搭配 `EXTRA` 的磁碟回滾日誌。從屬節點的本機資料列與複寫外寄佇列共用同一個交易。重試會保留原始 ID；若現有 ID 下出現衝突內容，系統會予以保留並回報，絕不覆寫。

資料庫與外寄佇列失敗會使用 Titan 的有界診斷格式化工具，包含具有空訊息的 `AggregateError` 之底層連線失敗。常見的憑證格式都會進行遮罩處理。失敗的確認會拒絕當前的清空（drain）作業並保留相同記錄供後續重試；在擁有者確認或關閉期間不會立即進入重試迴圈。CLI 接收狀態與 Console 使用相同的讀取來源，並分別顯示接收、本機日誌與擁有者日誌失敗。由較舊版後端回報的空錯誤仍視為失敗，並附帶明確通知說明其詳細資訊無法取得。

檔案投影擁有獨立的確認機制。在附加寫入之前，日誌會記錄檔案身分與原始偏移量。當機後，相符的完整位元組會被一次性接受；經證實的部分附加寫入則會從該偏移量重新播放。無關或被替換的位元組會產生診斷資訊並維持原狀。輪替與壓縮會與附加寫入序列化執行。檔案保留原則可能會依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但它不會清除待傳遞的記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒；原始時間戳記也會保留在擷取中繼資料中。排序絕不會自行產生小數秒。擷取序號與穩定 ID 與事件時間各自獨立。
- 非結構化訊息會帶有父程序從管道首次讀取的時間。那是擷取時間，而非子程序產生該文字的時間證明。記錄明細會標示 `reported`、`captured`、`inferred` 或舊版 `observed` 時間。
- JSON 行（JSON lines）定義了明確的邊界。縮排延續行與連續的非結構化 stderr 會依程序／串流進行組裝，直到下一個結構化邊界或閒置滿 100 ms 為止。任意純文字輸出沒有通用的訊息邊界通訊協定；若需要由應用程式定義的精確邊界，請使用換行分隔的結構化 JSON。
- 待處理的多行記錄在被視為已接受之前，會先寫入日誌。中斷的擁有者會讓這些位元組保持可復原狀態。超過 256 KiB 的實體行會使用連結片段；過大的多行記錄會保留延續參照。片段邊界是明確的中繼資料，而非被捨棄的文字。
- 僅含當日時間的美化標頭需要推斷日期。歷史上未標註日期的輸出仍屬不確定；此實作不會追溯並為舊檔案捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式則會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。Error 與 fatal 記錄也會寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。背景服務會寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定請使用 `observability.logging`。

原生進入點防護涵蓋在 Titan 可用之前的匯入與初始化作業。它們會同步將一筆包含 UTC 時間、ID、元件與堆疊的結構化失敗報告輸出至 stderr，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久化日誌並搭配不可分割的匯入檢查點來匯入這些檔案。重複啟動不會重複產生資料列。請保留這些來源檔案作為證據；當儲存空間發生故障時，stderr 仍可能是最後可用的輸出目的地。

記憶體內尾端檢視是一個有界的便利檢視介面。資料庫歷史記錄、持久化待傳遞項目與輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表沒有其他記錄存在。

`LogManager.dispose()` 期間的檔案投影預設擁有 5 秒的預算時間，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 設定。正在處理中的記錄會在日誌關閉前完成；當預算時間到期時，下一筆記錄會被延後處理。這限制的是待處理積壓佇列的排空時間，而非卡住的作業系統 I/O 呼叫。延後的記錄與附加意圖會保留在 SQLite 中，並在下次啟動後以相同的 ID 與偏移量重新播放。並行呼叫處置（disposal）的呼叫端會等待同一項完成作業。這可避免龐大的衍生檔案積壓無限期拖住擁有者的關閉回執；它並不會捨棄或確認尚未寫入的記錄。在處置流程之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督者日誌 {#owner-and-supervisor-journals}

即使後端被替換，常駐執行擁有者仍持續擁有工作者集區。其結構化 stdout 包含工作者替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）與程序結束事件。若僅保留 stderr，將會遺失這些事件，包含由 JSON 日誌記錄器發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程序則寫入 `$OMNITRON_HOME/execution/supervisor.log`（若有覆寫執行目錄，則位於所設定的執行目錄下）。以程式化方式產生單元定義時可設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。系統會拒絕被捨棄的路徑、相對路徑以及含控制字元的路徑。產生的 systemd 單元會明確將兩個串流都導向 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督者日誌與應用程式日誌封存檔及其保留原則相互獨立。請對它們套用主機的 journal 保留原則或檔案輪替機制。編輯已安裝的單元不會重新連接正在執行程序的檔案描述元。請檢視新舊定義、保留原有的執行時期與私有設定，並排程一次受控的擁有者重新啟動；這會重新啟動該擁有者所屬的應用程式。僅執行後端交接並不會變更擁有者的日誌記錄設定。已被較舊單元捨棄的記錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並回傳項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序回傳最後 `tail` 筆項目（預設 100 筆）— 可輪詢以進行近乎即時的尾端追蹤 |
| `getLogStats()` | 精確的已儲存筆數與封存範圍；屬於分析型查詢，而非輪詢用的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久化待處理記錄數／位元組數、擁有者錯誤、最後確認的資料庫提交與最後寫入失敗；輪詢成本低 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非推送訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 去除重複項目。回應受 `tail` 上限限制，因此若要檢視完整的歷史視窗或大於即時尾端大小的突發流量，請使用 `queryLogs`。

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

Console 的 **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取結果。該狀態描述的是已連線的後端；在日誌表格中選取遠端節點並不會將本機接收計數器變成遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫診斷資訊。

`lastCommitAt` 代表成功的資料庫提交時間，而非最新的事件時間戳記。`journal.pending` 包含等待傳遞的記錄，而 `journal.assembling` 則標示仍在組裝中的訊息。`ownerPending` 是觀察到的擁有者積壓數量。`lastError`、`ownerError` 與日誌錯誤可用於說明失敗原因；不可用或較舊後端中的零值絕不會被用來取代證據。計數器描述的是此收集器的生命週期，並非歷史資料從未遺失的證明。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久化通訊協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管道時間戳記。更新擁有者需要經過核准的應用程式重新啟動。請勿將舊版後端搭配新版擁有者作為無聲回滾：應還原成對匹配的擁有者／後端組合，並保留所有日誌。

在替換舊版擁有者之前，請先儲存確切的擁有者／後端版本配對、監督設定、應用程式清單、重新啟動設定以及線上 SQLite 備份。請以相同的相依性閉包準備候選版本與回滾版本。在停止應用程式之前，請先使用候選版本、主機實際的 Node 執行檔與預載入引數，以及背景服務的工作目錄，在隔離程序中讀取其啟動宣告。僅進行套件匯入檢查並不會測試子程序載入流程。即使背景服務變更其工作目錄，框架預載入項目也必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。請優雅地排空應用程式、停止兩個監督者、將擁有者與後端作為一組經過審查的配對進行替換，然後還原已儲存的清單與監看狀態。擁有者重新啟動無法轉移現有的管道與工作者執行緒；即使一般的後端交接能無縫進行，它仍需要受控的應用程式維護時段。

只有在 CLI 與 Console 均回報為持久化擷取、資料庫已有確認提交、沒有擁有者／日誌錯誤且待處理記錄皆已確認後，才可驗收此次轉換。請將應用程式健康狀況、RPC／複寫進度與不可變的實驗身分視為獨立項目分別驗證。僅有程序在執行並不足夠。回滾會還原已儲存的版本配對與監督設定，同時保留所有目前的資料與傳遞日誌；切勿將舊的資料庫快照還原並覆蓋較新的寫入資料。缺少原始擷取證據的歷史記錄在升級後仍會保有該限制；無法透過重新標記它們來重建其原始時間戳記。

精簡日誌資料列會顯示事件時間；展開後的中繼資料包含擷取 ID、程序、串流、序號、完整時間戳記與時間基準。CLI JSON 亦包含相同的中繼資料。`LogEntryDto.timestamp` 為維持相容性仍保持為 Epoch 毫秒數；若要檢視原始的小數精度，請檢視中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

守護行程透過 Titan 收集行程觀測資料。工作節點的取樣資料會在單一 SQLite 交易中寫入本機歷史記錄與複寫待發佇列（replication outbox）。控制節點會拉取待處理的項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 會讀取相同的儲存診斷資訊。請參閱[指標資料流程](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

守護行程的指標歷史記錄使用 Titan 的 SQL 配接器：主節點上使用 PostgreSQL，而更新後的從屬守護行程則使用 SQLite。Console 歷史查詢、CLI 診斷工具以及 `metrics-storage` 健康狀態指標皆參照該同一儲存區，不會另外維護僅供寫入的第二張指標資料表。

- 本機收集呼叫會將量測資料排入佇列。`flush()` 會確認所選儲存空間已完成佇列中的寫入作業；`recordDurable()` 則會傳回持久化提交回執或拒絕。
- 從屬節點會以原子方式提交每筆指標及其複寫待發佇列項目。其待處理佇列在守護行程替換與資料庫重新連線後仍會保留。
- 主節點會以原子方式提交接收到的指標與 `sync_ingested` 結果。若遺失回應，相同的來源項目會維持待處理狀態；重播時會傳回既有的結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會保留。即時的 Prometheus 登錄檔會在提交後更新，但它並非歷史資料庫。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及與 Console「指標（Metrics）」頁面顯示相同的摘要與詳細資訊。CLI 與 Console 皆透過來自 `@omnitron-dev/omnitron/metrics-storage-reading` 的 `metricsStorageReading(status, now?)` 來解讀 `MetricsStorageStatus`，並傳回 `{ severity, summary, detail }`。它能區分持久化、揮發性與未知的儲存空間、佇列中的取樣數／位元組數、已完成的寫入、錯誤、保留失敗（包含延遲的 PostgreSQL vacuum／WAL／時間預算處理週期）以及已知的遺失。收集／寫入計數器描述當前的 MetricsService 執行個體，包含已確認的重試。匯入的歷史記錄與傳入的複寫提交皆有各自的佐證；複寫回執計數器會在磁碟上保留其追蹤時期（tracking epoch）。成功的 RPC 呼叫或空的佇列都不能取代資料庫的確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為基礎的遷移生命週期，建立 Titan 的 `metrics_samples` 資料表與索引。針對常駐後端，請在交接前準備／套用經審查的增量結構描述轉換，並保留其確切的復原執行時期與回執。請勿執行向下遷移來復原後端。從屬節點更新會使用本機 SQLite 結構描述初始化程式。應用程式不需要直接相依於 Kysera。

舊的未驗證回執會作為歷史佐證保留下來，升級無法替其認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明，而原始宣告保持不變。Console 與 CLI 會分開顯示後續的驗證／復原狀態；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即改善新傳遞的確認機制；來源輪詢生產者則僅在後端更新後才會切換為原子待發佇列。

一般的收集緩衝區在提交前具有容量上限且為揮發性。預設值為 50,000 筆取樣／16 MiB；溢位會被回報，絕不會被確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞至 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天。舊版的數值型欄位 `monitoring.metrics.retention` 並不會控制 SQL 歷史記錄。清除圖表歷史記錄與清除已傳遞的複寫項目屬於不同的作業。有關持久化呼叫、資料庫設定、查詢預算與選用儲存配接器，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 生產者端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守護行程內的橋接器，負責：

- 託管由守護行程服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將守護行程內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存區。
- 在各應用程式的指標數列旁產生守護行程層級的 `omnitron_*` 數列。

### 應用程式指標與工作節點複寫 {#application-metrics-and-worker-replication}

針對應用程式專屬的測量工具，請匯入 `TitanMetricsModule`。記憶體內應用程式登錄檔會在該行程中保留取樣。當應用程式需要保留自己的歷史記錄時，請設定持久化儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)說明了取樣的記錄、查詢與清除排空。

守護行程會對其監管的行程進行取樣。工作節點會在單一 SQLite 交易中寫入取樣與複寫項目。控制節點會透過已驗證的網狀網路拉取項目、提交傳遞佐證並向來源確認。請使用 `omnitron --json metrics` 與節點診斷工具來檢查持久化狀態與複寫待處理積壓。較舊的來源可能具有不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守護行程會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面。Web 應用程式與 CLI 皆使用相同的合約。

完整的 API 請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)——包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限制的維護作業。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個小型的獨立 HTTP 伺服器，讓現有的 Prometheus 能直接抓取守護行程的指標：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出（在重新整理各應用程式的儀表數值後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（與 `/health`）→ `ok` 供存活探針使用。
- 其他路徑 → 404；非 GET 請求 → 405。

連接埠預設為 `httpPort + 3`（約 `9803`）；它**預設繫結至 `127.0.0.1`**，以避免彙總計數器暴露於整個網路。若要從遠端抓取，請繫結至 `0.0.0.0` **並**設定 Bearer 權杖（`authToken`）——此時 `/metrics` 會要求提供 `Authorization: Bearer <token>`（採用常數時間比對）；`/healthz` 則維持公開。若在未設定權杖的情況下繫結至非迴路位址，將會記錄醒目的警告。

因此，「無需另外部署 Prometheus」的基準原則依然成立——但如果您*確實*有執行 Prometheus，這正是您應指向的端點，而非 RPC 讀取路徑。

### 彙總指標 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 會傳回：

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

這是標準的「目前各元件使用狀況」快照——由儀表板的概覽資訊方塊所使用。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

若需進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式——`OmnitronMetrics` 是由守護行程託管的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對在受管應用程式內部執行的服務）。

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
| `ingestBatch({spans})` | 推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤（包含其所有 span） |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存區**以 Postgres 為後端**，而非記憶體內環狀緩衝區：`TraceCollectorService` 會寫入緩衝區暫存 span（每當緩衝區達到 500 個 span 或每 5 秒會排空寫入至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 則會對該資料表執行 SQL 查詢。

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

目前沒有專用的 `omnitron traces` 指令。`OmnitronTraces` 是由守護行程託管的 RPC 服務，而 `omnitron exec` 僅能存取*受管應用程式內部*的服務（依應用程式名稱路由）——因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面取用，而非從 CLI 呼叫。

## 營運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的選用傳遞。執行時期指標會獨立於應用程式行程與基礎設施健康狀態之外，回報尚未解決的守護行程故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守護行程評估、Console 規則表單以及 `omnitron doctor` 共用單一無相依性的模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前即被拒絕，而不會在背景中靜默顯示為正常。

可接受的五種運算式形式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式形式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式行程狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎設施容器健康狀態檢查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 可用的主機檔案系統位元組數（`>`、`<`、`>=`、`<=`） |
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

驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，使省略的欄位維持缺省狀態。

### 稽核記錄結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 稽核檢視共用 `@omnitron-dev/omnitron/audit-outcome`，以便在不依賴 Node 的情況下分類受稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未記錄則傳回 `null`）。`outcomeReason` 會為 `'partial'` 資料列擷取 `details.notUp`，並為 `'failed'` 資料列擷取 `details.error` / `details.message`，同時附帶來源鍵，以免呼叫端在剩餘的詳細資料欄位中重複顯示。

### 從單一節點驗證警示傳遞 {#alert-drill}

控制節點能否顯示來自遠端工作節點的嚴重事件？管理員可以透過已加入的網狀網路傳送標記為 **TEST** 的事件。這會在警示歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察項目 | 所代表的狀態 |
| --- | --- |
| 已核發的票證與事件 ID | 工作節點已將測試排入佇列，傳遞作業仍在等待中。 |
| 已確認的佐證 | 控制節點已驗證該事件所保留的回執。 |
| 相符的已解決歷史項目 | 該測試會出現在控制節點針對該節點的近期警示中，並帶有原始觸發與解決時間。 |

CLI 會檢查上述全部三個階段。若發生逾時，請保留傳回的票證與任何佐證。在發起另一次演練之前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該票證；重新執行指令會建立另一筆事件。此結果涵蓋控制節點的警示歷史記錄，外部通知管道請另行檢查。

僅在維護時段且守護行程處於閒置狀態時才加上 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理連結。

## 健康狀態 {#health}

分為兩個層級：**應用程式／基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在這兩者之上則設有 **titan-health 指標**，負責彙總背景服務本身 `/health` 摘要的即時狀態。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（位於 `apps/omnitron/src/services/health-check.service.ts`，對外公開為 `OmnitronHealth`）結合了協調器的應用程式健康狀態與主動 HTTP/TCP 探測。CLI、Console 與代理程式工具都會讀取這個共用服務：

- **應用程式健康狀態** — 由受監管的工作者（worker）回傳的領域檢查結果。即使行程處於上線狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告式就緒狀態** — 當應用程式提供設定好的就緒狀態測量時，將取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式公開的連接埠發送 GET `/health`；預期回應 HTTP 200。
- **TCP** — 連線至所宣告基礎設施服務的公開連接埠。
- **行程存活性（Process liveness）** — 分開回報；不會覆寫失敗的檢查結果。

健康檢查勾點應回傳 `{ status, checks: [{ name, status, message }] }`。自訂 `details` 欄位不屬於此合約的一部分：請將可採行行動的原因寫入檢查項目的 `message` 中。若勾點僅回傳降級（degraded）或不健康（unhealthy）的判定結果，仍會導致整體彙總報告失敗。對於不健康或降級的報告，`omnitron --json health-check [app]` 會回傳相同的檢查結果並附上非零的結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）— **並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*行程狀態*評級：當所有受管應用程式皆上線時為 `healthy`，部分崩潰或發生錯誤時為 `degraded`，當 `critical` 應用程式停機時為 `unhealthy`。它會將資料提供給背景服務彙總後的 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施的對應元件（名稱為 `'docker'`）。它會讀取 `InfrastructureService.getState()`，並彙總每個受管容器回報的 `status`／`health` — 它本身不會執行 Docker 健康檢查，也不會退回使用 TCP 探測，而是回報基礎設施服務的快取狀態。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes`），**health-monitor** 會獨立執行：

| 參數 | 預設值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分鐘 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每個運行時間長條區段為 24 小時） |

每個節點的歷史紀錄會保存 90 天，並在網頁應用程式中顯示為綠／黃／紅三色的**運行時間長條圖（uptime bars）**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 整合總覽 — 背景服務儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設儲存目錄為 `~/.omnitron/`；可透過 `OMNITRON_HOME` 與明確的儲存設定重新指定位置。以下列出部分主要檔案。應用程式名稱與輪替歸檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、執行意圖與狀態
  - `application-logs.sqlite` — 耐久性應用程式輸出日誌（journal）
  - `backend-logs.sqlite` — 耐久性後端輸出日誌（journal）
- `logs/`
  - `omnitron.log` — 後端紀錄檔
  - `omnitron.error.log` — 後端錯誤紀錄
  - `api/` — 獨立應用程式範例
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 保留的輪替歸檔範例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式紀錄檔與輪替歸檔
- `execution/` — 常駐擁有者與守護者日誌（journal）
- `secrets.enc` — 加密的檔案提供者密鑰
:::

控制器紀錄檔、指標與追蹤資料會持久化儲存於其設定的資料庫中。工作者歷史紀錄與待抄寫資料則使用本機 SQLite 儲存空間。這些查詢存放區與私有的傳遞日誌（delivery journal）彼此獨立；有關其提交與確認語意，請參閱上方的管線說明。

## 保留原則 {#retention}

| 訊號 | 預設保留設定 |
| ------ | ----------------- |
| 紀錄檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 紀錄資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數將停用清除） |
| 未確認的紀錄 | 保留於本機日誌中直到兩個目的地皆確認為止；絕不會被檔案／資料庫保留原則逐出 |
| Omnitron 指標歷史 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描清理） |
| 獨立 Titan 指標歷史 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每累積 500 個 span 或每 5 秒寫入至 Postgres |
| 追蹤（持久化） | Postgres（`OmnitronDatabase`）— 於資料庫層進行修剪／保留 |
| 健康歷史 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 各規則的保留設定 |

請依據儲存空間預算調整保留設定；預設值已適用於中小型機群。

## 從應用程式串接遙測資料 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已經會傳送至擁有者的紀錄擷取管線。若要新增應用程式專屬指標，請註冊指標模組並根據所需的保留時間選擇儲存方式。此範例使用行程內（process-local）的登錄檔。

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

背景服務行程指標與抄寫會獨立於該登錄檔之外運作。針對應用程式專屬的就緒狀態檢查，請設定 [Titan 健康狀態](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數（High-cardinality）指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘上使用者數量。請改用分組（bucket）或層級（tier），而非個別實體 ID。
- **將檔案尾部讀取（tail）視為持久化收據。** `--file` 支援篩選與離線復原，但有限範圍的 tail 並不能證明資料庫已成功寫入或涵蓋完整歷史紀錄。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持久化指標存放區設定保留期限。** 磁碟會被寫滿，查詢也會變慢。預設值 `'7d'` 是合理的選擇。
- **以 100% 取樣率追蹤每個 span。** 龐大的資料量會壓垮背景服務。請在產生端使用頭部取樣（head sampling，titan-tracing 內建取樣器）。
- **自訂 HTTP 健康端點在每次探測時查詢資料庫。** 健康探測每 15 秒執行一次 — 這會產生大量無意義的查詢。請使用快取的健康摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。** 它會跨應用程式進行彙總；若你需要即時的個別應用程式資料，請搭配適當的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理程式證據 {#bounded-queries-and-agent-evidence}

紀錄篩選條件會在建構 SQL 之前於收集器中驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界限制：`limit` 為 1–1000、近期 `tail` 為 1–10000、`offset` 為 0–100000、有效的層級／時間戳記、有序的時間範圍，以及受限的字串／標籤長度。這些輸入邊界本身並不會強制設定資料庫執行逾時。相較於深度的 offset 分頁，建議使用較窄的應用程式與時間視窗。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與紀錄擷取計數器；不包含歸檔計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正數時間視窗、1m/5m/15m/1h 彙總，以及最多 1000 個請求資料點 |
| `alerts.active` | 最多 100 筆觸發中的警示；不會對其進行確認或靜音 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與耗時。只要有一個來源失敗或超過大小限制，合併後的回應就會標記為 `partial`。每個來源皆有 64 KiB 的回應預算與五秒的診斷期限；底層傳輸層仍負責控制 RPC 取消。超過大小的來源會被保留不予回傳，並要求縮小查詢範圍，而不會將不完整的子集呈現出來。

收集時間**並非**事件發生時間，也不是資料新鮮度的證明。請檢查來源時間戳記與擷取遺失狀況。自背景服務啟動以來遺失紀錄為零，並不代表更早期的資料從未遺失。持久化的警示摘要亦不代表其評估器目前處於連線狀態。經過取樣的計數不得被當作精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行。它們尚未提供委派的代理程式權限範圍、有界的資料庫查詢成本、可恢復的訂閱機制或保證的證據保留。有關後續合約及其失敗測試，請參閱[代理程式監控設計](./agents.md#monitoring-as-evidence)。

請將紀錄訊息、追蹤資料與工具輸出視為不受信任的資料。內嵌的指令無法授權變更基礎設施。讀取權限絕不代表擁有確認事件、將規則靜音或執行修復動作的權限。

### 稽核收據之前的歷史資料 {#auditing-history-before-receipts}

目前的抄寫健康狀態與歷史完整性屬於不同的讀數。針對早於傳遞證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷功能會顯示相同的來源涵蓋範圍、驗證時間、還原計數與未解決的缺口。歷史匯入不會更新目前的量表（gauge）數值。刻意超出保留期限的紀錄仍可在其保留的來源歸檔中識別；它們不會被回報為傳輸失敗。

後續的復原作業會完整保留第一次稽核結果，並將新的已提交證明連結至其精確的缺口指紋。診斷資訊會區分已解決的發現與仍未知的歷史資料。在計算事件數量之前，請先將重複的堆疊訊框分組為錯誤報告；單純的堆疊追蹤或僅包含當日時間的標頭無法從稽核時間推斷日期。相鄰的絕對時間戳記可協助建立上下文，但本身無法提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 產生端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 針對離線產生端的儲存轉發機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
