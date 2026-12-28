---
sidebar_position: 10
id: "zh-tw/omnitron/observability"
slug: "/zh-tw/docs/omnitron/observability"
title: "可觀測性"
description: "日誌、指標、追蹤與健康狀態訊號如何流經 Omnitron。"
locale: "zh-tw"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# 可觀測性 {#observability}

受監管的應用程式可透過 Titan 與 Omnitron 發出日誌、指標、追蹤與健康狀態訊號。可用的訊號取決於應用程式模組、檢測（instrumentation）與已設定的儲存空間。常駐程式正在執行並不代表已完成完整檢測。基準架構不需要額外部署 Prometheus、Loki 或 Tempo。

本頁將從頭到尾說明這些管線，讓您在發生問題時知道該調整哪個設定旋鈕，以及該檢查哪個儲存空間。

已比對 `apps/omnitron/src/{observability,monitoring,services}/` 進行驗證。

## 四條管線 {#the-four-pipelines}

| 訊號 | 負責元件 | 儲存位置 | 公開介面 |
| ------ | ----- | ------- | -------- |
| **日誌** | Titan PM 擷取 + `LogManager` + `LogCollectorService` | 私有 SQLite 遞送異動日誌；各應用程式檔案；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指標** | `MetricsBridge`、Titan 儲存與 `OmnitronSync` | 控制節點上的 PostgreSQL；工作節點上的 SQLite 歷史記錄與 outbox | CLI 與 Console 查詢 `OmnitronMetrics` |
| **追蹤** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），具寫入緩衝 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康狀態** | `OmnitronHealth`（應用程式/基礎設施探測）+ `OmnitronNodes` 健康狀態監控器（叢集） | state-store / 節點歷史記錄中的滑動視窗 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 會在就緒狀態之前安裝輸出擷取機制，包含由集區（pool）替換的工作程序。從程序啟動到 EOF，每個管道皆由一個 UTF-8 讀取器處理。初始化失敗時，無須等待 `WorkerHandle` 存在即可將輸出寫入儲存空間。來自不同程序執行個體的 stdout 與 stderr 會分別組裝。同一份標準記錄會同步饋送至檔案、資料庫與複寫管線。

本機遞送檔案位於已設定之 Omnitron 儲存目錄下的 `data/application-logs.sqlite` 與 `data/backend-logs.sqlite`。它們使用搭配 `synchronous=FULL` 的 SQLite WAL 與私有權限。待處理訊息與已定案記錄在程序替換後仍會保留。未確認的日誌不會套用最舊優先（oldest-first）的淘汰機制。復原機制會檢查寫入端的主機開機識別與程序啟動識別，而不僅僅是 PID。它會定期重新檢查未完成的記錄，因此即使先前的後端在交接後終止，這些記錄也不會被擱置到下一次重新啟動。若無法驗證原始寫入端的生命週期，這些位元組會維持待處理狀態並附上明確的診斷資訊；只要寫入端仍可能正在組裝它們，就不會將其定案。在 macOS 上，所有程序讀取器都會使用開機工作階段 UUID 以及明確以 UTC 擷取的建立時間戳記。舊版時間戳記並未保留其時區：顯示格式變更或混用舊版/UTC 識別資訊並不足以證明寫入端已經結束。其未完成的位元組會維持待處理狀態，直到偵測到原生程序終止或確認主機已重新開機為止。若擷取程式無法寫入其異動日誌，管道將會暫停並重試同一個影格（frame）。請監控儲存空間的可用性：當應用程式持續寫入已滿的管道時，背壓最終可能會導致應用程式阻塞。

資料庫回應僅在所屬交易提交後才會獲得確認。PostgreSQL 確認需要 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及已啟用日誌記錄（logged）的 `logs` 資料表。持久化 SQLite 需要搭配 `FULL`/`EXTRA` 的 WAL，或搭配 `EXTRA` 的磁碟回滾日誌（rollback journal）。從屬節點（slave）的本機資料列與複寫 outbox 共用同一個交易。重試會保留原始 ID；現有 ID 下若出現衝突內容，會加以保留並回報，絕不會覆寫。

資料庫與 outbox 失敗會使用 Titan 的有界診斷格式器，包含訊息為空之 `AggregateError` 底層的連線失敗。常見的憑證格式都會經過遮罩處理。確認失敗會拒絕目前的清倉（drain）作業並保留相同的記錄供後續重試；在擁有者確認或關機期間，不會立即進入重試迴圈。CLI 匯入狀態與 Console 使用相同的讀取來源，並分別顯示匯入、本機異動日誌與擁有者異動日誌的失敗。由較舊後端回報的空錯誤仍視為失敗，並會附上明確通知說明無法取得詳細資訊。

檔案投影（file projection）擁有獨立的確認機制。在附加寫入前，異動日誌會記錄檔案識別與原始位移（offset）。發生當機後，相符的完整位元組會被接受一次；已證實為部分附加寫入的區段則會從該位移重播。不相關或已遭替換的位元組會觸發診斷並保持原狀。輪替（rotation）與壓縮會與附加寫入序列化執行。檔案保留原則可能會依據 `maxSize`/`maxFiles` 移除已確認的歷史封存檔；但不會淘汰待遞送的記錄。

### 時間與多行訊息 {#time-and-multiline-messages}

- 結構化訊息會保留其提供的時間戳記。PostgreSQL 會儲存微秒；原始時間戳記也會保留在擷取中繼資料中。排序機制絕不會憑空產生小數秒。擷取序號與穩定 ID 皆獨立於事件時間之外。
- 非結構化訊息會帶有父程序首次從管道讀取的時間。這是擷取時間，而非子程序產生該文字的確切時間證明。記錄詳細資料會標明 `reported`、`captured`、`inferred` 或舊版 `observed` 時間。
- JSON 行（JSON lines）定義了明確的訊息邊界。縮排接續行與連續的非結構化 stderr 會依每個程序/串流分別組裝，直到下一個結構化邊界或經過 100 ms 的閒置時間為止。任意純文字輸出並沒有通用的訊息邊界協定；若需要精確的應用程式自訂邊界，請使用以換行符號分隔的結構化 JSON。
- 待處理的多行記錄在被視為已接受之前，會先寫入異動日誌。若擁有者遭到中斷，這些位元組仍可復原。超過 256 KiB 的實體行會使用連結片段（linked fragments）；過大的多行記錄則會保留接續參考（continuation reference）。片段邊界屬於明確的中繼資料，不會當成捨棄的文字。
- 僅含當日時間的美化標頭需要進行日期推論。歷史上未標註日期的輸出仍屬不確定狀態；本實作不會為舊檔案追溯並捏造時間戳記。

### 檔案與啟動失敗 {#files-and-startup-failures}

獨立應用程式會寫入 `logs/{app}/app.log`；專案應用程式則會寫入 `projects/{project}/{stack}/logs/{app}/app.log`。error 與 fatal 等級的記錄也會寫入 `error.log`。JSON 檔案會包含 `_omnitron` 擷取中繼資料。常駐程式會寫入 `logs/omnitron.log`。預設值維持為 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；個別應用程式的覆寫設定請使用 `observability.logging`。

原生進入點防護（native entry guards）涵蓋 Titan 尚未可用前的匯入與初始化階段。它們會同步向 stderr 回報一筆包含 UTC 時間、ID、元件與堆疊的結構化失敗資訊，並在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有來源檔案。下一個正常運作的後端會透過其持久異動日誌，搭配不可分割的匯入檢查點（atomic import checkpoint）匯入這些檔案。重複啟動不會產生重複的資料列。請保留這些來源檔案作為證據；當發生儲存失敗時，stderr 仍可能是最後可用的輸出目的地。

記憶體內尾端檢視（in-memory tail）是一個有界的便利檢視。資料庫歷史記錄、持久待遞送資料與已輪替檔案各自具有不同的保留期限與可用性；即時視窗已滿並不代表不存在其他記錄。

`LogManager.dispose()` 期間的檔案投影預設擁有五秒的時間預算，可透過 `LogManagerConfig.shutdownProjectionTimeoutMs` 進行設定。異動日誌關閉前會先完成處理中的記錄；當時間預算到期時，下一筆記錄將會延後處理。這項機制限制的是積壓待處理項目的清倉時間，而非卡住的作業系統 I/O 呼叫。延後處理的記錄與附加寫入意圖（append intent）會保留在 SQLite 中，並在下次啟動後以相同的 ID 與位移進行重播。並行呼叫處置（disposal）的呼叫端會等待同一個完成事件。這可避免龐大的衍生檔案積壓無限期地卡住擁有者的關機回執；同時也不會捨棄或確認尚未寫入的記錄。在處置流程之外明確呼叫 `flush()` 仍會等待檔案投影完成。

### 擁有者與監督器日誌 {#owner-and-supervisor-journals}

常駐執行擁有者即使在後端被替換時，仍持有工作者集區（worker pool）。其結構化 stdout 包含工作者替換原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）與程序結束事件。若僅保留 stderr，將會遺失這些事件，包括由 JSON 記錄器發出的錯誤。

產生的 launchd 工作會同時保留 stdout 與 stderr。在常駐模式下，擁有者會寫入 `$OMNITRON_HOME/execution/owner-service.log`，而後端守護程式則會寫入 `$OMNITRON_HOME/execution/supervisor.log`（若已覆寫執行目錄設定，則位於該設定的執行目錄下）。程式化單元算繪可設定獨立的 `stdoutLog`；否則兩個串流會共用 `stderrLog`。遭捨棄的路徑、相對路徑以及含控制字元的路徑皆會被拒絕。產生的 systemd 單元會明確將兩個串流導向日誌（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

這些原生監督器日誌獨立於應用程式日誌封存與其保留原則之外。請對其套用主機日誌保留原則或檔案輪替。編輯已安裝的單元並不會重新連接執行中程序的檔案描述子。請檢視新舊定義、保留原有的執行時期與私有設定，並排程受控的擁有者重新啟動；這將會重新啟動該擁有者底下的應用程式。僅針對後端的交接不會改變擁有者的日誌記錄設定。已遭舊版單元捨棄的紀錄無法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選並回傳項目（注意：全文篩選參數為 `search`，而非 `grep`；使用 `limit`/`offset` 進行分頁） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 依時間順序回傳最後 `tail` 筆項目（預設 100 筆）—— 透過輪詢實現近即時追蹤（tailing） |
| `getLogStats()` | 精確的已儲存筆數與封存範圍；此為分析查詢，而非用於輪詢的健康檢查 |
| `getIngestionStats()` | 擷取能力、持久待處理紀錄／位元組數、擁有者錯誤、最後確認的資料庫提交以及最後一次寫入失敗；輪詢成本極低 |

`streamLogs` 是適合輪詢的「近期項目」呼叫，而非推播訂閱。`since` 包含其時間戳記邊界；請依資料列 ID 去除重複項目。回應筆數受 `tail` 上限限制，因此若要檢視完整的歷史時間區間或大於即時追蹤上限的大量突發日誌，請使用 `queryLogs`。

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

Console 的 **Logs** 與 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 讀取結果。本機啟動的 stdout/stderr 檔案也可透過 `OmnitronLogs.readLocalLaunchLogs(...)` 讀取。該狀態描述的是目前連線的後端；在日誌表格中選取遠端節點並不會將本機擷取計數器轉變為遠端證據。若要檢視遠端傳遞路徑，請檢查節點複寫診斷資訊。

`lastCommitAt` 代表一次成功的資料庫提交時間，而非最新事件的時間戳記。`journal.pending` 包含等待傳遞的紀錄，而 `journal.assembling` 則標示仍在組裝接合中的訊息。`ownerPending` 是觀測到的擁有者積壓量。`lastError`、`ownerError` 與日誌錯誤可用來說明失敗原因；在不可用或較舊的後端中出現的零值，絕不能作為無異常的證據。計數器描述的是此收集器生命週期內的狀態，並不保證歷史資料從未遺失。

`capture: legacy-owner` 明確表示執行中的擁有者缺少持久通訊協定。僅更新後端無法修復其舊有的截斷問題、揮發性事件積壓或遺失的管道時間戳記。更新擁有者需要經過核准的應用程式重新啟動。切勿將舊版後端搭配新版擁有者作為靜默回滾：請還原相符的擁有者／後端配對，並保留所有日誌。

在替換舊版擁有者之前，請儲存確切的擁有者／後端發行版本配對、監督設定、應用程式清冊、重啟設定以及線上 SQLite 備份。請使用相同的相依性閉包來準備候選版本與回滾版本。在停止應用程式之前，請使用候選版本、主機實際的 Node 執行檔與預載引數，以及守護程式的工作目錄，在隔離程序中讀取應用程式的啟動宣告。單純的套件匯入檢查無法實際驗證子程序載入。即使守護程式變更了其工作目錄，框架預載仍必須能從已安裝的執行時期解析；請保留應用程式定義所見的目錄。
優雅地排空應用程式、停止兩個監督器、將擁有者與後端作為一組經檢視的配對進行替換，接著還原已儲存的清冊與監看狀態。擁有者重新啟動無法轉移既有的管道與工作者執行緒；即使一般的後端交接是無縫的，替換擁有者仍需要受控的應用程式維護時段。

僅在 CLI 與 Console 回報已啟用持久擷取、資料庫已有確認的提交、不存在擁有者／日誌錯誤且待處理紀錄均已確認後，才驗收此次轉換。請分開檢查並驗證應用程式健康狀況、RPC／複寫進度以及不可變的實驗識別碼；單憑程序仍在執行並不足夠。回滾會還原已儲存的發行版本配對與監督設定，同時保留所有目前的資料與傳遞日誌；切勿以舊的資料庫快照覆蓋較新的寫入。缺少原始擷取證據的歷史紀錄在升級後仍會保有該限制；無法透過重新標記來重建其原始時間戳記。

精簡日誌列會顯示事件時間；展開後的中繼資料包含擷取 ID、程序、串流、序號、完整時間戳記與時間基準。CLI JSON 也包含相同的中繼資料。為維持相容性，`LogEntryDto.timestamp` 仍採用 epoch 毫秒；若要檢視原始的小數精度，請查閱中繼資料。

## 指標 {#metrics}

### 流程 {#flow}

守護行程會透過 Titan 收集處理程序觀測資料。工作節點的取樣會於單一 SQLite 交易中寫入本機歷史記錄與複寫外寄匣。控制器會拉取待處理項目，並將產生的歷史記錄寫入 PostgreSQL。CLI 與 Console 讀取相同的儲存診斷資訊。請參閱[指標資料流程](./architecture.md#data-flow--metrics-aggregation)。

### 指標持久化與確認 {#metric-persistence-and-confirmation}

守護行程的指標歷史記錄使用 Titan 的 SQL 配接器：主控節點使用 PostgreSQL，已更新的從屬守護行程則使用 SQLite。Console 歷史記錄查詢、CLI 診斷資訊與 `metrics-storage` 健康狀態指示器皆參照該同一儲存庫，不會維護第二張僅供寫入的指標資料表。

- 本機收集呼叫會將量測值排入佇列。`flush()` 會確認所選儲存體已完成佇列中的寫入；`recordDurable()` 則會傳回持久性提交收據或拒絕。
- 從屬節點會以不可分割的方式（atomically）提交每項指標及其複寫外寄匣項目。其待處理佇列在守護行程替換與資料庫重新連線後仍可保留。
- 主控節點會以不可分割的方式提交收到的指標與 `sync_ingested` 結果。若缺少回應，相同的來源項目會維持待處理狀態；重播時會傳回現有結果，而不會重複寫入指標。
- 原始取樣時間戳記與來源節點標籤在傳輸過程中都會保留。即時 Prometheus 登錄檔會在提交後更新，且並非歷史資料庫。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一個指令包含 `storage.status` 以及顯示在 Console「Metrics」頁面上的相同摘要／詳細資訊。CLI 與 Console 都會透過來自 `@omnitron-dev/omnitron/metrics-storage-reading` 的 `metricsStorageReading(status, now?)` 來解讀 `MetricsStorageStatus`，並傳回 `{ severity, summary, detail }`。它會區分持久性、揮發性與未知儲存體、佇列中的取樣數／位元組數、已完成寫入、錯誤、保留失敗（包含延後執行的 PostgreSQL vacuum／WAL／時間預算階段）以及已知遺失。收集／寫入計數器描述目前的 `MetricsService` 執行個體（包含已確認的重試）。匯入的歷史記錄與連入的複寫提交各自擁有獨立的證據；複寫收據計數器會在磁碟上保留其追蹤紀元（epoch）。成功的 RPC 呼叫或空佇列不能替代資料庫確認。

遷移 `015_persistent_metrics` 會透過 Omnitron 現有以 Kysera 為後端的遷移生命週期建立 Titan 的 `metrics_samples` 資料表與索引。對於常駐後端，請在切換前準備／套用經審查的附加結構描述（additive schema）轉換，並保留其確切的回復執行時期與收據。請勿執行向下遷移（down migration）來回復後端。從屬節點更新會使用本機 SQLite 結構描述初始化程式。應用程式不需要直接相依於 Kysera。

舊的未驗證收據會作為歷史證據保留，升級無法對其進行認證。`omnitron --json node reconcile <node>` 會將保留的指標酬載與資料庫進行比對；`--restore` 則會明確修復遺失的取樣並記錄新的提交證明，原始宣告則維持不變。Console 與 CLI 會分別顯示後續的驗證／還原結果；請參閱[協調限制與復原](./cluster.md#reconcile-historical-metric-receipts)。主控節點更新會立即改善新傳遞的確認機制；來源輪詢產生器僅在後端更新後才會切換至不可分割的外寄匣。

一般收集緩衝區在提交前具有容量上限且為揮發性。預設為 50,000 筆取樣／16 MiB；溢位時會回報，絕不會被確認為已持久化。圖表歷史記錄使用傳遞給 Titan 保留原則的 `monitoring.metrics.historyMaxAge`（預設為 `7d`）。例如，`historyMaxAge: '24h'` 會保留一天。舊版數值欄位 `monitoring.metrics.retention` 不會控制 SQL 歷史記錄。清除圖表歷史記錄與清除已傳遞的複寫項目是分開的操作。如需持久性呼叫、資料庫設定、查詢預算與選用儲存配接器的詳細資訊，請參閱 [Titan 指標合約](../titan/modules/metrics.mdx)。

### 產生端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守護行程內部的橋接器，負責：

- 裝載由守護行程服務共用的 `MetricsService`。
- 以與應用程式端指標相同的頻率，將守護行程內部指標（RPC 呼叫次數、應用程式監管事件、基礎設施協調器結果）推送至儲存體。
- 產生守護行程層級的 `omnitron_*` 時間序列以及個別應用程式的時間序列。

### 應用程式指標與工作節點複寫 {#application-metrics-and-worker-replication}

匯入 `TitanMetricsModule` 以使用應用程式專屬的測量工具（instrument）。記憶體內應用程式登錄檔會在該處理程序中保留取樣。當應用程式需要自身保留的歷史記錄時，請設定持久性儲存配接器。[Titan 指標指南](../titan/modules/metrics.mdx)涵蓋了記錄、查詢與清除（flush）取樣的操作方式。

守護行程會對其監管的處理程序進行取樣。工作節點會在單一 SQLite 交易中寫入取樣與複寫項目。控制器會透過已驗證的網狀網路拉取項目、提交傳遞證據並向來源端確認。請使用 `omnitron --json metrics` 與節點診斷工具來檢查持久化狀態與複寫待處理量（backlog）。較舊的來源端可能具有不同的證據涵蓋範圍。

### 讀取端 — `OmnitronMetrics`（來自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守護行程會在 Titan 的指標服務之上註冊受角色保護的 `OmnitronMetricsRpcService` 外觀介面（facade）。Web 應用程式與 CLI 均使用相同的合約。

請參閱 [titan-metrics 文件](../titan/modules/metrics.mdx)以取得完整 API — 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的維護操作。

### Prometheus 抓取端點 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 會在 RPC 介面*旁*執行一個輕量獨立的 HTTP 伺服器，讓現有的 Prometheus 可以直接抓取守護行程：

- `GET /metrics` → text/plain 格式的 Prometheus 公開輸出（在重新整理個別應用程式計量值（gauge）後呼叫 `metrics.getPrometheusText()`）。
- `GET /healthz`（與 `/health`）→ 回傳 `ok` 以供存活探測使用。
- 其他任何路徑 → 404；非 GET 請求 → 405。

連接埠預設為 `httpPort + 3`（約 `9803`）；它預設繫結至 **`127.0.0.1`**，以避免將彙總計數器暴露給整個網路。若要從遠端抓取，請繫結至 `0.0.0.0` **並**設定 Bearer Token（`authToken`）— 此時 `/metrics` 需要 `Authorization: Bearer <token>`（以常數時間比對）；`/healthz` 則保持公開。若在非回環（non-loopback）位址繫結而未設定 Token，將會記錄明確的警告訊息。

因此，「無需另外部署 Prometheus」的基準仍然成立 — 但若您*確實*有執行 Prometheus，這就是您應該指向的端點，而非 RPC 讀取路徑。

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

這是標準的「目前各項目資源使用狀況」快照 — 供儀表板的概覽方塊使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

如需進行時間序列查詢（`OmnitronMetrics.querySeries`），請使用 Web 應用程式 — `OmnitronMetrics` 是由守護行程裝載的服務，因此無法透過 `omnitron exec` 存取（該指令僅針對在受管應用程式內部執行的服務）。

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
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間篩選 |
| `getServiceMap()` | 推導出的 `service_a → service_b` 呼叫圖 |

儲存層**以 Postgres 為後端**，而非記憶體內環狀緩衝區：`TraceCollectorService` 會對 span 進行寫入緩衝（每當緩衝區達到 500 個 span 或每 5 秒清除寫入至 `OmnitronDatabase`），而 `getTrace`／`queryTraces`／`getServiceMap` 則會針對該資料表執行 SQL 查詢。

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

目前沒有專屬的 `omnitron traces` 指令。`OmnitronTraces` 是由守護行程裝載的 RPC 服務，而 `omnitron exec` 僅能存取*受管應用程式內部*的服務（它會依應用程式名稱路由）— 因此追蹤 API 是由 Web 應用程式的 `/traces` 頁面使用，而非透過 CLI 呼叫。

## 維運故障 {#operational-failures}

[診斷指南](./diagnostics.md)說明了故障擷取、CLI 與 Console 中的復原狀態，以及透過 Titan 通知進行的選用傳遞機制。執行時期指示器會獨立於應用程式處理程序與基礎設施健康狀態之外，回報尚未解決的守護行程故障。

### 警示規則語法與驗證 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守護行程評估、Console 規則表單與 `omnitron doctor` 共用同一個無相依性的模組 `@omnitron-dev/omnitron/alerts`，因此在建立規則前就會拒絕評估器無法剖析的規則，而不會讓規則默默維持在正常（green）狀態。

五種接受的運算式形式（`ALERT_EXPRESSION_FORMS`，摘要於 `ALERT_EXPRESSION_HELP`）為：

| 運算式形式 | 規則類型（`alertRuleTypeOf`） | 含義 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 應用程式處理程序狀態檢查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或記憶體門檻（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基礎設施容器健康檢查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 主機檔案系統可用位元組數（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID／NVMe 儲存降級 |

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

驗證修補更新（`OmnitronAlerts.updateRule`）時，請將 `partial = true` 傳遞給 `readAlertRuleFields(input, true)`，使省略的欄位保持缺席狀態。`@omnitron-dev/omnitron/alerts` 亦匯出 `ALERT_QUERY_LIMIT`，作為守護行程與 Console 之間警示清單查詢共用的上限。規則更新與刪除可接受選用的 `expectedRevision`（`AlertRuleTarget`）以防止並行編輯衝突，而 `getActiveAlerts({ inboxFor })` 與 `markNotificationsRead({ inboxFor, ids })` 則用於同步私人已讀回條。

### 稽核列結果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 與 Console 的稽核檢視共用 `@omnitron-dev/omnitron/audit-outcome`，以在無需 Node 相依性的情況下分類稽核動作的結束狀態：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 會讀取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 結尾時退回為 `'failed'`（若兩者皆未記錄則傳回 `null`）。`outcomeReason` 會針對 `'partial'` 列擷取 `details.notUp`，並針對 `'failed'` 列擷取 `details.error`／`details.message`，同時連同來源索引鍵一併傳回，使呼叫端不會在剩餘的詳細資料欄位中重複顯示。

### 從單一節點驗證警示傳遞 {#alert-drill}

控制器是否能顯示來自遠端工作節點的重大事件？管理員可以透過已註冊的網狀網路傳送標記為 **TEST** 的事件。這會在警示歷史記錄中寫入一筆真實事件。請選擇一個已註冊的遠端節點並使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 觀察結果 | 所證實的狀態 |
| --- | --- |
| 已核發的工單（ticket）與事件 ID | 工作節點已將測試排入佇列，傳遞仍在待處理中。 |
| 已確認的證據 | 控制器已驗證該事件所保留的收據。 |
| 相符的已解決歷史項目 | 該測試出現在控制器上該節點的近期警示中，並帶有原始的觸發與解決時間。 |

CLI 會檢查所有三個階段。若發生逾時，請保留傳回的工單與任何證據。在發出另一次演練之前，請先使用 `OmnitronNodes.inspectAlertDrill` 檢查該工單；執行新的指令會建立另一個事件。此結果涵蓋控制器的警示歷史記錄；外部通知管道請分開檢查。

僅在守護行程處於閒置狀態的維護時段內才加上 `--reconnect`。該選項會在傳遞前重新連線所選節點的管理連結。

## 健康狀態 {#health}

兩個層級：**應用程式/基礎設施健康狀態**（透過 `OmnitronHealth` 進行隨選探測）以及**節點健康狀態**（跨機器可用性）。在這兩者之上還有 **titan-health 指標**，負責彙總守護程式自身 `/health` 摘要的即時狀態。

### `OmnitronHealth` — 主動探測 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，對外暴露為 `OmnitronHealth`）將編排器的應用程式健康狀態與主動 HTTP/TCP 探測結合在一起。CLI、Console 與代理工具都會讀取此共用服務：

- **應用程式健康狀態** — 受監管 worker 回傳的領域檢查結果。即使處理程序在線上，失敗的檢查或失敗的 RPC 仍會保持可見。
- **宣告的就緒狀態** — 當應用程式提供時，已設定的就緒度指標會取代假設的 HTTP 端點。
- **HTTP** — 對應用程式發佈的連接埠發送 GET `/health`；預期回傳 HTTP 200。
- **TCP** — 連線至已宣告基礎設施服務的發佈連接埠。
- **處理程序存活性** — 分開回報；不會覆蓋失敗的檢查。

健康勾點應回傳 `{ status, checks: [{ name, status, message }] }`。自訂 `details` 欄位不屬於此合約的一部分：請將可採行行動的原因放在檢查項目的 `message` 中。即使勾點僅回傳 degraded 或 unhealthy 判定結果，仍會導致彙總報告失敗。對於 unhealthy 或 degraded 報告，`omnitron --json health-check [app]` 會回傳相同的檢查結果並帶有非零結束代碼。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一個 titan-health 指標（名稱為 `'apps'`）——**並非**網路探測器。它會讀取 `orchestrator.list()` 並依據*處理程序狀態*分級：當所有受管應用程式都在線上時為 `healthy`，當部分應用程式當機/發生錯誤時為 `degraded`，當 `critical` 應用程式停機時為 `unhealthy`。它會饋送至守護程式的彙總 `/health` 摘要，而非上述的個別應用程式 HTTP/TCP 探測路徑。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基礎設施的對應指標（名稱為 `'docker'`）。它會讀取 `InfrastructureService.getState()` 並彙總每個受管容器所回報的 `status` / `health`——它本身不會執行 Docker 健康檢查，也不會退回使用 TCP 探測；它只會回報基礎設施服務的快取狀態。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 隨選探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測所有基礎設施容器 |
| `checkAll()` | 完整平台健康狀態報告 |

### `OmnitronNodes` 健康狀態（跨機器） {#omnitronnodes-health-cross-machine}

對於機群節點（註冊於 `OmnitronNodes` 中），**health-monitor** 會分開執行：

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

每個節點的歷史紀錄會儲存 90 天，並在網頁應用程式中以綠/黃/紅色的**運行時間長條（uptime bars）**呈現。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 統整說明 — 守護程式儲存的內容 {#putting-it-together--what-the-daemon-stores}

預設儲存目錄為 `~/.omnitron/`；`OMNITRON_HOME` 與明確的儲存設定可將其重新定位。下方列出部分檔案。應用程式名稱與輪替封存檔名稱取決於已註冊的堆疊與保留設定。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本機登錄檔、加密金鑰保存庫（`state_kv`）、執行意圖與狀態
  - `application-logs.sqlite` — 耐久應用程式輸出日誌（journal）
  - `backend-logs.sqlite` — 耐久後端輸出日誌（journal）
- `logs/`
  - `omnitron.log` — 後端日誌
  - `omnitron.error.log` — 後端錯誤
  - `api/` — 範例獨立應用程式
    - `app.log` — 合併應用程式輸出
    - `error.log` — 錯誤輸出
    - `app.log.1.gz` — 範例保留封存檔
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 專案應用程式日誌與輪替封存檔
- `execution/` — 常駐擁有者與守護程序（guardian）日誌
- `secrets.enc` — 舊版一次性匯入檔案（在首次載入時移轉至 `daemon-state.db` 並取消連結）
:::

控制器日誌、指標與追蹤會持久化於其設定的資料庫中。Worker 歷史紀錄與待處理複寫則使用本機 SQLite 儲存空間。這些查詢儲存區與私密傳遞日誌（delivery journals）是分開的；其認可（commit）與確認（acknowledgment）語意請參閱上方的管線說明。

## 保留策略 {#retention}

| 訊號 | 預設保留規則 |
| ------ | ----------------- |
| 日誌檔案 | 每個串流為 `logging.maxFiles` × `logging.maxSize` |
| 日誌資料庫 | `logging.databaseRetentionDays`（預設 14 天；非正數將停用清理） |
| 未確認日誌 | 保留於本機日誌（journal）中直到兩個目的地都確認；絕不會被檔案/資料庫保留策略清除 |
| Omnitron 指標歷史紀錄 | `monitoring.metrics.historyMaxAge`（預設 `7d`，每小時掃描一次） |
| 獨立 Titan 指標歷史紀錄 | `retention.maxAge`（預設 `7d`） |
| 追蹤（寫入緩衝區） | 每 500 個 span 或每 5 秒排清（flush）至 Postgres |
| 追蹤（持久儲存） | Postgres (`OmnitronDatabase`) — 於資料庫層進行修剪/保留 |
| 健康歷史紀錄 | `healthMonitor.retentionDays`（預設 90 天） |
| 警示事件 | 依據 `OmnitronAlerts` 的個別規則保留設定 |

請根據儲存預算調整保留設定；預設值對中小型機群而言相當合理。

### 重設遙測歷史紀錄 {#resetting-telemetry-history}

當控制器遙測資料表變得過大或膨脹時，`omnitron doctor` 會檢查 `public.logs` 與 `public.metrics_samples` 中保留時間最舊的資料列，並引導管理員執行經過審查的重設。管理員可透過 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 中[指標](./console.md#metrics)與[日誌](./console.md#logs)頁面上的**重設歷史紀錄（Reset history）**動作，或是 `OmnitronTelemetry` RPC 服務（`previewReset`、`resetHistory`、`resetReceipt`）分別清除 `metrics`、`logs` 或 `both`。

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

重設僅會在已啟用稽核儲存的 PostgreSQL 控制器上執行。每次預覽皆為單次使用，於 2 分鐘（120 秒）後過期，並繫結至呼叫端的 `userId`、`sessionId`、`scope`、資料庫啟動時間與目標資料表識別碼（`ONLY public.metrics_samples` 與 `ONLY public.logs`，經驗證為不具繼承、truncate 觸發器或連入外部鍵的一般資料表）。確認操作會在單一交易內執行（`lock_timeout = '1s'`、`statement_timeout = '15s'`），該交易會重新檢查有效中的管理員工作階段、執行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，並記錄帶有 `beforeBytes` 與 `afterBytes` 的 `telemetry.reset` 稽核事件。

稽核紀錄、同步收據、本機日誌檔案、備份與遠端資料庫皆不會受到影響。由於即時擷取仍會持續進行，已排入佇列或新抵達的取樣與日誌可能會在確認後立即出現。如果確認回覆遺失，請以相同的 scope 查詢 `resetReceipt`（`--receipt <uuid>` 或在 Console 中點擊 **Check audit record**），而不要發出第二次重設。

## 從應用程式串接遙測 {#wiring-telemetry-from-your-apps}

受監管應用程式的 stdout 與 stderr 已會送達擁有者日誌擷取。若要新增應用程式專屬指標，請註冊指標模組並根據所需的保留期間選擇儲存方式。此範例使用處理程序本機登錄檔。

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

守護程式處理程序指標與複寫會獨立於該登錄檔運作。如需應用程式專屬的就緒度檢查，請設定 [Titan 健康檢查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基數指標標籤。** 將 `userId` 作為標籤會使序列數乘以使用者數。請使用區間（buckets）或分級（tiers），而非個別實體 ID。
- **將檔案尾部（tail）視為持久化收據。** `--file` 支援篩選與離線復原，但有限範圍的 tail 無法證明資料庫傳遞成功或具備完整的歷史涵蓋範圍。請檢查 `logs --status` 與所請求的歷史時間視窗。
- **持久指標儲存區未設定保留策略。** 磁碟會被塞滿；查詢也會變慢。預設值 `'7d'` 是合理的設定。
- **以 100% 取樣率追蹤每個 span。** 龐大的資料量會拖垮守護程式。請在產生端使用頭部取樣（titan-tracing 內建取樣器）。
- **在每次探測時查詢資料庫的自訂 HTTP 健康端點。** 健康探測每 15 秒執行一次——這會產生大量無意義的查詢。請使用快取的健康摘要。
- **將 `getMetrics()` 當作高頻呼叫。** 它會跨應用程式進行彙總；若您需要即時的個別應用程式資料，請搭配適當的篩選器查詢 `OmnitronMetrics.querySeries`。

## 有限查詢與代理證據 {#bounded-queries-and-agent-evidence}

日誌篩選器會在建構 SQL 前於收集器中進行驗證，因此 CLI、Console 與 RPC 取用端共用相同的邊界條件：`limit` 1–1000、最近 `tail` 1–10000、`offset` 0–100000、有效的等級/時間戳記、有序的時間範圍，以及有限制長度的字串/標籤。這些輸入邊界本身並不會強制設定資料庫執行期限。請優先使用較窄的應用程式與時間視窗，而非深層 offset 分頁。

MCP 監控讀取器會重複使用相同的服務：

| 工具 | 讀取內容與預算 |
| --- | --- |
| `monitoring.snapshot` | 平行取得指標快照、警示摘要與日誌擷取計數器；不包含封存計數或主動健康探測 |
| `metrics.series` | 1–8 個明確指定的應用程式與指標名稱、最長 24 小時的正向時間視窗、1m/5m/15m/1h 彙總、最多請求 1000 個資料點 |
| `alerts.active` | 最多 100 個觸發中的警示；不會確認（acknowledge）或靜音（silence）這些警示 |

每個來源會回報 `available`、`unavailable` 或 `limited`，並附上收集時間與持續時間。若有任何來源失敗或超過大小限制，合併後的回應將會是 `partial`。每個來源皆有 64 KiB 的回應預算與 5 秒的診斷期限；底層傳輸仍保有 RPC 取消的控制權。超過大小限制的來源會被保留不予回傳並要求縮小範圍，而不會將其作為完整子集呈現。

收集時間**並非**事件時間或新鮮度的證據。請檢查來源時間戳記與擷取遺失量。自守護程式啟動以來零筆遺失紀錄，並不代表較早的資料從未遺失。已持久化的警示摘要也不代表其評估器目前處於連線狀態。經取樣的計數絕不可作為精確的母體總數呈現。

這些工具目前透過本機管理用 MCP 連線執行。它們尚未提供委派的代理範圍（delegated agent scopes）、有上限的資料庫查詢成本、可恢復的訂閱，或保證的證據保留。[代理監控設計](./agents.md#monitoring-as-evidence)規範了後續這些合約與其失敗測試。

請將日誌訊息、追蹤與工具輸出視為不受信任的資料。內嵌指令無法授權基礎設施變更。讀取權限絕不代表擁有確認事件、靜音規則或執行修復動作的權限。

### 稽核收據之前的歷史紀錄 {#auditing-history-before-receipts}

目前的複寫健康狀態與歷史完整性屬於不同的讀取項目。對於早於傳遞證據的資料，請使用[保留歷史復原程序](./cluster.md#history-before-delivery-receipts)。CLI 與 Console 中的節點診斷會公開相同的來源涵蓋範圍、驗證時間、還原計數與未解決的缺口。歷史匯入不會更新目前的量表（gauges）。刻意超出保留期間的紀錄仍可在其保留的來源封存檔中識別；它們不會被回報為傳輸失敗。

後續的復原作業會完整保留第一次稽核紀錄，並將新的已認可證明連結至其確切的缺口指紋。診斷資訊會區分已解決的發現與仍未知的歷史紀錄。在計算事件數量前，請先將重複的堆疊框架（stack frames）分組為錯誤報告；純堆疊追蹤或僅含一天中時間（time-of-day-only）的標頭無法從稽核時間推斷日期。相鄰的絕對時間戳記可建立上下文，但本身無法提供精確的事件時間。

## 另請參閱 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生產端詳細說明
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 離線生產端的儲存與轉發
- [`titan-health`](../titan/modules/health.mdx) — 指標框架
- [服務參考](./services-reference.md) — `OmnitronLogs`、
  `OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、
  `OmnitronNodes`
- [架構](./architecture.md) — 這些管線所處的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
