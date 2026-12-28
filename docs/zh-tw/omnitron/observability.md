---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態如何在 Omnitron 中流動。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# 可觀測性 {#observability}

受監督的應用程式可以透過 Titan 與 Omnitron 發出日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、監測植入（instrumentation）以及設定的儲存空間。執行中的常駐程式（daemon）並不代表具備完整的監測配置。基本架構不需要額外部署 Prometheus、Loki 或 Tempo。

本頁將完整說明這些管線的端對端運作，讓您在發生問題時知道該調整哪項設定，以及該檢查哪個儲存空間。

已依據 `apps/omnitron/src/{observability,monitoring,services}/` 驗證。

## 四大管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌（delivery journals）；各應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL；工作節點（workers）上的 SQLite 歷史記錄與寄件匣（outbox） | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`)，具備寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式／基礎架構探針）+ `OmnitronNodes` 健康監控器（節點機隊） | 狀態存放區／節點歷史記錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒狀態前就安裝輸出擷取機制，包含由集區（pool）替換的工作程序（workers）。從程序產生到 EOF 為止，每個管線（pipe）都由一個 UTF-8 讀取器處理。即使初始化失敗，在輸出寫入儲存空間之前也不需要存在 `WorkerHandle`。來自不同程序執行個體的 stdout 與 stderr 會分別進行組裝。同一份標準記錄會同時提供給檔案、資料庫與複寫機制使用。

本機傳遞檔案位於設定的 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們使用搭配 `synchronous=FULL` 與私有權限的 SQLite WAL 模式。待處理訊息與已定案記錄在程序替換後仍會保留。系統不會對未確認的日誌套用最舊優先（oldest-first）淘汰機制。復原機制會檢查寫入端的主機開機與程序啟動身分識別，而不僅僅是其 PID。它會定期重新檢查未完成的記錄，因此先前的後端若在交接後終止，這些記錄不會被擱置到下次重新啟動。若無法驗證原始寫入端的生命週期，這些位元組會維持待處理狀態並附上明確的診斷訊息；在寫入端可能仍在組裝資料時，系統不會將其定案。在 macOS 上，所有程序讀取器都會使用開機工作階段（boot-session）UUID 與明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留時區：呈現方式變更或混合舊版／UTC 身分識別並不足以證明寫入端已結束。其未完成的位元組會維持待處理狀態，直到觀察到原生程序終止或確認主機已重新開機為止。若擷取程序無法寫入其日誌檔（journal），系統會暫停管線並重試相同的訊框（frame）。請監控儲存空間的可用性：背壓（backpressure）最終可能會阻塞持續向已滿管線寫入資料的應用程式。

只有在封閉交易（enclosing transaction）認可（commit）之後，資料庫回應才會被確認（acknowledge）。PostgreSQL 的確認需要 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及具備記錄功能的 `logs` 資料表。持久化 SQLite 則需要搭配 `FULL`/`EXTRA` 的 WAL，或是搭配 `EXTRA` 的磁碟復原日誌（disk rollback journal）。從屬節點（slave）的本機資料列與複寫寄件匣共用同一個交易。重試時會保留原始 ID；既有 ID 下的衝突內容會被保留並回報，絕不會被覆寫。

資料庫與寄件匣失敗會使用 Titan 的有界診斷格式器（bounded diagnostic formatter），包含訊息為空的 `AggregateError` 底層連線失敗資訊。常見的憑證格式會被遮蔽（redact）。確認失敗會拒絕當前的排空作業（drain），並保留相同記錄供稍後重試；在擁有者確認或關機期間不會立即進入迴圈重試。CLI 擷取狀態與 Console 使用相同的讀取結果，並分別顯示擷取、本機日誌（local-journal）與擁有者日誌（owner-journal）的失敗狀態。較舊後端回報的空白錯誤仍會被視為失敗，並附帶明確通知說明其詳細資訊無法取得。

檔案投影（file projection）擁有獨立的確認機制。在附加寫入前，日誌（journal）會記錄檔案身分識別與原始偏移量（offset）。當發生當機後，相符的完整位元組會被接受一次；經證實的部分附加寫入則會從該偏移量重新播放。不相關或已被替換的位元組會觸發診斷訊息並保持原狀。檔案輪替（rotation）與壓縮會與附加寫入作業循序執行（serialized）。檔案保留機制可能會依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔案，但不會淘汰待處理的傳遞記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒；原始時間戳記也會保留在擷取中繼資料（metadata）中。排序機制絕不會自行捏造小數秒數。擷取順序與穩定 ID 會與事件時間分開處理。
- 非結構化訊息會帶入父程序首次從管線讀取的時間。這代表擷取時間，而非子程序產生該文字的證明時間。記錄詳細資料會標示為 `reported`、`captured`、`inferred` 或舊版的 `observed` 時間。
- JSON 行定義了明確的訊息邊界。縮排的接續行與連續的非結構化 stderr 會依每個程序／串流進行組裝，直到出現下一個結構化邊界或閒置達 100 ms 為止。任意純文字輸出並沒有通用的訊息邊界協定；請使用以換行符號分隔的結構化 JSON，以取得精確的應用程式自訂邊界。
- 待處理的多行記錄在被視為已接受之前會先寫入日誌（journal）。中斷的擁有者會讓這些位元組保持可復原狀態。超過 256 KiB 的實體行會使用連結片段（linked fragments）；過大的多行記錄則會保留接續參照。片段邊界屬於明確的中繼資料，而非被捨棄的文字。
- 僅包含當日時間的漂亮標頭（pretty headers）需要進行日期推斷。沒有日期的歷史輸出仍屬於不確定狀態；此實作不會追溯性地為舊檔案捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式則會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。error 與 fatal 等級的記錄也會寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。常駐程式會寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定則透過 `observability.logging` 指定。

原生進入點防護（native entry guards）涵蓋在 Titan 可用之前的匯入與初始化階段。它們會同步向 stderr 回報一筆包含 UTC 時間、ID、元件與堆疊資訊的結構化失敗記錄，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久日誌搭配原子匯入檢查點（atomic import checkpoint）匯入這些檔案。重複啟動並不會重複產生該筆資料列。請保留這些來源檔案作為佐證；發生儲存空間故障時，stderr 仍可能是最後可用的輸出目的地。

記憶體內尾端檢視（in-memory tail）是一個有界的便利檢視介面。資料庫歷史記錄、持久性待傳遞資料與已輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表沒有其他記錄存在。

在 `LogManager.dispose()` 期間的檔案投影預設有五秒的時間預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 進行設定。執行中的記錄會在日誌關閉前完成；當預算到期時，下一筆記錄會被延後處理。這限制的是待處理積壓資料的排空時間，而非卡住的作業系統 I/O 呼叫。被延後的記錄與附加寫入意圖（append intents）會保留在 SQLite 中，並在下次啟動後以相同的 ID 與偏移量重新播放。並行呼叫處置（disposal）的呼叫端會等待同一個完成結果。這可防止龐大的衍生檔案積壓無限期拖延擁有者的關機回條（shutdown receipt）；它並不會捨棄或確認尚未寫入的記錄。在處置流程之外明確呼叫 `flush()` 時，仍會等待檔案投影完成。

### 擁有者與監督者日誌 {#owner-and-supervisor-journals}

常駐執行擁有者（resident execution owner）即使在後端被替換時仍保有工作執行緒池（worker pools）的所有權。
其結構化 stdout 包含工作程序替換原因（`max_lifetime`、
`request_count`、`memory_limit`、`memory_warning`）與程序結束事件。若只保留
stderr 將會遺失這些事件，包含 JSON 日誌器所發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，
擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端
守護程序（backend guardian）則寫入 `$OMNITRON_HOME/execution/supervisor.log`（若有覆寫設定，則位於已設定的
執行目錄下）。程式化的單元渲染可能會設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。遭捨棄的路徑、
相對路徑以及包含控制字元的路徑皆會被拒絕。產生的 systemd 單元會
明確將兩個串流路由至日誌（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督者日誌與應用程式日誌封存
及其保留原則相互獨立。請對其套用主機日誌保留設定或檔案輪替。
編輯已安裝的單元並不會重新連接執行中程序的檔案描述子（file descriptors）。
請檢視新舊定義、保留原有的執行時期與私有
組態，並排程受控的擁有者重新啟動；這將會重新啟動擁有者所屬的
應用程式。僅限後端的交接（handoff）不會改變擁有者的日誌記錄。已被較舊單元
捨棄的紀錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並回傳項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序回傳最後 `tail` 筆項目（預設 100）— 可透過輪詢實現近即時追蹤（tailing） |
| `getLogStats()` | 精確的已儲存筆數與封存範圍；屬於分析性查詢，而非用於輪詢的健康檢查 |
| `getIngestionStats()` | 擷取能力、耐久待處理紀錄／位元組數、擁有者錯誤、最後確認的資料庫提交與最後寫入失敗；輪詢成本低 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非
推播訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 進行去重複（deduplicate）。回應受限於 `tail`，因此若要檢視完整的歷史時間區間或大於即時追蹤數量的突發紀錄，請使用 `queryLogs`。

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

Console **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀數。本機啟動的 stdout/stderr 檔案也可透過 `OmnitronLogs.readLocalLaunchLogs(...)` 讀取。此狀態描述的是目前連線的後端；在日誌表格中選取遠端節點並不會將本機擷取（ingestion）計數器轉換為遠端證據。請檢視節點複寫診斷資訊以確認遠端傳遞路徑。

`lastCommitAt` 代表一次成功的資料庫提交，而非最新的事件時間戳記。`journal.pending` 包含等待傳遞的紀錄，而 `journal.assembling` 則標示仍在組合中的訊息。`ownerPending` 為觀測到的擁有者待處理積壓量。`lastError`、`ownerError` 與日誌錯誤說明了失敗原因；在無法使用或較舊後端中的零值絕不可被視為證據。計數器描述的是此收集器生命週期內的狀況，並不證明歷史資料從未遺失。

`capture: legacy-owner` 明確表示執行中的擁有者缺少耐久協定（durable protocol）。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管線（pipe）時間戳記。更新擁有者需要經核准的應用程式重新啟動。切勿將舊版後端搭配新版擁有者作為無聲回復（silent rollback）：應還原相符的擁有者／後端配對，並保留所有日誌。

在替換舊版擁有者之前，請先儲存確切的擁有者／後端發行版本配對、
監督組態、應用程式清冊、重新啟動組態以及線上
SQLite 備份。請使用相同的相依性閉包（dependency closure）準備候選版本與回復版本。
在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預先載入（preload）引數，以及
背景服務（daemon）的工作目錄，在隔離程序中讀取應用程式的啟動宣告（bootstrap declarations）。僅進行套件匯入檢查並不會驗證
子程序載入行為。即使背景服務變更其工作目錄，框架預先載入項目也必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。
接著平穩排空（drain）應用程式、停止兩個監督者、將擁有者與後端
作為經審查的單一配對進行替換，然後還原已儲存的清冊與監看狀態。擁有者
重新啟動無法轉移現有的管線與工作執行緒；即使一般的後端交接可無縫進行，擁有者重啟仍需要受控的應用程式維護時段。

唯有在 CLI 與 Console 皆回報為耐久擷取、資料庫
已有確認的提交、不存在擁有者／日誌錯誤且待處理紀錄均已獲得確認後，才可驗收此次轉換。請將應用程式健康狀態、RPC／複寫進度以及不可變的
實驗身分識別（experiment identities）作為獨立項目分別驗證。僅有程序正在執行是不夠的。
回復操作會還原已儲存的發行版本配對與監督組態，並保留
所有目前的資料與傳遞日誌；切勿將舊的資料庫快照還原並覆蓋
較新的寫入資料。沒有原始擷取證據的歷史紀錄在升級後仍保有該限制；
無法透過重新標記來重建其原始時間戳記。


精簡日誌資料列會顯示事件時間；展開後的中繼資料則包含擷取 ID、程序、串流、序號、完整時間戳記與時間基準（time basis）。CLI JSON 亦包含相同之中繼資料。為了相容性，`LogEntryDto.timestamp` 仍維持為紀元毫秒（epoch milliseconds）；若需檢視原始的小數精度，請查閱中繼資料。

## 指標 {#metrics}

### 資料流 {#flow}

常駐程式會透過 Titan 收集行程觀測資料。工作節點取樣會在單一 SQLite 交易中進入本地歷史紀錄與複寫寄件匣。控制節點會拉取待處理項目，並將產生的歷史紀錄寫入 PostgreSQL。CLI 與 Console 會讀取相同的儲存空間診斷資訊。請參閱[指標資料流](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

常駐程式的指標歷史紀錄使用 Titan 的 SQL 配接器：主節點使用 PostgreSQL，已更新的從屬常駐程式使用 SQLite。Console 歷史紀錄查詢、CLI 診斷與 `metrics-storage` 健康狀態指標皆參照該同一儲存庫，不會維護第二份僅供寫入的指標資料表。

- 本地收集呼叫會將量測資料排入佇列。`flush()` 會確認所選儲存空間已完成佇列中的寫入作業；`recordDurable()` 會傳回持久化的提交收據，或在失敗時拒絕。
- 從屬節點會以不可分割的方式提交每個指標及其複寫寄件匣項目。其待處理佇列在常駐程式替換與資料庫重新連線後仍會保留。
- 主節點會以不可分割的方式提交接收到的指標與 `sync_ingested` 結果。遺失回應會使同一來源項目維持待處理狀態；重播則會傳回現有結果而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中會完整保留。即時 Prometheus 登錄檔會在提交後更新，且並非歷史紀錄資料庫。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及與 Console Metrics 頁面顯示相同的摘要/詳細資訊。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 來解譯 `MetricsStorageStatus`，傳回 `{ severity, summary, detail }`。它會區分持久化、揮發性與未知儲存空間、排隊中的取樣數/位元組數、已完成寫入數、錯誤、保留失敗（包含延遲的 PostgreSQL vacuum/WAL/時間預算通道）以及已知遺失。收集/寫入計數器描述的是目前的 MetricsService 執行個體，包含已確認的重試。匯入的歷史紀錄與傳入的複寫提交皆有各自的佐證資料；複寫收據計數器會在磁碟上保留其追蹤紀元（epoch）。成功的 RPC 呼叫或空佇列並不能替代資料庫確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有基於 Kysera 的遷移生命週期建立 Titan 的 `metrics_samples` 資料表與索引。對於常駐後端，請在交接前準備/套用經審查的新增式結構描述轉換；保留其確切的回復執行時期與收據。請勿執行降級遷移（down migration）來回復後端。從屬節點更新會使用本地 SQLite 結構描述初始化程式。應用程式不需要直接相依於 Kysera。

舊的未驗證收據會作為歷史佐證資料保留，升級並無法認證它們。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 會明確修復遺失的取樣並記錄新的提交證明。原始聲明維持不變。Console 與 CLI 會分開顯示後續的驗證/還原結果；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即改善新傳遞的確認機制；來源輪詢產生器僅在其後端更新後，才會切換為不可分割的寄件匣模式。

一般的收集緩衝區在提交前具有容量上限且為揮發性。預設為 50,000 筆取樣 / 16 MiB；溢位會被回報，絕不會被確認為已持久化。圖表歷史紀錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天。舊版的數值欄位 `monitoring.metrics.retention` 不會控制 SQL 歷史紀錄。修剪圖表歷史紀錄與修剪已傳遞的複寫項目是分開的操作。如需持久性呼叫、資料庫設定、查詢預算與選用儲存配接器的詳細資訊，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 產生器端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是常駐程式內的橋接器，負責：

- 託管由常駐程式服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將常駐程式內部指標（RPC 呼叫次數、應用程式監管事件、基礎架構協調器結果）推送至儲存空間。
- 產生常駐程式層級的 `omnitron_*` 時間序列，以及各應用程式的時間序列。

### 應用程式指標與工作節點複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 以使用應用程式專屬的測量工具。記憶體內的應用程式登錄檔會在該行程中保留取樣。當應用程式需要保留自己的歷史紀錄時，請設定持久化儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx) 涵蓋了記錄、查詢與清除緩衝取樣的說明。

常駐程式會對其監管的行程進行取樣。工作節點會在單一 SQLite 交易中寫入取樣與複寫項目。控制節點透過已驗證的網狀網路（mesh）拉取項目、提交傳遞佐證資料並向來源確認。請使用 `omnitron --json metrics` 與節點診斷資訊來檢查持久化狀態與複寫待處理量。較舊的來源可能具有不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

常駐程式會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Web 應用程式與 CLI 使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx) 以取得完整 API — 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 及受限的維護操作。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個小型的獨立 HTTP 伺服器，讓現有的 Prometheus 可以直接抓取常駐程式的指標：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出（在重新整理各應用程式量表後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 回傳 `ok` 供存活探測（liveness probes）使用。
- 其他任何路徑 → 404；非 GET 請求 → 405。

連接埠預設為 `httpPort + 3`（約 `9803`）；它**預設繫結至 `127.0.0.1`**，以避免彙總計數器暴露在整個網路中。若要遠端抓取，請繫結至 `0.0.0.0` **並**設定 bearer 權杖（`authToken`）— `/metrics` 隨後將需要 `Authorization: Bearer <token>`（以固定時間比對）；`/healthz` 則維持公開。若在未設定權杖的情況下繫結至非迴路位址，將會記錄明顯的警告。

因此「無需部署額外 Prometheus」的基準原則依然成立 — 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非 RPC 讀取路徑。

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

這是標準的「目前資源使用狀況」快照 — 用於儀表板的概覽資訊方塊。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

針對時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式 — `OmnitronMetrics` 是常駐程式託管的服務，因此無法透過 `omnitron exec`（其目標為受管應用程式內執行的服務）存取。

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

儲存空間**由 Postgres 支援**，而非記憶體內的環形緩衝區：`TraceCollectorService` 會寫入緩衝 span（每當緩衝區達到 500 個 span 或每 5 秒清除並寫入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 則會針對該資料表執行 SQL 查詢。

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

目前沒有專屬的 `omnitron traces` 指令。`OmnitronTraces` 是常駐程式託管的 RPC 服務，而 `omnitron exec` 僅能存取*受管應用程式內部*的服務（依應用程式名稱路由）— 因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面使用，而非透過 CLI。

## 營運故障 {#operational-failures}

[診斷指南](./diagnostics.md) 說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的選用傳遞。執行時期指標會獨立於應用程式行程與基礎架構健康狀態之外，回報未解決的常駐程式故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

常駐程式評估、Console 規則表單與 `omnitron doctor` 共用單一無相依性模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前即遭到拒絕，而不會悄無聲息地顯示為正常綠燈。

可接受的五種運算式形式（`ALERT_EXPRESSION_FORMS`，彙整於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式形式 | 規則類型（`alertRuleTypeOf`） | 含義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式行程狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體閾值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎架構容器健康狀態檢查 |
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

驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，使省略的欄位保持未提供狀態。`@omnitron-dev/omnitron/alerts` 亦匯出 `ALERT_QUERY_LIMIT`，這是常駐程式與 Console 跨平台警示清單查詢所使用的共用上限。規則更新與刪除皆接受選用的 `expectedRevision`（`AlertRuleTarget`）以防範並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則用於同步私人已讀回條。

### 稽核資料列結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 稽核檢視表共用 `@omnitron-dev/omnitron/audit-outcome`，以在不依賴 Node 的情況下分類受稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未記錄則傳回 `null`）。`outcomeReason` 會為 `'partial'` 資料列擷取 `details.notUp`，為 `'failed'` 資料列擷取 `details.error` / `details.message` 以及來源鍵，使呼叫端不會在剩餘的詳細欄位中重複顯示它。

### 驗證來自單一節點的警示傳遞 {#alert-drill}

控制節點能否顯示來自遠端工作節點的嚴重事件？管理員可透過已註冊加入的網狀網路傳送標記為 **TEST** 的事件，這會將真實事件寫入警示歷史紀錄。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察項目 | 所確認的狀態 |
| --- | --- |
| 已核發的工單與事件 ID | 工作節點已將測試排入佇列。傳遞仍在待處理中。 |
| 已確認的佐證資料 | 控制節點已驗證該事件保留的收據。 |
| 相符的已解決歷史項目 | 該測試出現在控制節點針對該節點的近期警示中，並帶有原始觸發與解決時間。 |

CLI 會檢查全部三個階段。若發生逾時，請保留傳回的工單與任何佐證資料。在發出另一次演練前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單；新的指令會建立另一個事件。此結果涵蓋控制節點的警示歷史紀錄；請另行檢查外部通知管道。

僅在常駐程式處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理連線。

## 健康狀態 {#health}

包含兩個層級：**應用程式／基礎架構健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在這兩者之上還有 **titan-health 指標**，負責為守護行程自身的 `/health` 摘要彙整即時狀態。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 公開）結合了協調器的應用程式健康狀態與主動的 HTTP/TCP 探測。CLI、Console 與代理工具都會讀取這個共用服務：

- **應用程式健康狀態** — 由受監督工作行程傳回的領域檢查。即使程序處於線上狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告的就緒狀態** — 當應用程式提供設定好的就緒狀態測量時，會取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式公開連接埠上的 `/health` 發送 GET 請求；預期回應 HTTP 200。
- **TCP** — 連線至已宣告基礎架構服務的公開連接埠。
- **程序存活性** — 獨立回報；不會覆蓋失敗的檢查。

健康檢查勾點應傳回 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此契約的一部分：請將可採取行動的原因放入檢查項目的 `message` 中。即使勾點僅傳回降級（degraded）或不良（unhealthy）的判定結果，仍會導致彙總報告失敗。對於不良或降級的報告，`omnitron --json health-check [app]` 會傳回相同的檢查結果以及非零的結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）— **並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*程序狀態*進行分級：當所有受管理的應用程式皆在線時為 `healthy`、部分當機或發生錯誤時為 `degraded`、當 `critical` 應用程式停止運作時為 `unhealthy`。它會將結果送入守護行程的彙總 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎架構的對應元件（名稱為 `'docker'`）。它會讀取 `InfrastructureService.getState()` 並彙總每個受管理容器回報的 `status` / `health` — 它本身不會執行 Docker 健康檢查，也不會退回使用 TCP 探測；它僅回報基礎架構服務的快取狀態。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎架構容器 |
| `checkAll()` | 完整平台健康狀態報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes` 中），**health-monitor** 會獨立執行：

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
| `uptimeIntervalMs` | `86_400_000`（每個運作時間長條區段為 24 小時） |

每個節點的歷史資料會儲存 90 天，並在網頁應用程式中以綠色／黃色／紅色的**運作時間長條**呈現。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總覽 — 守護行程儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設儲存目錄為 `~/.omnitron/`；可透過 `OMNITRON_HOME` 與明確的儲存設定將其重新定位。以下顯示部分選定檔案。應用程式名稱與輪替封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地登錄檔、加密密鑰保險庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 持久性應用程式輸出日誌
  - `backend-logs.sqlite` — 持久性後端輸出日誌
- `logs/`
  - `omnitron.log` — 後端記錄
  - `omnitron.error.log` — 後端錯誤
  - `api/` — 獨立應用程式範例
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 保留的封存檔範例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式記錄與輪替封存檔
- `execution/` — 常駐擁有者與守護者日誌
- `secrets.enc` — 舊版一次性匯入檔案（在首次載入時遷移至 `daemon-state.db` 並解除連結）
:::

控制器記錄、指標與追蹤會持久儲存於其設定的資料庫中。工作行程歷史記錄與待複寫項目則使用本地 SQLite 儲存體。這些查詢儲存區與私密傳遞日誌相互獨立；有關其提交與確認語意，請參閱上方的管線說明。

## 保留策略 {#retention}

| 訊號 | 預設保留規則 |
| ------ | ----------------- |
| 記錄檔案 | 每個串流 `logging.maxFiles` × `logging.maxSize` |
| 記錄資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數時停用清理） |
| 未確認的記錄 | 保留於本地日誌中直到兩個目的地皆確認；絕不會被檔案／資料庫保留規則驅逐 |
| Omnitron 指標歷史 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描一次） |
| 獨立 Titan 指標歷史 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每累積 500 個 span 或每 5 秒刷新至 Postgres |
| 追蹤（持久性） | Postgres（`OmnitronDatabase`）— 於資料庫層進行修剪／保留 |
| 健康狀態歷史 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 每個規則的保留設定 |

請調整保留策略以符合儲存空間預算；預設值適用於中小型機群。

## 從您的應用程式連接遙測 {#wiring-telemetry-from-your-apps}

受監督應用程式的 stdout 與 stderr 已經會傳送至擁有者記錄擷取。若要新增應用程式專屬指標，請註冊指標模組並根據所需的保留期限選擇儲存體。此範例使用程序本地登錄檔。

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

守護行程程序指標與複寫會獨立於該登錄檔之外運作。針對應用程式專屬的就緒狀態檢查，請設定 [Titan 健康檢查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數（high-cardinality）指標標籤。** 將 `userId` 作為標籤會使序列數量乘以使用者數量。請改用區間（buckets）／層級（tiers），而非個別實體 ID。
- **將檔案尾部讀取視為持久性收據。** `--file` 支援篩選器與離線復原，但有限的尾部讀取無法證明資料庫已成功傳遞或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **持久性指標儲存區未設定保留策略。** 磁碟會被寫滿，查詢也會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每個 span。** 龐大的資料量會拖垮守護行程。請在生產者端使用頭部取樣（titan-tracing 內建取樣器）。
- **每次探測都連線資料庫的自訂 HTTP 健康檢查端點。** 健康探測每 15 秒執行一次 — 這會產生大量無意義的查詢。請改用快取的健康狀態摘要。
- **將 `getMetrics()` 作為高頻率呼叫。** 它會跨應用程式進行彙總；若您需要即時的個別應用程式資料，請搭配正確的篩選器查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理證據 {#bounded-queries-and-agent-evidence}

記錄篩選器會在建構 SQL 之前於收集器中進行驗證，因此 CLI、Console 與 RPC 消費者共用相同的邊界限制：`limit` 1–1000、近期 `tail` 1–10000、`offset` 0–100000、有效的等級／時間戳記、有序的時間範圍以及有界的字串／標籤。這些輸入邊界本身並不會強制施加資料庫執行逾時限制。建議優先使用較窄的應用程式與時間視窗，而非深度位移分頁。

MCP 監控讀取器重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與記錄擷取計數器；不包含封存計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正向時間視窗、1m/5m/15m/1h 彙總、最多請求 1000 個資料點 |
| `alerts.active` | 最多 100 個觸發中的警示；不會確認或靜音這些警示 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。失敗或過大的來源會使組合結果成為 `partial`。每個來源擁有 64 KiB 的回應預算與 5 秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。過大的來源會被保留並要求縮小範圍，而不會作為完整子集呈現。

收集時間**並非**事件時間或新鮮度的證據。請檢查來源時間戳記與擷取遺失量。自守護行程啟動以來零筆遺失記錄，並不能證明較早的資料從未遺失。已持久儲存的警示摘要，並不能證明其評估器目前處於連線狀態。不得將取樣計數呈現為精確的母體總數。

這些工具目前透過本地管理用 MCP 連線執行。它們尚未提供委派代理範圍、有界資料庫查詢成本、可恢復訂閱或保證的證據保留。[代理監控設計](./agents.md#monitoring-as-evidence)規範了後續的這些契約及其失敗測試。

請將記錄訊息、追蹤與工具輸出視為不受信任的資料。內嵌的指令無法授權基礎架構變更。讀取權限絕不代表擁有確認事件、靜音規則或執行修復的權限。

### 稽核收據之前的歷史資料 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性是彼此獨立的讀數。針對早於傳遞證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數與未解決缺口。歷史匯入不會更新目前的量表（gauge）數值。刻意超出保留期限的記錄仍可在其保留的來源封存檔中識別；它們不會被回報為傳輸失敗。

後續的復原作業會保留首次稽核的完整內容，並將新的已提交證明連結至其確切的缺口指紋。診斷資訊會區分已解決的發現項目與仍然未知的歷史資料。在計算事件數量前，請先將重複的堆疊框架分組為錯誤報告；純粹的堆疊追蹤或僅含當日時間的標頭無法從稽核時間推斷日期。相鄰的絕對時間戳記可建立上下文，但本身無法提供確切的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生產者端詳細資訊
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線生產者的儲存轉發機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所在的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
