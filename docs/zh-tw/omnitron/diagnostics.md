---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷發現、追蹤相關證據，並在 CLI 或 Console 中驗證復原狀況。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# 維運診斷 {#operational-diagnostics}

診斷結果必須明確指出失敗項目、觀測到的現象，以及能夠恢復服務的操作方式。Omnitron 在命令、執行時期健康狀態與通知配接器中均採用相同的診斷發現（finding）合約。成功擷取並不代表已經復原，而代理器（broker）接受訊息也不代表人員已確實收到通知。

`doctor` 會檢查完整的內部資料庫結構描述（schema），包括 Titan 的 `metrics_samples` 資料表。一般測試型別檢查會驗證必要資料表清單是否同時涵蓋繼承的模組資料表以及 Omnitron 自身的資料表。遺漏指標資料表屬於資料庫診斷發現，而非健康的空白圖表。

## 調查失敗原因 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` 會依需求檢查已掛載的主機磁碟區（依據 socket 指紋、裝置與檔案系統 ID 分組，並標記 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 與 `infra.health-probe`），而 `--compare-volumes <file>` 則會比對已儲存的磁碟區快照差異（`infra.volume-comparison`）。

Console 的節點診斷會顯示與 CLI 相同的健康狀態指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期失敗項目。展開**證據與復原（Evidence and recovery）**即可檢視原因、發生次數與後續步驟；日誌連結會保留所選取的節點。切換節點時會立即清除前一個節點的讀數。對話框會顯示載入狀態，直到所選節點回應為止，且較舊的請求不會覆寫較新的檢查結果。

| 失敗邊界 | 證據與回應 |
| --- | --- |
| 應用程式程序 | Titan 負責分類維運錯誤並控制關閉流程；Omnitron 負責監管程序狀態並擷取日誌 |
| 常駐程序（Daemon） | 未處理的拒絕（unhandled rejection）、未攔截的例外狀況與啟動失敗會產生結構化且經遮罩處理的診斷資訊 |
| 排程工作 | 工作階段清理、指標收集、警示評估、機群心跳（fleet heartbeat）、日誌輪替與複寫會持續保留失敗狀態，直到下次成功執行為止 |
| 啟動相依項目 | 失敗的資料庫遷移、遺漏的排程器註冊、遙測、追蹤與領導者選舉狀態會持續顯示於健康狀態中 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／復原（rollback）失敗以及遷移完整性皆可清楚區分 |
| 事件觀察者 | 非同步一般觀察者與萬用字元觀察者的失敗會傳遞給呼叫端；通知生命週期觀察者的失敗會降低健康狀態，但不會重新傳送已遞送的訊息 |
| 警示遞送 | 現有的警示寄件匣（outbox）會保留待處理的狀態轉換並記錄遞送失敗，包括缺乏消費者的情況 |
| 通知傳輸 | 診斷配接器能區分已排隊、重複、消費者無法使用以及發佈失敗 |

執行時期健康狀態是此常駐程序的有界投影（bounded projection），並非第二個持久性事件存放區。它最多只會保留 100 個作用中的診斷代碼並計算重複次數。常駐程序日誌才是持久性記錄。被逐出的記錄會回報為投影涵蓋範圍遺失；重新啟動會清除程序本機狀態，但不會清除日誌。未處理的失敗不會自動宣告為已復原。週期性作業只會在下一次成功執行後才清除自身的診斷發現。

緊急 stderr 邊界使用原生的同步寫入。磁碟已滿、管線關閉或無法寫入的描述元（descriptor）都不會發出未處理的串流錯誤而導致擁有者在回報另一項失敗時終止。即使原始診斷發現已經解決，寫入失敗仍會在 `runtime-diagnostics` 健康狀態中保留其次數、最後一次錯誤與時間戳記。這些記錄保留在有界記憶體中；儲存空間無法使用代表它們並未持久寫入。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗次數仍會保留。Titan 日誌記錄器接收端（sink）健康狀態與持久性日誌（durable log journal）會各自回報非同步失敗與寫入認可（commit acknowledgment）；接受日誌呼叫並不代表已完成持久化。

程序監控器會觀察例外狀況，但不會取代 Titan 的關閉原則。致命例外狀況並不會因為被記錄下來而變得安全。健康狀態良好也不代表應用程式完全正確：請註冊領域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊常駐程序在 `doctor` 中會顯示為未檢查的涵蓋範圍。

## 磁碟故障但仍在運作的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

雙磁碟鏡像（two-disk mirror）即使有一側失效，伺服器仍可能繼續回應請求。剩餘的磁碟會繼續提供讀寫服務，但若再發生一次故障，整個陣列就會離線。可用空間圖表或成功的應用程式健康檢查並無法告訴您資料還剩下幾份複本。

每個 Linux 常駐程序都會依照監控間隔讀取其自身的核心儲存清單。內建的 **Linux storage degraded** 規則會在首次確認故障時開啟嚴重警示（critical alert）。對於 RAID1 鏡像而言，同一個事件（incident）中可能會同時出現以下三項觀測結果。

| 核心觀測結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅有一個處於同步狀態 | 鏡像已失去備援（redundancy）。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前沒有可用的容量。 |

開啟 **Alerts** 以識別回報的節點。若具備 system-read 權限，**Inspect storage** 會直接帶您前往該主機的 **Storage** 分頁。您也可以使用 `omnitron --json system --node <node-id>` 透過已驗證的網格（mesh）取得相同的資料。核心故障會指出受影響的裝置。硬體技術人員可根據這些觀測結果，區分究竟是磁碟機故障，還是插槽、控制器或電源供應器的問題。

重複的取樣會更新同一個事件。中斷連線的節點、無法讀取的裝置或仍在重建中的鏡像皆無法確認復原。一旦常駐程序觀測到受影響的裝置或其關聯的鏡像已恢復正常，便會記錄一筆已解決（resolved）的狀態轉換。原始常駐程序會透過其設定的警示接收端（alert sink）遞送嚴重狀態轉換。當節點進行同步時，控制器就會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的常駐程序可能只會回報可用空間，而不會回報硬體健康狀態。

## 程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將程序生命週期與應用程式健康狀態分開顯示。**Running** 代表觀測到預期的程序已上線；這並不代表其領域檢查已經通過。**Healthy**、**Health warning**、**Unhealthy** 與 **Health unknown** 則用來描述這些檢查結果。刻意停止的應用程式會顯示 **Not running** 健康狀態，而非捏造一個探測失敗。

堆疊詳細資訊會保留應用程式、實體節點以及失敗或警告的檢查項目。健康狀態良好的複本無法掩蓋另一個節點上未被觀測到的複本。遺漏的量測值以及失敗的擁有者／節點讀取會維持未知狀態。並行讀取本機堆疊狀態的讀取端會共用同一份擁有者觀測結果，且在該次讀取期間被替換的程序無法繼承前一個程序的健康狀態。CLI 與 Console 會透過 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**啟動先決條件（Start prerequisites）**（`stack diagnose`）是一項獨立的唯讀預檢（preflight）：它會說明啟動時需要或會變更的項目。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎設施擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會在檢查推斷服務（inferred services）之前，先檢查佈建權限（provisioning authority）。針對 `controller` 與 `external` 基礎設施擁有權，**Infrastructure ownership** 會說明誰擁有佈建／遷移權限，而在端點可連線性、憑證與結構描述（schema）實際完成檢查之前，**Application connections** 會維持在 **unknown**。節點不會建立替代資料庫或容器來讓該讀數變綠。衝突的基礎設施宣告或遺漏的控制器來源繫結（binding）會以組態原因阻擋診斷。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **Nodes → Diagnostics**，兩者使用相同的連線讀數。正在執行的應用程式、可透過 SSH 連線的機器，以及已通過驗證並正常運作的 RPC 工作階段，各自屬於獨立的觀測項目。

堆疊與發行版本檢視會回報 **Inventory observed** 或 **Inventory unavailable**。後者表示控制器無法讀取應用程式擁有權；這並不代表主機或傳輸層處於離線狀態。拓撲會將該節點保留為 **unknown**，而 `stack status` 則會將其清冊回報為 **unobserved**。請使用節點診斷來區分連線失敗與程序擁有者無法存取的情況；即使應用程式清冊無法取得，複寫仍可能持續運作。

| 觀測結果 | 含義與後續步驟 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 近期有 RPC 心跳訊號且服務憑證已通過驗證；請另行檢查複寫狀態 |
| 正在開啟／正在驗證 | 正在建立連線中 |
| 已中斷連線／重試中 | 請檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳訊號過時 | 目前的可達性未知；過去曾成功的 ping 並不代表目前的健康狀態 |
| 正在追趕進度 | 傳送處於作用中，但最舊的待處理項目已等待至少 60 秒 |
| 傳送作用中，無法取得項目存留時間 | 較舊的節點有回報確認訊息但無法證明佇列存留時間；請升級該節點以驗證延遲狀況 |
| 複寫落後 | 有項目正在等待且已連續 60 秒未收到確認訊息 |
| 複寫失敗 | 請檢查回報的讀取、擷取或確認錯誤；排隊中的項目仍維持待處理狀態 |
| 複寫狀態未知 | 無法取得近期的已驗證連線或最新的複寫讀數 |

主節點通常每 15 秒提取一次。**In sync** 表示佇列為空。**Keeping up** 則需同時滿足近期收到確認訊息，且最舊的待處理項目小於 60 秒。僅憑最新的確認訊息無法證明這一點：龐大的舊積壓佇列仍可能處於追趕狀態。缺乏佇列存留時間證據的較舊節點會顯示 **delivery active, queue age unavailable**，而非綠燈同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本機的 `lastSyncAgeMs`（以避免時鐘偏差），以及涵蓋閒置時間在內的 60 秒滾動視窗內的 `deliveryRatePerSecond`。僅有新確認的資料列會納入計算；重複的確認訊息不會刷新進度。資料庫讀取失敗會向上傳遞為無法取得狀態，絕不會回報為空佇列。從屬節點舊有的 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的依據。失敗的狀態請求會顯示為 **unavailable**，並附上原因。

選用的遙測中繼具有獨立且明確的觀測項目，CLI 與 Console 會透過 `@omnitron-dev/omnitron/relay-reading` 匯出的 `relayReading(data)` 以完全相同的方式解析。使用本機資料庫彙總器的控制器會回報 **local database**，無須遠端傳輸。已停止的中繼、遺失的目的地、傳輸失敗或遭捨棄的項目皆會維持可見狀態。工作節點會回報 **not applicable**，因為其日誌與指標使用的是持久性複寫發件匣；請檢查上方的確認證據。這是節點明確回覆的結果，絕非從遺失服務的錯誤推斷而來。未具備此合約的較舊節點、驗證失敗與讀取失敗都會維持 **unavailable** 並附上原因，不會偽造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 斷線事件與心跳訊號失敗會觸發採用退避機制的重新連線，退避時間介於 5 秒至 2 分鐘之間。對等節點與 SSH 通道的清理作業會獨立執行，並設有合計五秒的截止期限，因此卡住的關閉程序不會導致無法重試。替換的新連線會重新進行驗證。只有在對等節點接受服務憑證後，`authenticated` 才會變為 `true`，並在斷線時重設。來自舊對等節點的回應無法覆寫其狀態或確認新工作。RPC 操作不會隱式重播；僅有明確標記為可重試且具冪等性的操作才會加入重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀測當下的結果，並不保證輪詢間隔期間的狀態。Console 每五秒會重新整理一次開啟中的診斷對話框，並在視窗隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式會在生態系統項目中宣告 `readiness`。若未宣告此項目，它們將維持 `degraded` 狀態並顯示 `readiness_not_configured`：僅有 `online` 狀態並不足以確立就緒狀態。原生啟動（bootstrap）應用程式則使用 `hooks.onHealthCheck`；亦可搭配選用的 HTTP 探測來補充該判定結果。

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

HTTP 探測要求符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇性地比對完全相符的頂層 JSON 欄位。這項檢查針對的是已宣告的合約，而非所有的業務操作。前端應用請使用不含 `expect` 的 `/`；服務則請使用領域欄位。回應大小上限為 64 KiB；診斷資訊絕不會包含回應主體或 URL 查詢字串，且會拒絕包含在 URL 中的憑證。

對於傳統背景工作進程，請宣告一個 `heartbeat` 探測：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

請在**實際完成工作後**進行回報，而非依賴與該工作無關的計時器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

發生失敗時，應發布 `unhealthy` 狀態，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可用於說明第一個週期仍在等待中。請務必 `await` 每次寫入操作；該輔助函式會以原子方式取代權限為 0600 的檔案。當未設定回報路徑而在監督程式外部執行時，此操作為空操作（no-op）。系統不會自動發送健康心跳。請將新鮮度限制設定為足以涵蓋實際工作時間加上正常閒置間隔；遺失、過時、格式錯誤或時間戳記位於未來的回報都會導致就緒檢查失敗。

Omnitron 會將 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）與全新的 `OMNITRON_RUN_ID` 傳遞給每次傳統啟動的程序。包裝腳本必須繼承這些環境變數。來自較早啟動實例的回報將遭到拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成時的 Unix 時間（毫秒）；請使用實際時間，而非此範例數值。回報接受 1 至 32 個具名檢查項目，且檔案大小上限為 64 KiB。符號連結與特殊檔案將遭到拒絕。整體失敗狀態無法透過部分通過的檢查項目來掩蓋。啟動型（bootstrap）工作進程請使用 Titan 的健康掛鉤，而非心跳檔案。

量測作業由健康檢查讀取端按需求驅動。並行讀取會共用同一次探測；結果會快取 `intervalMs` 的時間（預設為 5 秒）。設定變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 守護行程日誌事件。CLI `health`、已宣告的 `health-check` 探測以及 Console 皆使用相同的量測結果。新增心跳宣告後，請重新啟動該工作進程以接收通道變數。

### 不可變發行版本 {#immutable-releases}

維運人員無須編輯已安裝的發行版本即可新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將確切的完整限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的守護行程設定中；切勿取代其他設定。透過受控方式重新啟動守護行程即可啟用。系統不允許使用萬用字元與心跳注入。當應用程式本身未宣告就緒設定時，此設定可作為備援方案；若應用程式自有宣告，則以其優先。原生領域健康檢查始終會被保留。新的應用程式發行版本應自行宣告其合約，以便在正常佈署流程中移除此維運人員備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 狀態指示器會讀取 Docker 與本機堆疊登錄檔。已啟用或正在執行之本機堆疊的容器屬於必要項目：遺失或已停止的容器會導致健康檢查失敗。處於不健康／啟動中（unhealthy/starting）的健康檢查狀態仍會維持可見。屬於已知已停用本機堆疊的正常停止容器，會回報為刻意停用（intentionally inactive）；其舊有的失敗健康檢查不會被視為當前的失敗。此機制絕不會啟動、刪除或重建容器。若已停止的容器未列入其作用中堆疊的**目前協調器清冊（current reconciler inventory）**，則會回報為已退役（retired）。僅憑相符的堆疊名稱無法證明該容器已退役。仍在執行的已退役容器仍會顯示為警告，而遺失的必要容器依然會導致檢查失敗。

未知的擁有權屬於警告訊息，並不代表該容器是不必要的。未載入的設定、未登錄的堆疊以及失敗的預期狀態讀取都會維持明確顯示。變更意圖前，請先檢查專案設定、堆疊啟動狀況與容器日誌。即使快取的協調器狀態宣稱已就緒，當 Docker 無法使用時，指示器仍會判定為失敗。所有同時發生的失敗原因皆會被保留。

## 領域就緒狀態 {#domain-readiness}

程序狀態與就緒狀態回答的是不同的問題。`online` 代表受監督的程序正在執行。即使工作進程的事件迴圈正常運作，它仍可能無法提交資料或完成其業務操作。

請在啟動程式（bootstrap）中實作 `hooks.onHealthCheck(app)` 並回傳公開的 `AppHealthAnswer` 合約：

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

請明確指出失敗的相依項目或資料流名稱，並包含穩定的錯誤碼、觀測到的狀況、對服務造成的影響以及下一步應進行的檢查。請將這些資訊放在 `checks[].message` 中回傳；私有的 `details` 物件不會作為診斷檢查項目轉發。守護行程會加上應用程式／程序名稱前綴，並將相同的訊息傳遞至 `omnitron health <app>` 與 Console 的應用程式健康狀態檢視。

- 探測應確認工作是否成功完成與資料新鮮度，而非僅測試連線能力。Redis 可能在回應 `PING` 的同時因 OOM 而拒絕寫入；收集器也可能在未提交任何事件的情況下持續接收事件。
- 涵蓋每一個必要的資料流。遺失的結果、過時的週期與無法讀取的回應，絕不可透過空清單或預設狀態而變成健康狀態。
- 在轉接較舊的健康狀態格式時，務必保留工作進程的失敗判定。切勿因為轉接器無法辨識原因而將其提升為健康狀態。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原轉換。應包含資源識別與佐證資料、抑制未變動的正常輪詢日誌，並避免記錄機密資訊與原始請求酬載。
- 只有在必要工作成功完成後才恢復為健康狀態。重新連線資料來源可能會導致資料時間窗口在數分鐘內處於不完整狀態；請保留該說明直到時間窗口可用為止。切勿抹除失敗證據或捏造遺失的資料。

若要在不重複執行探測的情況下將已完成的領域檢查彙整為單一 `AppHealthAnswer`（同時保留可容忍的非關鍵失敗），請使用 `@omnitron-dev/omnitron/health` 匯出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在啟動期間驗證必要的 PostgreSQL 資料表、欄位與外部索引鍵，且不引入 Omnitron 守護行程執行時期，請從 `@omnitron-dev/omnitron/readiness`（重新匯出自 `@omnitron-dev/titan-database/readiness`）匯入獨立的結構檢查器：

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

對於已登錄的實驗，請將診斷轉接器置於不可變的工作進程成品之外。在啟用前後驗證已釘選的成品，並僅重新啟動受影響的工作進程。維運復原作業絕不可在現有的實驗識別下悄然建立新的實作。

## 使用相同的健康狀態合約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系統應用程式。使用 Titan Scheduler 處理執行間隔、防止重疊執行與關閉流程。透過 `onHealthCheck` 回傳具名檢查，讓 CLI 與 Console 回報相同的原則、最後完成的嘗試、相依性容量與復原動作。單憑排程器的一次觸發（tick）並不足以證明其操作已成功。

對於持久性串流管線，安全的清理原則需要同時具備存留時間邊界與所有消費者群組的確認（acknowledgement）。請將群組位置與待處理項目檢查與刪除動作以原子方式一併執行；由先前觀測計算出的邊界可能已經過時。當缺少必要的日誌消費者時，拒絕執行清理。限制每個週期的工作量，並在回覆遺失後重新計算邊界以進行重試。將可重複使用的維護元件預設為觀測模式；讓主動刪除成為明確的部署原則。

當正常寫入遭到拒絕時，容量復原仍必須能夠進行。例如，當 Redis 因 OOM 拒絕整個寫入操作時，附掛在 `XADD` 上的內嵌串流修剪（inline stream trimming）將無法釋放記憶體。請在該實際失敗情況下測試獨立的清理作業，並同時測試待處理項目、未讀取積壓、多個消費者，以及在觀測與執行之間建立消費者的情境。容量指標必須讀取寫入預算，並保留該失敗狀態直到有效作業恢復為止。

僅記錄狀態轉換與有限的工作摘要，而非每次成功的輪詢。將僅限觀測模式與受阻的清理顯示為降級的就緒狀態（degraded readiness），並附上保留資料的原因。當變更維運原則不應改變實驗已註冊的實作時，請將維護作業與不可變的應用程式成品分開。同時記錄生產者本身的保留限制；維護防護無法承諾比整條管線更強的保證。

## 單一且不依賴傳輸層的合約 {#one-transport-independent-contract}

請從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、證據以及選用的補救措施。
- `DiagnosticEvent`：包含一項發現加上 `eventId`、時間戳記、來源、引發/已解決（raised/resolved）狀態，以及選用的關聯/資源識別碼。
- `DiagnosticSink.deliver(event)`：回傳已排入佇列／重複的回執，或拒絕該請求。
- `describeError`：具上限且循環安全（cycle-safe）的巢狀原因格式化工具，包含 `AggregateError` 與資料庫驅動程式錯誤碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前遮蔽傳入的憑證值；當子程序錯誤可能將憑證作為位置引數包含在內時，請使用此函式。
- `sanitizeDiagnostic`：在傳遞前驗證合約、依允許清單篩選欄位、遮蔽常見的憑證格式，並限制文字與證據的長度。

僅傳送維運事實。憑證遮蔽是一道防線，而非允許包含請求主體、個人資料、SQL 常值（literal）或任意中繼資料的理由。配接器不會轉送原始堆疊追蹤、標頭與承載物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合是刻意分開設計的。通用橋接器會使用已設定的 `titan-notifications` 傳輸、其佇列、重試原則與 DLQ。它不會建立競爭性的傳遞引擎，且在明確接線並呼叫之前不會傳送任何內容。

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

發布前請先註冊消費者。訊息使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；關鍵／錯誤事件會請求緊急／高優先權。重複資料刪除使用事件識別與狀態轉換，並搭配 24 小時的傳輸視窗。請在重試時重複使用相同的識別碼。超出該視窗的傳遞可能會重複，因此接收端必須保持冪等性（idempotent）。已排入佇列的回執僅表示代理器（broker）已確認接收。後續傳遞由消費者確認、重試與 DLQ 處理決定；本機制不宣稱提供端對端恰好一次（exactly-once）的保證。

`DiagnosticDeliveryError` 代表沒有消費者或發布未獲確認。即使其他串流已接受，單一失敗的串流仍會拒絕整個扇出（fan-out）操作。請使用相同的事件識別碼進行重試：已確認的串流會對該重試進行重複資料刪除，而失敗的串流則可接受它。Redis 失敗與無效的確認永遠不會被視為重複項目。傳輸層原因會經過憑證遮蔽後保留下來，包含在發布同時失敗的錯誤觀測器。這讓現有的持久性生產者能夠保留其待處理記錄，直到所有符合的串流皆確認該事件為止。

明確的重複資料刪除鍵會透過百分比編碼（percent encoding）保留標點符號。升級時，先前曾以底線替換變更過的鍵會開啟一個新的代理器重複資料刪除視窗。消費者的冪等性必須涵蓋跨越該部署邊界的重試。

## 連接現有的 Omnitron 警報寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的承載轉換為共用合約。請從設定為警報接收端（alert sink）的公開方法中呼叫它。它在重試之間保留穩定的識別碼，並為觸發（firing）與已解決（resolved）分別產生獨立的事件識別碼。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警報寄件匣目前會將關鍵警報轉換傳遞至已設定的接收端。此配接器不會自動轉送所有日誌行或執行時期發現。其時間戳記記錄的是在配接器接收到資料的時間；原始警報識別碼仍會保留以供關聯追蹤。通訊軟體路由、憑證、收件人原則與升級機制皆屬於消費端需另行加入的責任。

## 失敗注入檢查清單 {#failure-injection-checklist}

請測試存取遭拒、資料庫無法連線、復原失敗（rollback failure）、缺少警報消費者、事件處理函式遭拒絕，以及每次暫時性失敗後的復原情況。檢查原始原因、健康狀態與結束代碼，然後驗證重試不會重複執行已提交的效果。[遷移保證](migrations.md) 說明了所有框架層使用的交易與檢查碼邊界。


## 儲存空間耗盡與執行所有權 {#storage-exhaustion-and-execution-ownership}

失敗的背景狀態寫入會立即被觀測到，並由常駐擁有者（resident owner）保留。它不會成為未處理的 Promise 拒絕。擁有者快照會回報待處理寫入、失敗寫入次數與目前的持久化錯誤；`execution.state-persistence` 則會在 CLI 與 Console 健康狀態中提供相同的發現。後續一次成功的**完整**快照或清除作業可以恢復目前的狀態持久性。在此之前，擁有者的狀態清除寫入（state flush）將會拒絕，且無法認證為正常關閉。

`log-sinks` 健康狀態指標會回報後端目標失敗與位元組缺口。`execution.log-sinks` 則回報常駐擁有者的對應證據。當另一個目標已滿時，健康的日誌仍會繼續接收記錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸層錯誤文字不會包含在健康狀態回應中。在宣告歷史記錄完整性之前，請先檢查接收端容量與保留的日誌。

單憑後端結束代碼為零並不能證明平台是有意關閉。當擁有者消失時，監督程序在以已停止狀態結束前，需要一份符合其所觀測之擁有者 PID 與目前主機開機紀錄的 `clean:true` 回執。髒污（dirty）、遺失或過時的回執會讓守護程序保持阻塞狀態並附上協調原因；它絕對不會在仍存活的應用程式程序之上啟動另一個擁有者。如果監督程序本身的狀態檔案無法寫入，其內部狀態會在記憶體中保留該持久化失敗。
