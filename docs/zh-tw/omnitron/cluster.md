---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron — 領導者選舉、狀態複寫、機群作業。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# 叢集 + 機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領導者選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點維運人員可以略過——若未設定 `cluster.enabled: true` 或未註冊機群節點，這些功能皆不會啟用。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 進行驗證。

如需關於擁有者（owner）、guardian、節點拓撲與 Console 術語的視覺化介紹，請先參閱[架構指南](./architecture.md)。

## 兩個角色，兩個層級 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集（Cluster） | 少數常駐程式之間的主／從（Leader / Follower）關係 | `OmnitronCluster` |
| 機群（Fleet） | 節點清冊、跨節點機群作業 | `OmnitronFleet`、`OmnitronNodes` |
| 狀態同步（State sync） | 常駐程式對常駐程式的批次複寫 | `OmnitronSync` |

處於 `role: master` 的常駐程式即為控制平面。處於 `role: slave` 的常駐程式會獨立自主運作，並透過 `OmnitronSync` 將狀態同步回 master。選用的叢集協調機制會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式擁有權。

## 何時選用哪種模式 {#when-to-use-what}

| 部署架構 | 使用機制 |
| ----- | --- |
| 單機部署，無需高可用性（HA） | 皆不使用 — 預設為 `role: master`，無叢集 |
| 多台主機，無領導者概念（每個常駐程式皆獨立運作） | 機群（Fleet）— 註冊節點並跨節點查詢 |
| 多個控制器需要共享的權威觀察機制 | 選用的 PostgreSQL 租約協調；外部效應仍需接收端隔離（recipient fencing） |
| 多區域部署，由自主運作的邊緣節點同步至中央 master | 機群 + 主從（master-slave）角色模式（無需叢集） |

## 以 PostgreSQL 為權威的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 資料表中的每一列會記錄控制器身分、每個程序生命週期對應的全新執行個體代號（incarnation）、耐久的十進位紀元（epoch），以及由 PostgreSQL 量測的到期時間。遷移指令碼 `016_cluster_lease` 會透過 Omnitron 的遷移外觀（migration facade）建立此資料表。該提供者不會在啟動時自行建立資料表。

這取代了先前的對等節點選舉實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告成為領導者、變更任期（term）或抑制選舉。其餘所有叢集 RPC 方法皆需要經過驗證的授權。

租約取得與續約會同步提交。競爭者透過同一個資料庫資料列進行序列化；釋放租約時會保留紀元而非刪除它。新的擁有者會收到更高的紀元。已過期的授權無法續約，且舊擁有者無法釋放其繼任者的租約。十進位字串可保留超出 JavaScript 安全整數範圍的紀元數值。

PostgreSQL 提供[衝突感知插入（conflict-aware insertion）](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定（row locking）](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用同一個可寫入的資料庫。其復原／容錯移轉原則必須保留已提交的紀元。這是以資料庫為後盾的協調機制，而非獨立的 Raft 仲裁（quorum）或已複寫的 Omnitron 命令日誌。

### 權限與效應隔離 {#authority-and-effect-fencing}

工作節點（worker）只有在驗證控制器的 Ed25519 簽章並讀取可寫入的 PostgreSQL 主資料庫上的目前租約後，才會核准託管堆疊（managed stack）停止作業。已簽署的計畫會綁定所納管的叢集與節點、來源專案與堆疊、擁有者修訂版、應用程式世代（generation）、不可變的容器 ID 與到期時間。工作節點會在其耐久狀態中記住已接受的最高紀元，並在應用程式關閉、基礎設施除役與容器移除之間再次檢查權限。遺失租約可能會導致部分停止狀態。繼續前請先檢查每個節點的結果，並從目前的領導者取得新的計畫。在移轉前已核准的工作可以繼續完成；無法連線的節點則會維持未確認狀態。

對於位於同一個 PostgreSQL 交易內的效應，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原程序會將上次節點停止狀態、應用程式世代、保留的版本、啟動組態與配置（placement）綁定至一項新的已簽署作業。每個節點會在開啟其擁有者（owner）之前以及分派每次啟動之前檢查即時租約。已核准的啟動作業可在領導權移轉期間完成，後續的啟動則需要具備目前的授權。復原計畫擁有五分鐘的核准時間窗。新的部署與基礎設施佈建需要個別的接收端轉接器（recipient adapter）。請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外還需要由資料服務強制執行的隔離機制（fence）。請參閱[交付閘門](./release-readiness.md)。

控制器會在發出資料庫請求**之前**就先界定本地新鮮度（freshness）的邊界，使用單調時間（monotonic time）以及用於防範主機休眠的掛鐘（wall-clock）到期防護機制（並在延長租約前檢查 `NodeLease.authorizeRenewal`）。延遲的回覆無法開啟一個新的完整生命週期。資料庫故障、續約遺失或確認逾時都會使控制器降級為跟隨者（follower）。在關機或維運人員要求卸任（step-down）之後，待處理的請求無法使其恢復為領導者。

### 納管控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移 `016_cluster_lease` 套用至共用的權威資料庫。在常駐程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。賦予控制器對 `titan_database_leases` 的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線需要設定 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。所有參與者請使用相同的叢集 ID，並為每個安裝執行個體指定唯一且穩定的接收端 ID。請在其堆疊拓撲中釘選（pin）每個目標對應的 `nodeId`。節點的位址可以獨立於接受配置的身分識別之外進行變更。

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

這兩個計時欄位皆為選填。每次租約必須涵蓋至少三個心跳（heartbeat）間隔。控制器亦需要一個本地機群身分以進行選舉。工作節點的耐久納管（durable enrollment）機制會在重新啟動時拒絕遺漏組態或身分不符的情況。一般的單控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 作用 |
| --- | --- | --- |
| `getClusterState()` | viewer / operator / admin 或控制平面服務 | 協調機制、授權原因、紀元、觀察到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 在本地降級、釋放此紀元，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer / operator / admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態會包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化腳本中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已納管的工作節點以及獨立常駐程式。工作節點會回報其納管身分。沒有診斷服務的舊版對等節點會回傳未知的參與狀態與非零的 CLI 結束狀態碼。復原預檢（preflight）會分開檢查程序擁有者的功能權限與保留的證據。
`term` 為十進位紀元字串，若尚未觀察到任何權威則為 `null`。已過期的觀察結果不會包含 `leaderId`。先前的 `votedFor` 欄位已遭移除。CLI 所回報的授權狀態與原因與回傳給 Console 節點診斷畫面的內容相同。

若無法確認租約釋放成功，卸任（step-down）會回報失敗；本地控制器會維持降級狀態，而資料庫租約則會正常到期。它絕對不會宣稱已由另一個控制器接手。程序關機時也會在釋放權限前，先使待處理的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在更換後端之前，請先準備好累加式的結構描述（schema）擴充並保留經過驗證的回滾成品（rollback artifact）。現有的主／從（master/slave）程序無需啟用叢集協調功能。請勿在已啟用的控制平面中混用舊版對等節點選舉控制器與租約控制器：在引入新的協調模式之前，請先在所有參與者上停用舊版選舉。單靠這項變更既不會轉移執行中的工作負載，也不會證明有狀態容錯移轉的安全性。

## 組態同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，常駐程式會建立一個組態雜湊追蹤器（configuration hash tracker）。該追蹤器提供比對與同步輔助函式。控制器之間生態系統檔案（ecosystem files）的自動分發並未整合至常駐程式啟動流程中。請在每個控制器上獨立佈建經過審查的宣告檔案。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

此機制不同於叢集。機群（fleet）是任意一組已註冊的節點；它們不需要進行領導者選舉。

| 方法 | 權限 | 作用 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級／降級節點角色 |
| `drainNode({nodeId})` | operator | 設定端點配置暫停（`{ success, drainRevision }`）；執行中的程序會保持運作 |
| `resumeNode({nodeId, drainRevision})` | operator | 當節點心跳新鮮（`<= 30s`）且 `drainRevision` 相符時，清除配置暫停 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除離線節點上的配置暫停並將其標記為離線 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` 亦會在線上／離線數量之外回報 `drainingNodes`。排空（draining）會在該確切端點（`host` 不區分大小寫 + `port`）上施加核准暫停，使新的配置跳過該節點，同時執行中的工作負載會保持上線，直到明確遷移或停止為止。

### 機群存活性 {#fleet-liveness}

master 排程器會依照設定的健康檢查間隔更新其自身的已註冊資料列。遠端健康狀態與連線能力來自對已註冊節點的檢查，以及經過驗證的網格（mesh）觀察結果。呼叫端無法僅透過提供節點 ID 來更新任意節點的存活性。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`（預設為 `90_000 ms`）所驅動。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存的是即時登錄檔；`OmnitronNodes` 則保存**已註冊清冊**（已宣告的節點、SSH 憑證、健康記錄）。兩者有所重疊，但服務於不同目的。

主要方法分類：

- **清冊（Inventory）**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力（Connectivity）**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史記錄（History）**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態（Check config）**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。
- **Linux 部署與納管（admin）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、預覽、轉換與使用者配對操作（共計 56 個公開方法）。

### 運行時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分桶（bucketed）的歷史健康資料。Web 應用程式會使用此資料來繪製綠／黃／紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區段 5 分鐘） |

每個區段會以 `0.0–1.0` 的百分比回報 ping／omnitron 的運行時間。（常駐程式的健康監控工作程序會保留較長的資料保存視窗 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — 但這些參數控制的是檢查資料的儲存方式，而非此方法的預設時間視窗切分。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從複寫機制。從屬節點會在本機收集指標、日誌、追蹤與告警事件。主控節點每 15 秒會透過已驗證的 Netron 連線拉取批次資料、進行擷取寫入，然後確認已接受、重複或明確捨棄的 ID。失敗的項目則維持待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬節點端：無須等待定期同步，直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 以原子方式釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 測得的佇列位元組數／存留時間、持久回執歷史、連續進度與已記錄的遺失 |

若要處理保留的歷史資料，請透過[控制器協調](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅供機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[告警傳遞演練](./observability.md#alert-drill)的工作程序端功能。

### 連線憑證 {#connection-credentials}

針對已註冊的節點，控制器一律會開啟通往背景服務的 Xec SSH 通道，且僅向數值型 loopback 監聽器出示其 bearer token。單純可連線的公開 TCP 連接埠僅允許執行存活探測。內建的網狀網路撥號器會為每個節點鑄造有效期限五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron 對等端上續期該憑證，同時合併併發呼叫與心跳讀取。SSH 通道與執行中的操作都會維持運作。節點會在每次叫用時獨立檢查已簽章的身分及其有效期限。

憑證續期有十秒的期限。若續期失敗，會阻止分派等待中的操作並改以新憑證重新連線；不會重播應用程式的變更操作。遭拒的簽章會清除快取的節點簽章密鑰，而傳輸逾時則不會判定密鑰錯誤。網狀網路狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不包含憑證內容本身。CLI 與 Console 皆會區分已過期的身分與正常的已驗證連線。

導入逐次呼叫 token 到期機制時，請先更新主控節點再更新節點：較舊的主控節點無法為已核准的對等端續期身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可續期的憑證在到期後需要重新建立連線。純未驗證連線可探測存活性，但無法進行複寫。

網狀網路驗證要求遠端背景服務確認具有有限效期的 `service_role` 主體。Ping 可證明可達性。讀取用於核准的版本號、輪詢 outbox 以及發出指令，全部都需要已驗證的對等端。若多個已註冊的節點 ID 指向同一個背景服務位址，則在註冊狀態明確之前，該位址將無法進行控制。

堆疊部署會使用與網狀網路相同的已註冊背景服務主機、連接埠與選用節點 ID。登錄檔或信任存放區失敗會在 SSH 分派前中止部署。

進行 SSH 引導設定時，請先將觀察到的主機指紋與獨立信任的複本比對，再行核准。自動化作業會使用針對確切主機、SSH 連接埠與使用者的已註冊釘選。若無釘選，Xec 會要求控制器帳戶的 `known_hosts` 中已有相符項目。新機器必須經過明確的信任決定，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步組態 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

專為**最終一致性**複寫而設計：
- 從屬節點會將已啟用的資料類別緩衝於啟用 `synchronous=FULL` 的本機 SQLite WAL 中。所設定的位元組預算可能會逐出最舊的未傳遞項目；這些遺失會被記錄下來。
- 主控節點的拉取會在重新建立已驗證連線後恢復；失敗的項目會繼續保留在緩衝區中。
- 連線重試採用指數退避；應用程式行程則獨立持續運作。
- 具冪等性的批次——可安全重試。
- 衝突解決：組態以主控節點的時間戳記為準；從屬節點資料則為僅附加。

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

若主控節點離線，從屬節點的應用程式仍會獨立持續運作。複寫會依據所設定的緩衝區預算上限保留資料。當主控節點恢復上線時，待處理資料會在後續的掃描週期中排空；狀態資訊也會保留任何遺失的證據。

### 分別判讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資料會透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點使用相同的判讀邏輯：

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

已連線的 RPC 通道僅能證明可達性，而非複寫正常。主控節點在回報進度前，必須先取得新鮮的狀態。空佇列代表已排空；近期有確認回執且佇列存留時間短代表跟上進度。存留時間較長的待處理資料代表正在追趕進度，而近期沒有確認回執的佇列則代表落後。持續時間是在來源節點上測量的，因此主機時鐘偏差不會憑空製造延遲。

新節點會回報精確的 UTF-8 酬載位元組數。`bufferSize` 涵蓋待處理酬載；`retainedBufferSize` 亦包含等待保留清理的已釋放項目。兩者皆非 SQLite、其索引或 WAL 的檔案系統大小。由交易觸發器維護的單例加上索引搜尋，可在每次輪詢時無須掃描整個佇列即提供狀態。舊版結構描述則使用實測備援方案。

選用的 `evidence` 物件可在背景服務更換與一般保留清理後繼續留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史的範圍；不對更早的資料推斷任何保證 |
| `producedThrough` | 此緩衝區中產生的最高本機序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含捨棄或逐出項目 |
| `committedThrough` | 從 `firstTrackedId` 起的連續持久酬載回執；遇到待處理、未驗證或遺失項目時即停止 |
| `committedRows` | 由初始資料庫提交或後續繫結酬載之協調所確認的項目數 |
| `discardedRows` | 在記錄拒絕原因後釋放的永久遭拒項目數 |
| `unverifiedRows` | 缺乏持久酬載證明的已釋放項目數 |
| `evictedRows` | 因本機緩衝區上限而移除的未傳遞項目數 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

當 `unverifiedRows` 計數為零時，代表涵蓋此已記錄世代自 `firstTrackedId` 起的範圍。較舊的緩衝資料列可能具有 `syncOutcome = NULL`，因為其接收器早於回執記帳機制。該值缺漏既不證明已持久化，也不證明已遺失；它們位於此協調邊界之外，不會被靜默認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個受追蹤項目之前的邊界表示尚未證明任何連續回執。計數器適用於指定的追蹤世代。即使佇列變空，遺失紀錄仍會保持可見；重新啟動或保留清理作業不得抹除它們。

主控節點會在寫入資料的同一個交易中持久化每筆回執的結果。遺失的回覆與重複的批次皆會保留該結果：先前已捨棄的項目永遠不會變成已提交的重複項。若記錄捨棄失敗，來源端會將該項目維持在待處理狀態。自遷移 `015_persistent_metrics` 起，指標會在同一個交易中透過 Titan 的 PostgreSQL 配接器寫入。因此，成功的回執可同時證明酬載與其帳本項目皆已提交。原始量測時間戳記與已驗證的來源節點皆會保留。

在已更新的從屬節點背景服務上，Titan 的 SQLite 配接器會在單一交易中寫入圖表歷史與複寫 outbox。Outbox 寫入失敗會將兩者一併回滾；以相同樣本 ID 重試時不會排入重複項目。這取代了可能會跳過延遲樣本的輪詢浮水印機制。圖表保留清理永遠不會移除尚未傳遞的 outbox 項目。

歷史性的 `unverifiedRows` 不會因升級而自動獲得提升。較舊的記憶體內目的地可能已接收數值，但未將其原始樣本持久化。較舊的節點可立即接收新的持久回執，但仍需更新其自身的後端，才能獲得原子性的本機 outbox。緩衝區上限與已知遺失計數器仍會繼續適用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 協調歷史指標回執 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 檢查已保留且已釋放的指標項目。若欲修復已識別出的歷史資料，請加上 `--restore`。分頁受項目數與位元組數限制、固定來源世代／邊界，並傳回鍵集游標。一般收集與複寫作業會獨立持續進行。

唯有當指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，樣本才算匹配。經過重新取樣的圖表並非精確的來源樣本。以不同內容重複使用同一身分會導致交易失敗。遺失的歷史資料會使用與一般擷取相同的穩定樣本身分及 Titan PostgreSQL 配接器進行還原。還原舊資料點不會取代最新的 gauge 數值。

主控節點的 `sync_reconciliations` 紀錄會寫入新的 `present` 或 `restored` 證明、酬載雜湊值、樣本身分、來源世代、原始帳本結果、回執 ID 與驗證時間。已還原的樣本、證明與摘要計數器會一併提交。原始的 `sync_ingested` 宣告會保留：今日的修復作業並不證明舊版接收器在原始傳遞當下曾提交資料。

在來源端，證明必須與仍保留中的不可變酬載及世代相符。其紀錄、`unverifiedRows` 的遞減與 `committedRows` 的遞增會在單一 SQLite WAL/FULL 交易中提交。確認動作會在讀取來源快照前先保留 SQLite 寫入器，因此併發的即時擷取不會使延遲的讀轉寫升級失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會重複計算或重複還原項目。失敗後可使用相同的游標重試；無須重設佇列或還原資料庫。其他類別、已修剪的酬載、遭拒項目、衝突內容以及不同世代皆無法透過此指標復原路徑獲得認證。

此選用紀錄擁有其自身具總和檢查碼的 `sync_reconciliation_migrations` 歷史紀錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩個資料表，且不更動核心登錄檔。使用相同程式碼建置且經審查的工作程序，可在不變更應用程式擁有權或服務單元的情況下，與執行中的背景服務並行協調較舊的節點。請先釘選並驗證該工作程序、使用節點現有的原生相依套件，並先測試以較舊的執行時期重新開啟其資料庫。一般 CLI 使用 RPC，絕不會隱含安裝工作程序。

還原會遵守 `monitoring.metrics.historyMaxAge`；在保留期限過後已消失的已提交資料不會被靜默復活。證明記錄的是過去曾提交的事實，而非無限期的酬載保留或複本／備份可用性。證明紀錄會獨立於圖表與佇列保留之外留存雜湊值與身分，但不含完整酬載。只要仍有任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，並可能停留在先前的邊界。唯有當所有缺口皆已結案且不再存在已知遺失時，它才會推進超越該不確定區間。CLI 與 Console 會區分已驗證／已還原計數與未解決的歷史資料；無法讀取的證明紀錄仍會作為明確的診斷錯誤回報。

### 傳遞收據前的歷史記錄 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 命令會刻意停留在已追蹤邊界之內。另行的保留歷史稽核可以確立目前存在哪些資料，而不會重寫原始宣告或將該邊界向後移動。

復原舊有歷史記錄時，請依下列順序進行：

1. 在佇列保留機制移除更多證據前，於來源節點上保存一致的 SQLite 快照。清點較舊的快照與 PostgreSQL 備份；排除驗證資料庫與合成的冒煙測試記錄。
2. 依據完整內容驗證重疊的來源身分。依原始緩衝區序列或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊值、確切時間範圍、資料列數以及任何遺漏的序列範圍。
3. 對照目的地檢查有界分頁。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測計並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非其傳輸的微秒序列：請以保留的精度進行比對，包含所有結構化欄位與相等記錄的數量。
4. 僅還原遺漏且符合資格的記錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、分頁證明與進度計數器會搭配持久性 PostgreSQL 設定一同提交。請在經過審查的維護工作程序中明確保留經過驗證的傳輸、原生執行時期與記憶體／分頁預算。背景服務（daemon）絕不會隱含安裝或執行這類工作程序。
5. 復原後重複進行唯讀內容比對。保存快照與稽核報告，包含任何尚未解決的範圍或精度限制。

原始檔案可提供資料庫快照中欠缺的額外事件。請將原始檔案保留在其主機上，包含作用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記與明確事件身分的記錄。在插入之前，請同時檢查完整結構化內容與現有事件的時間及訊息：中繼資料不符屬於明確的未解決案例，而非允許新增重複項或覆寫舊資料列。請將無日期的文字行與不完整的多行記錄封存保留；實體行數並不等於遺失事件的數量。

時間／訊息衝突只能透過額外的身分證據來解決。例如，兩筆相鄰的生命週期記錄可能在同一毫秒內指定不同的 `workerId` 值。在將其視為兩個事件之前，請先比對原始文字行、其雜湊值與所有儲存的欄位。單憑不同的中繼資料值，並不足以判定該事件是遺失還是同一事件經過轉換。

將經過審查的復原記錄為包含 `resolvesGap` 的新 `HistoryManifest`：`sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已驗證的來源，且已知的正數缺口數量須等於新來源的預期數量。原始資訊清單與分頁證明維持不變。未知數量、已變更的指紋、相互競爭的復原操作與已過期的記錄皆無法關閉缺口。唯有包含所有預期資料列與正確雜湊鏈的最終交易，才會公開獨立的復原證明。這些皆屬於經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的分頁雜湊值與提交結果。它們獨立且附帶總和檢查碼的遷移歷史使用 Omnitron/Titan/Kysera 執行器。分頁會構成一條雜湊鏈，其最終摘要與總資料列數必須符合來源資訊清單。遺失的回應可以重播同一分頁；變更的資料、中斷的雜湊鏈或衝突的身分都會使交易失敗。部分匯入會明確維持部分狀態。正常的資料擷取、即時量測計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據前的歷史記錄 · 涵蓋範圍與缺口**。兩者皆讀取相同的 `history` DTO：來源時間範圍、已檢查／預期資料列數、現有／已還原數量、驗證時間、保留的時間戳記精度以及明確缺口。已復原的缺口會在 `resolved` 下方顯示其說明、驗證時間與獨立來源 ID；尚未解決的缺口則維持可見。已驗證的來源範圍並不證明更早期的歷史記錄。未知數量的遺漏資料列仍會維持未知；空佇列無法將其轉為零。

修復期間請遵循已設定的保留原則。指標復原會拒絕超出其歷史保留期限的資料點。超出選定日誌保留期限的遺漏日誌會計入 `expiredRows` 並保留在已保存的來源封存中；系統不會為了再次修剪而重新插入這些日誌。提交證明描述的是特定時間點的稽核結果，而非永久保留每一筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份複本。

### 可重現的原生節點套件包 {#reproducible-native-node-bundles}

請在執行中版本旁準備原生背景服務更新。包含 `package-lock.json` 的套件包會使用 `npm ci --omit=dev` 安裝；在發布候選目錄之前，安裝程式會拒絕任何對該鎖定檔案的變更。不含鎖定檔案的較舊套件包會保留其安裝路徑，但其間接相依套件版本並未凍結。在準備可重複執行的機群部署時，請務必包含並驗證鎖定檔案。

安裝與啟用是分開的步驟。安裝會驗證封存檔雜湊值、安裝至全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時，會驗證其完整的安裝收據。它不會就地修復正在執行的發行版本。原生相依套件必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 的凍結執行時期並不是 Linux 套件包。

仍擁有應用程式處理程序的背景服務，在進行完整節點更新時需要受控重新啟動。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則、目前框架版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆的框架繫結契約。在維護前，請於隔離複本上驗證候選繫結以及先前繫結的還原流程。復原（rollback）期間請保留應用程式發行版本、認證與資料；切勿將舊的複寫資料庫還原並覆蓋備份之後收集的項目。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、服務中的 Node 可執行檔、預先載入引數、工作目錄與私有環境，讀取先前線上應用程式的磁碟啟動宣告。若讀取失敗，系統會在停止任何處理程序或重新繫結相依套件之前拒絕該次轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或復原收據。相同的啟動路徑只會檢查一次、離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康契約涵蓋。該讀取作業有兩分鐘的總時限。這會針對目前的應用程式繫結驗證載入器，但不能取代在隔離複本上測試候選繫結的作業。

讀取宣告並不會匯入每一個工作程序模組。在切換隔離或釘選的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊值與原生附加元件。宣告為 `process`、`buffer` 或 `events` 的相依套件屬於 npm 套件，即使 Node 具有同名的內建模組亦然；以內建模組替代的資訊清單或許能通過雜湊檢查，但在匯入諸如 `process/` 時將會失敗。請將每個註冊項目的驗證器與相依性快照連同其產物一併保留，並在停止應用程式之前拒絕不完整的快照。

每次僅更新一個節點。在繼續下一個節點之前，請先驗證先前執行中的每個應用程式的健康狀態、RPC 驗證與複寫進度。僅有背景服務正在執行並不足以滿足此檢查。[後端交接工作流程](./backend-handoff.md) 僅在另行準備好常駐擁有者轉換後才會可用；一般的套件包升級不會無聲地變更處理程序擁有權或系統帳戶。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

請獨立升級主節點與一般節點。新版主節點會附加包含 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略此額外欄位。新版節點仍會接受舊版確認訊息，並將其記錄為未驗證。僅將資料推送至自訂接收器的工作程序，在升級其控制器之前必須支援經過驗證的拉取。在推進部署之前，請檢查最新的網格狀態與新收據。

在 SQLite 遷移期間，現有的待處理 ID 會維持不變。新附加的項目在網路傳輸上會使用持久的隨機緩衝區紀元與序列。因此，新的本機資料庫不會與主節點帳本中先前資料庫的 ID 發生衝突。來自其他紀元的收據將被拒絕。還原資料庫快照並不等同於建立新的資料庫：請將其整體狀態一併還原，並與主節點協調重播。切勿手動複製資料表或重設序列。

SQLite 證據使用以 Titan 與 Kysera 為後盾的公開 Omnitron 遷移執行器。結構描述變更與遷移歷史會一同提交。此遷移屬於累加式變更，且沒有破壞性的自動復原。較舊的主節點可以確認新版節點批次，但其收據仍會維持未驗證狀態。當節點開始發出附帶紀元資格的 ID 後，降級其二進位檔需要明確的相容性計畫：較舊的生產者會退回使用數字 ID，並可能以不同的帳本索引鍵重新傳送待處理項目。後端相容性檢查涵蓋主節點與本機節點的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為先前的捨棄記錄無法可靠推斷。去重複帳本具有保留期間；它並非無限制的精確一次封存庫。

## 傳遞 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在現行服務持續運作的同時，接收通過驗證的操作器與主機計畫。請將傳遞與啟用視為分開的核准步驟，並使用管理員帳號，為每台主機保留原始收件匣 ID、清單摘要與審查記錄。

| 階段 | 指令 | 需保留的證據 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 已釘選的管理註冊資訊。此操作只會讀取控制器記錄，不會連線至節點。 |
| 准入接收器封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查記錄與獨立驗證證明。 |
| 繫結接收器 | `omnitron fleet rollout import-receiver <binding>` | 所選接收端的本機收件匣 ID 與清單。 |
| 安裝接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回摘要。`install` 與 `inspect` 需要該摘要與原始清單。傳輸前與解壓後的磁碟區配額預算會在 `/root` 與 `/root/.omnitron-maintenance/runtime/releases` 上保留 `runtimeReserveBytes`（容量的 1/64，1–8 GiB），外加封存檔、驗證器、來源、複製與四捨五入所需空間（當具備完整磁碟區讀數時，空間不足拒絕會依角色附加確切的位元組缺額）。已確認的複製前保留空間不足拒絕會記錄 `runtime-copy-refused`（`copy-refused.json`，稽核事件 `refused-before-copy`）；結果未知的空插槽則會記錄 `passive-receiver-vacancy`（`replayAuthorized: false`）。請搭配獨立安裝的檢查器使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...`，以完成未解決的被動接收器，而無需重播原始安裝。淘汰被動接收器上傳會記錄耐久的 `upload-retired.json` 收據，讓後續目錄暫存僅對已淘汰的插槽執行 `verify-tree`，再視需要退回一般目錄傳輸。安裝不會變更目前的執行時期選擇。 |
| 匯入操作器或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次傳遞皆有獨立的本機收件匣與清單。 |
| 傳遞輸入內容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 請保留來自 `review` 的接收端摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。核心目錄暫存（`stageCatalogRuntime`）會透過 stdin 重複使用已驗證被動接收器所保留的 `runtime.tgz`，無需重新上傳相同的位元組。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 請使用 **plan** 收件匣、其清單、接收端審查結果與原生選擇修訂版。在核准前，請確認傳回的堆疊以及應用程式與容器數量。 |
| 觀察、封緘或重新驗證直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` 會驗證保留的執行時期預覽與已儲存的回溯開機資訊（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 會在失敗時呈現單一有界限的 `refusal-<hostReview>-<uuid>.json` 診斷檔案，而不會重複執行 prepare；`observe-external --review <sha256>` 會使用主機已接受的 `runtime update status --journal` 收據摘要，對尚未嘗試過的 schema-5 計畫協調獨立完成的直接安裝；`system-seal`（或 `xec update seal-deploy`）會透過獨立的已驗證操作器封緘未確認的直接準備作業，而不會啟動替代程序；`system-revalidate`（或 `xec update revalidate-deploy`）則會透過獨立的續期操作器，為已封緘且保留堆疊的啟動選擇進行一次續期，並產生耐久的嘗試／確認／驗證項目（`node.system-transition.revalidate.<op>`）。 |
| Linux 使用者管理員配對 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 唯讀註冊資訊檢查（`user-enrollment`，`schema: 1`，`activationAuthorized: false`）、放置通過驗證的使用者管理員操作器封存檔（`xec host-operator --user-pair`）、觀察與傳遞 `userDeploymentPolicy` schema-1 計畫，以及執行或觀察已核准的常駐使用者配對指令（`kind: 'user'` 的 `xec update deploy <policy>`）。 |

以上皆為指令名稱；請使用已釘選 CLI 的 `--help` 查看所需輸入參數。只有轉換作業的 `apply` 能要求執行已審查的切換。`apply` 與 `recover` 除了需要 `--recipient-review` 中的接收端摘要外，還必須在 `--review` 中提供原始的準備摘要。

### 將空白 Linux 主機佈建為常駐從屬節點 {#commission-empty-linux-slave}

針對具備已註冊 `root` SSH 端點（已釘選主機金鑰以及基礎租約工具 `flock`、`timeout`、`sync`，無需 Node、全域 npm 或專案簽出）的全新 **Debian 或 Ubuntu x86-64** systemd 主機，您可以在控制器上發佈一次已驗證的 Linux x64 `v24.10.0` 發行版，並從 [Console → 節點](./console.md#nodes) 進行安裝：

1. 在控制器上（以 `$OMNITRON_HOME/runtime/releases/<readerArtifact>` 處獨立驗證的原生 SDK 之 Node 版本執行，並搭配已釘選的 `@xec-sh/linux-fs` `0.13.10` 壓縮檔），驗證並將確切的發行版本發佈至 `$OMNITRON_HOME/initial-node-catalog/<artifact>`（包含 `inventory.json` 與位於 `0700` 目錄中權限為 `0600` 的 `verify-tree`；會傳回 `activationAuthorized: false` 且絕不連線至目標主機）：

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. 在已註冊的節點上開啟 **Console → 節點 → 安裝 Omnitron** 並確認。在單一可續期 Xec 部署租約下，控制器會驗證作業系統／架構／systemd／磁碟保留空間以及是否無既有的 Omnitron 單元，透過 `apt-get` 安裝缺少的基礎套件，建立具有 `0700` 家目錄 `/var/lib/omnitron-node` 與 systemd linger 的鎖定 `omnitron` 帳號，透過 `bootstrapReceiver` 傳輸並驗證執行時期，執行下方的 3 步驟初始系統配對序列，確認全部三個角色 PID（`ownerPid`、`guardianPid`、`backendPid`）與背景服務健康狀態，將 `/root/.omnitron/bin/node` 與 `config.json` 註冊納入受管更新，啟用 `omnitron-owner.service` 與 `omnitron-daemon.service` 以便重新開機時自動啟動，並在保留驗證器的同時清理暫存區。

若服務帳號的 rootless Docker 已在執行中（`/run/user/<uid>/docker.sock`），首次系統準備作業會將其已驗證的 `DOCKER_HOST` 釘選於私有監管記錄中；若在尚未部署任何工作負載的全新初始從屬節點上完全未安裝 Docker，[`DockerHealthIndicator`](./observability.md#dockerhealthindicator) 會回報 `healthy`（`source: 'not-required'`），直到引進 Docker 或工作負載為止。

若要手動佈建空白 Linux 主機（且系統層與使用者層 systemd 管理員皆回報不存在 `omnitron-owner.service` 與 `omnitron-daemon.service`），請直接執行以下三個分離步驟：

1. 在專用的非 root 服務帳號下（`OMNITRON_HOME` 等於其 `~/.omnitron`），僅檢查並寫入常駐從屬節點原則（包含 `executionHost.enabled: true` 的 `config.json`，由 `runtime/initial-slave.json` 追蹤）：
   先執行 `omnitron --json service initialize-system-slave --check`，再執行 `omnitron --json service initialize-system-slave <review>`。
2. 在同一個專用帳號下，使用 `omnitron service install --scope system --prepare` 準備系統單元，接著發佈第一份私有監管記錄（`supervision.json` 與 `execution/`，由 `runtime/initial-supervision.json` 追蹤）：
   先執行 `omnitron --json service publish-initial-system-plan --check`，再執行 `omnitron --json service publish-initial-system-plan <review>`。
3. 以主機管理員身分（`root`，在 `HOME=/root` 且未設定 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的乾淨環境中使用獨立已驗證的執行時期），審查、安裝或觀察已停止的 `/etc/systemd/system` 單元配對（會在 `/var/lib/omnitron-system-pair` 下寫入標記，並在發生 `partial` 時以結束碼 `1` 離開）：
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`。

針對 Linux systemd 上（包含 systemd 249，使用字面 `systemd-run` 引數）無人值守的直接冷啟動 A→C 三角色全面替換，當候選版本 C 宣告 `directPairRestartProtocol: 1` 時（於 Node `22.23.4` 或 `24.10.0` 上通過驗證，具備兩個連續的原生建置收據 `[A, C]`，並演練在至少 30 秒內出現 3 次不健康檢查後的自動回溯），請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。`xec update deploy` 會在 `operation.json` 中持久化 `acceptedUnits`（owner／guardian 單元的 SHA-256 指紋）以供下次原則註冊使用，支援在原則中設定 `releaseTrees` 以於暫存前、驗收時及回溯時驗證核准的應用程式樹狀目錄搬移，並僅在耐久驗收完成後清理重複的收件匣 `runtime.tgz` 檔案（至於具備 `receiverRetentionProtocol: 1` 的一般後續接收器安裝，僅會在剩餘足夠 RPC 配額時於租約下淘汰前一次上傳的重複 `source/` 與 `runtime.tgz`，絕不會於 `inspect` 時執行；在已確認的 Linux 系統或使用者範圍冷更新之後，控制器會自動推導連續已接受的部署邊緣並派送獨立的保留租約 — `service system-transition retire --retention <hex>` 或 `service user-pair-retention --request <hex>` — 在卸離與移除已取代的執行時期並稽核 `node.runtime.retention` 之前，先行驗證全部四個本機 SQLite 儲存區、使用中程序以及現行／回溯／啟動構件）。在傳輸大型構件前，請使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` 檢查已配置的主機磁碟使用量（會產生一個唯讀 Pipeline，在執行有界限的閒置優先權 GNU `du` 之前先行檢查 SSH 釘選，或使用 `--tree capacity` 檢查 `/` 與 `/home` 的 `df` 容量與 inode）。針對 Linux 使用者管理員主機（`kind: 'user'`），請使用 `omnitron --json fleet rollout user-enrollment <file>` 進行已註冊主機的唯讀檢查，使用 `xec host-operator <commit> ... --user-pair [--native-archive <file>]` 將已驗證的操作器封存檔註冊於 `$OMNITRON_HOME/user-pair-operators/<review>` 下，並執行 `xec update deploy <policy>` 以進行單一審查的後端暫存、版本／接收端釘選的閘道保留／驗證／釋放（`omnitron stack maintenance --user-hold <hex>`）、常駐使用者配對交接（`verifyManagedBoot`），以及在驗收後淘汰最多一個先前已淘汰無效安裝程式的未發佈 `.install-<token>` 複本。使用 `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` 可依據已審查的 `NATIVE.json` 將封存檔下載與讀取器鎖定分離，或重複使用已驗證的私有 GitHub Actions ZIP；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 可封緘未確認的直接準備作業而無需重播；使用 `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` 可透過獨立的續期操作器，為已封緘且保留堆疊的啟動選擇進行一次續期；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 可於已接受的直接安裝或已驗證的歷史搬移後，淘汰本機日誌中過期的 `pending: 'prepare'` 項目（絕不用於結果不確定的 apply）；並使用 `xec host-client` 產生一個 `0700` 啟動器，透過 `runuser` 卸除 root 權限以執行服務帳號所選定的 CLI。

**若遺失回應**，請保留相同的收件匣。若為接收器安裝，請使用 `receiver inspect`。若為被動傳遞，請比對 `delivery inbox-status` 與 `delivery inspect`。若為系統轉換，請先檢查 `system-transition status`／`observe` 以及原始執行個體與操作器收據，再考慮進行復原。傳送另一個 apply 請求可能會中斷正在進行中的切換。

### 由主機接手處理 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳號與實體執行個體；`omnitron service receiver-completion` 與 `omnitron service receiver-retention` 負責被動接收端完成作業與先前的上傳清理；`omnitron service system-preview` 會在服務帳號下讀取保留的執行時期預覽與已儲存的回滾開機檢查；而 `omnitron service system-transition`（搭配 `prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire` 與 `--retention <hex>`）則負責監督經過審查的 systemd 配對轉換（並由隱藏的 `omnitron service system-seal` 封存未確認的直接準備作業，以及由隱藏的 `omnitron service system-revalidate` 單次更新已封存之保留堆疊啟動選擇）。針對空白主機啟用作業，專用帳號會執行 `initialize-system-slave` 與 `publish-initial-system-plan`，而 root 管理員則執行 `system-pair-initial`。針對 Linux user-manager 主機，`omnitron service user-enrollment`（唯讀）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、隱藏的 `omnitron service user-pair-maintenance` worker 以及隱藏的 `omnitron service user-pair-retention` worker 會處理唯讀註冊、租用操作員配置、計畫繫結、閘道暫停（hold）、單次執行與舊版執行時期的汰除。主機端協調可檢查中斷的操作。外部替換後的前向開機需要另外的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏 worker，請勿手動呼叫。

請參閱 [0.4.51 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md)、[接收端完成作業指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) 與[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)，以了解資格驗證輸入、準入條件、複本容量原則及復原程序。

### 叢集容量與滾動準入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），即可計算所需的複本數（依據尖峰連線數、每秒尖峰請求數與餘裕計算的 `serving + reserveNodes`）以及選用的最低主機成本。若剩餘其他就緒主機（觀測時間在 `<= 30s` 以內）少於 `required - 1` 台，滾動叢集部署會自動暫停，並優先選擇遷移擁有者，其次為已確認的空白或已停止插槽，且在個別節點選擇之前固定全堆疊的 Redis 資料庫配置。使用 `omnitron topology capacity <project> <stack> [--draft]` 來檢查並暫存新增項目。

## 多區域模式 {#multi-region-patterns}

每個獨立區域請使用各自的叢集 ID 與授權資料庫。單一跨區域控制平面要求每個參與者都能在租約預算時間內連線至同一個可寫入的主資料庫。獨立管理的節點無須加入叢集，即可使用機隊清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本機期限屆滿時，發生網路分區的控制器會失去可用的授權。無法讀取權威主資料庫的 worker 會拒絕新的停止效果。唯讀待命節點無法授權停止作業。在資料庫復原後，請將還原的租約歷史紀錄與接收端已接受的紀元進行比對。若出現較舊的紀元或相同紀元下的衝突執行代次（incarnation），則需要進行協調。請保留現有的應用程式擁有者，並在重試部分完成的操作前先檢查節點回條。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的主導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機隊成員與暫停狀態 | `omnitron fleet list` |
| 設定配置暫停（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線的已排空成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 檢查單一節點連線狀態 | `omnitron node check <id>` |
| 警示傳遞演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調 worker 指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機隊狀態 | `omnitron fleet status` |
| 機隊健康度 | `omnitron fleet health` |
| 機隊指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將觀測到的領導者視為後續效果的授權依據。** 請在資料庫交易或遠端接收端要求提供目前的紀元。
- **在同一個協調命名空間中為控制器使用獨立的資料庫。** 所有競爭者都必須使用同一個可寫入的授權資料庫，且其復原機制必須能保留紀元。
- **將舊版同儕投票與 PostgreSQL 租約混用。** 在準入協調工作前，請透過經過審查的計畫將所有已啟用的參與者完成轉換。
- **刪除已過期的租約資料列。** 這會重設隔離紀元；請釋放擁有權而不刪除其歷史紀錄。
- **無上限的連線池／鎖定等待。** 請設定有限的連線池取得期限；租約操作本身已對 SQL 陳述式與鎖定等待設定了上限。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它是以標稱 15 秒主節點拉取週期運作的批次複寫機制。若需即時跨常駐程式協調，請直接向相關服務發出 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並預期它會傳播。** 從屬節點位於主節點設定的下游。任何編輯都會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集子系統的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [常駐程式](./daemon.md#daemon-configuration) — 叢集設定欄位
