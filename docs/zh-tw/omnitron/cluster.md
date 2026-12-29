---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集與機群"
description: "多節點 Omnitron —— 領導者選舉、狀態複寫與機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "01d2bcdb77833b3d"
---

# 叢集與機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集**（cluster，負責領導者選舉、控制平面一致性）與**機群**（fleet，負責節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點維運人員可以略過本頁 —— 若未設定 `cluster.enabled: true` 或未註冊機群節點，這些功能都不會執行。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 完成驗證。

如需關於 owner、guardian、節點拓撲與 Console 術語的視覺化介紹，請先參閱[架構指南](./architecture.md)。

## 兩種角色、兩層架構 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集 | 少數常駐程式之間的領導者 / 跟隨者 | `OmnitronCluster` |
| 機群 | 節點清冊、跨節點機群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 狀態同步 | 常駐程式對常駐程式的批次複寫 | `OmnitronSync` |

處於 `role: master` 的常駐程式即為控制平面。處於 `role: slave` 的常駐程式則會自主運行，並透過 `OmnitronSync` 同步回 master。選用的叢集協調會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 使用時機 {#when-to-use-what}

| 部署方式 | 採用方案 |
| ----- | --- |
| 單機部署，不需要高可用性（HA） | 兩者皆不需要 —— 預設為 `role: master`，無需叢集 |
| 多台機器，無領導者概念（各常駐程式彼此獨立） | 機群 —— 註冊節點並跨節點查詢 |
| 多個控制器需要共享的權威狀態觀察 | 選用 PostgreSQL 租約協調；外部副作用仍須由接收端進行隔離（fencing） |
| 多區域部署，邊緣節點自主運行並同步回中央 master | 機群 + master-slave 角色模式（無需叢集） |

## 以 PostgreSQL 為權威的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 中的一筆資料列會記錄控制器身分、每次處理程序生命週期的新 incarnation、持久化的十進位 epoch，以及由 PostgreSQL 計算的到期時間。遷移 `016_cluster_lease` 會透過 Omnitron 的遷移外觀（migration facade）建立此資料表。該提供者不會在啟動期間建立資料表。

此機制取代了先前的對等選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領導者、變更任期（term）或抑制選舉。其餘所有叢集 RPC 方法均需要經過驗證的授權。

租約的取得與續約皆為同步提交。競爭者會透過同一筆資料庫資料列進行序列化；釋放租約時會保留 epoch，而非將其刪除。新的擁有者會取得更高的 epoch。已過期的授權無法續約，且舊擁有者無法釋放繼任者的租約。十進位字串可保留超出 JavaScript 安全整數範圍的 epoch。

PostgreSQL 提供[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用相同的可寫入資料庫。其復原／容錯移轉原則必須保留已提交的 epoch。這是以資料庫為基礎的協調機制，而非獨立的 Raft 仲裁（quorum）或複寫的 Omnitron 命令日誌。

### 授權與副作用隔離 {#authority-and-effect-fencing}

工作節點（worker）只有在驗證控制器的 Ed25519 簽章，並於可寫入的 PostgreSQL 主要節點上讀取目前租約後，才會准許停止受管堆疊。已簽署的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、owner 修訂版、應用程式世代（generation）、不可變的容器 ID 與到期時間。工作節點會在其持久化狀態中記住已接受的最高 epoch，並在關閉應用程式、淘汰基礎設施與移除容器之間再次檢查授權。失去租約可能會導致部分停止的狀態。請繼續前先檢查各節點的執行結果，並向目前的領導者取得新的計畫。在領導權轉移前已准許的工作可繼續完成；無法連線的節點則維持未確認狀態。

針對同一筆 PostgreSQL 交易內的副作用，請使用 `PostgresLeaseStore.withLease`。接收端通訊協定支援 `stack.stop` 與 `stack.resume-installed`。復原作業會將最後一次節點停止紀錄、應用程式世代、保留的發佈版本、啟動組態與配置（placement）繫結至一項新的已簽署操作。每個節點在開啟其 owner 之前，以及分派每次啟動之前，都會檢查即時租約。已准許的啟動作業可在領導權轉移期間完成；後續的啟動則需要當前的授權。復原計畫具有五分鐘的准許視窗。新的部署與基礎設施佈建需要獨立的接收端配接器。請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。具狀態的容錯移轉另外需要由資料服務強制執行的隔離機制。請參閱[交付關卡](./release-readiness.md)。

控制器會在發出資料庫請求**之前**即開始界定本地新鮮度，並使用單調時間（monotonic time）與針對主機休眠的掛鐘時間（wall-clock）到期防護。延遲的回應無法開啟新的完整生命週期。資料庫故障、續約遺失或確認過期皆會使控制器降級為跟隨者。在關閉或維運人員要求卸任（step-down）之後，擱置中的請求無法將其重新喚醒為領導者。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移 `016_cluster_lease` 套用至共享的權威資料庫。在常駐程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。授與控制器對 `titan_database_leases` 的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線必須設定 `sslmode=verify-full`。請使用可保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定以下欄位。所有參與者應使用相同的叢集 ID，且每個安裝執行個體應使用唯一且穩定的接收端 ID。在堆疊拓撲中固定每個目標對應的 `nodeId`。節點的位址可以獨立於接受配置的身分之外進行變更。

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

這兩個時間設定欄位為選用。每筆租約必須涵蓋至少三個心跳間隔。控制器亦需要本地機群身分以參與選舉。若工作節點的持久化註冊在重新啟動時遺失組態或身分不同，將會予以拒絕。一般的單控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 作用 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調模式、授權原因、epoch、觀察到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 在本地降級、釋放目前 epoch，並等待一個租約間隔後再重新競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的有效授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化流程中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立常駐程式。工作節點會回報其已註冊的身分。缺少診斷服務的舊版對等節點會產生未知的參與狀態與非零的 CLI 結束狀態。復原前置檢查（preflight）會分開檢查處理程序擁有者的能力與保留的證據。`term` 為十進位 epoch 字串；若尚未觀察到任何授權則為 `null`。已過期的觀察結果不會有 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 會回報與 Console 節點診斷畫面相同的授權狀態與原因。

若無法確認租約是否已釋放，卸任操作會回報失敗；本地控制器仍會維持降級狀態，且資料庫租約會正常到期。系統絕不會宣稱另一台控制器已經接管。處理程序關閉時，也會在釋放授權前使擱置中的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備好可附加的結構描述擴充（additive schema expansion），並保留經過驗證的復原（rollback）構件。現有的 master/slave 處理程序不需要啟用叢集協調。切勿在已啟用的控制平面中混用舊版對等選舉控制器與租約控制器：在准許新的協調模式前，請先在所有參與者上停用舊版選舉。單純這項變更本身既不會轉移執行中的工作負載，也不代表具狀態的容錯移轉已具備安全性。

## 組態同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，常駐程式會建立一個組態雜湊追蹤器。該追蹤器提供比對與同步輔助方法。控制器之間生態系檔案的自動分發並未整合至常駐程式啟動流程中。請在每台控制器上獨立佈建經過審核的宣告檔。

## `OmnitronFleet` RPC 服務 —— 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

與叢集不同，機群是指任何一組已註冊的節點集合；它們不需要領導者選舉。

| 方法 | 權限 | 作用 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級 / 降級 |
| `drainNode({nodeId})` | operator | 排空此節點上的工作負載 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### 機群存活狀態 {#fleet-liveness}

Master 排程器會依設定的健康檢查間隔更新其自身已註冊的資料列。遠端健康狀態與連線能力則來自對已註冊節點的檢查及經過驗證的網狀網路（mesh）觀察結果。呼叫端無法僅透過提供節點 ID 來更新任意節點的存活狀態。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（預設為 `90_000 ms`）。

## `OmnitronNodes` —— 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存的是即時註冊表；`OmnitronNodes` 則保存**已註冊清冊**（已宣告的節點、SSH 憑證、健康歷史紀錄）。兩者有所重疊，但各有不同用途。

主要方法分類：

- **清冊管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線檢查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。

### 運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分桶（bucket）的歷史健康狀態。Web 應用程式會使用此資料繪製綠／黃／紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個分桶 5 分鐘） |

每個分桶會以 `0.0–1.0` 的比例回報 ping／omnitron 的運作時間百分比。（常駐程式的健康監控工作程序會保留較長的時間視窗 —— `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` —— 但這些設定僅控管檢查紀錄的儲存，而非此方法的預設視窗分組。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

此為主從式（master-slave）複寫機制。從節點（slave）會在本機收集指標、日誌、追蹤與告警事件。主節點（master）每 15 秒會透過已驗證的 Netron 連線拉取批次資料、進行擷取寫入，接著對已接受、重複或明確捨棄的 ID 回傳確認（acknowledge）。失敗的項目則會維持在待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從節點端：無須等待定期同步，直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 以不可分割（atomic）方式釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 量測到的佇列位元組數／存留時間、持久化的收據歷史記錄、連續進度與已記錄的遺失項目 |

針對保留的歷史記錄，請透過[控制器對帳（reconciliation）](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[告警傳遞演練](./observability.md#alert-drill)的背景工作端（worker side）支援。

### 連線憑證 {#connection-credentials}

對於已註冊的節點，控制器一律會開啟通往守護程式（daemon）的 Xec SSH 通道，且僅向數值形式的迴路（loopback）接聽器提交 bearer token。單純可連線的公開 TCP 連接埠僅允許進行存活性探測（liveness probe）。內建的 mesh 撥號器會為每個節點簽發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron peer 上續期該憑證，同時合併並行的呼叫與心跳（heartbeat）讀取。SSH 通道與執行中的作業皆會維持不中斷。節點在每次呼叫時都會獨立檢查簽章身分及其到期時間。

憑證續期設有 10 秒的期限。若續期失敗，系統會阻止派送等待中的作業並改以全新憑證重新連線；不會重播應用程式的狀態變更（mutation）。遭拒絕的簽章會清除快取的節點簽章密鑰（secret），而傳輸逾時則不會誤判密鑰有誤。Mesh 狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不會暴露憑證實質內容。CLI 與 Console 會區分「已到期的身分」與「正常已驗證的連線」。

導入逐次呼叫 token 到期機制時，請先更新主節點再更新一般節點：舊版主節點無法為已准入的 peer 續期身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可續期的憑證在到期後需要建立新的連線。未經身分驗證的純文字連線僅能探測存活性，無法進行複寫。

Mesh 驗證要求遠端守護程式必須確認一個具備有限到期時間的 `service_role` 主體（principal）。Ping 僅能證明網路可達性；無論是讀取用於准入的發行版本、輪詢發件匣（outbox）或下達指令，皆需要已驗證的 peer。若有多個已註冊的節點 ID 指向同一個守護程式位址，在註冊關係釐清至無歧義之前，該位址將無法用於控制操作。

堆疊（Stack）部署會使用與 mesh 相同的已註冊守護程式主機、連接埠及選用的節點 ID。一旦登錄庫（registry）或信任存放區（trust store）發生失敗，部署會在 SSH 派送前即行中止。

進行 SSH 引導（bootstrap）時，請先將觀測到的主機指紋與獨立受信任的副本比對後再予以核准。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選（pin）指紋。若無釘選記錄，Xec 會要求控制器帳號的 `known_hosts` 中必須已有相符項目。新機器必須先經過明確的信任決策，才能接收憑證。[檢視並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步組態 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

專為**最終一致性（eventually consistent）**複寫而設計：
- 從節點會將已啟用的資料類別緩衝至本機設定為 `synchronous=FULL` 的 SQLite WAL 中。若超出設定的位元組預算，系統可能會逐出（evict）最舊的未傳遞項目；這些遺失都會被記錄下來。
- 通過驗證重新連線後，主節點拉取作業會自動恢復；失敗的項目仍會保留在緩衝區內。
- 連線重試採用指數退避（exponential backoff）；應用程式行程則會繼續獨立運作。
- 冪等（idempotent）批次 — 可安全重試。
- 衝突解決：組態以主節點時間戳記為準；從節點資料則為僅附加（append-only）。

### 同步流程 {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

若主節點離線，從節點的應用程式仍會獨立繼續運作。複寫機制會在設定的緩衝區預算上限內保留資料。當主節點恢復連線時，待處理資料會在後續輪詢掃描中陸續排出（drain）；狀態資訊亦會保留任何資料遺失的證據。

### 分別判讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資訊均透過可安全於瀏覽器執行的 `@omnitron-dev/omnitron/sync-reading` 進入點，採用相同的判讀邏輯：

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

已連線的 RPC 通道僅能證明網路可達性，而非複寫進度。主節點必須先取得最新狀態，才會回報進度。空佇列代表已排空（drained）；近期有確認記錄且佇列存留時間短，代表跟上進度（keeping up）。存留時間較久的待處理資料代表正在追趕中（catching up），而缺乏近期確認記錄的佇列則代表落後（behind）。所有持續時間皆於來源節點上量測，因此主機時鐘偏移（clock skew）不會造成虛假的延遲判定。

新節點會回報精確的 UTF-8 負載（payload）位元組數。`bufferSize` 涵蓋待處理負載；`retainedBufferSize` 亦包含已釋放但仍在等待保留期限屆滿的項目。這兩者皆非 SQLite 資料庫、其索引或 WAL 在檔案系統中的實際大小。透過交易觸發器（transactional trigger）維護的單例記錄搭配索引搜尋，即可在每次輪詢時提供狀態，無須掃描整個佇列。舊版結構描述（schema）則會使用量測後備方案。

選用的 `evidence` 物件可在守護程式替換與一般保留清理週期後依然存續：

| 欄位 | 含義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史的範圍；對於更早期的資料不做任何保證推論 |
| `producedThrough` | 此緩衝區中本機產生的最高序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含已捨棄或已逐出項目 |
| `committedThrough` | 自 `firstTrackedId` 起算的連續持久化負載收據；遇到待處理、未驗證或遺失的項目時即止步 |
| `committedRows` | 經初始資料庫提交或後續負載綁定對帳所確認的項目 |
| `discardedRows` | 記錄拒絕原因後予以釋放的永久拒收項目 |
| `unverifiedRows` | 已釋放但缺乏持久化負載證明的項目 |
| `evictedRows` | 因本機緩衝區上限而移除的未傳遞項目 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

計數為零的 `unverifiedRows` 涵蓋自 `firstTrackedId` 起的此筆已記錄世代（epoch）。較早期的緩衝區資料列可能具有 `syncOutcome = NULL`，因為其接收端早於收據記帳機制的導入時間。該項缺失既不代表資料已持久化，也不代表已遺失；這些資料列位於此對帳邊界（reconciliation frontier）之外，不會被系統靜默認證。

這些序號欄位皆為字串格式，藉以保留整數精確度。位於第一個受追蹤項目之前的邊界，代表尚未有任何連續收據獲得證明。各計數器適用於所指定的追蹤世代。即使佇列已清空，遺失記錄仍會保持可見；重新啟動或保留清理作業均不得將其抹除。

主節點會在與資料相同的交易中持久化每筆收據的結果。遺失的回覆與重複的批次皆會沿用該結果：先前的捨棄項目絕不會變成已提交的重複項目。若記錄捨棄結果失敗，來源端會讓該項目維持待處理狀態。自遷移檔案 `015_persistent_metrics` 起，指標會在同一筆交易中透過 Titan 的 PostgreSQL 配接器（adapter）寫入。因此，成功的收據同時證明了負載與其帳本（ledger）項目均已提交。原始量測時間戳記與經身分驗證的來源節點資訊亦會一併保留。

在已更新的從節點守護程式上，Titan 的 SQLite 配接器會在同一筆交易中寫入圖表歷史記錄與複寫發件匣。若發件匣寫入失敗，兩者會一併回復（roll back）；使用相同取樣 ID 重試時也不會將重複項目放入佇列。這取代了過去可能漏掉延遲取樣的輪詢浮水印（watermark）機制。圖表保留清理作業絕不會移除尚未傳遞的發件匣項目。

歷史的 `unverifiedRows` 不會因系統升級而自動升級狀態。較舊的記憶體內（in-memory）目的地可能僅接收了數值，卻未持久化其原始取樣。舊節點可立即接收新的持久化收據，但仍須更新其自身的後端，才能獲得具不可分割性的本機發件匣功能。緩衝區上限與已知遺失計數器仍會持續套用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可檢視已保留且已釋放的指標項目。若欲修復所識別出的歷史記錄，請加上 `--restore`。分頁以項目數與位元組數為界限，固定來源世代／邊界，並回傳鍵集游標（keyset cursor）。正常的資料收集與複寫作業會繼續獨立運作。

唯有當指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，取樣才算匹配。經重新取樣（resampled）的圖表資料並非精確的來源取樣。若以不同內容重複使用同一識別身分，該交易將會失敗。遺漏的歷史資料會使用與一般擷取寫入相同的穩定取樣識別身分與 Titan PostgreSQL 配接器進行還原。還原舊有資料點不會覆寫最新的量測儀（gauge）數值。

主節點的 `sync_reconciliations` 日誌（journal）會記錄一筆新的 `present` 或 `restored` 證明、負載雜湊、取樣識別身分、來源世代、原始帳本結果、收據 ID 與驗證時間。已還原的取樣、證明與摘要計數器會一併提交。原始的 `sync_ingested` 宣告會維持不變：今日執行的修復並不能證明舊版接收端在最初傳遞時即已提交資料。

在來源端，證明必須與仍保留著的不可變負載及世代相符。其日誌記錄、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在同一筆 SQLite WAL/FULL 交易中提交。確認作業會在讀取來源快照之前先保留 SQLite 寫入權，因此並行的即時擷取寫入不會使延遲的讀取升級為寫入（read-to-write upgrade）作業失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會讓同一個項目被重複計數或還原兩次。發生失敗後請使用相同的游標重試即可，無須重設佇列或還原資料庫。其他資料類別、已清除的負載、已拒收的項目、衝突的內容以及不同世代的資料，均無法透過此指標復原路徑獲得認證。

此選用的日誌具備專屬且附帶校驗碼（checksum）的 `sync_reconciliation_migrations` 遷移歷史記錄，透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器（migration runner）。它會新增兩張資料表，並維持核心登錄檔不變。使用相同程式碼建置並經審查的 worker，可在無須變更應用程式擁有權或服務單元（service unit）的情況下，與執行中的守護程式並行對舊節點進行對帳。請釘選並驗證該 worker、使用節點既有的原生相依套件，並先以較舊的執行時期測試重新開啟其資料庫。一般 CLI 會使用 RPC，絕不會隱式安裝 worker。

還原作業會遵循 `monitoring.metrics.historyMaxAge` 設定；在保留清理後已遺失的先前已提交資料，不會被系統靜默復活。證明僅記錄過去曾經發生過的提交，並不代表無限期的負載保留或複本／備份的可用性。證明紀錄日誌會獨立於圖表與佇列保留機制之外，僅保留雜湊與識別身分，而不儲存完整負載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，可能停留在先前的界線上；唯有當所有缺口均已結清且無已知遺失時，邊界才會跨越該不確定區段向前推進。CLI 與 Console 會將已驗證／已還原計數與未解決的歷史區分開來；無法讀取的證明紀錄日誌則會持續作為明確的診斷錯誤呈現。

### 傳遞收據之前的歷史紀錄 {#history-before-delivery-receipts}

在 `firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 指令會刻意停留在已追蹤邊界內。獨立的保留歷史紀錄稽核可以在不重寫原始聲明或將該邊界往回移動的情況下，確認目前存在的資料。

還原舊版歷史紀錄時請依下列順序進行：

1. 在佇列保留機制移除更多證據前，先在原始節點上保存一致的 SQLite 快照。盤點較舊的快照與 PostgreSQL 備份；排除驗證資料庫與合成的煙霧測試（smoke-test）紀錄。
2. 依據完整內容驗證重疊的來源識別。依原始緩衝區序號或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊、確切時間邊界、列數以及任何遺漏的序號範圍。
3. 針對目的地檢查有限頁面。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測計（gauge）並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非其傳輸的微秒序列：請以保留的精確度進行比較，包含所有結構化欄位與相同紀錄的數量。
4. 僅還原遺漏且符合資格的紀錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料（payload）、頁面證明與進度計數器會搭配持久性 PostgreSQL 設定一同提交。請在經過審查的維護工作執行緒中明確設定已驗證傳輸、原生執行時期與記憶體/頁面預算。背景服務（daemon）絕不會隱含安裝或執行這類工作。
5. 還原完成後再次執行唯讀內容比較。保留快照與稽核報告，包含任何未解決的範圍或精確度限制。

原始檔案可提供資料庫快照中缺少的額外事件。請在其主機上保留原始檔案，包含使用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記與明確事件識別的紀錄。在插入前請同時檢查完整的結構化內容，以及現有事件的時間與訊息：中繼資料不符屬於明確的未解決案例，而非允許新增重複項或覆寫舊列。請將無日期的文字行與不完整的多行紀錄繼續歸檔保留；實體行數並不等於遺失的事件數量。

時間/訊息衝突只能透過額外的識別證據來解決。例如，兩筆相鄰的生命週期紀錄可能在同一毫秒指定了不同的 `workerId` 值。在將其視為兩個事件之前，請比較原始文字行、其雜湊值以及所有已儲存的欄位。單憑不同的中繼資料值，無法判定該事件是遺漏的事件，還是同一個事件經過了轉換。

將經過審查的還原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：`sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已驗證的來源，且其已知正數缺口數量等於新來源的預期數量。原始資訊清單與頁面證明保持不變。未知數量、已變更的指紋、相互競爭的還原作業與已過期的紀錄皆無法關閉缺口。只有包含每一筆預期資料列與正確雜湊鏈的最終交易，才會公開獨立的還原證明。這些屬於經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的頁面雜湊與提交結果。它們獨立且具檢查碼的遷移歷史紀錄使用 Omnitron/Titan/Kysera 執行器。頁面會形成一條雜湊鏈，其最終摘要與總列數必須符合來源資訊清單。遺失的回應可重播相同頁面；已變更的資料、斷裂的鏈結或衝突的識別會使交易失敗。部分匯入會明確維持在部分狀態。正常的擷取作業、即時量測計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據前歷史紀錄 · 涵蓋範圍與缺口（History before receipts · coverage and gaps）**。兩者皆讀取相同的 `history` DTO：來源時間邊界、已檢查/預期列數、現有/已還原計數、驗證時間、保留的時間戳記精確度與明確缺口。已還原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立的來源 ID；未解決的缺口則會保持可見。已驗證的來源範圍無法證明更早之前的歷史紀錄。未知數量的遺漏列數仍維持未知；空的佇列無法將其變為零。

修復期間請遵守設定的保留原則。指標還原會拒絕超出其歷史視窗的資料點。超出所選日誌視窗的遺漏日誌會計為 `expiredRows` 並保留在已保存的來源封存檔中；它們不會僅為了再次被修剪而被重新插入。提交證明描述的是特定時間點的稽核，而非對每筆承載資料的永久保留。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份副本。

### 可重現的原生節點套件包 {#reproducible-native-node-bundles}

在執行中版本的旁邊準備原生背景服務更新。包含 `package-lock.json` 的套件包會使用 `npm ci --omit=dev` 進行安裝；在發佈候選目錄前，安裝程式會拒絕任何對該鎖定檔案的變更。沒有鎖定檔案的較舊套件包會保留其安裝路徑，但其遞移相依套件版本並未凍結。在準備可重複執行的機群部署時，請納入並驗證鎖定檔案。

安裝與啟用是分開的。安裝會驗證封存檔雜湊、安裝到全新的同層目錄、執行其 CLI，並記錄產生的相依樹。重複使用該版本時會驗證其完整的安裝收據，而不會就地修復正在執行的發行版本。原生相依套件必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 凍結執行時期並非 Linux 套件包。

若背景服務仍擁有應用程式程序，則完整節點更新需要受控重新啟動。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則、目前框架版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆的框架繫結契約。維護前請先在隔離副本上驗證候選繫結以及先前繫結的復原。復原期間請保留應用程式發行版本、憑證與資料；切勿將舊的複寫資料庫還原並覆蓋備份後所收集的項目。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、服務中的 Node 執行檔、預載參數、工作目錄與私有環境，讀取先前線上應用程式位於磁碟上的啟動宣告。若讀取失敗，系統會在停止任何程序或重新繫結相依套件之前拒絕轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或還原收據中。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態契約的涵蓋。讀取作業的總期限為兩分鐘。這會針對目前的應用程式繫結驗證載入器；但不能取代在隔離副本上測試候選繫結。

讀取宣告並不會匯入每一個工作執行緒模組。在切換隔離或釘選的應用程式執行時期之前，請驗證其完整的實體 npm 相依圖表，以及套件雜湊與原生附加元件。宣告為 `process`、`buffer` 或 `events` 的相依套件屬於 npm 套件，即使 Node 具有同名的內建模組；以內建模組替代的資訊清單或許能通過雜湊檢查，但在諸如 `process/` 的匯入上仍會失敗。請將每次註冊的驗證器與相依套件快照連同其成品一併保存，並在停止應用程式前拒絕不完整的快照。

一次只更新一個節點。在移至下一個節點之前，請先驗證先前每個執行中應用程式的健康狀態、RPC 驗證與複寫進度。僅有執行中的背景服務不足以滿足此檢查。[後端交接工作流程](./backend-handoff.md) 僅在另外準備好常駐擁有者轉換後才可使用；一般的套件包升級不會靜默變更程序擁有權或系統帳戶。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

主節點與工作節點可獨立升級。新版主節點會附加帶有 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略此額外欄位。新版節點仍會接受舊版確認回應，並將其記錄為未驗證。僅推送至自訂接收端的工作節點必須先支援已驗證拉取，才能升級其控制器。在推進部署之前，請先確認已取得最新的網狀網路狀態與新的收據。

在 SQLite 遷移期間，現有的待處理 ID 會保持不變。新附加的項目在傳輸上會使用持久的隨機緩衝區紀元與序號。因此，新的本機資料庫不會在主節點帳本中與先前資料庫的 ID 發生衝突。來自另一個紀元的收據會被拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整個狀態一併還原，並與主節點協調重播。切勿手動複製資料表或重設序號。

SQLite 證據使用公開的 Omnitron 遷移執行器，並由 Titan 與 Kysera 提供支援。結構描述變更與遷移歷史紀錄會一同提交。此遷移屬於附加式遷移，沒有破壞性的自動復原機制。較舊的主節點可以確認新的節點批次，但其收據仍會維持未驗證狀態。當節點開始發出帶有紀元限定的 ID 後，降級其二進位檔需要明確的相容性計畫：較舊的產生器會退回使用數字 ID，且可能以不同的帳本金鑰重新傳送待處理項目。後端相容性檢查涵蓋主節點與本機節點的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄紀錄。去重複帳本具有保留視窗；它並非無限制的精確一次封存庫。

## 遞送 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在現行服務持續運作的情況下，接收經過資格驗證的 operator 與主機計畫。請將遞送與啟用視為各自獨立的核准程序。請使用管理員帳號，並為每台主機保留原始的收件匣 ID、資訊清單摘要與審查記錄。

| 階段 | 指令 | 應保留的佐證資料 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理註冊資訊。此指令會直接讀取控制器紀錄，而不會聯繫該節點。 |
| 准入接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查紀錄與獨立的資格驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選接收端的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回一組摘要。`install` 與 `inspect` 都需要該摘要以及原始資訊清單。安裝作業不會變更執行時期的選取狀態。 |
| 匯入 operator 或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次遞送各自對應一組獨立的本機收件匣與資訊清單。 |
| 遞送輸入內容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留來自 `review` 的接收端摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件匣、其資訊清單、接收端審查紀錄與原生選取修訂版本。核准前請確認傳回的堆疊、應用程式及容器數量。 |

以上皆為指令名稱。請使用固定版本 CLI 的 `--help` 查詢所需的輸入參數。
只有轉換流程中的 `apply` 才能請求執行已審查的切換作業。`apply` 與 `recover`
除了需在 `--recipient-review` 中提供接收端摘要外，也必須在 `--review` 中提供原始準備階段的摘要。

**若遺失回應**，請保留同一個收件匣。對於接收端安裝作業，請使用
`receiver inspect`。對於被動遞送，請比對 `delivery inbox-status`
與 `delivery inspect`。對於轉換作業，請先檢查原始執行個體與
operator 的回條，再考慮進行復原。重複送出另一項 apply 請求
可能會中斷正在進行中的切換作業。

### 由主機接手的階段 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前
檢查已註冊的端點、帳號與實體執行個體。
`omnitron service system-transition` 會監管經過審查的 systemd 配對
轉換作業。主機端協調機制可檢查遭到中斷的操作。
外部替換後的前向開機需要另一組獨立的 `review-forward`
摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的
隱藏背景工作程式，請勿手動呼叫它。

有關資格驗證輸入、准入條件與復原程序，請參閱 [0.4.43 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)。

## 多區域架構模式 {#multi-region-patterns}

請為每個獨立區域使用各自獨立的叢集 ID 與授權資料庫。單一跨區域控制平面
要求所有參與者在租約預算時間內都能連上同一個可寫入的主節點。
獨立管理的節點可在不加入叢集的情況下，使用機群清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

發生網路分區的控制器在續約失敗或本機期限屆滿時，便會失去可用的授權資格。
無法讀取授權主節點的工作節點會拒絕新的停止操作。可讀取的待命節點無法授權停止操作。
資料庫復原完成後，請將還原的租約歷史紀錄與接收端已接受的紀元進行比對。
若出現較舊的紀元，或在相同紀元中出現衝突的實體化版本，則必須進行協調。
在重試部分完成的操作之前，請保留現有的應用程式擁有者並檢查節點回條。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的主導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 排空節點 | 先執行 `omnitron --json`，再呼叫 `OmnitronFleet.drainNode`（尚無 CLI 捷徑指令） |
| 個別節點連線檢查 | `omnitron node check <id>` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀態 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將先前觀測到的主節點視為後續操作效果的授權依據。** 請務必在資料庫交易或遠端接收端驗證當前的紀元。
- **在同一個協調命名空間中為控制器使用各自獨立的資料庫。** 所有競爭者都必須使用同一個可寫入的授權資料庫，且該資料庫在復原時必須能保留紀元。
- **將舊版對等節點投票機制與 PostgreSQL 租約混用。** 在准許執行協調工作前，請先透過經過審查的計畫轉換所有已啟用的參與者。
- **刪除已過期的租約資料列。** 這會重設隔離紀元；請在不刪除歷史紀錄的情況下釋放擁有權。
- **未設定上限的連線池或鎖定等待時間。** 請設定有限的連線池取得期限；租約操作本身已限制 SQL 陳述式與鎖定等待的上限。
- **將 `OmnitronSync` 當作低延遲 RPC 使用。** 它是採用標稱 15 秒主節點拉取週期的批次複寫機制。若需要即時跨守護程序協調，請改用直接連向相關服務的 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並預期變更會向上傳播。** 從屬節點位於主節點設定的下游，任何本機編輯都會在下次同步時遭到覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集子系統在整體架構中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守護程序](./daemon.md#daemon-configuration) — 叢集設定欄位
