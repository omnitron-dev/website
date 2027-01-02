---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "營運診斷"
description: "解讀診斷結果、追蹤其證據，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# 營運診斷 {#operational-diagnostics}

診斷必須明確指出失敗的項目、觀察到的現象，以及可恢復服務的措施。Omnitron 在命令、執行時期健康狀態與通知轉接器中皆採用相同的診斷結果契約。擷取到紀錄並不代表已經復原，而訊息代理程式已受理也並不代表人員已收到訊息。

`doctor` 會檢查完整的內部資料庫結構，包含 Titan 的 `metrics_samples` 資料表。一般測試的型別檢查會驗證所需資料表清單是否涵蓋繼承的模組資料表以及 Omnitron 自身的資料表。缺少指標資料表屬於資料庫診斷異常，而非健康的空白圖表。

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

Console 的節點診斷會顯示與 CLI 相同的健康狀態指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期失敗項目。展開**證據與復原**（Evidence and recovery）可查看原因、發生次數與後續步驟；日誌連結會保留所選節點。切換節點時會立即清除前一個節點的讀數。對話方塊會顯示載入狀態直到所選節點回應，且較舊的請求無法覆寫較新的檢查結果。

| 失敗邊界 | 證據與回應 |
| --- | --- |
| 應用程式程序 | Titan 會分類營運錯誤並控制關閉流程；Omnitron 則負責監管程序狀態並擷取日誌 |
| 背景服務程序 | 未處理的拒絕、未攔截的例外狀況及啟動失敗會產生經遮罩處理的結構化診斷資訊 |
| 排程工作 | 工作階段清理、指標、警報評估、機群心跳、日誌輪替與複寫會保留失敗狀態，直到下次執行成功為止 |
| 啟動相依性 | 失敗的遷移、遺漏的排程器註冊、遙測、追蹤與領導者選舉仍會在健康狀態中保持可見 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／復原失敗與遷移完整性仍可明確區分 |
| 事件觀察者 | 非同步一般與萬用字元失敗會傳達至呼叫端；通知生命週期觀察者失敗會降低健康狀態，但不會重送已傳遞的訊息 |
| 警報傳遞 | 現有的警報寄件匣會保留待處理的狀態轉換，並記錄傳遞失敗（包含無可用消費者的情況） |
| 通知傳輸 | 診斷轉接器可區分已排入佇列、重複、消費者無法使用與發佈失敗等狀態 |

執行時期健康狀態是此背景服務程序的有界投影，而非第二個持久性事件存放區。它最多保留 100 個使用中的診斷代碼並計算重複次數。背景服務日誌才是持久性紀錄。被逐出的紀錄會回報為失去投影涵蓋範圍；重新啟動會清除程序本地狀態，但不會清除日誌。未處理的失敗不會自動宣告為已復原。週期性工作僅會在下次成功執行後才清除自身的診斷結果。

緊急 stderr 邊界採用原生同步寫入。磁碟已滿、管線關閉或無法寫入的描述子，不會在回報其他失敗時發出未處理的串流錯誤而導致擁有者終止。即使原始診斷結果已解決，寫入失敗仍會在 `runtime-diagnostics` 健康狀態中保留其失敗次數、最後一次錯誤與時間戳記。這些紀錄保留在有界記憶體中；儲存空間無法使用代表它們不會被持久記錄。下一次成功的輸出嘗試會清除目前的輸出錯誤，但失敗次數仍會保留。Titan 記錄器接收端健康狀態與持久性日誌日誌檔會回報各自的非同步失敗與認可；受理日誌呼叫並不代表已完成持久化。

程序監控器會觀察例外狀況，但不會取代 Titan 的關閉原則。將致命例外狀況寫入日誌並不會使其變得安全。健康的狀態也無法證明應用程式的正確性：請註冊網域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊背景服務在 `doctor` 中會顯示為未檢查涵蓋範圍。

## 磁碟故障但仍在執行的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

雙磁碟鏡像失去其中一側後，伺服器仍可繼續回應請求。剩餘的磁碟會處理讀寫作業，但若再發生一次故障，整個陣列就會離線。可用空間圖表或成功的應用程式健康檢查，都無法告訴您目前還剩幾份資料複本。

每個 Linux 背景服務都會在監控間隔期間讀取自身的核心儲存清冊。內建的 **Linux storage degraded** 規則會在首次確認故障時建立嚴重警報。對於 RAID1 鏡像，這三項觀察結果可能會出現在同一個事件中。

| 核心觀察結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中僅有一個處於同步狀態 | 鏡像已失去備援能力。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前沒有可用的容量。 |

開啟 **Alerts** 以識別回報節點。若具備系統讀取權限，**Inspect storage** 會直接帶您前往該主機的 **Storage** 分頁。您也可以使用 `omnitron --json system --node <node-id>`，透過已驗證的網狀網路取得相同資料。核心故障會識別受影響的裝置。硬體技術人員可利用這些觀察結果，區分是硬碟故障，還是插槽、控制器或電源供應器出現問題。

重複的取樣會更新同一個事件。連線中斷的節點、無法讀取的裝置或仍在重建中的鏡像皆無法確認已復原。一旦背景服務觀察到受影響的裝置或其關聯鏡像已恢復正常，便會記錄已解決的狀態轉換。發起事件的背景服務會透過其設定的警報接收端傳送嚴重狀態轉換。當節點同步時，控制器就會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的背景服務可能只會回報可用空間，而不會回報硬體健康狀態。

## 程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將程序生命週期與應用程式健康狀態分開顯示。**Running** 代表觀察到預期的程序正在線上執行；這並不證明其網域檢查已通過。**Healthy**、**Health warning**、**Unhealthy** 與 **Health unknown** 則是用來描述這些檢查結果。刻意停止的應用程式其健康狀態會顯示為 **Not running**，而非虛構的探測失敗。

堆疊詳細資料會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一個節點上未觀察到的複本。遺漏的量測值以及失敗的擁有者／節點讀取結果仍會維持未知狀態。並行讀取本機堆疊的程式會共用同一份擁有者觀察結果，且在讀取期間被替換的程序無法繼承前一個程序的健康狀態。CLI 與 Console 透過來自 `@omnitron-dev/omnitron/stack-reading` 的 `stackHealthReading` 與 `healthLabel` 使用相同的讀數邏輯。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（`stack diagnose`）是一項獨立的唯讀事前檢查：它會說明啟動時需要或會變更的項目。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎架構擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會在檢查推斷的服務之前，先檢查佈建權限。針對 `controller` 與 `external` 基礎架構擁有權，**Infrastructure ownership** 會說明誰擁有佈建／遷移權限，而在實際檢查端點可達性、憑證與結構之前，**Application connections** 會維持 **unknown** 狀態。節點不會建立替代資料庫或容器來讓該讀數顯示為綠燈。相互衝突的基礎架構宣告或遺漏的控制器來源繫結，會以設定原因阻擋診斷。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **節點 → 診斷**（Nodes → Diagnostics），兩者皆使用相同的連線讀數。正在執行的應用程式、可透過 SSH 連線的機器，以及已通過驗證並正常運作的 RPC 工作階段，屬於各自獨立的觀測項目。

堆疊與發行版本檢視畫面會回報 **已觀測到清冊**（Inventory observed）或 **無法取得清冊**（Inventory unavailable）。後者表示控制器無法讀取應用程式擁有權；這並不代表主機或傳輸層處於離線狀態。拓撲會將該節點保留為 **未知**（unknown），而 `stack status` 則會將其清冊狀態回報為 **未觀測**（unobserved）。請使用節點診斷功能來區分連線失敗與程序擁有者無法使用的情況；即使無法取得應用程式清冊，複寫仍可維持作用中。

| 觀測結果 | 含意與後續步驟 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 近期有收到 RPC 心跳訊號且具備已驗證的服務憑證；請另行檢查複寫狀態 |
| 開啟中／驗證中 | 正在建立連線 |
| 已中斷連線／重試中 | 請檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 心跳訊號過期 | 目前的可連線性未知；過去成功的 ping 並不代表目前的健康狀態 |
| 追趕中 | 傳遞仍在進行中，但最舊的待處理項目已等待至少 60 秒 |
| 傳遞進行中，無法取得存在時間 | 較舊的節點有回報確認訊息，但無法證明佇列存在時間；請升級該節點以驗證延遲狀況 |
| 複寫落後 | 仍有項目在等待，且已連續 60 秒未收到確認訊息 |
| 複寫失敗 | 請檢查回報的讀取、擷取或確認錯誤；排隊中的項目仍處於待處理狀態 |
| 複寫狀態未知 | 目前沒有近期的已驗證連線或最新的複寫讀數 |

主節點通常每 15 秒拉取一次。**同步中**（In sync）代表佇列為空。**跟上進度**（Keeping up）則必須同時滿足「近期有收到確認訊息」以及「最舊的待處理項目未滿 60 秒」兩個條件。單靠最新的確認訊息並不足以證明這一點：龐大的舊有積壓項目可能仍在追趕中。缺少佇列存在時間證據的較舊節點會顯示為 **傳遞進行中，無法取得佇列存在時間**，而不會顯示綠色的同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本機的 `lastSyncAgeMs`（以避免時鐘偏移問題），以及 60 秒滑動視窗內（含閒置時間）的 `deliveryRatePerSecond`。只有新確認的資料列會計入進度；重複的確認訊息不會重新整理進度。資料庫讀取失敗會傳播為「無法取得」狀態，絕不會回報為空佇列。從屬節點舊有的 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的證據。失敗的狀態請求會顯示為 **無法取得**，並附上原因。

選用的遙測中繼有其專屬的明確觀測項目，CLI 與 Console 皆透過 `@omnitron-dev/omnitron/relay-reading` 提供的 `relayReading(data)` 以相同方式解讀。使用本機資料庫彙總器的控制器會回報 **本機資料庫**（local database），無需遠端傳輸。已停止的中繼、遺失的目的地、傳輸失敗或遺漏的項目仍會清楚顯示。工作節點會回報 **不適用**（not applicable），因為其日誌與指標是透過持久性的複寫發件匣傳送；請檢查上方的確認證據。這是節點明確回覆的結果，絕非從缺少服務錯誤推論而來。未實作此合約的較舊節點、驗證失敗與讀取失敗的情況仍會維持 **無法取得** 並附上原因，而不會偽造零遺失計數器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 的斷線事件與心跳訊號失敗會觸發帶有退避機制的重新連線，退避時間介於 5 秒至 2 分鐘之間。對等端與 SSH 通道的清理會獨立執行，並設有合計 5 秒的期限，因此卡住的關閉操作不會導致重試機制失效。替代連線會重新進行驗證。只有在該對等端接受服務憑證後，`authenticated` 才會變為 true，並在斷線時重設。來自舊對等端的回應無法覆寫其狀態或確認新的工作。RPC 操作不會隱式重播；只有明確標記為可重試且具冪等性的操作才會啟用重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀測結果，並不保證輪詢間隔期間的狀態。Console 每 5 秒會重新整理開啟的診斷對話框，並在畫面隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式必須在 ecosystem 設定項目中宣告 `readiness`。若未宣告，其狀態會維持在 `degraded` 並帶有 `readiness_not_configured`：單憑 `online` 並無法證明系統已就緒。原生引導應用程式使用 `hooks.onHealthCheck`；亦可選用 HTTP 探測來補充該判定結果。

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

HTTP 探測要求回應符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇性地比對完全相符的頂層 JSON 欄位。這只會檢查已宣告的合約，而非所有業務操作。前端請使用 `/` 且不設定 `expect`；服務則應使用領域欄位。回應大小上限為 64 KiB；診斷資訊絕不會包含回應主體或 URL 查詢字串，且會拒絕含有憑證的 URL。

對於傳統的背景工作程序，請宣告一個 `heartbeat` 探測：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

請在 **實際完成工作後** 回報，而非使用獨立於該工作的計時器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失敗時應發布 `unhealthy`，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可說明第一個執行週期仍在等待中。請等待每次寫入完成；該輔助函式會以原子方式取代權限為 0600 的檔案。當未設定回報路徑且在監管程式之外執行時，該操作為無動作（no-op）。系統不會自動發送健康的心跳訊號。請設定足夠的新鮮度上限以涵蓋實際工作時間加上正常的閒置間隔；若回報遺失、過期、格式錯誤或時間戳記位於未來，就緒檢查將會失敗。

Omnitron 會在每次傳統啟動時傳入 `OMNITRON_HEALTH_FILE`（相對於應用程式的 `cwd` 解析）以及全新的 `OMNITRON_RUN_ID`。包裝腳本必須繼承這些變數。來自先前啟動執行個體的回報將會被拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是工作完成時的毫秒級 Unix 時間戳記；請使用實際時間，切勿直接使用此範例值。回報可接受 1–32 個具名檢查項目，且大小不得超過 64 KiB。符號連結與特殊檔案會被拒絕。整體失敗無法透過部分通過的檢查項目來掩蓋。引導式工作程序使用 Titan 的健康檢查掛鉤，而非心跳檔案。

量測是由健康狀態讀取端依需求觸發的。並行讀取會共用同一個探測；結果會快取 `intervalMs` 的時間（預設為 5 秒）。組態變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 守護程序日誌事件。CLI `health`、已宣告的 `health-check` 探測以及 Console 皆使用相同的量測結果。新增心跳宣告後，請重新啟動該工作程序以接收通道變數。

### 不可變版本 {#immutable-releases}

維運人員無需修改已安裝的發行版本即可新增 HTTP 就緒檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將確切的完整應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的守護程序組態中；切勿覆蓋其他設定。受控重啟守護程序後即可生效。系統拒絕使用萬用字元與心跳注入。當應用程式本身沒有就緒宣告時，此設定可作為備援方案；若應用程式自有宣告，則以應用程式自身的宣告為優先。原生領域健康狀態一律會被保留。新的應用程式發行版本應宣告自己的合約，以便在正常佈署過程中移除此維運備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指示器會讀取 Docker 與本機堆疊登錄檔。已啟用或執行中的本機堆疊所屬容器為必要項目：缺少或已停止的容器會導致健康檢查失敗。處於不健康或啟動中的健康檢查狀態仍會保持可見。屬於已知已停用本機堆疊且已正常停止的容器，會回報為刻意設為非作用中；其舊有的失敗健康檢查不會被視為當前的失敗。此機制絕不會啟動、刪除或重建容器。若某個已停止的容器被排除在其作用中堆疊的 **目前協調器清冊** 之外，則會回報為已退役。僅憑相符的堆疊名稱不足以證明容器已退役。仍在執行中的已退役容器仍會顯示為警告，而缺少必要容器仍會導致檢查失敗。

未知的擁有權只是一項警告，並不代表該容器是不必要的。未載入的組態、未註冊的堆疊以及失敗的預期狀態讀取都會明確呈現。在變更意圖之前，請先檢查專案組態、堆疊啟動狀況與容器日誌。即使快取的協調器狀態宣稱已就緒，Docker 無法使用仍會導致指示器檢查失敗。所有同時發生的失敗原因都會予以保留。

## 領域就緒狀態 {#domain-readiness}

程序狀態與就緒狀態回答的是不同的問題。`online` 僅表示受監管的程序正在執行中。即使工作程序的事件迴圈運作正常，仍可能無法提交資料或完成其業務操作。

請在引導程式中實作 `hooks.onHealthCheck(app)` 並回傳公開的 `AppHealthAnswer` 合約：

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

請指明失敗的相依項目或資料流名稱，並包含穩定的錯誤碼、觀測到的狀況、對服務的影響，以及下一個有用的檢查步驟。請將這些資訊回傳於 `checks[].message` 中；私有的 `details` 物件不會作為診斷檢查項目轉發。守護程序會加上應用程式／程序名稱前綴，並將相同的訊息傳遞至 `omnitron health <app>` 與 Console 的應用程式健康狀態檢視畫面。

- 探測成功完成的工作與資料新鮮度，而非僅測試連線能力。Redis 可能在回應 `PING` 的同時因記憶體不足（OOM）而拒絕寫入；收集器也可能收到事件卻未真正提交任何資料。
- 涵蓋每一個必要的資料流。遺失的結果、過期的週期與無法讀取的回應，絕不能透過空清單或預設狀態而判定為健康。
- 轉換較舊的健康檢查結構時，請保留工作程序的失敗判定結果。切勿因為配接器無法識別原因而將其升級為正常狀態。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原的狀態轉換。應包含資源識別與佐證資訊、抑制未變更的健康輪詢日誌，並避免記錄機密資訊與原始請求酬載。
- 僅在必要工作成功完成後才恢復健康狀態。重新連線資料來源後，資料時間視窗可能會在數分鐘內處於不完整狀態；請保留該說明直到時間視窗可用為止。切勿清除失敗佐證或捏造遺失的資料。

若要在不重複執行探測的情況下，將已完成的領域檢查彙整為單一 `AppHealthAnswer`（同時保留容許的非關鍵失敗），請使用由 `@omnitron-dev/omnitron/health` 匯出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在啟動期間驗證所需的 PostgreSQL 資料表、欄位與外部索引鍵，同時避免引入 Omnitron 守護程序執行時期，請從 `@omnitron-dev/omnitron/readiness`（重新匯出自 `@omnitron-dev/titan-database/readiness`）匯入獨立的結構描述檢查器：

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

對於已註冊的實驗，請將診斷配接器置於不可變的工作程序構件之外。在啟用前後驗證已釘選的構件，並僅重新啟動受影響的工作程序。維運復原絕不能在現有的實驗識別碼下靜默建立新的實作。

## 使用相同的健康狀況合約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護作業需要獨立的生命週期時，請將其宣告為生態系統應用程式。使用 Titan Scheduler 來處理執行間隔、防止重疊執行以及關機流程。透過 `onHealthCheck` 回傳具名檢查項目，讓 CLI 與 Console 回報相同的原則、最後完成的嘗試、相依性容量與復原動作。單憑排程器觸發（tick）並不足以證明其操作已成功。

對於耐久串流管線，安全的清理原則需要同時具備保留時間邊界以及所有消費者群組的確認（acknowledgement）。將群組位置與待處理項目的檢查與刪除動作設為不可分割的（atomic）操作；前一次觀察所計算出的邊界可能已經過時。當缺少必要的日誌消費者時，應拒絕進行清理。限制每個週期的工作量，並在遺失回應後透過重新計算邊界來重試。可重複使用的維護元件預設應處於觀察模式；主動刪除則應作為明確的部署原則。

當正常寫入遭到拒絕時，容量復原必須仍能運作。舉例來說，附加在 `XADD` 上的內嵌串流修剪（inline stream trimming）在 Redis 因 OOM 拒絕整個寫入時，無法釋放記憶體。請在該實際失敗情況下測試獨立清理機制，並同時測試待處理項目、未讀積壓（unread backlog）、多個消費者，以及在觀察與執行之間建立消費者的情境。容量指標必須讀取寫入預算，並保留該失敗狀態直到有效工作恢復。

記錄狀態轉換與有限的工作摘要，而非每一次成功的輪詢。將僅限觀察模式與受阻的清理作業顯示為降級就緒狀態（degraded readiness），並附上保留資料的原因。當變更維運原則不得改變實驗已註冊的實作時，請將維護作業與不可變的應用程式成品（artifacts）分開。同時記錄生產者自身的保留限制；維護防護機制無法承諾比整條管線更強的保證。

## 單一且獨立於傳輸層的合約 {#one-transport-independent-contract}

從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`: 穩定的 `id`、嚴重程度、標題、證據以及選用的補救措施。
- `DiagnosticEvent`: 一個診斷發現（finding）加上 `eventId`、時間戳記、來源、觸發／已解決狀態，以及選用的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`: 回傳已排入佇列／重複的回條，或拒絕（reject）。
- `describeError`: 有界且循環安全的巢狀原因格式化工具，包含 `AggregateError` 與資料庫驅動程式錯誤碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前，對提供的憑證值進行遮罩（redacts）；當子行程錯誤可能將憑證作為位置引數包含在內時，請使用此函式。
- `sanitizeDiagnostic`: 在傳送前驗證合約、對欄位進行白名單過濾、遮罩常見的憑證格式，並限制文字與證據的大小。

僅傳送維運事實。憑證遮罩是一道防線，並不代表允許包含請求主體、個人資料、SQL 常值或任意中繼資料。配接器（adapter）不會轉發原始堆疊追蹤、標頭與酬載物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

特定通訊軟體的整合是刻意分離的。通用橋接器使用已設定的 `titan-notifications` 傳輸層及其佇列、重試原則與 DLQ（死信佇列）。它不會建立相互競爭的傳送引擎，且在明確接線並呼叫之前不會傳送任何內容。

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

發布前請先註冊消費者。訊息使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；critical／error 事件會請求 urgent／high 優先權。去重複（deduplication）會使用事件識別碼與狀態轉換，並搭配 24 小時的傳輸層時間視窗。重試時請重複使用相同的識別碼。超出該時間視窗的傳送可能會產生重複，因此接收端必須保持冪等性（idempotent）。已排入佇列的回條僅代表訊息代理（broker）已確認接收。後續傳送取決於消費者的確認、重試與 DLQ 處理；本機制不宣稱提供端對端恰好一次（exactly-once）的保證。

`DiagnosticDeliveryError` 表示沒有消費者或發布未獲確認。即使其他串流已接受該訊息，只要有一個串流失敗，整個扇出（fan-out）就會遭到拒絕。請使用相同的事件識別碼重試：已確認的串流會對重試進行去重複，而失敗的串流則可接受該重試。Redis 失敗與無效的確認絕不會被視為重複。傳輸層原因會經過憑證遮罩後保留，包含與發布同時發生的錯誤觀察器（error observer）失敗。這讓現有的耐久生產者能夠保留其待處理紀錄，直到所有相符的串流都確認該事件為止。

明確的去重複金鑰會透過百分比編碼（percent encoding）保留標點符號。升級時，先前透過底線替換變更過的金鑰會開啟一個新的訊息代理去重複視窗。消費者的冪等性必須涵蓋跨越該部署邊界的重試。

## 連接現有的 Omnitron 警報發件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的酬載轉換為共用合約。請從設定為警報接收端（alert sink）的公開方法中呼叫它。它會在多次重試間保留穩定的識別碼，並為觸發（firing）與已解決（resolved）事件產生各自的識別碼。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警報發件箱目前會將重要警報狀態轉換傳送至已設定的接收端。此配接器不會自動轉發所有日誌行或執行時期的診斷發現。其時間戳記記錄的是配接器收到該事件的時間；原始警報識別碼仍會保留以供關聯追蹤。通訊軟體路由、憑證、收件者原則與升級（escalation）機制則由消費者自行額外實作。

## 故障注入檢查清單 {#failure-injection-checklist}

請測試存取遭拒、資料庫無法連線、復原（rollback）失敗、缺少警報消費者、事件處理常式遭到拒絕，以及每次暫時性失敗後的復原情況。檢查原始原因、健康狀態與結束代碼，然後驗證重試不會重複執行已提交的效果。[遷移保證](migrations.md)說明了所有框架層使用的交易與檢查碼（checksum）邊界。


## 儲存空間耗盡與執行所有權 {#storage-exhaustion-and-execution-ownership}

背景狀態寫入失敗會立即被觀察到並由常駐擁有者（resident owner）保留，不會變成未處理的 Promise 拒絕（unhandled promise rejection）。擁有者快照會回報待處理寫入、寫入失敗次數以及目前的持久化錯誤；`execution.state-persistence` 會在 CLI 與 Console 的健康狀態中提供相同的診斷發現。之後若成功完成**完整**快照或清除作業，即可復原目前狀態的耐久性。在此之前，擁有者的狀態排清（state flush）將會拒絕，且無法證明為乾淨關機（clean shutdown）。

`log-sinks` 健康指標會回報後端目的地失敗與位元組缺口。`execution.log-sinks` 則回報常駐擁有者的對等證據。當另一個目的地已滿時，健康的日誌仍會繼續接收紀錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸層錯誤文字不會包含在健康狀態回應中。在對歷史資料完整性做出任何聲明之前，請先檢查接收端容量與保留的日誌。

單憑後端結束代碼為零，並不足以證明這是一次刻意的平台關機。當擁有者消失時，監督程式（supervisor）在以已停止狀態結束之前，需要一份與其觀察到的擁有者 PID 及目前主機開機週期相符的 `clean:true` 回條。髒汙、遺失或過時的回條會使守護程式（guardian）維持阻斷狀態並附上協調（reconciliation）原因；它絕不會在仍存活的應用程式行程之上啟動另一個擁有者。如果監督程式無法寫入自身的狀態檔案，其私有狀態會在記憶體中保留該持久化失敗。

在具備虛擬 `storageRoots` 的受管主節點上，`ControllerMetricsStorage` 會在可用空間低於 `1/16` 保留水位線時延遲 PostgreSQL 指標寫入（同時維持保留清理掃描運作），並對重複的週期性量測計（gauges）進行節流（`sampledOut` 對比 `droppedSamples`；請參閱[虛擬主機保留空間保護](./observability.md#virtual-host-reserve-protection)），藉此保護主機保留空間。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支援的受信任批次排程器，在達到日誌配額或插槽限制時會擲回 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），在 `TrustedJournal` 上公開 `declineReady` 與 `recoverCommitted`，並透過 `bindStorageJob(...)` 控制代碼上的 `reconcile(id)` 來協調中斷的提交作業，而不會發出新的保留。
