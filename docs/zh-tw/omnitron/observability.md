---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態如何在 Omnitron 中流動與處理。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發出日誌、指標、追蹤和健康狀態訊號。可用的訊號取決於應用程式模組、遙測植入（instrumentation）以及所設定的儲存空間。守護行程正在執行並不代表已完成完整的遙測植入。基準組態不需要另外部署獨立的 Prometheus、Loki 或 Tempo。

本頁將端對端說明這些管線，讓您在發生問題時知道該調整哪個設定旋鈕，以及該檢查哪個儲存位置。

已針對 `apps/omnitron/src/{observability,monitoring,services}/` 進行驗證。

## 四條管線 {#the-four-pipelines}

| 訊號 | 擁有者 | 儲存空間 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌（Logs）** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 傳遞日誌（delivery journal）；各應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標（Metrics）** | `MetricsBridge`、Titan 儲存空間與 `OmnitronSync` | 控制器上的 PostgreSQL，工作者節點上的 SQLite 歷史記錄與寄件匣（outbox） | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤（Traces）** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態（Health）** | `OmnitronHealth`（應用程式/基礎設施探測）+ `OmnitronNodes` 健康監控（叢集機群） | state-store / 節點歷史記錄中的滾動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 日誌 {#logs}

### 擷取、持久性與重播 {#capture-persistence-and-replay}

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

Titan PM 會在進入就緒狀態前就安裝輸出擷取機制，包含由資源池替換的工作者程序。每個管線從產生程序到 EOF 都由單一 UTF-8 讀取器負責處理。即使初始化失敗，在輸出送達儲存空間之前也不需要存在 `WorkerHandle`。來自不同程序實例的 stdout 與 stderr 會分開組裝。同一份標準化記錄會同步寫入檔案、資料庫與複寫機制。

本機傳遞檔案位於已設定的 Omnitron 儲存目錄下，分別為 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們採用 SQLite WAL 搭配 `synchronous=FULL` 與私有權限設定。待處理訊息與已定案記錄在程序替換後仍會保留。未確認（unacknowledged）的日誌不會套用最舊優先（oldest-first）的逐出機制。復原機制會檢查寫入端的主機開機識別與程序啟動識別，而不僅僅是 PID。它會定期重新檢查未完成的記錄，因此先前的後端若在交接後終止，這些記錄也不會被擱置到下次重新啟動。若無法驗證原寫入端的生命週期，這些位元組會維持待處理狀態並附上明確的診斷訊息；在寫入端仍可能正在組裝記錄時，系統不會將其定案。在 macOS 上，所有程序讀取器皆使用開機工作階段 UUID（boot-session UUID）與明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留時區資訊：顯示格式的變更或混合舊版／UTC 的識別資訊並不足以證明寫入端已經退出。其未完成的位元組會持續維持待處理狀態，直到偵測到原生程序終止或確認主機已重新開機為止。若擷取端無法寫入其日誌檔（journal），管線將會暫停並重試相同的訊框（frame）。請務必監控儲存空間可用性：背壓（backpressure）最終可能會阻塞持續向已滿管線寫入的應用程式。

資料庫回應只有在所屬交易（transaction）提交後才會獲得確認。PostgreSQL 確認需要啟用 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on`，以及具備完整日誌記錄（logged）的 `logs` 資料表。持久性 SQLite 則需要搭配 `FULL`/`EXTRA` 的 WAL 模式，或搭配 `EXTRA` 的磁碟回滾日誌（rollback journal）。從屬節點（slave）的本機資料列與複寫寄件匣共用同一個交易。重試作業會保留原始 ID；若現有 ID 下出現衝突內容，系統會予以保留並回報，絕不覆寫。

資料庫與寄件匣失敗會使用 Titan 的有界診斷格式器（bounded diagnostic formatter），包含訊息為空的 `AggregateError` 底層連線失敗資訊。常見的憑證格式都會進行遮罩處理。失敗的確認會拒絕目前的排空（drain）作業並保留相同記錄供稍後重試；在擁有者確認或關機期間不會立即形成迴圈。CLI 擷取狀態與 Console 使用相同的讀取來源，並分別顯示擷取（ingestion）、本機日誌（local-journal）與擁有者日誌（owner-journal）的失敗狀況。較舊的後端所回報的空白錯誤仍視為失敗，並會附上明確通知說明其詳細資訊無法取得。

檔案投影（file projection）擁有獨立的確認機制。在附加寫入之前，日誌會記錄檔案識別資訊與原始位移量（offset）。當發生當機後，相符的完整位元組只會被接受一次；經證實為部分寫入的內容則會從該位移量重新播放。無關或已被替換的位元組會觸發診斷並保持原樣不動。輪替（rotation）與壓縮作業會與附加寫入序列化執行。檔案保留原則可能會依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但不會逐出待傳遞的記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒精度；原始時間戳記也會保留在擷取中繼資料中。排序機制絕不會自行捏造小數秒數。擷取順序與穩定 ID 皆與事件時間相互獨立。
- 非結構化訊息會帶有父程序首次從管線讀取的時間。這代表擷取時間，而非子程序產生該文字的確切時間證明。記錄詳細資訊會標明 `reported`、`captured`、`inferred` 或舊版的 `observed` 時間。
- JSON 行定義了明確的訊息邊界。縮排延續行與連續的非結構化 stderr 會依程序／串流分別組裝，直到下一個結構化邊界出現或閒置達 100 ms 為止。任意純文字輸出並沒有通用的訊息邊界協定；若需要應用程式精確定義的邊界，請使用以換行符號分隔的結構化 JSON。
- 待處理的多行記錄必須先寫入日誌檔（journal），才會被視為已接受。若擁有者遭到中斷，這些位元組仍可復原。超過 256 KiB 的實體行會使用連結片段（linked fragments）；過大的多行記錄則會保留接續參照（continuation reference）。片段邊界屬於明確的中繼資料，而非被捨棄的文字。
- 僅包含當日時間的格式化標頭需要進行日期推論。歷史上未標註日期的輸出仍維持不確定狀態；此實作不會追溯為舊檔案捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。錯誤與嚴重錯誤（fatal）記錄也會同時寫入 `error.log`。JSON 檔案包含 `_omnitron` 擷取中繼資料。守護行程則會寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式可透過 `observability.logging` 進行覆寫。

原生進入點防護（native entry guards）涵蓋 Titan 尚未就緒前的匯入與初始化階段。它們會同步向 stderr 回報一筆包含 UTC 時間、ID、元件與堆疊追蹤（stack）的結構化失敗記錄，並在 `$OMNITRON_HOME/data/startup-failures` 下保留私有來源檔案。下一個正常運作的後端會透過其持久性日誌（durable journal）搭配不可分割（atomic）的匯入檢查點來匯入這些檔案。重複啟動並不會導致資料列重複。請保留這些來源檔案作為佐證；當儲存空間發生故障時，stderr 仍可能是最後唯一可用的輸出目的地。

記憶體內的 tail 檢視僅為有界的便利檢視介面。資料庫歷史記錄、持久性待傳遞佇列與已輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表不存在其他記錄。

在 `LogManager.dispose()` 期間執行檔案投影預設具有五秒鐘的時間預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 進行設定。進行中的記錄會在日誌關閉前完成；當時間預算到期時，下一筆記錄會被延後處理。此機制限制的是積壓佇列的排空時間，而非卡住的作業系統 I/O 呼叫。被延後的記錄與附加寫入意圖仍會保留在 SQLite 中，並在下次啟動後以相同的 ID 與位移量重新播放。並行呼叫處置（disposal）的呼叫端會等待同一次完成作業。這可避免龐大的衍生檔案積壓記錄無限期拖延擁有者的關機回執；同時也不會丟棄或提前確認尚未寫入的記錄。在處置流程之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督程式日誌 {#owner-and-supervisor-journals}

即使在後端被替換時，常駐執行擁有者仍持續擁有工作者集區（worker pools）。其結構化標準輸出（stdout）包含工作者替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）與行程結束資訊。若僅保留標準錯誤輸出（stderr），將會遺失這些事件，包含由 JSON 日誌記錄器發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式則會寫入 `$OMNITRON_HOME/execution/supervisor.log`（當有覆寫設定時，則位於設定的執行目錄下）。以程式化方式算繪單元（unit）時可設定獨立的 `stdoutLog`；否則兩個串流將共用 `stderrLog`。遭捨棄的路徑、相對路徑以及含控制字元的路徑都會被拒絕。產生的 systemd 單元會明確地將兩個串流都導向 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督程式日誌與應用程式日誌封存檔及其保留原則各自獨立。請對其套用主機 journal 保留設定或檔案輪替（file rotation）。編輯已安裝的單元並不會重新連接執行中行程的檔案描述子。請檢視新舊定義、保留原本的執行時期與私有設定，並排程受控的擁有者重新啟動；此操作會重新啟動該擁有者的應用程式。僅進行後端交接時，擁有者的日誌記錄不會改變。已遭舊版單元捨棄的記錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並傳回項目（注意：全文篩選參數為 `search`，而非 `grep`；請搭配 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序傳回最後 `tail` 筆項目（預設 100）——透過輪詢實現近乎即時的日誌追蹤 |
| `getLogStats()` | 精確的已儲存筆數與封存範圍；此為分析查詢，而非輪詢用的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久性待處理記錄／位元組數、擁有者錯誤、最後確認的 DB 提交與最後寫入失敗資訊；輪詢成本低 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依據列 ID 去除重複項目。回應筆數受限於 `tail`，因此若要檢查完整的歷史時間區間或大於即時追蹤緩衝區的突發流量，請使用 `queryLogs`。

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

Console 的 **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取結果。本機啟動時的 stdout/stderr 檔案也可透過 `OmnitronLogs.readLocalLaunchLogs(...)` 讀取。該狀態描述的是已連線的後端；在日誌資料表中選取遠端節點，並不會將本機擷取計數器轉換為遠端證據。若需查看遠端傳遞路徑，請檢查節點複寫診斷資訊。

`lastCommitAt` 代表一次成功的資料庫提交，而非最新事件的時間戳記。`journal.pending` 包含等待傳遞的記錄，而 `journal.assembling` 則標示仍在組裝合併中的訊息。`ownerPending` 是觀測到的擁有者待處理積壓量。`lastError`、`ownerError` 與 journal 錯誤說明失敗原因；在無法使用或較舊的後端中出現的零值，絕不能被當作沒有問題的證據。計數器僅描述此收集器生命週期內的狀況，並不證明歷史資料從未遺失。

`capture: legacy-owner` 明確表示執行中的擁有者缺乏持久性協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管線時間戳記。更新擁有者需要經過核准的應用程式重新啟動。切勿將舊版後端搭配新版擁有者作為靜默回復：應還原成對匹配的擁有者／後端組合，並保留所有日誌。

在替換舊版擁有者之前，請先保存確切的擁有者／後端發行版本配對、監督設定、應用程式清冊、重新啟動設定與線上 SQLite 備份。請使用相同的相依性閉包準備候選版本與回復版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預先載入引數，以及守護程式的工作目錄，在隔離行程中讀取應用程式的啟動宣告。僅進行套件匯入檢查並不足以測試子行程載入行為。即使守護程式變更了其工作目錄，框架的預先載入仍必須從已安裝的執行時期解析；請保留應用程式定義所見的目錄。
請優雅地排空應用程式、停止兩個監督程式、將擁有者與後端作為一組經過審查的配對同時替換，然後還原先前保存的清冊與監看狀態。擁有者重新啟動無法轉移現有的管線與工作者執行緒；即使一般後端交接是無縫的，擁有者替換仍需要受控的應用程式維護時段。

只有在 CLI 與 Console 回報持久性擷取、資料庫有已確認的提交、擁有者／日誌錯誤皆不存在且待處理記錄已被確認後，才可驗收此次轉換。請將應用程式健康狀態、RPC／複寫進度與不可變實驗身分作為獨立項目分別驗證。僅有行程在執行並不足夠。回復時應還原先前保存的發行版本配對與監督設定，並保留所有目前資料與傳遞日誌；切勿以舊的資料庫快照覆寫較新的寫入資料。缺乏原始擷取證據的歷史記錄在升級後仍會保有該限制；無法透過重新標記這些記錄來重建其原始時間戳記。

精簡日誌列會顯示事件時間；展開後的中繼資料則包含擷取 ID、行程、串流、序號、完整時間戳記與時間基準。CLI JSON 也包含相同之中繼資料。為保持相容性，`LogEntryDto.timestamp` 仍維持以 epoch 毫秒表示；若需檢查原始的小數精度，請參閱中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

守護程式透過 Titan 收集處理程序觀測資料。背景工作節點的取樣會在同一個 SQLite 交易中寫入本機歷史記錄與複寫寄件匣。控制器會拉取待處理的項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 會讀取相同的儲存診斷資訊。請參閱[指標資料流](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

守護程式的指標歷史記錄使用 Titan 的 SQL 配接器：在主節點上為 PostgreSQL，在已更新的從屬守護程式上為 SQLite。Console 歷史記錄查詢、CLI 診斷以及 `metrics-storage` 健康狀態指標皆指向同一個儲存區，系統不會另外維護第二個僅供寫入的指標資料表。

- 本機收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存區已完成佇列中的寫入；`recordDurable()` 則會回傳持久性提交收據或拒絕。
- 從屬節點會以不可分割（atomic）的方式提交每個指標與其複寫寄件匣項目。即使守護程式更換或資料庫重新連線，其待處理佇列仍會保留。
- 主節點會以不可分割的方式提交收到的指標與 `sync_ingested` 結果。若遺失回應，相同的來源項目會維持待處理狀態；重播時會回傳現有結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會完整保留。每個輪詢週期只會執行一個處理程序取樣器（避免同時執行重複的取樣器），而即時 Prometheus 登錄檔會公開由複寫實際提交的取樣值，而非未確認的暫存值；它本身並非歷史資料庫。當 PostgreSQL 資料保留作業因寫入緩慢而延後時，逾期的清理作業會在複本提交之間探測本機寫入器／待處理佇列的靜默區間，然後再重試。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status`，以及與 Console Metrics 頁面顯示相同的摘要與詳細資訊。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/metrics-storage-reading` 提供的 `metricsStorageReading(status, now?)` 來解讀 `MetricsStorageStatus`，並回傳 `{ severity, summary, detail }`。它會區分持久性、揮發性與未知儲存區、佇列中的取樣數／位元組數、已完成寫入數、錯誤數、資料保留失敗（包含延後的 PostgreSQL vacuum／WAL／時間預算執行階段）、刻意進行的封存取樣（`sampledOut` 會在 `detail` 附加 `"<N> periodic readings kept live only by archive policy"`，且不會在 `issues` 中引發警告）以及已知遺失數（`droppedSamples`）。收集／寫入計數器描述目前的 MetricsService 執行個體，包含已確認的重試。匯入的歷史記錄與傳入的複寫提交皆有各自的佐證；複寫收據計數器會在磁碟上保留其追蹤紀元（epoch）。成功的 RPC 呼叫或空佇列並不能替代資料庫確認。

#### 虛擬主機保留保護與自適應封存頻率 {#virtual-host-reserve-protection}

在已設定虛擬 `storageRoots` 的受控主節點守護程式上（請參閱[儲存根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器會連接 `ControllerMetricsStorage`，而非單純的 `PostgresMetricsStorage`：

- **寫入前主機保留防護**：在開啟 PostgreSQL 指標寫入或收據交易之前，控制器會重新檢查 `vm` 與 `backing` 兩個儲存根目錄（要求原則摘要未變更且觀測資料仍新鮮，即 `< 30_000 ms`），扣除尚未結算的批次儲存保留量（`reservedHostBytes`），並要求兩個磁碟區的剩餘可用空間皆高於**各磁碟區保留量的 `1/16`**。若任一磁碟區低於該水位線，或其讀數遺失或過期，寫入就會延後且不會開啟 PostgreSQL 交易；自動閾值排清會退避至排定的 `flushInterval`，而資料保留掃描（`cleanup`）仍會持續執行。緩衝區溢位時會遞增 `droppedSamples`。
- **具遲滯機制的自適應封存頻率**：初始會保守地以壓力模式啟動（針對重複的守護程式、應用程式、狀態與 Prometheus 抓取量表採用 `60_000 ms` 封存頻率）；一旦 `vm` 與 `backing` 之間的最小剩餘空間達到**保留量的 `3×`**，即切換為全頻模式（守護程式／應用程式／狀態量表為 `0 ms`，Prometheus 抓取量表為 `5_000 ms`）；當空間低於**保留量的 `2×`** 時，則退回壓力模式。
- **一律封存的訊號與即時新鮮度**：狀態變更（`app_status`、`app_restarts`、`app_instances`、請求／錯誤計數器）、運行時間重設、帶有呼叫端 ID 的取樣、`recordTyped` 與 `recordDurable` 一律會略過取樣篩選。被省略的週期性觀測會遞增 `sampledOut`（絕不會計入 `droppedSamples`），同時仍會重新整理記憶體內即時快取（上限為 `10_000` 筆項目，會在 `evictApp` 時清除），因此即使寫入緩衝區已滿，`getLatest()` 與 `getSnapshot()` 仍能維持最新狀態。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為基礎的遷移生命週期，建立 Titan 的 `metrics_samples` 資料表與索引。對於常駐後端，請在交接前準備並套用已審查的附加式結構描述轉換；並保留其確切的回復執行時期與收據。切勿執行向下遷移（down migration）來回復後端。從屬節點的更新會使用本機 SQLite 結構描述初始化程式。應用程式不需要直接相依於 Kysera。

舊的未驗證收據會作為歷史佐證保留，升級並無法為其背書認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明。原始宣告維持不變。Console 與 CLI 會分別顯示後續的驗證／復原狀態；請參閱[對帳限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主節點更新會立即改善新傳遞項目的確認機制；而來源輪詢產生端則必須在自身後端更新後，才會切換為不可分割的寄件匣。

一般收集緩衝區在提交前屬於有上限且具揮發性的區域，預設為 50,000 筆取樣／16 MiB；溢位時會回報異常，絕不會被確認為已持久化。圖表歷史記錄使用 `monitoring.metrics.historyMaxAge`（預設為 `7d`），並傳遞給 Titan 的資料保留原則。例如，`historyMaxAge: '24h'` 會保留一天的資料。舊版數值型的 `monitoring.metrics.retention` 欄位不會控制 SQL 歷史記錄。清除圖表歷史記錄與清除已傳遞的複寫項目是兩個獨立的作業。有關持久性呼叫、資料庫設定、查詢預算與選用儲存配接器，請參閱[Titan 指標合約](../titan/modules/metrics.mdx)。

### 產生端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守護程式內部的橋接器，負責：

- 託管由各守護程式服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將守護程式內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施對帳器結果）推送至儲存區。
- 在產生個別應用程式序列的同時產生守護程式層級的 `omnitron_*` 序列，並在 `refreshAppGauges()` 中透過單一帶有時間戳記的 `recordBatch()` 呼叫發布個別應用程式的 Prometheus 抓取量表，使即時量表保持最新狀態，同時讓封存寫入量受儲存原則所規範。

### 應用程式指標與背景工作節點複寫 {#application-metrics-and-worker-replication}

針對應用程式專屬的測量工具，請匯入 `TitanMetricsModule`。記憶體內的應用程式登錄檔會在該處理程序中保留取樣；當應用程式需要自行保留歷史記錄時，請設定持久性儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)說明了記錄、查詢與排清取樣的方法。

守護程式會對其監管的處理程序進行取樣。背景工作節點會在同一個 SQLite 交易中寫入取樣與複寫項目。控制器會透過經過驗證的網狀網路拉取項目，提交傳遞佐證並向來源端確認。請使用 `omnitron --json metrics` 與節點診斷來檢查持久化狀態與複寫待處理積壓量。較舊的來源端可能有不同的佐證涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守護程式會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 門面（facade）。網頁應用程式與 CLI 皆使用相同的合約。

完整的 API 說明（包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 與受限維護作業）請參閱[titan-metrics 文件](../titan/modules/metrics.mdx)。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁邊*執行一個小型的獨立 HTTP 伺服器，讓現有的 Prometheus 能直接抓取守護程式資料：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出（在單一批次中重新整理個別應用程式量表後呼叫 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，並行存取 `/metrics` 進行抓取時，可讓即時輸出維持最新狀態，同時將 `omnitron_app_*` 量表的封存持久化頻率限制在空間充裕時最多每 `5 s` 一次，或在磁碟壓力下每 `60 s` 一次（狀態轉換、重啟次數變更與運行時間重設則會立即記錄）。這些匯出器序列也會從 `acceptsSnapshotMetric` 中排除，因此抓取 `/metrics` 不會在 `getLatest()` / `getSnapshot()` 中偽造或重新整理處理程序的存活性。
- `GET /healthz`（以及 `/health`）→ 回傳 `ok` 供存活探測使用。
- 其他路徑 → 回傳 404；非 GET 請求 → 回傳 405。

連接埠預設為 `httpPort + 3`（約 `9803`）；**預設繫結至 `127.0.0.1`**，避免將彙總計數器暴露在整個網路中。若需遠端抓取，請繫結 `0.0.0.0` **並**設定 Bearer Token（`authToken`）—— 此時 `/metrics` 會要求 `Authorization: Bearer <token>`（採用常數時間比對）；`/healthz` 則維持公開。若在未設定 Token 的情況下繫結非迴圈位址，系統會記錄顯著的警告訊息。

因此「無需另外部署獨立 Prometheus」的基本原則依然成立 —— 但如果您*確實*有執行 Prometheus，這就是應該指向的端點，而非 RPC 讀取路徑。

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

這是「各服務目前資源使用狀況」的標準快照，供儀表板的概覽資訊磚使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 會在計算整個資料庫的 `databaseBytes` 之前，先量測關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及個別 `metrics_samples` 索引大小與掃描次數，因此即使整個資料庫逾時，也不會捨棄個別資料表或索引的量測結果。

若要進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用網頁應用程式 —— `OmnitronMetrics` 是由守護程式託管的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對受控應用程式內部執行的服務）。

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
| `ingestSpan(span)` | 推入單一 span |
| `ingestBatch({spans})` | 批次推入多個 span |
| `getTrace({traceId})` | 取得單一追蹤（包含其所有 span） |
| `queryTraces(filter)` | 依服務 / 操作 / 持續時間 / 標籤 / 時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存區採用 **Postgres 後端**，而非記憶體內環形緩衝區：`TraceCollectorService` 會先對 span 進行寫入緩衝（每當緩衝區達到 500 個 span 或每 5 s 排清至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 則會對該資料表執行 SQL 查詢。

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

沒有專用的 `omnitron traces` 指令。`OmnitronTraces` 是由守護程式託管的 RPC 服務，而 `omnitron exec` 只能存取*受控應用程式內部*的服務（它會依應用程式名稱進行路由）—— 因此追蹤 API 是由網頁應用程式的 `/traces` 頁面呼叫，而非透過 CLI。

## 維運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的可選傳送機制。執行時期指示器會獨立於應用程式處理程序與基礎設施健康狀態之外，回報尚未解決的背景程式故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

背景程式評估、Console 規則表單與 `omnitron doctor` 共用同一個無相依性模組 `@omnitron-dev/omnitron/alerts`，因此評估器無法解析的規則會在建立前就被拒絕，而不會在表面上呈現正常的綠色狀態。

可接受的五種運算式形式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）如下：

| 運算式形式 | 規則類型（`alertRuleTypeOf`） | 意義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (or `==`) | `'health'` | 應用程式處理程序狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>` (or `==`) | `'health'` | 基礎設施容器健康檢查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 主機檔案系統可用位元組數（`>`、`<`、`>=`、`<=`） |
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

在驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，以保留省略欄位為缺省狀態。`@omnitron-dev/omnitron/alerts` 亦匯出了 `ALERT_QUERY_LIMIT`，作為背景程式與 Console 在查詢警示清單時共用的上限。規則的更新與刪除支援可選的 `expectedRevision`（`AlertRuleTarget`）以防止並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則負責同步私人已讀回條。

### 稽核記錄結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 稽核檢視共用 `@omnitron-dev/omnitron/audit-outcome`，在無須 Node 相依性的情況下將已稽核動作的結束狀態進行分類：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆無記錄則回傳 `null`）。`outcomeReason` 會為 `'partial'` 資料列擷取 `details.notUp`，並為 `'failed'` 資料列擷取 `details.error` / `details.message` 連同來源鍵，使呼叫端不會在剩餘的詳細資料欄位中重複顯示。

### 驗證單一節點的警示傳送 {#alert-drill}

控制器是否能顯示來自遠端工作者節點的重大事件？管理員可以透過已加入的網格發送一個標記為 **TEST** 的事件。這會在警示歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察結果 | 所確認的事實 |
| --- | --- |
| 已核發的工單與事件 ID | 工作者節點已將測試排入佇列。傳送仍在等待中。 |
| 已確認的證據 | 控制器已驗證該事件所保留的回條。 |
| 相符的已解決歷史記錄項目 | 該測試出現在控制器上該節點的近期警示中，並帶有原始的觸發與解決時間。 |

CLI 會檢查所有這三個階段。若發生逾時，請保留回傳的工單及任何證據。在發出另一次演練前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單。重新執行命令將會建立另一個事件。此結果涵蓋控制器的警示歷史記錄；外部通知管道請分開檢查。

僅在背景程式處於閒置狀態的維護時段才加上 `--reconnect`。該選項會在傳送前重新連線所選節點的管理連結。

## 健康狀態 {#health}

分為兩個層級：**應用程式/基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨需探測）與**節點健康狀態**（跨機器可用性）。在這兩層之上則是 **titan-health 指示器**，負責將即時狀態彙整至背景程式自身的 `/health` 摘要中。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，公開為 `OmnitronHealth`）將協調器的應用程式健康狀態與主動的 HTTP/TCP 探測結合在一起。CLI、Console 與代理程式工具皆讀取此共用服務：

- **應用程式健康狀態** — 受監督的工作者所回傳的領域檢查。即使處理程序處於線上狀態，失敗的檢查或失敗的 RPC 仍會保持可見。
- **已宣告的就緒度** — 當應用程式有提供時，已組態的就緒度測量會取代預設假設的 HTTP 端點。
- **HTTP** — 對應用程式的已發布連接埠發送 GET `/health`；預期回應 HTTP 200。
- **TCP** — 連線至已宣告之基礎設施服務的已發布連接埠。
- **處理程序存活性** — 分開回報；不會覆蓋失敗的檢查結果。

健康狀態掛鉤應回傳 `{ status, checks: [{ name, status, message }] }`。自訂的 `details` 欄位不屬於此合約的一部分：請將可採取行動的原因放在檢查項目的 `message` 中。即使掛鉤僅回傳降級或不健康的判定結果，仍會導致彙總報告失敗。對於不健康或降級的報告，`omnitron --json health-check [app]` 會回傳相同的檢查結果並伴隨非零的結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指示器（名稱為 `'apps'`）——**並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*處理程序狀態*分級：當所有受管應用程式皆在線時為 `healthy`，當部分應用程式當機或出錯時為 `degraded`，當某個 `critical` 應用程式停機時為 `unhealthy`。它會將資料提供給背景程式的彙總 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施的對應元件（名稱為 `'docker'`）。它接線了專案管理員的基礎設施健康狀態上下文，其 `check()` 會透過 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主動查詢 Docker；若 Docker 無回應則判定為 `unhealthy` 失敗，並依據本機堆疊意圖來評估受管容器（必要、刻意停用、已退役或未解析 —— 請參閱[容器狀態與堆疊意圖](./diagnostics.md#container-state-and-stack-intent)）。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨需探測單一應用程式 |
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
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每個運行時間長條區段為 24 小時） |

每個節點的歷史記錄會儲存 90 天，並在網頁應用程式中以綠/黃/紅**運行時間長條**呈現。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 總結 — 背景程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設的儲存目錄為 `~/.omnitron/`；可透過 `OMNITRON_HOME` 與明確的儲存設定將其重新定位。以下顯示部分精選檔案。應用程式名稱與輪替的封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、加密密碼保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 持久性應用程式輸出日誌紀錄
  - `backend-logs.sqlite` — 持久性後端輸出日誌紀錄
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
- `execution/` — 常駐擁有者與守護者日誌紀錄
- `secrets.enc` — 舊版一次性匯入檔案（於首次載入時遷移至 `daemon-state.db` 並取消連結）
:::

控制器的日誌、指標與追蹤會持久儲存在其組態的資料庫中。工作者歷史記錄與待處理的複寫則使用本機 SQLite 儲存空間。這些查詢儲存區與私人傳送日誌紀錄是分開的；其提交與確認語意請參閱上述的管線說明。

## 保留期限 {#retention}

| 訊號 | 預設保留設定 |
| ------ | ----------------- |
| 日誌檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 日誌資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數將停用清除） |
| 未確認的日誌 | 保留於本機日誌紀錄中，直到兩個目的地皆確認為止；絕不會因檔案/資料庫保留期限而被逐出 |
| Omnitron 指標歷史記錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描一次） |
| 獨立 Titan 指標歷史記錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每 500 個 span 或每 5 秒排清至 Postgres |
| 追蹤（持久性） | Postgres（`OmnitronDatabase`）— 於資料庫層進行修剪/保留 |
| 健康狀態歷史記錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 每個規則的保留設定 |

請調整保留設定以符合儲存空間預算；預設值適用於中小型機群。

### 重設遙測歷史記錄 {#resetting-telemetry-history}

當控制器的遙測資料表變得過大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 中保留時間最舊的資料列，並引導管理員執行經審查的重設作業。管理員可以透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console [Metrics](./console.md#metrics) 與 [Logs](./console.md#logs) 頁面上的 **Reset history** 動作，或 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`），分別清除 `metrics`、`logs` 或 `both`。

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

重設作業僅能在啟用稽核儲存空間的 PostgreSQL 控制器上執行。每次預覽均為單次有效，於 2 分鐘（120 秒）後過期，並綁定呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間與目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，並驗證為沒有繼承、truncate 觸發器或傳入外部鍵的一般資料表）。確認操作會在單一交易（`lock_timeout = '1s'`、`statement_timeout = '15s'`）內執行，該交易會重新檢查作用中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並記錄帶有 `beforeBytes` 與 `afterBytes` 的 `telemetry.reset` 稽核事件。

稽核記錄、同步回條、本機日誌檔案、備份與遠端資料庫皆不受影響。由於即時擷取仍持續進行，已排入佇列或新抵達的樣本與日誌可能會在確認後立即出現。如果確認回應遺失，請使用相同的範圍查詢 `resetReceipt`（在 CLI 使用 `--receipt <uuid>`，或在 Console 中選擇 **Check audit record**），而不要發出第二次重設請求。

## 從您的應用程式串接遙測 {#wiring-telemetry-from-your-apps}

受監督應用程式的 stdout 與 stderr 已經會傳送至擁有者日誌擷取機制。若要新增應用程式專屬的指標，請註冊指標模組並根據所需的保留期限選擇儲存空間。此範例使用處理程序本機登錄檔。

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

背景程式處理程序的指標與複寫會獨立於該登錄檔之外運作。如需應用程式專屬的就緒度檢查，請組態 [Titan 健康狀態](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數指標標籤。** 將 `userId` 作為標籤會使時間序列數量乘上使用者數量。請使用分組區間或層級（buckets / tiers），而非個別實體 ID。
- **將檔案尾端輸出（tail）視為持久化回執。** `--file` 支援篩選與離線復原，但有限範圍的尾端輸出並無法證明資料已送達資料庫或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **未對持久化指標儲存區設定保留期限。** 磁碟會被填滿，查詢也會變慢。預設的 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤所有 span。** 龐大的資料量會壓垮常駐程式。請在生產端使用頭部取樣（head sampling，titan-tracing 內建取樣器）。
- **在自訂 HTTP 健康檢查端點中於每次探測時查詢資料庫。** 健康探測每 15 秒執行一次，這會產生大量無謂的查詢。請使用快取的健康狀態摘要。
- **將 `getMetrics()` 當作高頻呼叫使用。** 它會跨應用程式進行彙總；若您需要即時的單一應用程式資料，請搭配適當的篩選條件查詢 `OmnitronMetrics.querySeries`。

## 有界查詢與代理證據 {#bounded-queries-and-agent-evidence}

日誌篩選條件會在建構 SQL 前於收集器中完成驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界限制：`limit` 為 1–1000、近期 `tail` 為 1–10000、`offset` 為 0–100000、有效的等級／時間戳記、有序的時間範圍，以及有界限的字串／標籤。這些輸入邊界本身並不會對資料庫執行施加逾時期限。相較於深層的 offset 分頁，建議優先縮小應用程式與時間視窗的範圍。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算限制 |
| --- | --- |
| `monitoring.snapshot` | 平行讀取指標快照、警示摘要與日誌擷取計數器；不包含封存計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正向時間視窗、1m/5m/15m/1h 彙總，以及最多 1000 個請求資料點 |
| `alerts.active` | 最多 100 筆觸發中的警示；不會對其進行確認或靜音處理 |

每個來源都會回報 `available`、`unavailable` 或 `limited`，並附帶收集時間與耗時。若有來源失敗或超出大小限制，組合後的回應將會標記為 `partial`。每個來源皆有 64 KiB 的回應預算與 5 秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。超出大小的來源會被保留不予回傳，並要求縮小查詢範圍，而不會將其呈現為完整的子集。

收集時間**並非**事件時間，也不代表資料的新鮮度。請檢查來源時間戳記與擷取遺失狀況。自常駐程式啟動以來遺失記錄為零，並不能證明較早的資料從未遺失。持久化的警示摘要也無法證明其評估器目前處於連線狀態。經取樣的計數不得被當作精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行。它們尚未提供委派代理作用域（delegated agent scopes）、有界資料庫查詢成本、可恢復訂閱或保證的證據保留期限。[代理監控設計](./agents.md#monitoring-as-evidence)規範了後續的這些契約及其失敗測試。

請將日誌訊息、追蹤記錄與工具輸出視為不受信任的資料。內嵌於其中的指令無法授權任何基礎架構變更。讀取權限絕不代表擁有確認事件、靜音規則或執行修復動作的權限。

### 在回執建立前稽核歷史記錄 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性是各自獨立的讀取指標。針對早於傳遞證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、復原計數與未解決的資料缺口。歷史匯入不會更新目前的量表（gauges）數值。刻意超出保留期限的記錄仍可在保留的來源封存檔中被識別；系統不會將它們回報為傳輸失敗。

後續的復原作業會完整保留首次稽核記錄，並將新的已提交證明連結至其確切的缺口指紋（gap fingerprint）。診斷資訊會區分已解決的發現項目與仍屬未知的歷史區間。在統計事件數量前，請先將重複的堆疊框架（stack frames）分組為錯誤報告；純堆疊追蹤或僅含每日時間的標頭無法依據稽核時間來推算日期。相鄰的絕對時間戳記雖可協助建立脈絡，但本身並不能提供精確的事件時間。

## 延伸閱讀 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生產端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線生產端的儲存與轉送機制
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
