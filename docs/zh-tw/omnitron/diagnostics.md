---
id: "zh-tw/omnitron/diagnostics"
slug: "/zh-tw/docs/omnitron/diagnostics"
title: "維運診斷"
description: "解讀診斷發現、追蹤其證據，並在 CLI 或 Console 中驗證復原狀態。"
locale: "zh-tw"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# 維運診斷 {#operational-diagnostics}

診斷必須說明發生了什麼失敗、觀察到什麼現象，以及哪些操作可以恢復服務。Omnitron 在命令、執行時期健康狀態與通知配接器中使用相同的診斷發現（finding）合約。擷取到異常不代表已經復原，訊息代理程式已接收也不代表人員已收到訊息。

`doctor` 會檢查完整的內部資料庫結構描述，包含 Titan 的 `metrics_samples` 資料表。一般測試的型別檢查（typecheck）會驗證必要資料表清單是否同時涵蓋繼承的模組資料表與 Omnitron 自身的資料表。缺少指標資料表屬於資料庫診斷發現，而不是健康的空白圖表。

## 調查失敗 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console 的節點診斷會顯示與 CLI 相同的健康狀態指標。`runtime-diagnostics` 指標會保留尚未解決的執行時期失敗。展開 **證據與復原**（Evidence and recovery）即可檢視原因、發生次數與後續步驟；日誌連結會保留所選節點。切換節點時會立即清除前一個節點的讀數。對話方塊在所選節點回應前會顯示載入狀態，且較舊的請求無法覆寫較新的檢查結果。

| 失敗邊界 | 證據與回應 |
| --- | --- |
| 應用程式程序 | Titan 會將維運錯誤分類並控制關閉；Omnitron 負責監督程序狀態並擷取日誌 |
| 背景服務（daemon）程序 | 未處理的 rejection、未攔截的例外狀況與啟動失敗會產生結構化且經過遮罩處理的診斷資訊 |
| 排程工作 | 工作階段清理、指標、警示評估、節點群活動訊號、日誌輪替與複寫會保留失敗狀態，直到成功執行為止 |
| 啟動相依性 | 失敗的遷移、遺漏的排程器註冊、遙測、追蹤與領導者選舉會持續顯示在健康狀態中 |
| 資料庫 | 查詢拒絕、巢狀原因、驅動程式代碼、交易／回復失敗與遷移完整性仍可明確區分 |
| 事件觀察者 | 非同步的一般與萬用字元失敗會傳達給呼叫端；通知生命週期觀察者失敗會降級健康狀態，而不會重新傳送已送達的訊息 |
| 警示傳遞 | 現有的警示寄件匣（outbox）會保留待處理的狀態轉換並記錄傳遞失敗，包含缺少取用者的情況 |
| 通知傳輸 | 診斷配接器會區分已排入佇列、重複、取用者無法使用與發佈失敗 |

執行時期健康狀態是此背景服務程序的有界投影（bounded projection），而非第二個持續性事件存放區。它最多保留 100 個使用中的診斷代碼並計算重複次數。背景服務日誌才是持續性記錄。遭逐出的記錄會回報為失去投影涵蓋範圍；重新啟動會清除程序本地狀態，但不會清除日誌。未處理的失敗不會自動宣告為已復原。週期性工作只會在下一次成功執行後，才清除其自身的診斷發現。

緊急標準錯誤輸出（stderr）邊界使用原生的同步寫入。磁碟已滿、管線已關閉或無法寫入的描述元，無法在擁有者（owner）回報另一項失敗時發出未處理的串流錯誤並終止它。即使原始診斷發現已解決，寫入失敗仍會在 `runtime-diagnostics` 健康狀態中保留其失敗次數、最後一次錯誤與時間戳記。這些記錄會留在有界記憶體中；儲存空間無法使用代表它們不會被持久記錄。下一次成功的輸出嘗試會清除目前的輸出錯誤，而失敗次數仍會保留。Titan 日誌記錄器接收端（sink）健康狀態與持續性日誌（log journal）會回報各自的非同步失敗與認可確認；接受日誌呼叫並不代表已完成持久化。

程序監視器會觀察例外狀況，而不會取代 Titan 的關閉原則。致命例外狀況不會因為被記錄下來就變得安全。健康狀態也不代表應用程式完全正確：請註冊網域健康檢查並監控其涵蓋範圍。沒有執行時期指標的較舊背景服務，在 `doctor` 中會顯示為未檢查的涵蓋範圍。

## 磁碟故障但仍在執行的主機 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

伺服器在失去雙磁碟鏡像的其中一側後，仍可繼續回應請求。剩餘的磁碟會處理讀寫，但只要再發生一次故障就可能導致整個磁碟陣列離線。可用空間圖表或成功的應用程式健康檢查，無法告訴您資料還剩下幾份複本。

每個 Linux 背景服務都會在監控間隔期間讀取自己的核心儲存清冊。內建的 **Linux 儲存空間降級**（Linux storage degraded）規則會在第一次確認故障時開啟重大警示。對於 RAID1 鏡像，這三項觀察結果可能會出現在同一個事件中。

| 核心觀察結果 | 維運人員解讀 |
| --- | --- |
| `md0` 回報 `degraded=1` 且兩個成員中只有一個處於同步狀態 | 鏡像已失去備援能力。 |
| `nvme1` 回報 `state=dead` | Linux 已無法再使用該控制器。 |
| `nvme1n1` 回報 `sectors=0` | 該命名空間目前沒有暴露任何可用容量。 |

開啟 **警示**（Alerts）以識別回報的節點。若具備系統讀取權限，**檢查儲存空間**（Inspect storage）會直接帶您前往該主機的 **儲存空間**（Storage）分頁。使用 `omnitron --json system --node <node-id>` 可透過已驗證的網狀網路（mesh）取得相同資料。核心故障會識別受影響的裝置。硬體技術人員可利用這些觀察結果，區分究竟是磁碟機故障，還是插槽、控制器或電源供應器的問題。

重複的取樣會更新同一個事件。已中斷連線的節點、無法讀取的裝置或仍在重建中的鏡像，皆無法確認已復原。一旦背景服務觀察到受影響的裝置或其關聯鏡像已恢復，便會記錄已解決的狀態轉換。發起端背景服務會透過其設定的警示接收端傳送重大狀態轉換。當節點進行同步時，控制器就會顯示該事件。請先更新控制器，再更新受監控的節點。較舊的背景服務可能只會回報可用空間，而不會回報硬體健康狀態。

## 程序、健康狀態與啟動先決條件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 與 Console 會將程序生命週期與應用程式健康狀態分開顯示。**執行中**（Running）代表觀察到預期的程序處於線上狀態；這並不證明其網域檢查已通過。**健康**（Healthy）、**健康警告**（Health warning）、**不健康**（Unhealthy）與 **健康狀態未知**（Health unknown）則用來描述這些檢查結果。刻意停止的應用程式其健康狀態會顯示為 **未執行**（Not running），而非虛構的探測失敗。

堆疊（stack）詳細資料會保留應用程式、實體節點以及失敗或警告的檢查項目。健康的複本無法掩蓋另一節點上未觀察到的複本。遺漏的測量值以及失敗的擁有者／節點讀取會維持為未知狀態。並行讀取本地堆疊的讀取端會共用同一個擁有者觀察結果，且在該次讀取期間被取代的程序無法繼承前一個程序的健康狀態。CLI 與 Console 使用相同的讀數。

**啟動先決條件**（Start prerequisites，`stack diagnose`）是一項獨立的唯讀預檢：它會說明啟動需要什麼條件或會造成什麼變更。它不會啟動應用程式，也無法確定未來啟動後的健康狀態。

## 堆疊基礎設施擁有權 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 與 Console 的堆疊診斷會在檢查推斷的服務之前，先檢查佈建權限。對於 `controller` 與 `external` 基礎設施擁有權，**基礎設施擁有權**（Infrastructure ownership）會說明誰擁有佈建／遷移權限，而在實際檢查端點可達性、憑證與結構描述之前，**應用程式連線**（Application connections）會維持在 **未知**（unknown）狀態。節點不會建立替代的資料庫或容器來讓該讀數變成綠燈。互相衝突的基礎設施宣告或缺少控制器來源繫結，會以設定原因阻斷診斷。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

## RPC 連線與複寫 {#rpc-connection-and-replication}

執行 `omnitron node check <id>` 或開啟 **節點 → 診斷**（Nodes → Diagnostics）。兩者使用相同的連線讀數。執行中的應用程式、可透過 SSH 連線的機器，以及運作正常的已驗證 RPC 工作階段，是各自獨立的觀察項目。

堆疊與發行版本檢視畫面會回報 **已觀察到清冊**（Inventory observed）或 **清冊無法使用**（Inventory unavailable）。後者代表控制器無法讀取應用程式擁有權；這並不證明主機或傳輸處於離線狀態。拓撲會將該節點保留為 **未知**（unknown），而 `stack status` 會將其清冊回報為 **未觀察**（unobserved）。請使用節點診斷來區分連線失敗與程序擁有者無法使用；當應用程式清冊無法使用時，複寫仍可能保持作用中。

| 觀察結果 | 意義與後續步驟 |
| --- | --- |
| 直接連線／透過 SSH 連線 | 有近期的 RPC 活動訊號與已驗證的服務憑證；請另行檢查複寫狀態 |
| 正在開啟／正在驗證 | 正在建立連線中 |
| 已中斷連線／重試中 | 檢視傳輸錯誤、清理錯誤、下次重試時間與嘗試次數 |
| 過期的活動訊號 | 目前可達性未知；過去成功的 ping 不代表目前的健康狀態 |
| 追趕中 | 傳遞仍在進行中，但最舊的待處理項目至少已累積 60 秒 |
| 傳遞進行中，無法取得佇列存留時間 | 較舊的節點會回報確認訊息，但無法證明佇列存留時間；請升級該節點以驗證延遲 |
| 複寫落後 | 仍有項目等待處理，且已超過 60 秒未收到任何確認訊息 |
| 複寫失敗 | 檢查回報的讀取、擷取或確認錯誤；已排入佇列的項目仍會保持待處理 |
| 複寫未知 | 沒有近期的已驗證連線或最新的複寫讀數可用 |

主節點（master）通常每 15 秒提取一次。**已同步**（In sync）代表佇列為空。**跟上進度**（Keeping up）則同時需要近期的確認訊息，以及最舊的待處理項目小於 60 秒。單憑剛收到的確認訊息無法證明這一點：龐大且陳舊的積壓資料仍可能處於追趕狀態。沒有佇列存留時間證據的較舊節點會顯示 **傳遞進行中，無法取得佇列存留時間**（delivery active, queue age unavailable），而非綠燈同步狀態。診斷詳細資訊包含 `oldestPendingAgeMs`、節點本地的 `lastSyncAgeMs`（以避免時鐘偏差），以及涵蓋閒置時間的滾動 60 秒視窗內之 `deliveryRatePerSecond`。只有新確認的資料列才會計入；重複的確認不會更新進度。資料庫讀取失敗會以無法使用（unavailable）向外傳播，絕不會被當作空佇列。從屬節點（slave）的舊版 `connected` 欄位代表其選用的推送通道，並非主節點驅動複寫的證據。失敗的狀態請求會顯示為 **無法使用**（unavailable），並附上原因。

選用的遙測中繼（telemetry relay）有其明確的獨立觀察結果。使用本地資料庫彙總器的控制器會回報 **本地資料庫**（local database），無需遠端傳輸。已停止的中繼、遺漏的目的地、傳輸失敗或遺失的項目仍會保持可見。背景工作節點（worker）會回報 **不適用**（not applicable），因為它們的日誌與指標使用持續性複寫寄件匣；請檢查上方的確認證據。這是明確的節點回應，絕非從遺漏的服務錯誤推斷而來。沒有此合約的較舊節點、驗證失敗與讀取失敗會維持 **無法使用**（unavailable）並附上原因，而不會偽造零遺失計數器。

Netron 中斷連線事件與活動訊號失敗會觸發帶有退避機制（backoff，從 5 秒到 2 分鐘）的重新連線。對等節點（peer）與 SSH 通道清理會獨立執行，並共用 5 秒的總期限，因此卡住的關閉操作不會停用重試。替換的新連線會再次進行驗證。只有在該對等節點接受服務憑證後，`authenticated` 才會變為 true，並在中斷連線時重設。來自舊對等節點的回應無法覆寫其狀態或確認新工作。RPC 操作不會隱含重播；只有明確標記為可重試且具冪等性的操作才會選擇加入重試。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 與 `lastPullAt`。這些時間戳記描述的是觀察結果，而非輪詢之間的保證。Console 每五秒會重新整理開啟中的診斷對話方塊，並在視窗隱藏或忙碌時暫停請求。

## 傳統服務與已完成的工作 {#classic-services-and-completed-work}

透過 `script` 啟動的應用程式會在各自的 ecosystem 項目中宣告 `readiness`。若未宣告此項目，它們將維持 `degraded` 狀態並顯示 `readiness_not_configured`：僅有 `online` 並無法證明就緒狀態。原生 bootstrap 應用程式會使用 `hooks.onHealthCheck`；選用的 HTTP 探測可用於補充該判定結果。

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

HTTP 探測要求符合預期的狀態碼（預設為 200）、拒絕重新導向，並可選擇比對精確的頂層 JSON 欄位。這檢查的是已宣告的合約，而非所有業務操作。前端應用程式可使用不帶 `expect` 的 `/`；服務則應使用領域欄位。回應大小限制為 64 KiB；診斷資訊絕對不會包含回應主體或 URL 查詢字串，且會拒絕含有 URL 憑證的位址。

針對傳統背景工作程式，請宣告一個 `heartbeat` 探測：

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

失敗時應發布 `unhealthy` 狀態，並附上具名的失敗檢查項目與復原提示。初始的 `degraded` 回報可說明第一個週期仍在等待中。請務必等待每次寫入；該輔助函式會以原子方式取代權限模式為 0600 的檔案。當監督程式外部未設定回報路徑時，此操作為空操作（no-op）。系統沒有自動的健康心跳機制。請將新鮮度限制設定為涵蓋實際工作加上其正常的閒置間隔；缺少、過期、格式錯誤或時間位於未來的回報都會導致就緒狀態檢查失敗。

Omnitron 會將 `OMNITRON_HEALTH_FILE`（依據應用程式的 `cwd` 解析）以及全新的 `OMNITRON_RUN_ID` 傳遞給每次傳統啟動。包裝腳本（wrapper）必須繼承這些變數。來自先前啟動的回報將會被拒絕。其他程式語言也可以原子方式發布相同的 UTF-8 JSON 合約：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成工作時的 Unix 時間（毫秒）；請使用實際時間，切勿使用此範例數值。回報可接受 1–32 個具名檢查項目，檔案大小上限為 64 KiB。符號連結與特殊檔案均會被拒絕。整體失敗無法透過通過的檢查項目來掩蓋。Bootstrap 背景工作程式使用 Titan 的健康勾點（health hook），而非 heartbeat 檔案。

量測是由健康狀態讀取端依需求驅動。並行讀取會共用同一個探測；結果會快取 `intervalMs`（預設為 5 秒）。設定變更或重新啟動會使該快取失效。狀態轉換會產生 `application.readiness.changed` 常駐程式日誌事件。CLI `health`、已宣告的 `health-check` 探測以及 Console 都會使用這些相同的量測結果。在新增 heartbeat 宣告後，請重新啟動其背景工作程式以接收頻道變數。

### 不可變發行版本 {#immutable-releases}

維運人員可以在不修改已安裝發行版本的情況下新增 HTTP 就緒狀態檢查。在節點的 `~/.omnitron/config.json` 中，`applicationReadiness` 會將精確的完整限定應用程式名稱對應至相同的探測合約。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

請將此欄位合併至現有的常駐程式設定中，切勿取代其他設定。受控的常駐程式重新啟動會使其生效。系統拒絕萬用字元與 heartbeat 注入。當應用程式沒有就緒狀態宣告時，這可作為備援機制；應用程式自行擁有的宣告具有較高優先權。原生領域健康狀態一律會被保留。新的應用程式發行版本應宣告自己的合約，以便在正常部署期間移除此維運人員備援設定。

## 容器狀態與堆疊意圖 {#container-state-and-stack-intent}

Docker 指標會讀取 Docker 與本機堆疊登錄檔。已啟用或執行中的本機堆疊容器為必要項目：缺少或已停止的容器會導致健康狀態失敗。處於 unhealthy 或 starting 的健康檢查狀態會維持可見。已知已停用本機堆疊中正常停止的容器會回報為刻意停用（intentionally inactive）；其先前失敗的健康檢查不會被視為當前的失敗。此機制絕不會啟動、刪除或重建容器。從其作用中堆疊的**目前協調器清單（current reconciler inventory）**中省略的已停止容器會回報為已退役（retired）。僅憑相符的堆疊名稱無法證明其已退役。仍在執行的已退役容器仍會維持警告狀態，而缺少的必要容器仍會導致失敗。

未知的擁有權屬於警告，而非證明該容器是不必要的。未載入的設定、未註冊的堆疊以及失敗的預期狀態讀取仍會明確顯示。在變更意圖之前，請先檢查專案設定、堆疊啟動與容器日誌。即使快取的協調器狀態聲稱已就緒，當 Docker 無法使用時仍會使該指標失敗。所有同時發生的失敗原因都會被保留。

## 領域就緒狀態 {#domain-readiness}

程序狀態與就緒狀態回答的是不同的問題。`online` 表示受監督的程序正在執行中。即使事件迴圈運作正常，背景工作程式仍可能無法提交資料或完成其業務操作。

請在 bootstrap 中實作 `hooks.onHealthCheck(app)` 並傳回公開的 `AppHealthAnswer` 合約：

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

請指明失敗的相依性或串流。包含穩定的錯誤碼、觀察到的狀況、對服務的影響以及下一個實用的檢查步驟。請將這些資訊傳回於 `checks[].message` 中；私有的 `details` 物件不會作為診斷檢查項目進行轉發。常駐程式會加上應用程式／程序名稱前綴，並將相同的訊息傳遞至 `omnitron health <app>` 以及 Console 的應用程式健康狀態檢視。

- 探測實際成功的工作與新鮮度，而不僅是連線能力。Redis 可能在回覆 `PING` 的同時因 OOM 而拒絕寫入；收集器也可能接收了事件卻未提交任何一筆資料。
- 確保涵蓋每一個必要的串流。遺漏的結果、過期的週期以及無法讀取的回應絕不能透過空清單或預設狀態而變成健康狀態。
- 在配接較舊的健康狀態格式時，保留背景工作程式的失敗判定。切勿因為配接器無法識別原因而將其提升為健康狀態。
- 使用 Titan 的結構化日誌記錄器記錄失敗與復原轉換。包含資源識別與佐證資料，抑制未變更的健康輪詢日誌，並避免包含機密資訊與原始請求負載。
- 僅在必要工作成功後才恢復健康狀態。重新連線資料來源可能會使資料時間窗在數分鐘內處於不完整狀態；在該時間窗可用之前，請保留該說明。切勿清除失敗證據或憑空捏造遺漏的資料。

針對已註冊的實驗，請將診斷配接器置於不可變的背景工作程式產物之外。在啟用前後驗證已釘選的產物，並僅重新啟動受影響的背景工作程式。維運復原作業絕不能在現有實驗識別碼下靜默建立新的實作。

## 使用相同的健康合約監督維護作業 {#supervise-maintenance-with-the-same-health-contract}

當基礎設施維護需要獨立的生命週期時，請將其宣告為 ecosystem 應用程式。使用 Titan Scheduler 來處理間隔排程、重疊防止與關機作業。透過 `onHealthCheck` 傳回具名檢查項目，使 CLI 與 Console 能回報相同的原則、最後完成的嘗試、相依性容量與復原動作。僅憑排程器觸發（tick）並無法證明其操作已成功。

對於持久串流管線，安全的清理原則需要同時具備時間邊界與所有消費者群組的確認（acknowledgement）。請將群組位置與待處理項目與刪除操作進行原子性檢查；由先前觀察所計算出的邊界可能已經過期。當缺少必要的日誌（journal）消費者時，請拒絕清理。限制每個週期的工作量，並在遺失回覆後透過重新計算邊界進行重試。將可重複使用的維護元件預設為觀察模式；讓主動刪除成為明確的部署原則。

當正常寫入遭到拒絕時，容量復原必須仍可運作。例如，當 Redis 因 OOM 拒絕整筆寫入時，附帶於 `XADD` 的內嵌串流修剪（inline stream trimming）將無法釋放記憶體。請在該實際失敗情境下測試獨立清理作業，同時也須測試待處理項目、未讀取積壓資料、多個消費者，以及在觀察與執行之間建立新消費者的情境。容量指標必須讀取寫入配額，並在有用工作恢復之前保留該失敗狀態。

請記錄狀態轉換與有限的工作摘要，而非每一次成功的輪詢。將僅供觀察模式與受阻的清理作業顯示為降級就緒狀態，並附上資料被保留的原因。當變更維運原則不得改變實驗的已註冊實作時，請將維護作業與不可變的應用程式產物分開。同時也請記錄生產者自身的保留限制；維護防護機制無法承諾比整條管線更強的保證。

## 單一且與傳輸層無關的合約 {#one-transport-independent-contract}

請從 `@omnitron-dev/omnitron/diagnostics` 匯入，或在獨立的 Titan 應用程式中從 `@omnitron-dev/titan/diagnostics` 匯入。

- `DiagnosticFinding`：穩定的 `id`、嚴重性、標題、佐證資料以及選用的補救措施。
- `DiagnosticEvent`：一個檢查結果加上 `eventId`、時間戳記、來源、引發／已解決狀態，以及選用的關聯／資源識別碼。
- `DiagnosticSink.deliver(event)`：傳回已排入佇列／重複的收據或拒絕。
- `describeError`：有限度且具備循環安全性的巢狀原因格式化工具，包含 `AggregateError` 與資料庫驅動程式錯誤碼。`describeError(error, 0, sensitiveValues)` 也會在截斷訊息或巢狀原因之前，對提供的憑證值進行遮罩處理；當子程序錯誤可能將憑證作為位置引數納入時，請使用此函式。
- `sanitizeDiagnostic`：在傳遞之前驗證合約、對欄位進行白名單過濾、遮罩常見憑證格式並限制文字／佐證資料大小。

僅傳送維運事實。憑證遮罩是一道防線，而非允許納入請求主體、個人資料、SQL 字面值或任意中繼資料的許可。配接器不會轉發原始堆疊追蹤、標頭與負載物件。

## 選用的 Titan 通知配接器 {#optional-titan-notification-adapter}

針對特定通訊軟體的整合刻意採分離設計。通用橋接器使用已設定的 `titan-notifications` 傳輸層、其佇列、重試原則與 DLQ。它不會建立競爭的傳遞引擎，且在明確接線並呼叫之前不會傳送任何內容。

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

請在發布之前先註冊消費者。訊息使用類型 `operational.diagnostic` 與中繼資料 `schemaVersion: 1`。預設頻道為 `diagnostics.operational`；critical／error 事件會請求 urgent／high 優先權。去重複機制使用事件識別碼與狀態轉換，搭配 24 小時傳輸時間窗。跨重試請重複使用相同的識別碼。在該時間窗之外的傳遞可能會重複，而接收端必須保持冪等性（idempotent）。已排入佇列的收據僅代表代理程式（broker）已確認。後續傳遞取決於消費者確認、重試與 DLQ 處理；不保證端對端恰好一次（exactly-once）語意。

`DiagnosticDeliveryError` 表示沒有消費者或發布未獲確認。即使其他串流已接受該事件，單一串流失敗仍會使整個扇出（fan-out）遭拒絕。請使用相同的事件識別碼進行重試：已確認的串流會對重試進行去重複，而失敗的串流則可接受該事件。Redis 失敗與無效的確認絕不會被視為重複項目。傳輸層原因會經過憑證遮罩後保留，包含與發布同時失敗的錯誤觀察者。這可讓現有的持久生產者保留其待處理記錄，直到所有相符的串流都確認該事件為止。

明確的去重複索引鍵會透過百分比編碼保留標點符號。升級時，先前透過底線替換變更過的索引鍵將會開啟新的代理程式去重複時間窗。消費者冪等性必須涵蓋跨越該部署邊界的重試。

## 連接現有的 Omnitron 警示寄件匣 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 會將 `monitoring.alertSink` 的負載轉換為共用合約。請從設定為警示寄件匣的公開方法中呼叫它。它會在重試之間保留穩定的識別碼，並為觸發（firing）與已解決（resolved）事件產生各自獨立的事件識別碼。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

警示寄件匣目前會將嚴重警示轉換傳遞至已設定的接收端（sink）。此配接器不會自動轉發所有日誌行或執行時期檢查結果。其時間戳記記錄的是配接器收到該事件的時刻；原始警示識別碼仍可用於關聯分析。通訊軟體路由、憑證、收件者原則與升級機制則由消費者端另行負責新增。

## 故障注入檢查清單 {#failure-injection-checklist}

測試存取遭拒、資料庫無法連線、回滾失敗、缺少警示消費者、遭拒絕的事件處理常式，以及每次暫時性故障後的復原情況。檢查原始原因、健康狀態與結束代碼，接著驗證重試不會重複執行已提交的效果。[遷移保證](migrations.md)說明了所有框架層所使用的交易與總和檢查碼邊界。


## 儲存空間耗盡與執行擁有權 {#storage-exhaustion-and-execution-ownership}

失敗的背景狀態寫入會立即被觀測到並由常駐擁有者保留，不會變成未處理的 Promise 拒絕。擁有者快照會回報待處理寫入、寫入失敗次數以及目前的持久化錯誤；`execution.state-persistence` 會在 CLI 與 Console 健康狀態中提供相同的診斷結果。後續成功的**完整**快照或清除操作可以復原目前的狀態持久性。在此之前，擁有者的狀態排清會回傳拒絕，且無法確認正常關閉。

`log-sinks` 健康狀態指標會回報後端目標失敗與位元組缺口。`execution.log-sinks` 則回報常駐擁有者的同等證據。當另一個目標已滿時，正常的日誌仍會繼續接收記錄。後續成功的寫入不會抹除先前未確認或已捨棄的位元組，且自訂傳輸錯誤文字會排除於健康狀態回應之外。在主張歷史完整性之前，請先檢查接收器容量與保留的日誌。

僅憑後端結束代碼為零，並不足以證明這是一次刻意的平台關閉。當擁有者消失時，監督程式在以已停止狀態結束前，必須取得符合其觀測到的擁有者 PID 與目前主機開機的 `clean:true` 回條。未乾淨標記、遺失或過時的回條會使守護程式因協調原因而維持阻塞狀態；它絕不會在仍存活的應用程式處理程序之上啟動另一個擁有者。若監督程式本身的狀態檔案無法寫入，其私有狀態會在記憶體中保留該持久化失敗。
