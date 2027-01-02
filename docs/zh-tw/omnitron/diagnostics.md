---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷發現、追蹤佐證資料，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# 維運診斷 {#operational-diagnostics}

診斷必須明確指出失敗項目、觀測結果，以及可使服務恢復運作的處置方式。Omnitron 在命令、執行時期健康狀態與通知配接器中均採用相同的發現（finding）契約。擷取紀錄並不代表已經復原，訊息代理器已接受也不代表人員已收到訊息。

`doctor` 會檢查完整的內部資料庫結構，包含 Titan 的 `metrics_samples` 資料表。一般測試的型別檢查會驗證必要資料表清單同時涵蓋繼承的模組資料表與 Omnitron 自身的資料表。缺少指標資料表是一項資料庫發現，而不是代表圖表空白但健康無虞。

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

`doctor --volumes-only` 會依需求檢查已掛載的主機磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並標記 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 與 `infra.health-probe`）；`--compare-volumes <file>` 會比對已儲存的磁碟區快照差異（`infra.volume-comparison`）；而 `--storage-job <file>`（與 `--compare-volumes` 互斥）則會將本機 `StorageJobPolicy` JSON 與單次 `OmnitronInfra.observeStorage()` 讀數進行比對，而不保留空間或驗證寫入（`data.jobCoverage`、`writeVerified: false`，若涵蓋範圍不完整則回報 `infra.storage-job` 發現；`data.complete` 仍僅反映內建檢查的結果）。

Console 的節點診斷會顯示與 CLI 相同的健康指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期失敗紀錄。展開 **Evidence and recovery**（佐證與復原）即可檢視原因、發生次數與後續步驟；日誌連結會保留目前選取的節點。切換節點時會立即清除前一個節點的讀數。在選取的節點回應之前，對話方塊會顯示載入狀態，且較舊的請求無法覆蓋較新的檢查結果。

| 失敗邊界 | 佐證與回應 |
| --- | --- |
| 應用程式處理程序 | Titan 會分類維運錯誤並控制關機；Omnitron 負責監督處理程序狀態並擷取日誌 |
| 背景常駐程式處理程序 | 未處理的拒絕（rejection）、未捕獲的例外狀況與啟動失敗，皆會產生經過遮罩處理的結構化診斷資訊 |
| 排程作業 | 工作階段清理、指標收集、警示評估、叢集心跳、日誌輪替與複寫作業皆會保留失敗狀態，直到下一次成功執行為止 |
| 啟動相依項目 | 失敗的遷移、遺漏的排程器註冊、遙測、追蹤與領導者選舉狀態皆會持續顯示於健康狀態中 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／回復失敗與遷移完整性皆可明確區分 |
| 事件觀察者 | 非同步一般觀察者與萬用字元觀察者的失敗會傳遞給呼叫端；通知生命週期觀察者失敗會降低健康狀態，但不會重送已送達的訊息 |
| 警示傳遞 | 現有的警示寄件匣會保留待處理的狀態轉換，並記錄包含缺少消費者在內的傳遞失敗 |
| 通知傳輸 | 診斷配接器可區分已排隊、重複、消費者無法使用與發布失敗等狀態 |

執行時期健康狀態是此背景常駐程式處理程序的有界投影，並非第二個永續性事件儲存區。它最多保留 100 個作用中的診斷代碼並計算重複次數。背景常駐程式日誌才是永續性紀錄。遭到逐出的紀錄會回報為投影涵蓋範圍遺失；重新啟動會清除處理程序本機狀態，而不會清除日誌。未處理的失敗不會自動宣告為已復原。週期性作業僅會在下一次成功執行後，自行清除其對應的發現。

緊急 stderr 邊界使用原生的同步寫入。即使磁碟已滿、管線已關閉或描述子無法寫入，也不會在回報其他失敗時發出未處理的串流錯誤而導致擁有者終止。失敗的寫入會在 `runtime-diagnostics` 健康狀態中保留其失敗次數、最後一次錯誤與時間戳記，即使原始發現已解決亦然。這些紀錄保留在有界記憶體中；儲存空間無法使用意味著它們無法被永續寫入。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗次數仍會保留。Titan 日誌紀錄器接收端健康狀態與永續日誌檔會各自回報其非同步失敗與提交確認；接受日誌呼叫並不代表資料已確實永續儲存。

處理程序監視器會觀測例外狀況，但不會取代 Titan 的關機原則。致命的例外狀況並不會因為被記錄下來就變得安全。健康狀態正常也不代表應用程式邏輯完全正確：請註冊網域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊版本背景常駐程式，在 `doctor` 中會顯示為未檢查的涵蓋範圍。

## 磁碟故障但仍運作中的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

伺服器在雙磁碟鏡像失去其中一側後，仍可繼續回應請求。剩餘的磁碟會繼續提供讀寫服務，但若再發生一次故障，整個陣列就會離線。可用空間圖表或成功的應用程式健康檢查，無法告訴您目前還剩下幾份資料複本。

每個 Linux 背景常駐程式都會依照監控間隔讀取其自身的核心儲存清單。內建的 **Linux storage degraded** 規則會在首次確認故障時開啟嚴重警示。對於 RAID1 鏡像，同一事件中可能會同時出現以下三項觀測結果。

| 核心觀測結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅有一個處於同步狀態 | 鏡像已失去備援。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前未提供任何可用容量。 |

開啟 **Alerts**（警示）以識別回報的節點。若具備系統讀取權限，點擊 **Inspect storage**（檢查儲存空間）即可直接前往該主機的 **Storage**（儲存空間）分頁。您也可以透過經驗證的網狀網路執行 `omnitron --json system --node <node-id>` 取得相同資料。核心故障會指出受影響的裝置。硬體技術人員可運用這些觀測結果，區分究竟是磁碟機本身故障，還是插槽、控制器或電源供應器發生問題。

重複的取樣會更新同一筆事件。已斷線的節點、無法讀取的裝置或仍在重建中的鏡像，皆無法確認已經復原。一旦背景常駐程式觀測到受影響的裝置或其關聯鏡像已恢復正常，便會記錄已解決的狀態轉換。發起端背景常駐程式會透過其設定的警示接收端傳送嚴重狀態轉換。節點同步時，控制器就會顯示該事件。請先更新控制器，再更新受監控的節點。較舊版本的背景常駐程式可能只會回報可用空間，而不會回報硬體健康狀態。

## 處理程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將處理程序生命週期與應用程式健康狀態分開顯示。**Running**（執行中）表示觀測到預期的處理程序處於線上狀態；這並不證明其網域檢查已通過。**Healthy**（健康）、**Health warning**（健康警告）、**Unhealthy**（不健康）與 **Health unknown**（健康狀態未知）則用來描述這些檢查的結果。刻意停止的應用程式其健康狀態會顯示為 **Not running**（未執行），而非捏造一項探測失敗。

Stack 詳細資訊會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一節點上未觀測到的複本。遺漏的量測數據以及失敗的擁有者／節點讀取結果，皆會維持為未知狀態。並行讀取本機 stack 的程式會共用同一次擁有者觀測結果，且在該次讀取期間被替換的處理程序無法繼承前一個處理程序的健康狀態。CLI 與 Console 皆透過 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（啟動先決條件，`stack diagnose`）是一項獨立的唯讀預檢：它會說明啟動應用程式需要什麼條件或會產生什麼變更。它不會實際啟動應用程式，也無法預先確立未來啟動後的健康狀態。

## Stack 基礎架構擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的 stack 診斷會在檢查推斷的服務之前，先檢查佈建權限。針對 `controller` 與 `external` 基礎架構擁有權，**Infrastructure ownership**（基礎架構擁有權）會說明由誰負責佈建／遷移，而 **Application connections**（應用程式連線）在實際檢查過端點可達性、憑證與結構描述之前，都會維持為 **unknown**（未知）。節點不會為了讓讀數呈現綠燈而建立替代資料庫或容器。互相衝突的基礎架構宣告或遺漏的控制器來源繫結，會以設定原因阻擋診斷進行。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **Nodes → Diagnostics**（節點 → 診斷）。兩者皆使用相同的連線讀數。執行中的應用程式、可透過 SSH 連線的機器，以及運作中且已驗證的 RPC 工作階段，各自屬於獨立的觀測項目。

堆疊與發行版本檢視畫面會回報 **Inventory observed**（已觀測清冊）或 **Inventory unavailable**（清冊無法使用）。後者代表控制器無法讀取應用程式的擁有權；這並不表示主機或傳輸層處於離線狀態。拓撲會將該節點保留為 **unknown**（未知），而 `stack status` 會將其清冊回報為 **unobserved**（未觀測）。請使用節點診斷功能來區分連線失敗與處理程序擁有者無法使用的情況；即使應用程式清冊無法使用，複寫仍可保持運作。

| 觀測狀態 | 意義與下一步 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 近期的 RPC 心跳訊號與已驗證的服務憑證；請另外檢查複寫狀態 |
| 開啟中／驗證中 | 正在建立連線 |
| 已中斷連線／重試中 | 檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳訊號過時 | 目前的可連線性未知；過去成功的 ping 並不代表目前的健康狀態 |
| 追趕中 | 傳遞作業處於作用中，但最舊的待處理項目已至少等待 60 秒 |
| 傳遞作用中，佇列存留時間無法取得 | 較舊的節點會回報確認訊息，但無法證明佇列存留時間；請升級該節點以驗證延遲 |
| 複寫落後 | 有項目正在等待，且已超過 60 秒未收到確認訊息 |
| 複寫失敗 | 檢查回報的讀取、擷取或確認錯誤；已排入佇列的項目仍維持待處理狀態 |
| 複寫狀態未知 | 目前沒有近期的已驗證連線或最新的複寫讀數 |

主節點通常每 15 秒提取一次。**In sync**（已同步）表示佇列為空。**Keeping up**（跟上進度）則同時需要近期的確認訊息，以及最舊的待處理項目存留時間低於 60 秒。單憑近期的確認訊息無法證明這一點：龐大且積壓已久的佇列仍可能處於追趕狀態。缺少佇列存留時間證據的較舊節點會顯示 **delivery active, queue age unavailable**（傳遞作用中，佇列存留時間無法取得），而非綠色的同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本機的 `lastSyncAgeMs`（以避免時鐘偏移影響），以及涵蓋閒置時間的 60 秒滾動視窗內的 `deliveryRatePerSecond`。只有新確認的資料列會計入進度；重複的確認訊息不會更新進度。資料庫讀取失敗會以「無法使用」的形式傳遞，絕不會被當成空佇列處理。從屬節點的舊版 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的證據。失敗的狀態請求會顯示為 **unavailable**（無法使用）並附上原因。

選用的遙測中繼器有其專屬的明確觀測項目，CLI 與 Console 皆透過 `@omnitron-dev/omnitron/relay-reading` 提供的 `relayReading(data)` 以相同方式解讀。使用本機資料庫彙總器的控制器會直接回報 **local database**（本機資料庫），無需遠端傳輸。已停止的中繼器、缺少的目的地、傳輸失敗或被捨棄的項目都會保持可見。背景工作執行個體（Worker）則會回報 **not applicable**（不適用），因為其日誌與指標是透過耐久性的複寫寄件匣（outbox）傳輸；請改為檢查上方所述的確認證據。這是節點的明確回覆，絕非根據「缺少服務錯誤」所做的推論。不符合此合約的較舊節點、驗證失敗與讀取失敗都會維持為 **unavailable**（無法使用）並附上原因，而不會偽造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 斷線事件與心跳失敗會觸發退避重連機制，重連間隔從 5 秒至 2 分鐘不等。對等端與 SSH 通道的清理作業會獨立執行，且兩者共用的截止時間為 5 秒，因此卡住的關閉操作不會讓重試機制停擺。替換的新連線會重新進行驗證。只有在對等端接受該服務憑證後，`authenticated` 才會變為 `true`，並在斷線時重設。來自舊對等端的回應無法覆寫其狀態或確認新工作。RPC 操作不會隱式重播；只有明確標示為可重試且具冪等性的操作才會啟用重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀測結果，並不保證輪詢間隔之間的狀態。Console 在診斷對話框開啟時，每 5 秒會重新整理一次，並在對話框隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式必須在 ecosystem 設定項目中宣告 `readiness`。若未宣告，它們會維持在 `degraded` 狀態並附上 `readiness_not_configured`：單憑 `online` 並無法證明已就緒。原生啟動（bootstrap）的應用程式使用 `hooks.onHealthCheck`；選用的 HTTP 探測可用來補充該判定結果。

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

HTTP 探測要求符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇比對精確的頂層 JSON 欄位。這會檢查所宣告的合約，而非所有業務操作。前端可使用不帶 `expect` 的 `/`；服務則應使用領域欄位。回應大小上限為 64 KiB；診斷資訊絕不會包含回應主體或 URL 查詢字串，且拒絕在 URL 中夾帶憑證。

對於傳統背景工作執行個體，請宣告一個 `heartbeat` 探測：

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

發生失敗時應發布 `unhealthy`，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可用來說明第一個週期仍在等待中。請務必 `await` 每次寫入；輔助函式會以原子方式取代權限模式為 0600 的檔案。若在監督程式（supervisor）外部執行且未設定回報路徑，該操作會成為空操作（no-op）。系統沒有自動的健康心跳機制。請將新鮮度上限（freshness limit）設定為涵蓋實際工作時間加上其正常的閒置間隔；缺少、過時、格式錯誤或時間戳記位於未來的回報都會導致就緒檢查失敗。

Omnitron 會將 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）以及新的 `OMNITRON_RUN_ID` 傳遞給每個傳統啟動的程序。包裝腳本（wrapper）必須繼承這些環境變數。來自前一次啟動的回報會遭到拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 為工作完成時的 Unix 時間（毫秒）；請使用實際時間，而非此範例數值。回報可接受 1–32 個具名檢查項目，大小上限為 64 KiB。符號連結與特殊檔案會遭到拒絕。通過的檢查項目無法掩蓋整體的失敗狀態。啟動（bootstrap）背景工作執行個體會改用 Titan 的健康檢查掛鉤（hook），而非心跳檔案。

量測是由健康狀態讀取端依需求驅動。並行讀取會共用同一次探測；結果會快取 `intervalMs` 的時間（預設為 5 秒）。設定變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 守護程式（daemon）日誌事件。CLI 的 `health`、已宣告的 `health-check` 探測與 Console 皆使用這些相同的量測結果。新增心跳宣告後，請重新啟動對應的背景工作執行個體以接收通道變數。

### 不可變的發行版本 {#immutable-releases}

維運人員可以在不修改已安裝發行版本的情況下新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將精確的完整限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的守護程式設定中，切勿覆蓋其他設定。透過受控的守護程式重新啟動即可使其生效。萬用字元與心跳注入皆會遭到拒絕。此機制是在應用程式沒有就緒宣告時的後備方案；應用程式本身擁有的宣告一律具有較高優先權。原生的領域健康狀態永遠會被保留。新的應用程式發行版本仍應宣告自己的合約，以便在正常發佈流程中移除此維運後備設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指示器會讀取 Docker 與本機堆疊登錄檔（stack registry）。已啟用或執行中的本機堆疊其所屬容器皆為必要項目：遺失或已停止的容器會導致健康檢查失敗。處於不健康／啟動中的健康檢查狀態仍會保持可見。已知已停用之本機堆疊中正常停止的容器，會被回報為「刻意設為非使用中」；其過去失敗的健康檢查不會被視為目前的失敗。此機制絕不會啟動、刪除或重建容器。若已停止的容器未出現在其作用中堆疊的**目前協調器清冊（current reconciler inventory）**中，則會被回報為已退役（retired）。單憑相符的堆疊名稱無法證明容器已退役。仍在執行中的已退役容器會維持為警告，而遺失必要容器仍會導致失敗。

未知的擁有權屬於警告，而非證明該容器沒有必要存在。未載入的設定、未註冊的堆疊與失敗的預期狀態讀取都會保持明確顯示。在變更意圖之前，請先檢查專案設定、堆疊啟動狀況與容器日誌。即使快取的協調器狀態宣稱已就緒，Docker 無法使用仍會使該指示器失敗。所有同時發生的失敗原因都會被保留下來。

## 領域就緒狀態 {#domain-readiness}

處理程序狀態與就緒狀態回答的是不同的問題。`online` 代表受監督的處理程序正在執行。擁有正常運作事件迴圈（event loop）的背景工作執行個體，仍可能無法提交資料或完成其業務操作。

請在啟動程式（bootstrap）中實作 `hooks.onHealthCheck(app)`，並回傳公開的 `AppHealthAnswer` 合約：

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

請指名失敗的相依項目或資料流，並包含穩定的錯誤碼、觀測到的狀況、對服務造成的影響，以及下一個有用的檢查步驟。請將這些資訊放在 `checks[].message` 中回傳；私有的 `details` 物件不會作為診斷檢查項目轉發。守護程式會加上應用程式／處理程序名稱前綴，並將相同的訊息傳遞給 `omnitron health <app>` 與 Console 的應用程式健康檢視畫面。

- 探測實際完成的工作與新鮮度，而不僅止於連線能力。Redis 可能在回應 `PING` 的同時因記憶體不足（OOM）而拒絕寫入；收集器也可能接收了事件卻完全沒有提交任何一筆。
- 涵蓋每一個必要的資料流。遺失的結果、過時的週期與無法讀取的回應，絕不能因為空清單或預設狀態而變成健康狀態。
- 在轉接較舊的健康狀態格式時，保留背景工作執行個體的失敗判定。切勿因為轉接器無法識別原因而將其提升為健康狀態。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原轉換。包含資源身分與證據、抑制未變更的健康輪詢日誌，並避免記錄機密資訊與原始請求酬載。
- 僅在必要工作成功後才恢復健康狀態。重新連線資料來源可能會使資料視窗在數分鐘內處於不完整狀態；在該視窗恢復可用之前，請保留該項說明。切勿抹除失敗證據或捏造遺失的資料。

若要將已完成的領域檢查彙整為單一 `AppHealthAnswer` 而不重複執行探測（同時保留可容忍的非關鍵失敗），請使用從 `@omnitron-dev/omnitron/health` 匯出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在啟動期間驗證所需的 PostgreSQL 資料表、欄位與外部索引鍵，同時避免引入 Omnitron 守護程式執行時期，請從 `@omnitron-dev/omnitron/readiness`（重新匯出自 `@omnitron-dev/titan-database/readiness`）匯入獨立的結構描述（schema）檢查器：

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

對於已註冊的實驗，請將診斷轉接器置於不可變的背景工作執行個體產物（artifact）之外。在啟用前後皆需驗證釘選的產物，並僅重新啟動受影響的背景工作執行個體。維運復原作業絕不能在現有的實驗身分下靜默建立新的實作。

## 使用相同的健康狀況合約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系應用程式。使用 Titan Scheduler 處理執行間隔、防止重疊執行以及關閉流程。透過 `onHealthCheck` 回傳具名檢查，讓 CLI 與 Console 回報相同的原則、上次完成的嘗試、相依性容量與復原動作。單憑排程器的執行週期本身，並不足以證明其作業已成功。

對於持久串流管線而言，安全的清理原則需要同時具備保留期限邊界與每個取用者群組的確認（acknowledgement）。請將群組位置與待處理項目的檢查與刪除動作設為不可分割（atomic）；由前一次觀察計算出的邊界可能已經過時。當缺少必要的日誌取用者時，應拒絕執行清理。限制每個週期的工作量，並在回覆遺失後重新計算邊界以進行重試。將可重複使用的維護元件預設為觀察模式；讓主動刪除成為明確的部署原則。

當正常寫入遭到拒絕時，容量復原必須仍能運作。例如，當 Redis 因 OOM 拒絕整個寫入操作時，附加在 `XADD` 上的內嵌串流修剪就無法釋放記憶體。請在該實際失敗情境下測試獨立清理作業，同時也要測試待處理項目、未讀積壓（unread backlog）、多個取用者，以及在觀察與執行之間建立取用者的情況。容量指標必須讀取寫入預算，並保留失敗狀態直到有效工作恢復為止。

請記錄狀態轉換與有界的工作摘要，而非每次成功的輪詢。將僅觀察模式與受阻的清理作業顯示為降級的就緒狀態（degraded readiness），並附上保留資料的原因。當變更維運原則不應改變實驗已註冊的實作時，請將維護作業與不可變的應用程式成品（artifacts）分開。同時記錄生產者自身的保留限制；維護防護機制無法承諾比整條管線更強的保證。

## 單一且不依賴傳輸層的合約 {#one-transport-independent-contract}

在 Omnitron 應用程式中請從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、證據以及選用的修復方法。
- `DiagnosticEvent`：包含發現項目（finding）以及 `eventId`、時間戳記、來源、觸發／解決狀態，以及選用的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`：回傳已排入佇列／重複的收據，或是拒絕。
- `describeError`：有界且具循環參照安全性的巢狀原因格式化工具，包含 `AggregateError` 與資料庫驅動程式代碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前遮蔽所提供的憑證值；當子程序錯誤可能將憑證包含在位置引數中時，請使用此函式。
- `sanitizeDiagnostic`：在傳送前驗證合約、將欄位列入允許清單、遮蔽常見的憑證格式，並限制文字／證據的長度。

僅傳送維運事實。憑證遮蔽是一道防線，並不代表允許包含請求本文、個人資料、SQL 常值或任意中繼資料。配接器不會轉送原始堆疊追蹤（raw stacks）、標頭與承載（payload）物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合刻意採分離設計。通用橋接器會使用已設定的 `titan-notifications` 傳輸層、其佇列、重試原則與 DLQ。它不會建立競爭性的傳遞引擎，且在明確接線並呼叫前不會傳送任何內容。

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

發佈前請先註冊取用者。訊息會使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；critical／error 事件會請求 urgent／high 優先權。去重複（deduplication）會搭配 24 小時的傳輸視窗使用事件識別與狀態轉換。跨重試時請重複使用相同的識別。超出該視窗的傳遞可能會重複，且接收端必須保持冪等性（idempotent）。已排入佇列的收據僅確認訊息代理（broker）已收訖。取用者確認、重試與 DLQ 處理決定後續的傳遞結果；此機制並不宣稱提供端對端精確一次（exactly-once）保證。

`DiagnosticDeliveryError` 表示沒有取用者或發佈未獲確認。即使其他串流已接受，只要有一個串流失敗就會拒絕整個扇出（fan-out）。請使用相同的事件識別進行重試：已確認的串流會對該重試執行去重複，而失敗的串流則可接受它。Redis 失敗與無效的確認絕不會被算作重複。傳輸原因會經過憑證遮蔽後予以保留，包含與發佈同時失敗的錯誤觀察者（error observer）。這能讓既有的持久生產者保留其待處理紀錄，直到所有相符的串流都確認該事件為止。

明確的去重複金鑰會透過百分比編碼（percent encoding）保留標點符號。升級時，先前經由底線替換而變更的金鑰將會開啟新的訊息代理去重複視窗。取用者的冪等性必須涵蓋跨越該部署邊界的重試。

## 連接既有的 Omnitron 警報寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的承載轉換為共用的合約格式。請從設定為您警報接收端（alert sink）的公開方法中呼叫它。它會在多次重試之間保留穩定的識別，並為觸發（firing）與解決（resolved）產生各自獨立的事件識別。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警報寄件匣目前會將嚴重警報狀態轉換傳遞至已設定的接收端。此配接器不會自動轉送所有日誌行或執行時期發現項目。其時間戳記會記錄配接器收到的時間；原始警報識別仍會保留供關聯使用。通訊軟體路由、憑證、收件者原則與升級通知（escalation）屬於取用者的責任，需另外實作加入。

## 失敗注入檢查清單 {#failure-injection-checklist}

請測試存取遭拒、資料庫無法連線、復原（rollback）失敗、缺少警報取用者、事件處理常式遭拒絕，以及每次暫時性失敗後的復原情況。檢查原始原因、健康狀態與結束代碼，然後驗證重試不會重複已認可的效果。[遷移保證](migrations.md) 說明了所有框架層級所使用的交易與總和檢查碼（checksum）邊界。


## 儲存空間耗盡與執行擁有權 {#storage-exhaustion-and-execution-ownership}

失敗的背景狀態寫入會立即被觀察到，並由常駐擁有者（resident owner）保留。它不會變成未處理的 Promise 拒絕。擁有者快照會回報待處理寫入、失敗寫入次數以及目前的永續性錯誤；`execution.state-persistence` 會將相同的發現項目提供給 CLI 與 Console 健康狀態檢查。之後一次成功的**完整**快照或清除作業可以恢復目前狀態的持久性。在此之前，擁有者的狀態排清（flush）將會拒絕，且無法認證為正常關閉。

`log-sinks` 健康指標會回報後端目標失敗與位元組缺口。`execution.log-sinks` 則回報常駐擁有者的對應證據。當另一個目標已滿時，健康的日誌仍會繼續接收紀錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸錯誤文字會從健康檢查回應中排除。在做出歷史紀錄完整性的聲明之前，請先檢查接收端容量與保留的日誌。

單憑後端結束代碼為零，並不能證明是刻意的平台關閉。當擁有者不存在時，監督程式在以停止狀態結束前，需要一個符合其觀察到的擁有者 PID 與目前主機開機紀錄的 `clean:true` 收據。髒汙、遺失或過時的收據會使守護程式（guardian）維持阻斷狀態並附上對帳原因；它絕不會在仍存活的應用程式程序之上啟動另一個擁有者。如果監督程式自身的狀態檔案無法寫入，其私有狀態會在記憶體中保留該永續性失敗。

在具有虛擬 `storageRoots` 的受管主節點（managed masters）上，`ControllerMetricsStorage` 會在低於 `1/16` 保留水位線時延遲 PostgreSQL 指標寫入（同時保持保留清除掃描運作）並節流重複的週期性計量器（`sampledOut` 相對於 `droppedSamples`；請參閱[虛擬主機保留空間保護](./observability.md#virtual-host-reserve-protection)），藉此保護主機保留空間。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支援的受信任批次排程器，會在達到日誌配額或插槽上限時擲出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），在容量拒絕期間保留已就緒的版本化保留區（reservations），直到透過 `declineReady` 驗證撤回為止，並在 `TrustedJournal` 上公開 `recoverCommitted`（可選配透過 `guardStorageRecovery` / `readStorageRecovery` 與 `storageRecoveryDigest` 指派獨佔接收端工作階段）、選擇性加入的 `retainCommit: true` 認可收據（`readCommitted` 與 `acknowledgeStorageCommit` 共用 256 個控制器插槽），以及唯讀的 `readObligation` 與 `readClaim`（用於具證據的 `storage-job/2` 核准），透過 `bindStorageJob(...)` 控制代碼上的 `reconcile(id)` 對中斷的提交進行對帳而不發出新的保留區，並透過 `@omnitron-dev/omnitron/storage-bootstrap` 附加專用的受信任背景工作程序（workers）。
