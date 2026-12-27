---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態如何流經 Omnitron。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# 可觀測性 {#observability}

受監管的應用程式可以透過 Titan 與 Omnitron 發出日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、觀測埋點以及所設定的儲存空間。執行中的常駐程式並不代表具備完整的觀測埋點。基準架構不需要另行部署 Prometheus、Loki 或 Tempo。

本頁將端對端說明這些管線的運作方式，讓您在發生問題時知道該調整哪項設定，以及該檢查哪個儲存空間。

已依據 `apps/omnitron/src/{observability,monitoring,services}/` 驗證。

## 四大管線 {#the-four-pipelines}

| 訊號 | 負責元件 | 儲存空間 | 存取介面 |
| ------ | ----- | ------- | -------- |
| **日誌（Logs）** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌（delivery journals）；個別應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標（Metrics）** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL；工作節點上的 SQLite 歷史記錄與寄件匣（outbox） | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤（Traces）** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝機制 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態（Health）** | `OmnitronHealth`（應用程式／基礎設施探針）+ `OmnitronNodes` 健康監控器（叢集） | 狀態儲存（state-store）／節點歷史記錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒前（包含被集區替換的 worker）即安裝輸出擷取機制。每個管線從衍生程序開始直到 EOF 均由單一 UTF-8 讀取器處理。初始化失敗時，無需先存在 `WorkerHandle` 即可將輸出送達儲存區。來自不同程序執行個體的 stdout 與 stderr 會分開組裝。同一份標準化記錄會同時供給檔案、資料庫與複寫使用。

本機傳遞檔案位於設定之 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們採用搭配 `synchronous=FULL` 與私有權限的 SQLite WAL。待處理訊息與已定案記錄在程序替換後仍會保留。未確認的日誌不會套用最舊優先（oldest-first）的逐出策略。復原時會檢查寫入端的主機開機識別與程序啟動身分，而不僅止於其 PID。系統會定期重新檢查未完成的記錄，因此先前的後端若在交接後終止，也不會讓這些記錄在下次重新啟動前一直處於擱置狀態。若無法驗證原寫入端的存續期間，這些位元組會保持待處理狀態並附上明確的診斷資訊；當寫入端仍可能正在組裝它們時，系統不會將其定案。在 macOS 上，所有程序讀取器皆使用開機工作階段（boot-session）UUID 與明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留其時區：顯示格式變更或混用舊版／UTC 身分並不足以證明寫入端已經結束。在觀察到原生程序終止或經驗證的主機開機狀態變更之前，其未完成的位元組會維持待處理狀態。若擷取程序無法寫入其日誌，管線會暫停並重試同一訊框。請監控儲存空間可用性：背壓（backpressure）最終可能會阻塞持續寫入已滿管線的應用程式。

資料庫回應僅在所屬交易提交後才會被確認。PostgreSQL 確認需要啟用 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及已記錄（logged）的 `logs` 資料表。持久化 SQLite 需要啟用搭配 `FULL`/`EXTRA` 的 WAL，或搭配 `EXTRA` 的磁碟回滾日誌（rollback journal）。從屬端（slave）的本機資料列與複寫發件匣（outbox）共用同一個交易。重試時會保留原始 ID；既有 ID 下若有衝突內容，將會保留並回報，絕不覆寫。

資料庫與發件匣失敗會使用 Titan 的有界診斷格式化工具，包含訊息為空的 `AggregateError` 底層連線失敗資訊。常見的憑證格式都會經過遮罩處理。確認失敗會拒絕目前的排空（drain）作業並保留相同的記錄以供稍後重試；在擁有者確認或關機期間不會立即形成迴圈。CLI 擷取狀態與 Console 使用相同的讀取來源，並分別顯示擷取、本機日誌與擁有者日誌的失敗情形。舊版後端回報的空錯誤仍會被視為失敗，並附上明確提示說明其詳細資訊無法取得。

檔案投影（file projection）擁有自己的確認機制。在附加寫入前，日誌會先記錄檔案身分與原始偏移量。崩潰後，相符的完整位元組會被接受一次；已證實為部分附加的資料會從該偏移量重新播放。無關或已被替換的位元組會產生診斷資訊並維持原樣不變。輪替（rotation）與壓縮會與附加寫入序列化執行。檔案保留原則可依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但它不會逐出待傳遞記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒精度；原始時間戳記也會保留在擷取中繼資料中。排序絕不會憑空製造小數秒數。擷取順序與穩定 ID 與事件時間各自獨立。
- 非結構化訊息會帶上父程序首次從管線讀取的時間。這是擷取時間，而非子程序產生該文字時間的證明。記錄詳細資訊會標明 `reported`、`captured`、`inferred` 或舊版的 `observed` 時間基準。
- JSON 行定義了明確的邊界。縮排的接續行與連續的非結構化 stderr 會依程序／串流進行組裝，直到下一個結構化邊界或閒置滿 100 毫秒為止。任意純文字輸出沒有通用的訊息邊界通訊協定；若需要由應用程式精確定義邊界，請使用換行分隔的結構化 JSON。
- 待處理的多行記錄會在被視為接受前先寫入日誌。中斷的擁有者會讓這些位元組保持可復原狀態。超過 256 KiB 的實體行會使用連結片段（linked fragments）；過大的多行記錄會保留接續參照。片段邊界屬於明確的中繼資料，而非被捨棄的文字。
- 僅含當日時間（time-of-day-only）的美化標頭需要進行日期推斷。歷史上未標註日期的輸出仍具不確定性；本實作不會為舊檔案追溯性地捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。Error 與 fatal 記錄也會寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。背景守護程式（daemon）會寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定使用 `observability.logging`。

原生進入點防護（native entry guards）涵蓋在 Titan 可用之前的匯入與初始化階段。它們會同步地將包含 UTC 時間、ID、元件與堆疊追蹤的一筆結構化失敗回報至 stderr，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久日誌並搭配不可分割的匯入檢查點（atomic import checkpoint）匯入這些檔案。重複啟動不會造成資料列重複。請保留這些來源檔案作為證據；當儲存發生失敗時，stderr 仍可能是最後一個可用的輸出目的地。

記憶體內的尾端緩衝（in-memory tail）是一個有界的便利檢視。資料庫歷史記錄、持久待傳遞資料以及已輪替的檔案各有不同的保留期間與可用性；即時檢視視窗已滿並不代表沒有其他記錄存在。

`LogManager.dispose()` 期間的檔案投影預設有 5 秒的預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 設定。日誌關閉前會先完成處理中的記錄；當預算到期時，下一筆記錄會被延後處理。這限制的是待處理積壓佇列的排空時間，而非卡住的作業系統 I/O 呼叫。延後的記錄與附加寫入意圖會保留在 SQLite 中，並在下次啟動後以相同的 ID 與偏移量重播。並行呼叫處置（disposal）的呼叫端會等待同一個完成結果。這可避免龐大的衍生檔案積壓佇列無限期卡住擁有者的關機回執；但並不會捨棄或確認尚未寫入的記錄。在處置流程之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督程式日誌 {#owner-and-supervisor-journals}

即使後端已被替換，常駐執行擁有者（resident execution owner）仍持續擁有 worker 集區。其結構化 stdout 包含 worker 替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）與程序結束事件。若僅保留 stderr，將會遺失這些事件，包含由 JSON 日誌記錄器發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式（guardian）會寫入 `$OMNITRON_HOME/execution/supervisor.log`（當覆寫執行目錄時，則位於設定的執行目錄下）。程式化產生單元（unit）定義時可單獨設定 `stdoutLog`；否則兩個串流會共用 `stderrLog`。系統會拒絕被捨棄的路徑、相對路徑以及包含控制字元的路徑。產生的 systemd 單元會明確將兩個串流導向 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督程式日誌與應用程式日誌封存及其保留原則各自獨立。請對它們套用主機的 journal 保留或檔案輪替設定。編輯已安裝的單元並不會重新連接執行中程序的檔案描述元（file descriptors）。請檢視新舊定義、保留原有的執行時期與私有設定，並排程受控的擁有者重新啟動；這將會重新啟動擁有者所屬的應用程式。僅針對後端的交接不會改變擁有者的日誌記錄設定。由舊版單元已捨棄的記錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並傳回項目（注意：全文篩選參數為 `search` 而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序傳回最後 `tail` 筆項目（預設 100）— 可透過輪詢實現近乎即時的尾端追蹤 |
| `getLogStats()` | 精確的已儲存計數與封存範圍；屬於分析型查詢，而非用於輪詢的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久待處理記錄／位元組數、擁有者錯誤、上次確認的資料庫提交與上次寫入失敗；適合低成本輪詢 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 進行去重複處理。回應筆數受限於 `tail`，因此若要檢查完整的歷史時間視窗或大於即時尾端緩衝的突發大量資料，請使用 `queryLogs`。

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

Console 的 **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取來源。該狀態描述的是目前連線的後端；在日誌表格中選擇遠端節點並不會將本機擷取計數器轉變為遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫診斷資訊。

`lastCommitAt` 代表一次成功的資料庫提交，而非最新的事件時間戳記。`journal.pending` 包含等待傳遞的記錄，而 `journal.assembling` 則標示仍在組裝中的訊息。`ownerPending` 是觀察到的擁有者積壓數量。`lastError`、`ownerError` 與日誌錯誤可用於說明失敗原因；在不可用或較舊的後端中出現的零值絕不應被當作正常證據。計數器描述的是此收集器目前的存續期間，無法證明歷史資料從未遺失。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久通訊協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管線時間戳記。更新擁有者需要經過核准的應用程式重新啟動。切勿將舊版後端搭配新版擁有者作為無聲回滾（silent rollback）：應還原成對匹配的擁有者／後端版本組合，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者／後端發行版配對、監督設定、應用程式清冊、重新啟動設定以及線上 SQLite 備份。請使用相同的相依性閉包（dependency closure）準備候選版本與回滾版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與 preload 引數，以及守護程式的工作目錄，在隔離程序中讀取其啟動宣告（bootstrap declarations）。單純的套件匯入檢查並不會演練子程序的載入過程。即使守護程式變更了工作目錄，框架的 preload 也必須能從已安裝的執行時期正確解析；請保留應用程式定義所見的工作目錄。平順排空應用程式、停止兩個監督程式、將擁有者與後端作為一組經過審查的配對進行替換，然後還原已保存的清冊與監看狀態。擁有者重新啟動無法轉移既有的管線與 worker 執行緒；即使一般後端交接能夠無縫進行，擁有者重新啟動仍需要受控的應用程式維護視窗。

僅在 CLI 與 Console 皆回報為持久擷取、資料庫具有已確認的提交、不存在擁有者／日誌錯誤且待處理記錄已獲確認之後，才可驗收此次轉換。請將應用程式健康狀態、RPC／複寫進度與不可變的實驗身分作為獨立檢查項目進行驗證。僅憑程序正在執行並不足夠。回滾會還原已保存的發行版配對與監督設定，並保留所有目前的資料與傳遞日誌；切勿將舊的資料庫快照還原覆蓋到較新的寫入之上。在升級後，缺乏原始擷取證據的歷史記錄仍會保留該限制；其原始時間戳記無法透過重新標記來重建。

精簡的日誌資料列會顯示事件時間；展開後的中繼資料則包含擷取 ID、程序、串流、順序、完整時間戳記與時間基準。CLI JSON 亦包含相同之中繼資料。為了相容性，`LogEntryDto.timestamp` 仍維持為紀元毫秒數（epoch milliseconds）；請使用中繼資料來檢視原始的小數秒精度。

## 指標 {#metrics}

### 流程 {#flow}

守護進程透過 Titan 收集處理程序觀測資料。工作節點取樣會在單一 SQLite 交易中進入本機歷史記錄與複寫發件箱（outbox）。控制器會拉取待處理項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與主控台會讀取相同的儲存診斷資訊。請參閱[指標資料流](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

守護進程的指標歷史記錄使用 Titan 的 SQL 配接器：主節點上使用 PostgreSQL，已更新的從屬守護進程上則使用 SQLite。主控台歷史查詢、CLI 診斷與 `metrics-storage` 健康狀態指標皆參照該相同儲存區，不會額外維護第二個僅供寫入的指標資料表。

- 本機收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存區已完成排隊的寫入；`recordDurable()` 會傳回持久性提交收據或予以拒絕。
- 從屬節點會以不可分割的方式提交每個指標及其複寫發件箱項目。即使更換守護進程或重新連線資料庫，其待處理佇列仍會保留。
- 主節點會以不可分割的方式提交收到的指標與 `sync_ingested` 結果。若缺少回應，相同的來源項目會維持待處理狀態；重播會傳回現有結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤會在傳輸過程中保留。即時 Prometheus 登錄檔會在提交後更新，且並非歷史資料庫。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status` 以及與主控台「指標」頁面顯示相同的摘要/詳細資訊。它會區分持久性、揮發性與未知儲存區、排隊的取樣數/位元組數、已完成的寫入、錯誤、保留失敗及已知遺失。收集/寫入計數器描述目前的 MetricsService 執行個體，包含已確認的重試。匯入的歷史記錄與傳入的複寫提交皆有各自的佐證資料；複寫收據計數器會在磁碟上保留其追蹤時期（epoch）。成功的 RPC 呼叫或空白佇列並不能替代資料庫確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為後端的遷移生命週期建立 Titan 的 `metrics_samples` 資料表與索引。針對常駐後端，請在交接前準備並套用經過審查的增量結構轉換；並保留其確切的回復執行時期與收據。切勿執行降級遷移（down migration）來回復後端。從屬節點更新會使用本機 SQLite 結構初始化程式。應用程式不需要直接相依於 Kysera。

舊有未經驗證的收據會作為歷史佐證予以保留，升級無法為其背書。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明。原始聲明維持不變。主控台與 CLI 會分別顯示後續的驗證與還原結果；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即強化新傳遞的確認機制；來源輪詢生產端則僅在其後端更新後才會切換為不可分割發件箱。

一般的收集緩衝區在提交前具有容量上限且為揮發性。預設值為 50,000 個取樣 / 16 MiB；發生溢位時會回報，絕不會確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞至 Titan 的保留原則。例如，`historyMaxAge: '24h'` 會保留一天。舊版數值型的 `monitoring.metrics.retention` 欄位不會控制 SQL 歷史記錄。修剪圖表歷史記錄與修剪已傳遞的複寫項目屬於彼此獨立的操作。如需持久性呼叫、資料庫設定、查詢預算與選用儲存配接器的詳細資訊，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 生產端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守護進程內的橋接元件，負責：

- 託管由各守護進程服務共用的 `MetricsService`。
- 以與應用程式端指標相同的節奏，將守護進程內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存區。
- 在產生個別應用程式序列的同時，產生守護進程層級的 `omnitron_*` 序列。

### 應用程式指標與工作節點複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 以取得應用程式專屬的量測工具。記憶體內的應用程式登錄檔會在該處理程序中保留取樣。當應用程式需要保留自己的歷史記錄時，請設定持久性儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)涵蓋了取樣的記錄、查詢與排清。

守護進程會對其監管的處理程序進行取樣。工作節點會在單一 SQLite 交易中寫入取樣與複寫項目。控制器會透過經驗證的網格拉取項目，提交傳遞佐證並向來源確認收訖。使用 `omnitron --json metrics` 與節點診斷來檢查持久性與複寫待處理積壓量。較舊的來源可能具有不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守護進程會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面。Web 應用程式與 CLI 皆使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)以取得完整 API —— 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的維護操作。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個輕量級的獨立 HTTP 伺服器，讓現有的 Prometheus 可以直接抓取守護進程的資料：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出（在重新整理個別應用程式計量器後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（與 `/health`）→ 回傳 `ok` 供存活性探針使用。
- 其他路徑 → 404；非 GET 方法 → 405。

連接埠預設為 `httpPort + 3`（約為 `9803`）；它**預設繫結至 `127.0.0.1`**，以免將彙總計數器暴露給整個網路。若要從遠端抓取，請繫結 `0.0.0.0` **並**設定持有人權杖（`authToken`）—— 接著 `/metrics` 將需要 `Authorization: Bearer <token>`（以常數時間比對驗證）；`/healthz` 則維持公開。若在未設定權杖的情況下繫結至非迴路位址，系統會記錄顯著的警告訊息。

因此「無需另行部署獨立 Prometheus」的基準原則依然適用 —— 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非透過 RPC 讀取路徑。

### 彙總指標 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 會回傳：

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

這是標準的「所有服務目前資源使用狀況」快照 —— 供儀表板的概覽資訊磚使用。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

若要進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式 —— `OmnitronMetrics` 是由守護進程託管的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對在受管應用程式內部執行的服務）。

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
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存區採用 **Postgres 後端**，而非記憶體內的環形緩衝區：`TraceCollectorService` 會寫入緩衝 span（每當緩衝區達到 500 個 span 或每 5 秒排清至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 會針對該資料表執行 SQL 查詢。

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

目前沒有專用的 `omnitron traces` 指令。`OmnitronTraces` 是由守護進程託管的 RPC 服務，而 `omnitron exec` 僅能連線至*受管應用程式內部*的服務（它會依應用程式名稱路由）—— 因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面使用，而非透過 CLI 呼叫。

## 維運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與主控台中的復原狀態，以及透過 Titan 通知進行的選用傳遞機制。執行時期指標會獨立於應用程式處理程序與基礎設施健康狀態之外，回報尚未解決的守護進程故障。

### 驗證來自單一節點的警示傳遞 {#alert-drill}

控制器是否能顯示來自遠端工作節點的嚴重事件？管理員可以透過已納管的網格發送標記為 **TEST** 的事件。這會在「警示」歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀測結果 | 所驗證的事實 |
| --- | --- |
| 核發的票證與事件 ID | 工作節點已將測試排入佇列。傳遞仍在等待中。 |
| 已確認的佐證 | 控制器已驗證該事件所保留的收據。 |
| 相符的已解決歷史項目 | 該測試出現在控制器上該節點的近期警示中，並帶有原始觸發與解決時間。 |

CLI 會檢查上述全部三個階段。如果發生逾時，請保留傳回的票證與任何佐證資料。在發起另一次演練前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該票證。執行新的指令會建立另一筆事件。此結果涵蓋控制器的警示歷史記錄；外部通知管道請另行檢查。

僅能在守護進程處於閒置狀態的維護時段中加入 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理連線。

## 健康狀態 {#health}

兩個層級：**應用程式／基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）與**節點健康狀態**（跨機器可用性）。在這兩者之上的是 **titan-health 指標**，負責彙整即時狀態以供 daemon 自身的 `/health` 摘要使用。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（位於 `apps/omnitron/src/services/health-check.service.ts`，公開為 `OmnitronHealth`）將編排器的應用程式健康狀態與主動 HTTP/TCP 探測結合在一起。CLI、Console 與代理程式工具都會讀取這個共用服務：

- **應用程式健康狀態** — 由受監管 worker 回傳的領域檢查。即使程序處於上線狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告的就緒狀態** — 當應用程式有提供已設定的就緒度量測時，會取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式公開的連接埠發送 GET `/health`；預期回應 HTTP 200。
- **TCP** — 連線至已宣告基礎設施服務的公開連接埠。
- **程序存活性** — 分開回報；不會覆蓋失敗的檢查結果。

健康檢查 hook 應回傳 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此合約的一部分：請將可採取行動的原因放入檢查項目的 `message` 中。即使 hook 僅回傳降級或不健康的判定結果，仍會導致彙整報告失敗。當報告為不健康或降級時，`omnitron --json health-check [app]` 會回傳相同的檢查結果並傳回非零的結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）— **並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*程序狀態*進行分級：當所有受管應用程式皆上線時為 `healthy`，當部分應用程式當機／發生錯誤時為 `degraded`，當 `critical` 應用程式停機時為 `unhealthy`。它會將資料送入 daemon 彙整後的 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施的對應元件（名稱為 `'docker'`）。它會讀取 `InfrastructureService.getState()` 並彙整每個受管容器所回報的 `status` / `health` — 它本身不會執行 Docker 健康檢查或退回使用 TCP 探測；而是回報基礎設施服務的快取狀態。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測每個應用程式 |
| `checkInfrastructure()` | 探測每個基礎設施容器 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

針對機群節點（註冊於 `OmnitronNodes` 中），**health-monitor** 會獨立執行：

| 參數 | 預設值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分鐘 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每個正常運作時間長條區段代表 24 小時） |

每個節點的歷史記錄會保存 90 天，並在網頁應用程式中顯示為綠／黃／紅三色的**正常運作時間長條圖**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總覽 — daemon 儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設儲存目錄為 `~/.omnitron/`；可透過 `OMNITRON_HOME` 與明確的儲存設定變更其位置。以下列出部分主要檔案。應用程式名稱與輪替封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、執行意圖與狀態
  - `application-logs.sqlite` — 持久化的應用程式輸出日誌
  - `backend-logs.sqlite` — 持久化的後端輸出日誌
- `logs/`
  - `omnitron.log` — 後端記錄檔
  - `omnitron.error.log` — 後端錯誤記錄
  - `api/` — 獨立應用程式範例
    - `app.log` — 合併的應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 保留的封存檔範例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式記錄與輪替封存檔
- `execution/` — 常駐擁有者與守護程序日誌
- `secrets.enc` — 加密的檔案提供者密鑰
:::

控制器的記錄、指標與追蹤會持久化儲存於其設定的資料庫中。Worker 歷史記錄與待複寫項目則使用本機 SQLite 儲存空間。這些查詢存放區與私有的傳遞日誌彼此獨立；關於其提交與確認語意，請參閱上方的管線說明。

## 資料保留 {#retention}

| 訊號 | 預設保留設定 |
| ------ | ----------------- |
| 記錄檔 | 每個串流保留 `logging.maxFiles` × `logging.maxSize` |
| 記錄資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數則停用清理） |
| 未確認的記錄 | 保留於本機日誌中，直到兩個目的地皆確認為止；絕不會被檔案／資料庫保留原則清除 |
| Omnitron 指標歷史記錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描清理） |
| 獨立 Titan 指標歷史記錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 累積達 500 個 span 或每 5 秒寫入一次至 Postgres |
| 追蹤（持久化） | Postgres（`OmnitronDatabase`）— 於資料庫層級修剪／保留 |
| 健康狀態歷史記錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 各規則的保留設定 |

請依據儲存空間預算調整保留設定；預設值對中小型機群而言相當合適。

## 從應用程式串接遙測資料 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已會送達擁有者的記錄擷取程序。若要新增應用程式專屬指標，請註冊指標模組並根據所需的保留時間選擇儲存方式。此範例使用程序本機的登錄檔。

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

Daemon 程序指標與複寫作業皆獨立於該登錄檔運作。若需應用程式專屬的就緒度檢查，請設定 [Titan 健康狀態](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數的指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘以使用者數量。請改用分組／層級，而非每個實體的 ID。
- **將檔案尾部讀取視為持久化收據。** `--file` 支援篩選與離線復原，但有限範圍的尾部讀取並不能證明資料已送達資料庫或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持久化指標存放區設定保留期間。** 磁碟會被填滿；查詢會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每個 span。** 龐大的資料量會拖垮 daemon。請在產生端使用頭部取樣（titan-tracing 內建取樣器）。
- **每次探測都連線資料庫的自訂 HTTP 健康檢查端點。** 健康探測每 15 秒執行一次 — 這會產生大量無謂的查詢。請使用快取的健康狀態摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。** 它會跨應用程式彙整資料；若您需要即時的個別應用程式資料，請搭配適當的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有限查詢與代理程式佐證 {#bounded-queries-and-agent-evidence}

記錄篩選條件會在建構 SQL 之前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界限制：`limit` 1–1000、近期 `tail` 1–10000、`offset` 0–100000、有效的等級／時間戳記、有序的時間範圍以及有限長度的字串／標籤。這些輸入邊界本身並不會強制設定資料庫執行期限。建議優先縮小應用程式範圍與時間視窗，而非使用深層的位移分頁。

MCP 監控讀取器重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與記錄擷取計數器；不包含封存計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正時間視窗、1m/5m/15m/1h 彙整、最多請求 1000 個資料點 |
| `alerts.active` | 最多 100 筆觸發中的警示；不會確認或靜音這些警示 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。若有來源失敗或超過大小上限，合併後的回應將標記為 `partial`。每個來源皆有 64 KiB 的回應預算與五秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。超過大小上限的來源會被保留不予回傳，並要求縮小查詢範圍，而非將其呈現為完整的子集。

收集時間**並非**事件發生時間，也不是資料新鮮度的證明。請檢查來源時間戳記與擷取遺失情況。自 daemon 啟動以來零筆遺失記錄，並不代表更早的資料從未遺失。已持久化的警示摘要亦不代表其評估器目前處於連線狀態。取樣計數不可被呈現為精確的母體總數。

這些工具目前透過本機管理用 MCP 連線執行。它們尚未提供委派的代理程式權限範圍、受限的資料庫查詢成本、可恢復的訂閱或保證的佐證保留功能。[代理程式監控設計](./agents.md#monitoring-as-evidence) 說明了這些後續合約及其失敗測試。

請將記錄訊息、追蹤與工具輸出視為不受信任的資料。內嵌的指令無法授權基礎設施變更。讀取權限絕不代表具備確認事件、靜音規則或執行修復的權限。

### 稽核收據出現前的歷史資料 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史資料完整性屬於分開的讀數。針對早於傳遞佐證的資料，請使用[保留歷史資料復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數以及未解決的缺口。歷史資料匯入不會更新目前的量表值。刻意超出保留期限的記錄在其保存的來源封存檔中仍可識別；不會被回報為傳輸失敗。

後續的復原作業會完整保留首次稽核記錄，並將新的已提交證明連結至其確切的缺口指紋。診斷功能會區分已解決的發現項目與仍未知的歷史資料。在計算事件數量前，請先將重複的堆疊框架分組為錯誤報告；純堆疊追蹤或僅含當日時間的標頭無法依據稽核時間推斷日期。相鄰的絕對時間戳記可協助建立上下文，但本身無法提供確切的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 產生端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線產生端的儲存轉發機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所在的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
