---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷結果、追蹤其證據，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# 維運診斷 {#operational-diagnostics}

診斷結果必須明確說明發生了什麼故障、觀察到什麼現象，以及什麼方法可以恢復服務。Omnitron 在命令、執行時期健康狀態與通知配接器中皆使用相同的診斷結果契約。擷取到故障並不代表已經復原，訊息代理接受訊息也不代表人員已實際收到通知。

`doctor` 會檢查完整的內部資料庫結構描述，包括 Titan 的 `metrics_samples` 資料表。一般測試的型別檢查會驗證必要資料表清單是否涵蓋繼承的模組資料表以及 Omnitron 自有的資料表。缺少指標資料表屬於資料庫診斷發現，而非健康的空白圖表。

## 調查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console 的節點診斷會顯示與 CLI 相同的健康狀態指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期故障。展開 **證據與復原** 即可查看原因、發生次數與後續步驟；日誌連結會保留目前選取的節點。切換節點時會立即清除前一個節點的讀數。對話方塊在所選節點回應前會顯示載入狀態，且較舊的請求無法覆寫較新的檢查結果。

| 故障邊界 | 證據與回應 |
| --- | --- |
| 應用程式程序 | Titan 會分類維運錯誤並控制關閉流程；Omnitron 則監督程序狀態並擷取日誌 |
| 常駐程式 | 未處理的 rejection、未攔截的例外與啟動失敗會產生結構化且經遮罩處理的診斷資訊 |
| 排程工作 | 工作階段清理、指標、警示評估、叢集心跳、日誌輪替與複寫會保留失敗狀態，直到下次成功執行為止 |
| 啟動相依項目 | 失敗的遷移、缺少排程器註冊、遙測、追蹤與領導者選舉狀態都會持續顯示在健康狀態中 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易與回滾失敗以及遷移完整性皆可明確區分 |
| 事件觀察者 | 非同步的一般與萬用字元觀察者失敗會回傳給呼叫端；通知生命週期觀察者失敗會降低健康狀態，但不會重新傳送已送達的訊息 |
| 警示傳遞 | 現有的警示寄件匣（outbox）會保留待處理的狀態轉換，並記錄傳遞失敗（包含無消費者可用的情況） |
| 通知傳輸 | 診斷配接器可區分已排入佇列、重複訊息、消費者不可用與發布失敗 |

執行時期健康狀態是此常駐程式的有界投影，而非第二個持久化事件存放區。它最多保留 100 個使用中的診斷代碼並計算重複次數。常駐程式日誌才是持久化紀錄。遭到逐出的紀錄會回報為失去投影涵蓋範圍；重新啟動會清除程序本地狀態，但不會清除日誌。未處理的故障不會自動宣告復原。週期性工作只有在下次成功執行後，才會清除自身的診斷發現。

緊急標準錯誤（stderr）邊界使用原生同步寫入。磁碟已滿、管線關閉或無法寫入的檔案描述子，不會在回報其他故障時發出未處理的串流錯誤而導致擁有者終止。寫入失敗的次數、最後一次錯誤與時間戳記會保留在 `runtime-diagnostics` 健康狀態中，即使原始的診斷發現已經解決亦然。這些紀錄保留在有界記憶體中；儲存空間不可用代表它們並未進行持久化紀錄。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗次數仍會保留。Titan 日誌紀錄器接收端健康狀態與持久化日誌日誌檔會各自回報其非同步失敗與認可確認；接受日誌呼叫並不代表已完成持久化。

程序監控器會觀察例外狀況，但不會取代 Titan 的關閉原則。致命例外不會因為寫入日誌就變得安全。健康狀態也不代表應用程式本身完全正確：請註冊網域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊常駐程式在 `doctor` 中會顯示為未檢查的涵蓋範圍。

## 磁碟故障但仍在執行的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

當雙磁碟鏡像失去其中一側磁碟時，伺服器仍可繼續回應請求。剩餘的磁碟會持續提供讀寫服務，但若再發生一次故障，整個陣列就會離線。可用空間圖表或成功的應用程式健康檢查，都無法告訴您目前還剩下幾份資料複本。

每個 Linux 常駐程式會在監控間隔期間讀取自身的核心儲存裝置清單。內建的 **Linux 儲存裝置降級** 規則會在第一次確認故障時建立重大警示。對於 RAID1 鏡像，這三項觀察結果可能會出現在同一個事件中。

| 核心觀察結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅有一個處於同步狀態 | 鏡像已失去備援能力。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前沒有可用的容量。 |

開啟 **警示** 以識別回報的節點。若具備系統讀取權限，點擊 **檢查儲存裝置** 即可直接前往該主機的 **儲存裝置** 分頁。透過經過驗證的網狀網路使用 `omnitron --json system --node <node-id>` 也能取得相同資料。核心故障會指出受影響的裝置。硬體技術人員可利用這些觀察結果來區分是硬碟故障，還是插槽、控制器或電源供應器出現問題。

重複的取樣會更新同一個事件。已中斷連線的節點、無法讀取的裝置或仍在重建中的鏡像，皆無法確認已經復原。一旦常駐程式觀察到受影響的裝置或其關聯的鏡像已恢復正常，便會記錄為已解決的狀態轉換。發起端常駐程式會透過其設定的警示接收端傳送重大狀態轉換。當節點進行同步時，控制器便會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的常駐程式可能會回報可用空間，但不會回報硬體健康狀態。

## 程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將程序生命週期與應用程式健康狀態分開顯示。**執行中** 代表觀察到預期的程序正在線上執行；這並不證明其網域檢查已通過。**健康**、**健康警告**、**不健康** 與 **健康狀態不明** 則用來描述這些檢查結果。刻意停止的應用程式其健康狀態為 **未執行**，而非虛構的探測失敗。

堆疊詳細資訊會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一個節點上未被觀察到的複本。遺漏的測量資料以及失敗的擁有者／節點讀取會維持為不明狀態。並行執行的本地堆疊讀取器會共用同一份擁有者觀察結果，且在該次讀取期間被替換的程序無法繼承前一個程序的健康狀態。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數邏輯。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**啟動先決條件**（`stack diagnose`）是一個獨立的唯讀預先檢查：它會說明啟動時需要什麼條件或會變更哪些項目。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎架構擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會在檢查推論出的服務之前，先檢查佈建授權。對於 `controller` 與 `external` 基礎架構擁有權，**基礎架構擁有權** 會說明由誰負責佈建／遷移，而 **應用程式連線** 在實際檢查端點可達性、憑證與資料庫結構描述之前會維持 **不明** 狀態。節點不會為了讓讀數呈現綠燈而建立替代資料庫或容器。衝突的基礎架構宣告或缺少控制器來源繫結會因組態原因而阻斷診斷。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **節點 → 診斷**。兩者皆使用相同的連線讀數。正在執行的應用程式、可透過 SSH 連線的機器，以及可正常運作且經過驗證的 RPC 工作階段，這三者是各自獨立的觀察項目。

堆疊與發行版本檢視畫面會回報 **已觀察到清冊** 或 **清冊無法使用**。後者代表控制器無法讀取應用程式擁有權；這並不證明主機或傳輸層處於離線狀態。拓撲會將該節點保留為 **不明**，而 `stack status` 會將其清冊回報為 **未觀察**。請使用節點診斷來區分連線失敗與程序擁有者不可用的情況；當應用程式清冊無法使用時，複寫仍可能保持作用中。

| 觀察結果 | 意義與後續步驟 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 近期有 RPC 心跳且已驗證服務憑證；請另外檢查複寫狀態 |
| 開啟中／驗證中 | 正在建立連線 |
| 已中斷連線／重試中 | 請檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳過期 | 目前的可達性不明；過去成功的 ping 並不代表目前的健康狀態 |
| 追趕中 | 傳遞作業處於作用中，但最舊的待處理項目已至少等待 60 秒 |
| 傳遞作用中，但無法取得項目時間 | 較舊的節點會回報確認訊息，但無法證明佇列延遲時間；請升級該節點以驗證延遲 |
| 複寫落後 | 項目正在等待處理，且已超過 60 秒未收到任何確認訊息 |
| 複寫失敗 | 請檢查回報的讀取、擷取或確認錯誤；已排入佇列的項目仍會維持待處理狀態 |
| 複寫狀態不明 | 目前沒有近期經過驗證的連線或最新的複寫讀數 |

主節點通常每 15 秒提取一次。**已同步** 代表佇列為空。**跟上進度** 需要同時滿足兩項條件：近期有確認訊息，且最舊的待處理項目未超過 60 秒。單憑最新的確認訊息並不足以證明此狀態：大量累積的舊待處理項目仍可能處於追趕狀態。缺少佇列存留時間證據的較舊節點會顯示為 **傳遞作用中，無法取得佇列存留時間**，而非綠燈的同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本地的 `lastSyncAgeMs`（以避免時鐘偏移影響），以及包含閒置時間在內的 60 秒滾動視窗內的 `deliveryRatePerSecond`。僅有新確認的資料列會計入進度；重複的確認訊息不會刷新進度。資料庫讀取失敗會傳播為無法使用，絕不會被視為空佇列。從屬節點舊有的 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的證據。失敗的狀態請求會顯示為 **無法使用**，並附上原因。

選用的遙測中繼器具有其獨立且明確的觀察結果，CLI 與 Console 皆透過 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 以相同方式解讀。使用本地資料庫彙總器的控制器會回報 **本地資料庫**，而不需要遠端傳輸。已停止的中繼器、缺少目的地、傳輸失敗或丟棄的項目都會保持可見。工作節點會回報 **不適用**，因為它們的日誌與指標使用的是持久化複寫寄件匣（outbox）；請檢查上方的確認證據。這是明確的節點回覆，絕非根據缺少服務錯誤所做的推論。沒有此契約的較舊節點、驗證失敗與讀取失敗都會維持為 **無法使用** 並附上原因，不會偽造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 中斷連線事件與心跳失敗會觸發採用退避機制的重新連線，退避時間從 5 秒到 2 分鐘不等。對等端與 SSH 通道的清理會獨立執行，且兩者合計有 5 秒的截止時間，因此卡住的關閉程序不會導致重試停用。替代連線會重新進行驗證。只有在該對等端接受服務憑證後，`authenticated` 才會變為 true，並在中斷連線時重設。來自舊對等端的回應無法覆寫其狀態或確認新的工作。RPC 操作不會隱含地重播；只有明確標記為可重試且具冪等性的操作才會啟用重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀察結果，而非輪詢期間的保證狀態。Console 每 5 秒會重新整理一次開啟中的診斷對話方塊，並在視窗隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式會在生態系統項目中宣告 `readiness`。若未宣告，應用程式將維持 `degraded` 狀態並回報 `readiness_not_configured`：僅僅 `online` 並不足以證明其就緒。原生啟動引導（bootstrap）應用程式會使用 `hooks.onHealthCheck`；可選的 HTTP 探測可作為該判定的補充。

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

HTTP 探測會檢查預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇性地精確比對頂層 JSON 欄位。這只檢查已宣告的合約，而非所有業務操作。前端可使用不帶 `expect` 的 `/`；服務則可使用領域欄位。回應大小限制為 64 KiB；診斷資訊絕對不會包含回應主體或 URL 查詢字串，且拒絕使用包含認證資訊的 URL。

對於傳統的背景工作執行緒（background worker），請宣告一個 `heartbeat` 探測：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

請**在實際工作完成後**回報，而非透過獨立於該工作的計時器進行：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失敗時應發布 `unhealthy`，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可用來說明第一個週期仍在等待中。請務必 await 每次寫入；輔助函式會以原子方式替換權限為 0600 的檔案。當未設定回報路徑而在監管程序（supervisor）外執行時，這會是無效操作（no-op）。系統不會自動產生健康的活動訊號（heartbeat）。請將新鮮度限制設定為足以涵蓋實際工作加上正常閒置間隔的時間；缺失、過期、格式錯誤或來自未來的回報都會導致就緒檢查失敗。

Omnitron 會在每次傳統啟動時傳入 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）以及全新的 `OMNITRON_RUN_ID`。包裝腳本（wrapper）必須繼承這些變數。來自先前啟動執行個體的回報將會遭到拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成時的 Unix 時間（毫秒）；請使用實際時間，而非此範例中的數值。回報允許包含 1–32 個具名檢查，且大小上限為 64 KiB。符號連結與特殊檔案均會遭到拒絕。整體失敗無法藉由通過的檢查來掩蓋。Bootstrap 工作執行緒應使用 Titan 的健康掛鉤（health hook），而非活動訊號檔案。

量測是由健康狀態讀取端按需求驅動的。並行讀取會共用同一個探測；結果會快取 `intervalMs`（預設為 5 秒）。設定變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 常駐程式日誌事件。CLI `health`、宣告的 `health-check` 探測以及 Console 皆使用這些相同的量測結果。新增活動訊號宣告後，請重新啟動對應的工作執行緒以接收通道變數。

### 不可變發行版本 {#immutable-releases}

維運人員無需編輯已安裝的發行版本，即可新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將精確的完整限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的常駐程式設定中；切勿覆蓋其他設定。受控重新啟動常駐程式後即可啟用。系統拒絕使用萬用字元與注入活動訊號。當應用程式未宣告就緒檢查時，這會作為備援方案；應用程式自身宣告的設定始終優先。原生的領域健康檢查一律會被保留。新的應用程式發行版本應宣告自己的合約，以便在正常部署過程中移除此維運備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指標會讀取 Docker 與本機堆疊登錄檔（stack registry）。已啟用或執行中的本機堆疊容器屬於必要項目：缺失或已停止的容器會導致健康檢查失敗。Unhealthy／starting 狀態的健康檢查仍會保持可見。已知已停用本機堆疊中正常停止的容器，會回報為「刻意處於非使用中（intentionally inactive）」；其先前失敗的健康檢查不會被視為當前的失敗。此機制絕不會啟動、刪除或重建容器。若某個已停止的容器未出現在其作用中堆疊的**當前協調器清冊（current reconciler inventory）**中，則會回報為已汰除（retired）。僅憑相符的堆疊名稱並不足以證明其已汰除。仍在執行中的已汰除容器仍會產生警告，而缺失的必要容器依然會導致失敗。

不明的所有權僅為警告，並非容器多餘的證明。未載入的設定、未註冊的堆疊以及失敗的預期狀態讀取都會明確呈現。在變更意圖之前，請先檢查專案設定、堆疊啟動狀態與容器日誌。即使快取的協調器狀態宣稱就緒，Docker 無法使用仍會使該指標失敗。所有同時發生的失敗原因皆會被保留。

## 領域就緒狀態 {#domain-readiness}

程序狀態與就緒狀態回答的是不同的問題。`online` 表示受監管的程序正在執行。即使事件迴圈正常運作的工作執行緒，仍可能無法寫入資料或完成其業務操作。

請在 bootstrap 中實作 `hooks.onHealthCheck(app)`，並回傳公開的 `AppHealthAnswer` 合約：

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

請具名指出失敗的相依項目或串流，並包含穩定的錯誤碼、觀察到的狀況、對服務的影響以及下一步實用的檢查方式。請將這些資訊回傳於 `checks[].message` 中；私有的 `details` 物件不會作為診斷檢查進行轉發。常駐程式會加上應用程式／程序名稱前綴，並將相同的訊息帶往 `omnitron health <app>` 與 Console 的應用程式健康狀態檢視。

- 探測成功執行的工作與資料新鮮度，而不僅是連線能力。Redis 可能正常回應 `PING`，卻因記憶體不足（OOM）而拒絕寫入；收集器（collector）可能收到事件，卻未實際寫入任何一筆。
- 納入每一個必要的串流。缺失的結果、過期的週期與無法讀取的回應，絕不能因為空清單或預設狀態而被判定為健康。
- 在轉接較舊的健康狀態格式時，保留工作執行緒的失敗判定。切勿因為轉接器無法識別原因而將其升級為健康。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原的狀態轉換。包含資源識別資訊與證據、抑制未變更的健康輪詢日誌，並避免記錄密鑰與原始請求酬載。
- 僅在必要工作成功後才恢復健康狀態。重新連線資料來源後，資料時間窗口可能仍有數分鐘處於不完整狀態；請保留該說明直到時間窗口可用為止。切勿抹除失敗證據或捏造缺失的資料。

若要在啟動期間驗證必要的 PostgreSQL 資料表、欄位與外部索引鍵，且不引入 Omnitron 常駐程式執行時期，請從 `@omnitron-dev/omnitron/readiness`（轉匯出自 `@omnitron-dev/titan-database/readiness`）匯入獨立的結構描述檢查器（schema checker）：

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

對於已註冊的實驗，請將診斷轉接器置於不可變的工作執行緒產物之外。在啟用前後驗證已釘選（pinned）的產物，並僅重新啟動受影響的工作執行緒。維運復原絕不能在現有的實驗識別身分下靜默建立新的實作。

## 使用相同的健康合約監管維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系統應用程式。使用 Titan Scheduler 來處理執行間隔、防止重疊以及關閉流程。透過 `onHealthCheck` 回傳具名檢查，讓 CLI 與 Console 回報相同的原則、最後一次完成的嘗試、相依項目容量以及復原動作。僅有排程器觸發（tick）並不足以證明其操作已成功。

對於持久性串流管線（durable stream pipeline），安全的清理原則需要同時具備時間邊界以及每個消費者群組（consumer group）的確認（acknowledgement）。請在刪除的同時以原子方式檢查群組位置與擱置中項目（pending entries）；由先前觀測計算出的邊界可能已經過期。當缺少必要的日誌消費者時，應拒絕清理。限制每個週期的工作量，並在遺失回應後重新計算邊界以進行重試。可重複使用的維護元件應預設為觀測模式；將主動刪除設為明確的部署原則。

當正常寫入遭到拒絕時，容量復原仍必須能夠運作。例如，當 Redis 因 OOM 拒絕整個寫入時，附加在 `XADD` 上的行內串流修剪（inline stream trimming）無法釋放記憶體。請在該實際失敗情境下測試獨立清理功能，並測試擱置中項目、未讀積壓、多個消費者，以及觀測與執行之間建立新消費者的情況。容量指標必須讀取寫入預算，並保留失敗狀態直到有效工作恢復為止。

請記錄狀態轉換與有限的工作摘要，而非每一次成功的輪詢。將僅觀測模式與受阻的清理作業顯示為降級的就緒狀態（degraded readiness），並附上保留資料的原因。當變更維運原則不應改變實驗的已註冊實作時，請將維護作業與不可變的應用程式產物分開。也請記錄生產者（producer）自身的保留限制；維護防護機制無法承諾比整條管線更強的保證。

## 單一且獨立於傳輸層的合約 {#one-transport-independent-contract}

請從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、證據以及可選的補救措施。
- `DiagnosticEvent`：一項發現（finding）加上 `eventId`、時間戳記、來源、觸發／已解決（raised/resolved）狀態，以及可選的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`：回傳已排入佇列／重複的收據，或拒絕。
- `describeError`：受限且可防止循環參照的巢狀原因格式化工具，支援 `AggregateError` 與資料庫驅動程式錯誤碼。`describeError(error, 0, sensitiveValues)` 亦會在截斷訊息或巢狀原因之前遮蔽所提供的認證值；當子程序錯誤可能將認證資訊包含為位置引數時，請使用此函式。
- `sanitizeDiagnostic`：在傳遞前驗證合約、將欄位列入允許清單（allowlist）、遮蔽常見的認證格式，並限制文字與證據的大小。

僅傳送維運事實。認證遮蔽是一道防線，並非允許包含請求主體、個人資料、SQL 常值（SQL literals）或任意中繼資料的許可。轉接器不會轉發原始堆疊追蹤（raw stacks）、標頭與酬載物件。

## 可選的 Titan 通知轉接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合是刻意分離的。通用橋接器使用已設定的 `titan-notifications` 傳輸層、其佇列、重試原則與無效信件佇列（DLQ）。它不會建立互相競爭的傳遞引擎，且在明確接線並呼叫之前不會發送任何內容。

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

發布前請先註冊消費者。訊息使用 `operational.diagnostic` 類型與 `schemaVersion: 1` 中繼資料。預設通道為 `diagnostics.operational`；critical／error 事件會請求 urgent／high 優先權。去重複機制使用事件識別碼與狀態轉換，並具備 24 小時的傳輸時間窗口。重試時請重複使用相同的識別碼。超出該時間窗口的傳遞可能會重複，且接收端必須保持冪等性（idempotent）。已排入佇列的收據僅代表訊息代理程式（broker）已確認接收。後續的傳遞取決於消費者確認、重試與 DLQ 處理；本機制不宣稱提供端對端「精確一次（exactly-once）」的保證。

`DiagnosticDeliveryError` 表示沒有消費者或發布未獲確認。即使其他串流已接受，單一失敗的串流仍會拒絕整個扇出（fan-out）。請使用相同的事件識別碼重試：已確認的串流會對重試進行去重複，而失敗的串流則可接受該次重試。Redis 失敗與無效的確認絕不會被視為重複。傳輸失敗原因會在經過認證遮蔽後予以保留，包含與發布同時發生的錯誤觀測器失敗。這讓現有的持久性生產者能夠保留其擱置中記錄，直到所有相符的串流都確認該事件為止。

明確的去重複索引鍵會透過百分比編碼（percent encoding）保留標點符號。升級時，先前經底線替換變更過的索引鍵將會開啟新的訊息代理程式去重複時間窗口。消費者的冪等性必須涵蓋跨越該部署邊界的重試。

## 連接現有的 Omnitron 警報寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的酬載轉換為共用合約。請從設定為警報接收端（alert sink）的公開方法中呼叫它。它會在重試之間保留穩定的識別碼，並為觸發中（firing）與已解決（resolved）事件產生個別的識別碼。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警報寄件匣目前會將重大警報的狀態轉換傳遞至已設定的接收端。此轉接器不會自動轉發所有日誌行或執行時期發現。其時間戳記記錄的是到達轉接器的接收時間；原始警報識別碼仍保留供關聯追蹤之用。通訊軟體路由、認證、收件者原則以及升級（escalation）機制則由使用端另行負責新增。

## 故障注入檢查清單 {#failure-injection-checklist}

測試拒絕存取、無法連線的資料庫、回滾失敗、缺少警示取用者、被拒絕的事件處理常式，以及每次暫時性故障後的復原情況。檢查原始原因、健康狀態與結束代碼，接著驗證重試不會重複執行已提交的效果。[遷移保證](migrations.md)說明了所有框架層所使用的交易與總和檢查碼邊界。


## 儲存空間耗盡與執行擁有權 {#storage-exhaustion-and-execution-ownership}

失敗的背景狀態寫入會立即被觀測到，並由常駐擁有者保留，不會成為未處理的 Promise 拒絕。擁有者快照會回報待處理寫入、失敗寫入次數與目前的持久化錯誤；`execution.state-persistence` 會在 CLI 與 Console 健康狀態中提供相同的診斷結果。後續成功的**完整**快照或清除作業可以恢復目前的狀態持久性。在此之前，擁有者的狀態排清將會拒絕，且無法認證為乾淨關閉。

`log-sinks` 健康狀態指標會回報後端目的地失敗與位元組缺口。`execution.log-sinks` 則會回報常駐擁有者的對等證據。當另一個目的地已滿時，健康的日誌仍會繼續接收記錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸錯誤文字不會包含在健康狀態回應中。在斷言歷史紀錄具備完整性之前，請先檢查接收器容量與保留的日誌。

僅憑後端結束代碼為零，並不足以證明這是有意執行的平台關閉。當擁有者消失時，監督程式必須取得與其觀測到的擁有者 PID 及目前主機開機階段相符的 `clean:true` 回執，才會以已停止狀態結束。未清理、遺失或過時的回執會使守護程式維持封鎖狀態並附帶協調原因；它絕不會在仍有應用程式處理程序存活的情況下啟動另一個擁有者。如果無法寫入監督程式自身的狀態檔案，其私有狀態會在記憶體中保留該持久化失敗資訊。
