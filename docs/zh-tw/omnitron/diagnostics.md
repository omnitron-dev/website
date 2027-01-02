---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷發現、追蹤佐證資料，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# 維運診斷 {#operational-diagnostics}

診斷必須明確指出失敗的項目、觀察到的現象，以及能夠恢復服務的處置方式。Omnitron 在命令、執行時期健康狀態與通知配接器中皆採用相同的發現（finding）合約。擷取到異常並不代表已復原，而訊息代理（broker）接受請求也不代表人員已實際收到通知。

`doctor` 會檢查完整的內部資料庫結構（schema），包含 Titan 的 `metrics_samples` 資料表。一般測試的型別檢查會驗證必要資料表清單是否涵蓋繼承的模組資料表以及 Omnitron 自身的資料表。缺少指標資料表屬於資料庫診斷發現，而非代表圖表呈現健康且無資料的空白狀態。

## 調查失敗原因 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` 可依需求檢查已掛載的主機磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並標記 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 與 `infra.health-probe`）；`--compare-volumes <file>` 會比對已儲存的磁碟區快照差異（`infra.volume-comparison`）；而 `--storage-job <file>`（與 `--compare-volumes` 互斥）則會依據單次 `OmnitronInfra.observeStorage()` 讀數檢查本機 `StorageJobPolicy` JSON，且不預留空間或驗證寫入（`data.jobCoverage`、`writeVerified: false`，若涵蓋範圍不完整則會回報 `infra.storage-job` 發現；`data.complete` 仍僅反映內建檢查的結果）。

Console 的節點診斷會顯示與 CLI 相同的健康指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期失敗。展開 **Evidence and recovery** 即可檢視原因、發生次數與後續步驟；日誌連結會保留目前選取的節點。切換節點時會立即清除前一個節點的讀數。對話方塊在所選節點回應前會顯示載入中狀態，且較舊的請求無法覆寫較新的檢查結果。

| 失敗邊界 | 佐證與回應 |
| --- | --- |
| 應用程式處理程序 | Titan 會分類運作錯誤並控制關機；Omnitron 則負責監管處理程序狀態並擷取日誌 |
| 守護行程（Daemon）處理程序 | 未處理的拒絕（unhandled rejections）、未攔截的例外狀況與啟動失敗都會產生結構化且經去識別化處理的診斷資訊 |
| 排程工作 | 工作階段清理、指標、警示評估、叢集（fleet）心跳、日誌輪替與複寫會保留失敗狀態，直到下次成功執行為止 |
| 啟動相依性 | 失敗的遷移、遺漏的排程器註冊、遙測、追蹤與領導者選舉狀態仍會在健康檢查中保持可見 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／復原失敗與遷移完整性皆可明確區分 |
| 事件觀察器 | 非同步的一般與萬用字元失敗會傳遞給呼叫端；通知生命週期觀察器失敗會使健康狀態降級，但不會重送已傳遞的訊息 |
| 警示傳遞 | 現有的警示發件箱（outbox）會保留待處理的狀態轉換，並記錄傳遞失敗（包含無消費者接收的情況） |
| 通知傳輸 | 診斷配接器能區分已排入佇列、重複、消費者無法使用與發佈失敗等狀態 |

執行時期健康狀態是此守護行程（daemon）處理程序的有界投影（bounded projection），並非第二個持久化事件儲存區。它最多保留 100 個使用中的診斷代碼並計算重複次數。守護行程日誌才是持久化記錄。遭逐出的記錄會回報為失去投影涵蓋範圍；重新啟動會清除處理程序本機狀態，但不會清除日誌。未處理的失敗不會自動判定為已復原。週期性工作僅會在下一次成功執行後，才清除其自身的診斷發現。

緊急 stderr 邊界採用原生同步寫入。磁碟已滿、管線已關閉或無法寫入的描述元，不會在回報另一項失敗時觸發未處理的串流錯誤而導致擁有者（owner）終止。即使原始診斷發現已解決，失敗的寫入仍會在 `runtime-diagnostics` 健康狀態中保留其失敗次數、最後一次錯誤與時間戳記。這些記錄保留在有界記憶體中；儲存空間無法使用代表它們不會被持久化記錄。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗次數仍會保留。Titan 日誌記錄器接收端（sink）健康狀態與持久化日誌檔（journal）會各自回報其非同步失敗與提交確認；接受日誌呼叫並不代表已確實持久化寫入。

處理程序監視器會觀察例外狀況，但不會取代 Titan 的關機原則。致命例外不會因為寫入日誌就變得安全。健康狀態也不代表應用程式完全正確：請註冊網域（domain）健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊守護行程在 `doctor` 中會顯示為未檢查涵蓋範圍。

## 磁碟故障時仍運作中的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

雙磁碟鏡像失去其中一側磁碟後，伺服器仍可繼續回應請求。剩餘的磁碟會持續提供讀寫服務，但若再發生一次故障，整個陣列就會離線。可用空間圖表或通過的應用程式健康檢查，都無法告訴您資料目前還剩下幾份複本。

每個 Linux 守護行程都會在監控間隔期間讀取自身的核心儲存清冊。內建的 **Linux storage degraded** 規則會在第一次確認故障時建立嚴重（critical）警示。對於 RAID1 鏡像，這三項觀察結果可能會同時出現在同一事件中。

| 核心觀察結果 | 操作人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅有一個處於同步狀態 | 鏡像已失去冗餘備援能力。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前未公開任何可用容量。 |

開啟 **Alerts** 即可識別回報異常的節點。具備系統讀取權限時，點選 **Inspect storage** 會直接帶您前往該主機的 **Storage** 分頁。透過已驗證的網狀網路（mesh）執行 `omnitron --json system --node <node-id>` 也能取得相同資料。核心故障會標明受影響的裝置。硬體技術人員可利用這些觀察結果，區分究竟是磁碟機本身故障，還是插槽、控制器或電源供應器發生問題。

重複的取樣會更新同一個事件。斷線的節點、無法讀取的裝置或仍在重建中的鏡像，皆無法確認已復原。一旦守護行程觀察到受影響的裝置或其關聯鏡像已恢復正常，便會記錄為已解決的狀態轉換。原始守護行程會透過其設定的警示接收端（alert sink）傳遞嚴重狀態轉換。當節點進行同步時，控制器就會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的守護行程可能僅回報可用空間而未回報硬體健康狀態。

## 處理程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將處理程序生命週期與應用程式健康狀態分開顯示。**Running** 表示已觀察到預期的處理程序處於上線狀態；這並不證明其網域檢查已通過。**Healthy**、**Health warning**、**Unhealthy** 與 **Health unknown** 則用於描述這些檢查結果。刻意停止的應用程式其健康狀態為 **Not running**，而非憑空捏造探測失敗。

堆疊（Stack）詳細資訊會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一個節點上未被觀察到的複本。遺漏的量測值與失敗的擁有者／節點讀取結果仍會維持未知狀態。並行本機堆疊讀取器會共用單一擁有者觀察結果，且在該讀取期間遭替換的處理程序無法繼承前一個處理程序的健康狀態。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數邏輯。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（`stack diagnose`）是一項獨立的唯讀預檢作業：它會說明啟動應用程式需要哪些條件或將會變更什麼內容。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎設施擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會先檢查佈建權限，再檢查推斷的服務。針對 `controller` 與 `external` 基礎設施擁有權，**Infrastructure ownership** 會說明由誰負責佈建／遷移，而 **Application connections** 在實際檢查過端點可達性、憑證與結構（schema）之前，都會維持 **unknown** 狀態。節點不會為了讓讀數顯示為綠燈而建立替代資料庫或容器。互相衝突的基礎設施宣告或缺少控制器來源繫結，會以設定原因阻斷診斷。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **Nodes → Diagnostics**。兩者使用相同的連線讀數。執行中的應用程式、可透過 SSH 連線的機器，以及運作中且已驗證的 RPC 工作階段，屬於彼此獨立的觀測項目。

堆疊與發行版本檢視畫面會回報 **Inventory observed** 或 **Inventory unavailable**。後者表示控制器無法讀取應用程式擁有權，並不代表主機或傳輸層已離線。拓撲會將該節點保留為 **unknown**，而 `stack status` 則會將其清查狀態回報為 **unobserved**。請使用節點診斷來區分連線失敗與程序擁有者無法存取的情況；即使應用程式清查無法取得，複寫仍可能保持運作。

| 觀測狀態 | 含義與後續步驟 |
| --- | --- |
| 直接連線 / 透過 SSH 連線 | 近期有 RPC 心跳訊號且服務憑證已通過驗證；請另外檢查複寫狀態 |
| 正在開啟 / 驗證中 | 正在建立連線 |
| 已中斷連線 / 重試中 | 檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳訊號過時 | 目前可達性未知；舊的成功 ping 並不代表目前的健康狀態 |
| 追趕進度中 | 傳送處於作用中，但最舊的待處理項目已存在至少 60 秒 |
| 傳送處於作用中，存留時間無法取得 | 較舊的節點有回報確認訊息但無法證明佇列存留時間；請升級該節點以驗證延遲 |
| 複寫落後 | 有項目正在等待，且已連續 60 秒未收到確認訊息 |
| 複寫失敗 | 檢查回報的讀取、擷取或確認錯誤；排隊中的項目仍處於待處理狀態 |
| 複寫未知 | 沒有近期已驗證的連線或最新的複寫讀數 |

主節點通常每 15 秒拉取一次。**同步完成（In sync）**代表佇列為空。**跟上進度（Keeping up）**則需要同時具備近期的確認訊息，以及最舊待處理項目小於 60 秒這兩項條件。僅有最新的確認訊息無法證明這一點：龐大的舊積壓佇列仍可能處於追趕進度中。沒有佇列存留時間佐證的較舊節點會顯示為 **delivery active, queue age unavailable**，而非綠燈的同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本機的 `lastSyncAgeMs`（以避免時脈偏差），以及含閒置時間在內、過去 60 秒滑動視窗內的 `deliveryRatePerSecond`。僅有新確認的資料列會計入進度；重複的確認訊息不會重新整理進度。資料庫讀取失敗會向上傳遞為「無法取得（unavailable）」，絕不會偽裝成空佇列。從屬節點舊版的 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的依據。失敗的狀態請求會顯示為 **unavailable** 並附上原因。

選用的遙測中繼（telemetry relay）擁有自身明確的觀測項目，CLI 與 Console 皆透過 `@omnitron-dev/omnitron/relay-reading` 提供的 `relayReading(data)` 以完全一致的方式解讀。使用本機資料庫彙總器的控制器會回報 **local database**，而無需遠端傳輸。已停止的中繼、遺失的目的地、傳輸失敗或遺失的項目皆會保持可見。背景工作程序（worker）會回報 **not applicable**，因為其日誌與指標使用的是持久性複寫外寄匣（outbox）；請檢視上方的確認訊息佐證。這是節點的明確回覆，絕非從「找不到服務」錯誤推斷而來。沒有此合約的較舊節點、驗證失敗與讀取失敗皆會維持 **unavailable** 並附上原因，絕不捏造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 的中斷連線事件與心跳訊號失敗會觸發重新連線，退避時間（backoff）介於 5 秒至 2 分鐘之間。對等節點（peer）與 SSH 通道的清理作業會獨立執行，且兩者共用的期限為 5 秒，因此卡住的關閉操作不會導致重試機制失效。替代的連線會重新進行驗證。只有在該對等節點接受服務憑證後，`authenticated` 才會變為 true，並於中斷連線時重設。來自舊對等節點的回應無法覆寫其狀態或確認新工作。RPC 操作不會被隱式重播；僅有明確標示為可重試且具冪等性的操作才會加入重試機制。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀測結果，並非輪詢之間的保證。Console 每五秒會重新整理開啟中的診斷對話框，並在對話框隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式會在其 ecosystem 項目中宣告 `readiness`。若缺少此宣告，它們會維持 `degraded` 狀態並顯示 `readiness_not_configured`：單憑 `online` 並不足以確立就緒狀態（readiness）。原生引導（bootstrap）應用程式使用 `hooks.onHealthCheck`；亦可選用 HTTP 探測來補充該判定結果。

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

HTTP 探測要求符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇性地比對精確的頂層 JSON 欄位。這檢查的是已宣告的合約，而非所有業務操作。前端請使用不帶 `expect` 的 `/`；服務請使用領域欄位。回應大小上限為 64 KiB；診斷資訊絕不會包含回應主體或 URL 查詢字串。URL 中的憑證也會被拒絕。

對於傳統背景工作程序，請宣告一個 `heartbeat` 探測：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

請在**實際完成工作後**才回報，而非透過獨立於該工作的計時器來回報：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失敗時應發布 `unhealthy`，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可說明第一個週期仍在等待中。請務必 `await` 每次寫入；該輔助函式會以原子方式取代權限模式為 0600 的檔案。當未設定回報路徑時，在監督程序外部執行此函式會是空操作（no-op）。系統不會自動產生健康的心跳訊號。設定新鮮度限制時，請確保涵蓋實際工作時間加上正常的閒置間隔；遺失、過時、格式錯誤或時間在未來的回報都會導致就緒檢查失敗。

Omnitron 會將 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）與全新的 `OMNITRON_RUN_ID` 傳遞給每次傳統啟動。包裝腳本（wrapper）必須繼承這些環境變數。來自較早啟動的回報會被拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 為完成時的 Unix 時間（毫秒）；請使用實際時間，而非此範例數值。回報接受 1 至 32 個具名檢查項目，且大小不得超過 64 KiB。符號連結與特殊檔案皆會被拒絕。整體失敗無法藉由通過的檢查項目來掩蓋。引導背景工作程序（bootstrap worker）使用 Titan 的健康檢查勾點，而非心跳檔案。

量測是由健康狀態讀取端依需求觸發的。並行讀取會共用同一次探測；結果會快取 `intervalMs` 的時間（預設為 5 秒）。變更設定或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 幕後程式（daemon）日誌事件。CLI `health`、已宣告的 `health-check` 探測以及 Console 皆使用這些相同的量測結果。新增心跳宣告後，請重新啟動該背景工作程序以接收通道變數。

### 不可變發行版本 {#immutable-releases}

維運人員無需編輯已安裝的發行版本，即可新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將精確的限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的幕後程式設定中，切勿取代其他設定。受控重新啟動幕後程式後即可生效。系統拒絕使用萬用字元與心跳注入。當應用程式沒有就緒宣告時，這將作為備援方案；應用程式自身擁有的宣告仍具優先權。原生領域健康狀態一律會被保留。新的應用程式發行版本應宣告自身的合約，以便在正常上線過程中移除此維運備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指標會讀取 Docker 與本機堆疊登錄檔（stack registry）。已啟用或執行中的本機堆疊容器皆為必要項目：遺失或已停止的容器會導致健康檢查失敗。Unhealthy/starting 健康檢查狀態會保持可見。已知已停用本機堆疊中正常停止的容器，會回報為刻意停用（intentionally inactive）；其舊有的失敗健康檢查不會被視為當前的失敗。此檢查絕不會啟動、刪除或重建容器。從其作用中堆疊的**目前協調器清查清單（current reconciler inventory）**中遺漏的已停止容器，會回報為已退役（retired）。僅憑相符的堆疊名稱無法證明容器已退役。仍在執行中的已退役容器仍會發出警告，且遺失必要容器依然會導致失敗。

未知的擁有權屬於警告，而非容器不必要的證明。未載入的設定、未註冊的堆疊以及讀取預期狀態失敗都會保持明確顯示。在變更意圖之前，請先檢查專案設定、堆疊啟動狀況與容器日誌。即使快取的協調器狀態宣稱已就緒，只要 Docker 無法使用，該指標仍會失敗。所有同時發生的失敗原因皆會保留顯示。

## 領域就緒狀態 {#domain-readiness}

程序狀態與就緒狀態回答的是不同的問題。`online` 代表受監督的程序正在執行。即使事件迴圈運作正常的背景工作程序，仍可能無法提交資料或完成其業務操作。

請在引導程式（bootstrap）中實作 `hooks.onHealthCheck(app)`，並回傳公開的 `AppHealthAnswer` 合約：

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

請指明失敗的相依項目或串流。包含穩定的錯誤碼、觀測到的狀況、對服務的影響，以及下一個有用的檢查步驟。請將這些資訊回傳於 `checks[].message` 中；私有的 `details` 物件不會作為診斷檢查進行轉發。幕後程式會加上應用程式／程序名稱前綴，並將相同的訊息傳遞至 `omnitron health <app>` 與 Console 的應用程式健康狀態檢視畫面。

- 探測成功完成的工作與新鮮度，而不僅是連線能力。Redis 可能在回覆 `PING` 的同時因記憶體不足（OOM）而拒絕寫入；收集器可能接收到事件卻未將任何事件提交寫入。
- 納入每一個必要的串流。遺失的結果、過時的週期與無法讀取的回應，絕不能透過空清單或預設狀態而變成健康。
- 轉接較舊的健康狀態格式時，請保留背景工作程序的失敗判定結果。切勿因為轉接器無法識別原因就將其提升為健康狀態。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原轉換。包含資源識別碼與佐證資料、抑制未變動的健康輪詢日誌，並避免記錄機密資訊與原始請求酬載。
- 僅在必要工作成功後才恢復健康狀態。重新連線資料來源可能會導致資料時間窗口在數分鐘內不完整；在該時間窗口可用之前，請保留該說明。切勿抹除失敗佐證或捏造遺失的資料。

若要將已完成的領域檢查彙整為單一的 `AppHealthAnswer`，同時不重複執行探測（並保留可容忍的非關鍵失敗），請使用從 `@omnitron-dev/omnitron/health` 匯出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在啟動期間驗證必要的 PostgreSQL 資料表、欄位與外部索引鍵，且不引入 Omnitron 幕後程式執行時期，請從 `@omnitron-dev/omnitron/readiness`（從 `@omnitron-dev/titan-database/readiness` 重新匯出）匯入獨立的結構描述檢查器：

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

對於已註冊的實驗，請將診斷轉接器置於不可變的背景工作程序構件（artifact）之外。在啟用前後驗證釘選的構件，並僅重新啟動受影響的背景工作程序。維運復原絕不得在現有實驗識別碼下默默建立新的實作。

## 使用相同的健康狀態合約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系應用程式。使用 Titan Scheduler 處理執行間隔、防止重疊執行以及關閉流程。透過 `onHealthCheck` 回傳具名檢查，讓 CLI 與 Console 回報一致的原則、最近一次完成的嘗試、相依元件容量與復原動作。單純的排程器觸發（tick）並不足以證明其操作已成功。

對於持久性串流管線，安全的清理原則需要同時具備存留時間邊界與每個消費者群組的確認（acknowledgement）。請將群組位置、待處理項目（pending entries）的檢查與刪除操作以不可分割（atomic）的方式執行；先前觀察所計算出的邊界可能已經過時。當缺少必要的日誌消費者時，應拒絕進行清理。限制每個週期的工作量，並在回覆遺失後透過重新計算邊界來重試。可重複使用的維護元件應預設為觀察模式；主動刪除應設為明確的部署原則。

當正常寫入遭到拒絕時，容量復原必須依然能夠運作。舉例來說，當 Redis 因 OOM 拒絕整個寫入時，附帶於 `XADD` 的內嵌串流修剪（inline stream trimming）便無法釋放記憶體。請在該實際失敗情境下測試獨立清理作業，同時涵蓋待處理項目、未讀積壓（unread backlog）、多個消費者，以及在觀察與執行之間建立新消費者的情境。容量指標必須讀取寫入配額，並保留該失敗狀態，直到有效作業恢復為止。

請記錄狀態轉換與有限度的工作摘要，而非每次成功的輪詢。將僅觀察模式與受阻的清理作業顯示為降級的就緒狀態（degraded readiness），並附上保留資料的原因。當變更維運原則不應改變實驗已註冊的實作時，請將維護作業與不可變的應用程式產物（artifacts）分開。同時也請記錄生產者自身的保留限制；維護防護機制無法提供比整個管線更強的保證。

## 單一且與傳輸層無關的合約 {#one-transport-independent-contract}

請從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、證據以及選用的補救措施。
- `DiagnosticEvent`：包含發現結果（finding），外加 `eventId`、時間戳記、來源、觸發／已解決狀態，以及選用的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`：回傳已排入佇列／重複的收據，或拒絕該事件。
- `describeError`：有限度且具循環參照安全性的巢狀原因格式化工具，包含 `AggregateError` 與資料庫驅動程式錯誤碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前遮蔽所提供的憑證值；當子程序錯誤可能將憑證作為位置引數包含在內時，請使用此函式。
- `sanitizeDiagnostic`：在傳送前驗證合約、依允許清單篩選欄位、遮蔽常見的憑證格式，並限制文字與證據的大小。

請僅傳送維運事實。憑證遮蔽是一道防線，並不代表可以將請求主體、個人資料、SQL 常值或任意中繼資料納入其中。配接器（adapter）不會轉發原始堆疊追蹤（raw stacks）、標頭或酬載物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合是刻意分離的。通用橋接器使用已設定的 `titan-notifications` 傳輸層、其佇列、重試原則與 DLQ。它不會建立相互競爭的傳送引擎，且在明確接線並呼叫之前不會傳送任何內容。

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

請在發佈前先註冊消費者。訊息使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；嚴重／錯誤事件會請求緊急／高優先權。重複資料刪除會使用事件識別與狀態轉換，並搭配 24 小時的傳輸層時間視窗。重試時請重複使用相同的識別。超出該視窗的傳送可能會重複，因此接收端必須保持冪等性（idempotent）。已排入佇列的收據僅代表訊息代理（broker）已確認接收。後續的傳送取決於消費者的確認機制、重試與 DLQ 處理；系統不保證端到端的恰好一次（exactly-once）傳送。

`DiagnosticDeliveryError` 表示沒有消費者或發佈未獲確認。即使其他串流已接受，只要有一個串流失敗，就會拒絕整個扇出（fan-out）傳送。請使用相同的事件識別進行重試：已確認的串流會對該次重試進行重複刪除，而失敗的串流則可重新接受。Redis 失敗與無效的確認永遠不會被視為重複事件。傳輸層的失敗原因會在遮蔽憑證後保留，包含與發佈同時失敗的錯誤觀察者（error observer）。這能讓既有的持久性生產者保留其待處理紀錄，直到所有符合的串流都確認該事件為止。

明確的重複資料刪除鍵（deduplication keys）會透過百分比編碼（percent encoding）保留標點符號。升級時，先前透過底線替換變更的鍵值將會開啟一個新的訊息代理重複刪除視窗。消費者的冪等性必須能涵蓋跨越該部署邊界的重試。

## 連接既有的 Omnitron 警示寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的酬載轉換為共用合約。請從已設定為警示接收器（alert sink）的公開方法中呼叫它。它會在多次重試間保留穩定的識別，並為觸發（firing）與已解決（resolved）事件產生各自獨立的事件識別。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警示寄件匣（alert outbox）目前會將嚴重警示的狀態轉換傳送至已設定的接收器。此配接器不會自動轉發所有日誌行或執行時期的發現結果。其時間戳記記錄的是配接器收到該事件的時刻；原始警示識別仍會保留以供關聯追蹤。通訊軟體路由、憑證、收件人原則與升級通報（escalation）則由使用端另行實作與設定。

## 故障注入檢查清單 {#failure-injection-checklist}

請測試存取被拒、資料庫無法連線、復原（rollback）失敗、缺少警示消費者、事件處理常式遭到拒絕，以及每次暫時性失敗後的復原情況。檢查原始原因、健康狀態與結束代碼，接著驗證重試不會重複執行已提交（committed）的變更效果。[遷移保證](migrations.md) 說明了所有框架層級所使用的交易與總和檢查碼（checksum）邊界。


## 儲存空間耗盡與執行擁有權 {#storage-exhaustion-and-execution-ownership}

背景狀態寫入失敗時，常駐擁有者（resident owner）會立即觀察並保留該錯誤，而不會使其成為未處理的 Promise 拒絕。擁有者快照會回報待寫入項目、寫入失敗次數以及目前的持久化錯誤；`execution.state-persistence` 會在 CLI 與 Console 健康狀態中提供相同的診斷結果。後續若成功執行一次**完整**快照或清除作業，即可恢復目前狀態的持久性。在此之前，擁有者的狀態排清（flush）將會拒絕執行，且無法驗證正常關閉（clean shutdown）。

`log-sinks` 健康指標會回報後端目的地失敗與位元組缺口（byte gaps）。`execution.log-sinks` 則會回報常駐擁有者的對等證據。當另一個目的地已滿時，健康的日誌仍會繼續接收紀錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸層的錯誤文字會從健康狀態回應中排除。在對歷史紀錄完整性做出任何斷言之前，請先檢查接收器容量與保留的日誌。

單純的後端結束代碼為零，並不足以證明這是有意執行的平台關閉。當擁有者不存在時，監督程式（supervisor）必須取得符合其觀察到的擁有者 PID 與目前主機開機（boot）狀態的 `clean:true` 收據，才會以已停止狀態結束。未正常關閉、遺失或過時的收據會使守護程式（guardian）因對帳（reconciliation）原因而保持封鎖狀態；它絕對不會在尚存的應用程式處理程序之上啟動另一個擁有者。若監督程式自身的狀態檔案無法寫入，其私有狀態會在記憶體中保留該持久化失敗。

在具有虛擬 `storageRoots` 的受管主節點（managed masters）上，`ControllerMetricsStorage` 會透過在低於 `1/16` 保留空間水位線時延後 PostgreSQL 指標寫入（同時保持資料保留清除作業運作），以及節流重複的週期性計量器（`sampledOut` 相對於 `droppedSamples`；請參閱 [虛擬主機保留空間保護](./observability.md#virtual-host-reserve-protection)），來保護主機保留空間。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支援的受信任批次排程器，在達到日誌配額或插槽限制時會拋出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`）；在容量遭到拒絕期間保留已就緒的版本化預留項目，直到透過 `declineReady` 進行已驗證的撤回；在 `TrustedJournal` 上公開 `recoverCommitted` 以及唯讀的 `readObligation` 與 `readClaim`（用於具備佐證的 `storage-job/2` 核准）；透過 `bindStorageJob(...)` 控制代碼上的 `reconcile(id)` 來對帳中斷的提交而不發出新的預留項目；並透過 `@omnitron-dev/omnitron/storage-bootstrap` 附加專用的受信任工作者。
