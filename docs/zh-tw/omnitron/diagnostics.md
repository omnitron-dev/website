---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷發現、追蹤其證據，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# 維運診斷 {#operational-diagnostics}

診斷結果必須明確指出發生什麼故障、觀察到什麼現象，以及什麼措施可以恢復服務。Omnitron 在命令、執行時期健康狀態與通知轉接器中採用相同的診斷發現合約。擷取到事件並不代表已經復原，訊息代理器接收訊息也不代表人員已收到通知。

`doctor` 會檢查完整的內部資料庫結構描述，包括 Titan 的 `metrics_samples` 資料表。一般測試型別檢查會驗證必要資料表清單是否涵蓋繼承的模組資料表以及 Omnitron 自身的資料表。缺少指標資料表是一項資料庫診斷發現，而非健康的空白圖表。

## 調查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` 會依需求檢查已掛載的主機磁碟區（依據 socket 指紋、裝置與檔案系統 ID 分組，並標記 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 與 `infra.health-probe`），而 `--compare-volumes <file>` 則會比對已儲存的磁碟區快照（`infra.volume-comparison`）。

Console 的節點診斷會顯示與 CLI 相同的健康指標。`runtime-diagnostics` 指標會保留未解決的執行時期故障。展開 **Evidence and recovery**（證據與復原）可檢視原因、發生次數與後續步驟；日誌連結會保留所選的節點。切換節點會立即清除上一個節點的讀數。對話方塊會顯示載入狀態，直到所選節點回應為止，且較舊的請求無法覆寫較新的檢查結果。

| 故障邊界 | 證據與回應 |
| --- | --- |
| 應用程式程序 | Titan 會分類維運錯誤並控制關閉流程；Omnitron 負責監督程序狀態並擷取日誌 |
| 守護程序 | 未處理的 rejection、未擷取的例外狀況與啟動失敗會產生結構化且經遮罩處理的診斷資訊 |
| 排程工作 | 工作階段清理、指標、警示評估、叢集心跳、日誌輪替與複寫會保留故障狀態，直到下一次成功執行為止 |
| 啟動相依性 | 失敗的遷移、遺失的排程器註冊、遙測、追蹤與領導者選舉仍會持續顯示在健康狀態中 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／回復失敗與遷移完整性仍可明確區分 |
| 事件觀察者 | 非同步一般觀察者與萬用字元觀察者的失敗會傳達給呼叫端；通知生命週期觀察者失敗會降低健康狀態，但不會重新傳送已遞送的訊息 |
| 警示遞送 | 現有的警示寄件匣（outbox）會保留待處理的狀態轉換並記錄遞送失敗，包括無可用消費者的情況 |
| 通知傳輸 | 診斷轉接器會區分已排入佇列、重複、無可用消費者與發佈失敗 |

執行時期健康狀態是此守護程序的有界投影（bounded projection），並非第二個永續性事件存放區。它最多保留 100 個作用中診斷代碼並計算重複次數。守護程序日誌才是永續性記錄。遭逐出的記錄會回報為遺失的投影涵蓋範圍；重新啟動會清除程序本機狀態，而不會清除日誌。未處理的故障不會自動宣告為已復原。週期性工作只會在下一次成功執行後清除自身的診斷發現。

緊急 stderr 邊界使用原生同步寫入。磁碟已滿、管線已關閉或無法寫入的描述子，不會在回報另一項故障時發出未處理的串流錯誤而終止擁有者程序。即使原始診斷發現已解決，失敗的寫入仍會在 `runtime-diagnostics` 健康狀態中保留其計數、最後錯誤與時間戳記。這些記錄保留在有界記憶體中；儲存空間無法使用意味著它們不會被永續記錄。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗計數仍會保留。Titan 日誌記錄器接收端（sink）健康狀態與永續性日誌記錄（journal）會各自回報非同步失敗與提交確認；接受日誌呼叫並不證明資料已永續寫入。

程序監視器會觀察例外狀況，但不會取代 Titan 的關閉原則。致命例外狀況不會因為被記錄下來而變得安全。健康狀態良好也不代表應用程式邏輯正確：請註冊網域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊守護程序在 `doctor` 中會顯示為未經檢查的涵蓋範圍。

## 磁碟故障但仍在執行的主機 {#host-storage-health}

*適用於 Omnitron 0.4.15 以上版本。*

伺服器在失去雙磁碟鏡像的其中一側後，仍可能繼續回應請求。剩餘的磁碟仍可處理讀取與寫入，但若再發生一次故障，整個磁碟陣列就會離線。可用空間圖表或成功的應用程式健康檢查，無法告訴您目前還剩下幾份資料副本。

每個 Linux 守護程序都會在監控間隔內讀取其自身的核心儲存清冊。內建的 **Linux storage degraded** 規則會在第一次確認故障時開啟嚴重警示。對於 RAID1 鏡像，這三項觀察結果可能會出現在同一個事件中。

| 核心觀察結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅一個處於同步狀態 | 鏡像已失去備援能力。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前沒有暴露任何可用容量。 |

開啟 **Alerts**（警示）以識別回報的節點。若具備系統讀取權限，**Inspect storage**（檢查儲存空間）會直接帶您前往該主機的 **Storage** 分頁。您也可以使用 `omnitron --json system --node <node-id>`，透過已驗證的網狀網路取得相同資料。核心故障會指出受影響的裝置。硬體技術人員可利用這些觀察結果，區分究竟是磁碟機故障，還是插槽、控制器或電源供應器的問題。

重複的取樣會更新同一個事件。已中斷連線的節點、無法讀取的裝置或仍在重建中的鏡像，均無法確認已復原。一旦守護程序觀察到受影響的裝置或其關聯鏡像已恢復正常，便會記錄已解決的狀態轉換。原始守護程序會透過其設定的警示接收端遞送嚴重狀態轉換。當節點進行同步時，控制器便會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的守護程序可能只會回報可用空間，而不會回報硬體健康狀態。

## 程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將程序生命週期與應用程式健康狀態分開顯示。**Running** 表示觀察到預期的程序處於線上狀態；這並不證明它們的網域檢查已通過。**Healthy**、**Health warning**、**Unhealthy** 與 **Health unknown** 則用於描述這些檢查結果。刻意停止的應用程式會顯示 **Not running** 健康狀態，而非捏造一個探測失敗的結果。

堆疊詳細資訊會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一個節點上未被觀察到的複本。遺漏的測量值以及失敗的擁有者／節點讀取結果仍會維持未知狀態。並行讀取本機堆疊狀態的讀取端會共用同一次擁有者觀察結果，且在該次讀取期間被替換的程序無法繼承前一個程序的健康狀態。CLI 與 Console 會透過來自 `@omnitron-dev/omnitron/stack-reading` 的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數邏輯。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（啟動先決條件，`stack diagnose`）是一項獨立的唯讀預檢功能：它會說明啟動需要什麼條件或會變更什麼項目。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎設施擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會在檢查推斷的服務之前，先檢查佈建授權。針對 `controller` 與 `external` 基礎設施擁有權，**Infrastructure ownership**（基礎設施擁有權）會說明誰擁有佈建／遷移權限，而在實際檢查端點可達性、憑證與結構描述之前，**Application connections**（應用程式連線）會維持 **unknown** 狀態。節點不會建立替代資料庫或容器來讓該讀數顯示為綠燈。衝突的基礎設施宣告或遺失的控制器來源繫結，會以設定原因阻擋診斷。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **Nodes → Diagnostics**。兩者使用相同的連線讀數。執行中的應用程式、可透過 SSH 連線的機器，以及運作中的已驗證 RPC 工作階段屬於彼此獨立的觀測項目。

堆疊與發佈檢視畫面會回報 **Inventory observed** 或 **Inventory unavailable**。後者表示控制器無法讀取應用程式擁有權；這並不證明主機或傳輸處於離線狀態。拓撲會將該節點保留為 **unknown**，而 `stack status` 會將其清冊回報為 **unobserved**。請使用節點診斷來區分連線失敗與無法取得處理程序擁有者；即使應用程式清冊無法取得，複寫仍可維持作用中。

| 觀測狀態 | 意義與下一步 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 近期的 RPC 心跳訊號與已驗證的服務憑證；請另外檢查複寫狀態 |
| 正在開啟／驗證中 | 正在建立連線 |
| 已斷線／重試中 | 檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳訊號過時 | 目前的可達性未知；先前成功的 ping 不代表目前的健康狀態 |
| 追趕中 | 傳遞正在進行，但最舊的待處理項目已存在至少 60 秒 |
| 傳遞運作中，佇列存留時間無法取得 | 較舊的節點會回報確認，但無法證明佇列存留時間；請升級該節點以驗證延遲 |
| 複寫落後 | 仍有項目在等待，且已超過 60 秒未收到任何確認 |
| 複寫失敗 | 檢查回報的讀取、擷取寫入或確認錯誤；佇列中的項目仍維持待處理狀態 |
| 複寫狀態未知 | 目前沒有近期的已驗證連線或最新的複寫讀數可用 |

主節點（master）通常每 15 秒拉取一次。**已同步**表示佇列為空。**跟上進度**則需要同時滿足近期有確認回報，以及最舊的待處理項目未滿 60 秒。單憑最新的確認回報無法證明這一點：大量累積的舊積壓資料仍可能處於追趕階段。缺乏佇列存留時間證據的較舊節點會顯示 **傳遞運作中，佇列存留時間無法取得**，而非綠燈同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本機的 `lastSyncAgeMs`（以避免時鐘偏移），以及 60 秒滾動視窗內（包含閒置時間）的 `deliveryRatePerSecond`。僅有新確認的資料列會計入進度；重複的確認不會更新進度。資料庫讀取失敗會傳播為無法取得，絕不會被視為空佇列。從屬節點（slave）的舊版 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的依據。失敗的狀態請求會顯示為 **unavailable**，並附帶其原因。

選用的遙測中繼有其專屬的明確觀測項目，CLI 與 Console 皆透過 `@omnitron-dev/omnitron/relay-reading` 的 `relayReading(data)` 以相同方式解讀。使用本機資料庫彙總器的控制器會回報 **local database**，無需遠端傳輸。已停止的中繼、遺失的目的地、傳輸失敗或遺棄的項目皆會保持可見。工作節點會回報 **not applicable**，因為其日誌與指標使用持久性複寫發件箱；請檢查上述的確認證據。這是節點的明確回覆，絕非從遺失服務錯誤中推斷而來。沒有此合約的較舊節點、驗證失敗與讀取失敗皆會維持 **unavailable** 並附帶原因，不會偽造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 斷線事件與心跳訊號失敗會觸發退避（backoff）重連，間隔為 5 秒至 2 分鐘。對等端（peer）與 SSH 通道的清理作業會獨立執行，並設有合計五秒的截止時間，因此卡住的關閉操作不會停用重試機制。替換連線會重新進行驗證。只有在該對等端接受服務憑證後，`authenticated` 才會變為 true，並在斷線時重設。來自舊對等端的回應無法覆寫其狀態或確認新工作。RPC 操作不會隱含重播；僅有明確標記為可重試且具冪等性的操作才會加入重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀測結果，而非輪詢期間的保證。Console 每五秒會重新整理一次開啟的診斷對話方塊，並在隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式會在其 ecosystem 項目中宣告 `readiness`。若缺少該宣告，應用程式會維持 `degraded` 並顯示 `readiness_not_configured`：單憑 `online` 並無法證明就緒狀態。原生啟動引導（bootstrap）應用程式則使用 `hooks.onHealthCheck`；選用的 HTTP 探測可作為該判定的補充。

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

HTTP 探測要求符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇比對精確的頂層 JSON 欄位。這只檢查所宣告的合約，而非所有業務操作。前端請使用不帶 `expect` 的 `/`；服務則請使用領域欄位。回應大小上限為 64 KiB；診斷資訊絕不會包含回應主體或 URL 查詢字串，且會拒絕 URL 中的憑證。

針對傳統背景工作者，請宣告一個 `heartbeat` 探測：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

請在**實際完成工作之後**才回報，而非透過獨立於該工作的計時器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

發生失敗時，應發佈 `unhealthy`，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可用來說明第一個週期仍在等待中。請等待（await）每次寫入完成；輔助函式會以不可分割（atomic）的方式取代權限為 0600 的檔案。當未設定回報路徑時，在監督程序外部執行這項操作不會產生任何效果（no-op）。系統沒有自動的健康心跳訊號。請將新鮮度上限設為足以涵蓋實際工作加上正常閒置間隔的時間；遺失、過時、格式錯誤或時間超前的回報都會導致就緒檢查失敗。

Omnitron 會在每次傳統啟動時傳遞 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）以及全新的 `OMNITRON_RUN_ID`。包裝程式必須繼承這些變數。來自先前啟動執行個體的回報將會遭到拒絕。其他語言也可以不可分割的方式發佈相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成時的 Unix 時間（毫秒）；請使用實際時間，而非此範例值。回報可接受 1 至 32 個具名檢查項目，檔案大小上限為 64 KiB。符號連結與特殊檔案會遭到拒絕。整體的失敗無法藉由通過的檢查項目來掩蓋。Bootstrap 工作者會使用 Titan 的健康檢查勾點，而非心跳訊號檔案。

量測由健康檢查讀取端按需求觸發。並行讀取會共用同一次探測；結果會快取 `intervalMs`（預設為 5 秒）。設定變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 守護行程日誌事件。CLI `health`、已宣告的 `health-check` 探測以及 Console 皆使用這些相同的量測結果。加入心跳訊號宣告後，請重新啟動該工作者以接收通道變數。

### 不可變發佈 {#immutable-releases}

維運人員可以在不編輯已安裝發佈的情況下新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將精確的完整限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的守護行程設定中；切勿取代其他設定。透過受控的守護行程重啟即可啟用該設定。系統會拒絕萬用字元與心跳訊號注入。當應用程式沒有就緒宣告時，這將作為備援方案；應用程式本身擁有的宣告具備較高優先權。原生的領域健康檢查一律會被保留。新的應用程式發佈應宣告自己的合約，以便在正常上線過程中移除此維運人員備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指示器會讀取 Docker 與本機堆疊登錄檔。已啟用或執行中之本機堆疊的容器屬於必要項目：遺失或已停止的容器會導致健康檢查失敗。不健康（unhealthy）或啟動中（starting）的健康檢查狀態仍會保持可見。已知已停用之本機堆疊中正常停止的容器，會被回報為刻意停用；其過去失敗的健康檢查不會被視為目前的失敗。這項機制絕不會啟動、刪除或重建容器。從其作用中堆疊之**目前協調器清冊**中移除的已停止容器，會被回報為已退役。僅憑相符的堆疊名稱無法證明容器已退役。仍在執行的已退役容器仍會維持警告狀態，而遺失的必要容器仍會導致失敗。

未知的擁有權屬於警告，並不代表該容器是不必要的。未載入的設定、未登錄的堆疊以及失敗的預期狀態讀取都會明確呈現。在變更意圖之前，請先檢查專案設定、堆疊啟動情況與容器日誌。即使快取的協調器狀態宣稱已就緒，當 Docker 無法使用時，指示器仍會判定為失敗。所有同時發生的失敗原因都會被保留。

## 領域就緒狀態 {#domain-readiness}

處理程序狀態與就緒狀態回答的是不同的問題。`online` 表示受監督的處理程序正在執行。即使工作者的事件迴圈運作正常，仍可能無法提交資料或完成其業務操作。

在啟動引導中實作 `hooks.onHealthCheck(app)` 並回傳公開的 `AppHealthAnswer` 合約：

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

請具名指出失敗的相依項目或串流。包含穩定的錯誤碼、觀測到的狀況、對服務的影響，以及下一個實用的檢查步驟。請將這些資訊回傳於 `checks[].message` 中；私有的 `details` 物件不會作為診斷檢查進行轉發。守護行程會加上應用程式／處理程序名稱前綴，並將相同的訊息帶入 `omnitron health <app>` 與 Console 的應用程式健康檢視畫面。

- 探測成功執行的工作與新鮮度，而非僅測試連線能力。Redis 可能在回應 `PING` 的同時因記憶體不足（OOM）而拒絕寫入；收集器也可能收到事件卻未實際提交任何一筆。
- 涵蓋每一個必要的串流。遺失的結果、過時的週期與無法讀取的回應，絕不能透過空清單或預設狀態而變成健康。
- 轉接較舊的健康狀態格式時，請保留工作者的失敗判定。切勿因為轉接器無法辨識原因而將其提升為健康狀態。
- 使用 Titan 的結構化日誌記錄器來記錄失敗與復原轉換。包含資源識別資訊與證據、抑制未變更的健康輪詢日誌，並避免記錄機密資訊與原始請求酬載。
- 只有在必要工作成功後才恢復健康狀態。重新連線資料來源可能會導致資料時間窗在數分鐘內處於不完整狀態；請保留該說明直到時間窗可使用為止。切勿抹除失敗證據或捏造遺失的資料。

若要在不重複執行探測的情況下，將已完成的領域檢查彙整為單一 `AppHealthAnswer`（同時保留可容忍的非關鍵失敗），請使用從 `@omnitron-dev/omnitron/health` 匯出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在啟動期間驗證必要的 PostgreSQL 資料表、欄位與外部索引鍵，同時避免引入 Omnitron 守護行程執行時期，請從 `@omnitron-dev/omnitron/readiness` 匯入獨立的結構描述（schema）檢查器（由 `@omnitron-dev/titan-database/readiness` 重新匯出）：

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

針對已登錄的實驗，請將診斷轉接器放置於不可變的工作者構件外部。在啟用前後驗證釘選（pinned）的構件，並僅重新啟動受影響的工作者。維運復原絕不能在現有的實驗識別下暗中建立新的實作。

## 使用相同的健康狀態契約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系統應用程式。使用 Titan Scheduler 處理執行間隔、重疊防護與關閉作業。透過 `onHealthCheck` 回傳具名檢查，讓 CLI 與 Console 回報相同的原則、上次完成的嘗試、相依性容量與復原動作。單憑排程器的一次觸發（tick）並不足以證明其操作已成功。

對於持久性串流管線，安全的清理原則需要同時具備存留時間邊界與每個消費者群組的確認（acknowledgement）。將群組位置與待處理項目的檢查與刪除作業以原子方式一起執行；先前觀察所計算出的邊界可能已經過時。當缺少必要的日誌消費者時拒絕執行清理。限制每個週期的工作量，並在遺失回應後透過重新計算邊界來重試。將可重複使用的維護元件預設為觀察模式；將主動刪除設為明確的部署原則。

當一般寫入遭到拒絕時，容量復原必須仍能運作。例如，當 Redis 因 OOM 拒絕整筆寫入時，附加在 `XADD` 上的內嵌串流修剪無法釋放記憶體。請在該實際失敗情況下測試獨立的清理作業，並同時測試待處理項目、未讀積壓（backlog）、多個消費者，以及在觀察與執行之間建立消費者的情境。容量指標必須讀取寫入配額，並保留失敗狀態直到有效工作恢復。

請記錄狀態轉換與受限的工作摘要，而非每一次成功的輪詢。將僅限觀察模式與受阻的清理作業顯示為降級的就緒狀態（degraded readiness），並附上資料被保留的原因。當變更營運原則不得影響實驗已註冊的實作時，請將維護作業與不可變的應用程式成品分開。同時記錄生產者自身的保留限制；維護防護機制無法提供比整條管線更強的保證。

## 單一且與傳輸無關的契約 {#one-transport-independent-contract}

從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、證據與選用的補救措施。
- `DiagnosticEvent`：一項發現項目加上 `eventId`、時間戳記、來源、觸發／解決（raised/resolved）狀態，以及選用的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`：回傳已排隊／重複的回執，或拒絕（reject）。
- `describeError`：受限且具備循環參照安全性的巢狀原因格式化工具，支援 `AggregateError` 與資料庫驅動程式代碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前，先對提供的憑證值進行遮罩；當子程序錯誤可能包含作為位置參數的憑證時，請使用此函式。
- `sanitizeDiagnostic`：在傳遞前驗證契約、透過允許清單過濾欄位、遮罩常見的憑證格式，並限制文字與證據的大小。

僅傳送營運事實。憑證遮罩是一道防線，而非允許納入請求本文、個人資料、SQL 常值或任意中繼資料的許可。配接器不會轉送原始堆疊追蹤、標頭與承載物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合刻意保持分離。通用橋接器使用已設定的 `titan-notifications` 傳輸層及其佇列、重試原則與 DLQ。它不會建立競爭的傳遞引擎，且在明確接線並呼叫之前不會傳送任何內容。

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

發佈前請先註冊消費者。訊息使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；嚴重／錯誤事件會請求緊急／高優先順序。重複資料刪除會使用事件識別碼與狀態轉換，並搭配 24 小時的傳輸視窗。重試時請重複使用相同的識別碼。超出該視窗的傳遞可能會產生重複訊息，因此接收端必須保持冪等性（idempotent）。已排隊回執僅代表訊息代理程式（broker）已確認接收。後續傳遞取決於消費者確認、重試與 DLQ 處理；不保證端對端恰好一次（exactly-once）的傳遞語意。

`DiagnosticDeliveryError` 表示沒有消費者或發佈未獲確認。即使其他串流已接受，只要有一個串流失敗就會拒絕整個扇出（fan-out）發佈。請使用相同的事件識別碼進行重試：已確認的串流會對重試進行重複資料刪除，而失敗的串流則可接受該重試。Redis 失敗與無效的確認永遠不會被計為重複。傳輸原因會在進行憑證遮罩後保留，包括在發佈同時發生錯誤的錯誤觀察器（error observer）。這能讓現有的持久性生產者保留其待處理記錄，直到所有相符的串流都確認該事件為止。

明確的重複資料刪除鍵會透過百分比編碼（percent encoding）保留標點符號。升級時，先前經底線替換變更過的鍵會啟動新的訊息代理程式重複資料刪除視窗。消費者的冪等性必須能涵蓋跨越該部署邊界的重試。

## 連接現有的 Omnitron 警示寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的承載轉換為共用契約。請從設定為警示接收端（alert sink）的公開方法中呼叫它。它會在多次重試之間保留穩定的識別碼，並為觸發（firing）與解決（resolved）產生獨立的事件識別碼。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警示寄件匣（alert outbox）目前會將嚴重警示狀態轉換傳遞至已設定的接收端。此配接器不會自動轉送所有日誌行或執行時期發現項目。其時間戳記記錄的是配接器接收的時間；原始警示識別碼仍可用於關聯追蹤。通訊軟體路由、憑證、收件者原則與升級通知機制則屬於消費者的職責，需另外實作加入。

## 故障注入檢查清單 {#failure-injection-checklist}

測試存取被拒、資料庫無法連線、復原（rollback）失敗、缺少警示消費者、事件處理函式遭拒絕，以及每次暫時性失敗後的復原情況。檢查原始原因、健康狀態與結束代碼，接著驗證重試不會重複已提交的效果。[遷移保證](migrations.md) 說明了所有框架層使用的交易與檢查碼邊界。


## 儲存空間耗盡與執行擁有權 {#storage-exhaustion-and-execution-ownership}

失敗的背景狀態寫入會立即被觀察到並由常駐擁有者保留，不會變成未處理的 Promise 拒絕（unhandled promise rejection）。擁有者快照會回報待處理寫入、寫入失敗次數與目前的持久性錯誤；`execution.state-persistence` 會在 CLI 與 Console 健康狀態中提供相同的發現項目。後續成功的**完整（full）**快照或清除操作可以恢復目前狀態的持久性。在此之前，擁有者的狀態排清（flush）會遭到拒絕，且無法認證為正常關閉。

`log-sinks` 健康指標會回報後端目的地失敗與位元組缺口。`execution.log-sinks` 則回報常駐擁有者的對等證據。當另一個目的地已滿時，健康的日誌仍會繼續接收記錄。後續成功的寫入不會抹除先前未確認或遺失的位元組，且自訂傳輸錯誤文字會從健康回應中排除。在主張歷史記錄完整性之前，請先檢查接收端容量與保留的日誌。

僅憑後端結束代碼為零並不足以證明這是有意的平台關閉。當擁有者不存在時，監督程式（supervisor）必須取得符合其所觀察到的擁有者 PID 與目前主機開機週期的 `clean:true` 回執，才會以已停止狀態結束。髒污、遺失或過時的回執會使守護程式（guardian）維持在封鎖狀態並顯示協調原因；它絕不會在仍存活的應用程式處理程序之上再啟動另一個擁有者。如果監督程式自身的狀態檔案無法寫入，其私有狀態會在記憶體中保留該持久性失敗。

在具備虛擬 `storageRoots` 的受管主節點（managed masters）上，`ControllerMetricsStorage` 會在低於 `1/16` 保留水位線時延後 PostgreSQL 指標寫入（同時保持保留清理作業運作），並對重複的週期性量表（gauge）進行節流（`sampledOut` 對比 `droppedSamples`；請參閱 [虛擬主機保留保護](./observability.md#virtual-host-reserve-protection)），藉此保護主機保留空間。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支援的信任批次排程器在達到日誌配額或插槽上限時會擲出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），並透過 `reconcile(id)` 協調中斷的提交作業，而不會發出新的保留配額。
