---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron — 領導者選舉、狀態複寫與機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# 叢集 + 機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領導者選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點維運人員可以略過此處——除非設定了 `cluster.enabled: true` 或已註冊機群節點，否則這些功能都不會執行。

本文內容已依據 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 驗證。

若想以視覺化方式了解擁有者（owner）、守護者（guardian）、節點拓撲與 Console 術語，請先閱讀[架構指南](./architecture.md)。

## 兩種角色、兩層架構 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集（Cluster） | 小型守護程式集合間的領導者 / 跟隨者 | `OmnitronCluster` |
| 機群（Fleet） | 節點清冊、跨節點機群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 狀態同步 | 守護程式之間的批次複寫 | `OmnitronSync` |

處於 `role: master` 的守護程式即為控制平面；處於 `role: slave` 的守護程式則會自主運行，並透過 `OmnitronSync` 同步回主節點。選用的叢集協調機制會透過 `OmnitronCluster` 觀測目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 適用情境選擇 {#when-to-use-what}

| 配置 | 適用方案 |
| ----- | --- |
| 單一主機，無需高可用性（HA） | 皆不需要 — 使用預設的 `role: master`，無需叢集 |
| 多台主機，無領導者概念（各守護程式獨立運作） | 機群（Fleet） — 註冊節點並進行跨節點查詢 |
| 多個控制器需要共享的權限觀測機制 | 選用的 PostgreSQL 租約協調；外部效果仍需接收端隔離（fencing） |
| 多區域部署，自主邊緣節點同步至中央主節點 | 機群 + 主從（master-slave）角色模式（無需叢集） |

## PostgreSQL 權威協調 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 資料表中的每一筆資料列都會記錄控制器身分、每個程序生命週期的新實例代號（incarnation）、持久化的十進位世代（epoch），以及由 PostgreSQL 量測的到期時間。遷移檔 `016_cluster_lease` 會透過 Omnitron 的遷移門面（migration facade）建立此資料表。該提供者在啟動期間不會建立資料表。

此機制取代了先前的同儕選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領導者、變更任期（term）或抑制選舉。所有其餘的叢集 RPC 方法皆需要經過驗證的授權。

租約的取得與續約皆會同步提交。競爭者會透過同一筆資料庫資料列進行序列化；釋放租約時會保留世代值而非將其刪除。新的擁有者會取得更高的世代值。已過期的授權無法續約，舊的擁有者也無法釋放繼任者的租約。十進位字串則能保留超過 JavaScript 安全整數範圍的世代值。

PostgreSQL 提供了[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者都必須使用同一個可寫入的資料庫，且該資料庫的復原／容錯移轉原則必須能保留已提交的世代值。這是一種以資料庫為後端的協調機制，而非獨立的 Raft 法定人數（quorum）或複寫的 Omnitron 命令日誌。

### 權限與效果隔離（Fencing） {#authority-and-effect-fencing}

工作節點（worker）僅會在驗證控制器的 Ed25519 簽章，並讀取可寫入 PostgreSQL 主節點上的目前租約後，才會允許執行受管理的堆疊（stack）停止作業。已簽署的計畫會綁定已註冊的叢集與節點、來源專案與堆疊、擁有者修訂版本、應用程式世代（generation）、不可變的容器 ID 與到期時間。工作節點會在其持久化狀態中記住已接受的最高世代值，並在應用程式關閉、基礎架構除役與容器移除之間再次檢查權限。租約遺失可能會導致部分停止的狀態；在繼續操作前，請先檢查每個節點的結果並向目前的領導者取得新的計畫。在領導權轉移前已允許執行的工作可以完成，無法連線的節點則會維持未確認狀態。

若要在同一個 PostgreSQL 交易中執行相依效果，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原流程會將最後一次的節點停止狀態、應用程式世代、保留的釋出版本、啟動組態與配置（placement）綁定到新的已簽署操作。每個節點在開啟其擁有者（owner）之前以及派送每一次啟動（launch）之前，都會檢查即時租約。已經允許執行的啟動可能會在跨領導權轉移期間完成；後續的啟動則需要目前的權限。復原計畫具有五分鐘的准許視窗（admission window）。新的部署與基礎架構佈建則需要個別的接收端轉接器（adapter），請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外需要由資料服務強制執行的隔離機制（fence），請參閱[交付關卡](./release-readiness.md)。

控制器會從發出資料庫請求**之前**就開始限制本機新鮮度，利用單調時間（monotonic time）與針對主機休眠的牆上時鐘（wall-clock）到期防護機制。延遲的回應無法開啟一個全新的完整生命週期。資料庫故障、續約失敗或確認逾期都會使控制器降級為跟隨者（follower）。在關機或維運人員要求降級（step-down）之後，待處理的請求也無法使其重新恢復為領導者。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移檔 `016_cluster_lease` 套用至共享的權限資料庫，並在守護程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。賦予控制器對 `titan_database_leases` 資料表的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線需要 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。所有參與者應使用相同的叢集 ID，並為每個安裝環境設定唯一且穩定的接收端 ID。在堆疊拓撲中固定每個目標對應的 `nodeId`。節點的位址可以獨立於已接受配置（allocation）的身分之外進行變更。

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

這兩個時間欄位為選填。每次租約必須涵蓋至少三個心跳間隔。控制器在參與選舉時也需要本機機群身分。工作節點的持久化註冊在重新啟動時，若遇到缺少設定或身分不同的情況將會予以拒絕。一般的單控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 回傳協調機制、權限原因、世代（epoch）、觀測到的領導者及租約新鮮度 |
| `stepDown()` | administrator | 本機降級、釋放目前世代（epoch），並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 確認此控制器目前是否持有已驗證的有效授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態資訊包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端支援的接收端操作 `fencedOperations`。在自動化腳本中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立守護程式。工作節點會回報其已註冊的身分。沒有診斷服務的舊版同儕節點會產生未知的參與狀態並傳回非零的 CLI 結束代碼。復原前置檢查（preflight）會分別檢查程序擁有者的能力與保留的證據。`term` 為十進位世代字串；若未觀測到任何權限則為 `null`。過期的觀測結果不會包含 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 回報的權限與原因與回傳給 Console 節點診斷畫面的資訊一致。

若無法確認租約釋放，降級（step-down）操作會回報失敗；本機控制器仍會維持降級狀態，而資料庫租約則會正常到期。系統絕對不會宣稱另一台控制器已經接管。程序關閉時，也會在釋放權限前使待處理的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備好增量結構描述（schema）擴充並保留經過驗證的復原（rollback）成品。現有的主從（master/slave）程序無需啟用叢集協調。切勿在已啟用的控制平面中混用舊版同儕選舉控制器與租約控制器：在啟用新的協調模式之前，請先在所有參與者上停用舊版選舉機制。僅此變更本身既不會轉移執行中的工作負載，也不足以證明有狀態的容錯移轉是安全的。

## 設定同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，守護程式會建立一個組態雜湊追蹤器。該追蹤器公開了比對與同步輔助函式。控制器之間的 ecosystem 檔案自動分發並未整合至守護程式啟動流程中；請分別在每台控制器上獨立佈建經過審查的宣告檔。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

不同於叢集，機群（fleet）是任何已註冊節點的集合；它們不需要進行領導者選舉。

| 方法 | 權限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級 / 降級角色 |
| `drainNode({nodeId})` | operator | 設定端點配置暫停（`{ success, drainRevision }`）；執行中的程序仍維持運作 |
| `resumeNode({nodeId, drainRevision})` | operator | 當節點心跳為最新（`<= 30s`）且 `drainRevision` 相符時，清除配置暫停 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除離線節點的配置暫停並將其標記為離線 |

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

`FleetSummary` 也會在線上／離線計數之外同時回報 `drainingNodes`。排空（draining）會對該精確端點（不區分大小寫的 `host` 加上 `port`）設定准許暫停（admission hold），使新的配置跳過該端點，同時執行中的工作負載會保持上線，直到被明確遷移或停止為止。

### 機群存活狀態（Liveness） {#fleet-liveness}

主節點排程器會依照設定的健康檢查間隔更新其自身的註冊資料列。遠端健康狀態與連線能力則是透過對已註冊節點的檢查及經過驗證的網格（mesh）觀測取得。呼叫端無法藉由提供任意節點的 ID 來更新該節點的存活狀態。

機群的離線偵測門檻是由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 所控制（預設為 `90_000 ms`）。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存的是即時登錄表；而 `OmnitronNodes` 保存的是**已註冊清冊**（宣告的節點、SSH 憑證、健康狀態歷史紀錄）。兩者有所重疊，但服務於不同的用途。

主要方法類別：

- **清冊管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線檢查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查設定**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。

### 運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分組（bucketed）的歷史健康狀態。Web 應用程式會利用此資料來繪製綠／黃／紅色的可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區間 5 分鐘） |

每個區間都會以 `0.0–1.0` 的比例回報 ping／omnitron 的運作時間。（守護程式的健康監控背景工作程序會保留更長的時間視窗 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — 但這些參數控管的是檢查資料的儲存，而非此方法的預設視窗設定。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從式複寫機制。從節點會在本地收集指標、日誌、追蹤與告警事件。主節點每 15 秒透過已驗證的 Netron 連線拉取批次資料並進行擷取寫入，隨後確認已接受、重複或明確捨棄的 ID。失敗的項目會保持待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從節點端：無須等待定期同步即可拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 原子性地釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 實測的佇列位元組數／存留時間、持久收據歷史、連續進度與已記錄的遺失 |

針對保留的歷史資料，請透過[控制器核對](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[告警傳遞演練](./observability.md#alert-drill)的 Worker 端實作。

### 連線憑證 {#connection-credentials}

針對已註冊的節點，控制器一律會開啟通往常駐程式的 Xec SSH 通道，且僅向數值型迴路監聽器出示其 Bearer 權杖。單純可連線的公開 TCP 連接埠僅允許執行存活探測。內建的網狀網路撥號器會為每個節點核發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒透過同一個 Netron 對等連線更新該憑證，同時合併並發呼叫與心跳讀取。SSH 通道與執行中的作業會維持不中斷。節點會在每次呼叫時獨立檢查已簽章的身分及其有效期限。

憑證更新的期限為十秒。若失敗，會阻止等待中的作業分派，並以新憑證重新連線；不會重播應用程式的變更操作。遭拒絕的簽章會清除快取的節點簽章密鑰，而傳輸逾時則不會判定密鑰有誤。網狀網路狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不包含憑證內容本身。CLI 與 Console 會將已過期的身分與健全的已驗證連線區分開來。

導入每次呼叫權杖到期機制時，請先更新主節點再更新各節點：較舊的主節點無法更新已納入對等節點的身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可更新的憑證在到期後需要建立新的連線。純未經驗證的連線僅能探測存活性，無法進行複寫。

網狀網路驗證要求遠端常駐程式確認具備有限效期的 `service_role` 主體。Ping 僅能證明網路可達性；若要讀取用於准入檢查的發行版本、輪詢寄件匣或下達指令，皆需要已驗證的對等連線。若有多個已註冊的節點 ID 指向同一個常駐程式位址，在註冊消除歧義之前，該位址將無法進行控制。

堆疊部署會使用與網狀網路相同的已註冊常駐程式主機、連接埠與選用節點 ID。登錄檔或信任存放區發生失敗時，會在分派 SSH 前停止部署。

進行 SSH 引導程序時，請先將觀測到的主機指紋與獨立可信的副本比對後再核准。自動化流程會針對確切的主機、SSH 連接埠與使用者使用已註冊的固定指紋（pin）。若無固定指紋，Xec 會要求控制器帳號的 `known_hosts` 中必須已有相符的項目。新機器必須先經過明確的信任決策，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

專為**最終一致性**複寫所設計：
- 從節點會將已啟用的資料類別緩衝於本地 SQLite WAL 中，並設定 `synchronous=FULL`。設定的位元組預算可能會驅逐最舊的未傳遞項目；這些遺失會被記錄下來。
- 主節點拉取會在經過驗證的重新連線後恢復；失敗的項目會繼續保留在緩衝區中。
- 連線重試採用指數退避演算法；應用程式行程會獨立繼續執行。
- 具冪等性的批次處理 — 可安全重試。
- 衝突解決：設定以主節點時間戳為準；從節點資料為僅限附加（append-only）。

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

若主節點離線，從節點應用程式仍會獨立繼續運行。複寫機制會在設定的緩衝區預算上限內保留資料。當主節點恢復上線後，待處理資料會在後續的掃描週期中排空；同步狀態亦會保留任何遺失的證據。

### 分別解讀連線、積壓佇列與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資訊皆透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點採用相同的解讀邏輯：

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

已連線的 RPC 通道僅能證明可達性，而非已完成複寫。主節點在回報進度前必須先取得最新的狀態。空佇列代表已排空；有近期確認且佇列存留時間短代表同步進度正常跟上。存留較久的待處理資料代表正在追趕進度，而缺乏近期確認的佇列則代表落後。持續時間是在來源節點上測量的，因此主機時鐘偏移不會製造出虛假的延遲。

新節點會回報精確的 UTF-8 負載位元組數。`bufferSize` 涵蓋待處理的負載；`retainedBufferSize` 亦包含已釋放、等待保留期限結束的項目。兩者皆非 SQLite 檔案、其索引或 WAL 在檔案系統上的實際大小。由交易觸發器維護的單例記錄搭配索引搜尋，可在每次輪詢時提供狀態而無須掃描整個佇列。舊版結構描述則使用實測後備方案。

選用的 `evidence` 物件會在常駐程式替換與正常的保留清理週期後依然留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史的範圍；對更早之前的資料不作任何保證 |
| `producedThrough` | 此緩衝區中產生的最高本地序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含已捨棄或已驅逐的項目 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久負載收據；遇到待處理、未驗證或遺失的項目時會停止推進 |
| `committedRows` | 經由初始資料庫提交或後續繫結負載核對所確認的項目數 |
| `discardedRows` | 記錄拒絕原因後予以釋放的永久拒收項目數 |
| `unverifiedRows` | 缺乏持久負載證明即已釋放的項目數 |
| `evictedRows` | 因本地緩衝區上限而移除的未傳遞項目數 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

`unverifiedRows` 計數為零代表從 `firstTrackedId` 起的這個已記錄紀元（epoch）皆已涵蓋。較舊的緩衝列可能會有 `syncOutcome = NULL`，因為其接收端早於收據記帳機制的導入。該值缺漏既不代表已持久化也不代表已遺失；這些資料位於此次核對邊界之外，不會被靜默認證。

這些序號欄位皆為字串，以保留整數精度。位於首個受追蹤項目之前的邊界表示尚未證明任何連續收據。計數器僅適用於所聲明的追蹤紀元。即使佇列已清空，遺失記錄仍會保持可見；重新啟動或保留清理作業不得將其抹除。

主節點會在寫入資料的同一筆交易中持久化每張收據的結果。遺失回覆或重複批次都會保留該結果：先前已捨棄的項目絕不會變成已提交的重複項。若記錄捨棄失敗，來源端會將該項目維持在待處理狀態。從遷移 `015_persistent_metrics` 開始，指標會透過 Titan 的 PostgreSQL 配接器在該同一筆交易中寫入。因此，成功的收據能同時證明負載與其帳本項目皆已提交。原始量測時間戳與已驗證的來源節點均會予以保留。

在已更新的從節點常駐程式上，Titan 的 SQLite 配接器會在單一交易中同時寫入圖表歷史與複寫寄件匣。若寄件匣寫入失敗，兩者會一併復原；以相同取樣 ID 重試不會將重複項目排入佇列。這取代了可能會略過延遲取樣的輪詢浮水印機制。圖表保留清理永遠不會移除尚未傳遞的寄件匣項目。

歷史的 `unverifiedRows` 不會因升級而自動提升為已驗證。較舊的記憶體內目的地可能接收了數值卻未持久化其原始取樣。舊節點能立即接收新的持久收據，但仍須更新其自身的後端，才能獲得原子性本地寄件匣的能力。緩衝區限制與已知遺失計數器仍會持續套用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 核對歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 來檢查已保留且已釋放的指標項目。若欲修復所識別出的歷史缺漏，請加上 `--restore`。分頁會受到項目數與位元組數上限的限制，並固定來源紀元／邊界，同時傳回鍵集游標（keyset cursor）。正常的資料收集與複寫作業會獨立繼續進行。

僅當指標名稱、應用程式、來源節點、標籤、原始時間戳與數值完全相符時，取樣才視為相符。重新取樣的圖表並非精確的來源取樣。以不同內容重複使用同一識別碼會導致交易失敗。遺失的歷史資料會使用與正常擷取相同的穩定取樣識別碼及 Titan PostgreSQL 配接器進行還原。還原舊資料點不會覆蓋最新的量表（gauge）數值。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、負載雜湊、取樣識別碼、來源紀元、原始帳本結果、收據 ID 與驗證時間。已還原的取樣、證明與摘要計數器會一併提交。原始的 `sync_ingested` 聲明會予以保留：今日的修復作業並不能證明舊版接收端在最初傳遞時即已提交該筆資料。

在來源端，證明必須與仍保留著的不可變負載及紀元相符。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在單一 SQLite WAL/FULL 交易中提交。該確認會在讀取來源快照前先保留 SQLite 寫入鎖，因此並發的即時擷取不會使延遲的讀取升寫入交易失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會將同一項目重複計算或重複還原。失敗後請以相同游標重試；無須重設佇列或還原資料庫。其他資料類別、已修剪的負載、已拒收的項目、衝突的內容以及其他紀元的資料，皆無法透過此指標復原路徑取得認證。

此選用日誌擁有其自身的含總和檢查碼的 `sync_reconciliation_migrations` 歷史記錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩張資料表，並維持核心登錄檔不變。使用相同程式碼建置且經審查的 Worker 可在舊節點執行中的常駐程式旁進行核對，而無須變更應用程式擁有權或服務單元。請固定並驗證該 Worker、使用節點現有的原生相依套件，並先測試能否以較舊的執行時期重新開啟其資料庫。一般 CLI 使用 RPC，絕不會隱式安裝 Worker。

還原作業會遵守 `monitoring.metrics.historyMaxAge`；先前已提交但因保留期限過後而移除的資料不會被靜默復活。證明僅記錄過去曾發生的提交，並不保證無限期的負載保留或複本／備份的可用性。證明日誌會獨立於圖表與佇列保留機制之外，僅保留雜湊值與識別碼而不保存完整負載。只要仍有任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，並可能停留在先前的界線上；唯有當所有缺口皆已解決且無已知遺失時，邊界才會跨越該不確定區域繼續推進。CLI 與 Console 會將已驗證／已還原的計數與未解決的歷史資料區分開來；無法讀取的證明日誌則會明確呈現為診斷錯誤。

### 傳遞收據之前的歷史記錄 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 指令會刻意停留在已追蹤的邊界內。獨立的保留歷史稽核可以在不重寫原始聲明或將該邊界往回移動的情況下，確認目前存在的資料。

復原舊版歷史記錄時，請依下列順序執行：

1. 在佇列保留機制移除更多證據之前，先在原始節點上保留一致的 SQLite 快照。盤點較舊的快照與 PostgreSQL 備份；排除驗證資料庫與合成的冒煙測試記錄。
2. 根據完整內容比對驗證重疊的來源識別碼。依原始緩衝區序列或日誌 UUID 合併重複的快照。記錄來源檔案雜湊值、精確時間邊界、資料列數以及任何缺失的序列範圍。
3. 針對目的地檢查有限邊界的頁面。指標必須與其原始名稱、數值、時間戳記與正規化標籤相符。重新取樣的計量器並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非傳輸時的微秒序列：請以保留的精度進行比對，包含所有結構化欄位與相同記錄的數量。
4. 僅還原缺失且符合條件的記錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、頁面證明與進度計數器會搭配持久 PostgreSQL 設定一起認可。請在經過審查的維護工作執行序中明確指定已驗證的傳輸、原生執行時期與記憶體／頁面預算。守護進程永遠不會隱含地安裝或執行這類工作執行序。
5. 復原後再次執行唯讀內容比對。保留快照與稽核報告，包含任何尚未解決的範圍或精度限制。

原始檔案可以提供資料庫快照中所沒有的額外事件。請在其主機上保留原始檔案，包含使用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記且事件識別明確的記錄。在寫入前，請同時檢查完整結構化內容以及現有事件的時間與訊息：中繼資料不符屬於明確的未解決案例，並不代表可以新增重複記錄或覆寫舊資料列。將無日期的行與不完整的多行記錄保持封存；實體行數並不等同於遺失事件的數量。

時間／訊息碰撞只能透過額外的識別證據來解決。例如，兩筆相鄰的生命週期記錄可能在同一個毫秒內指定了不同的 `workerId` 值。在將其視為兩個事件之前，請比對原始行、其雜湊值以及所有儲存的欄位。單憑不同的中繼資料值，無法判定該事件是缺失，還是同一事件經過了轉換。

將經過審查的復原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：`sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須與同一節點與類別上已驗證的來源相符，且已知的正數缺口計數須等於新來源的預期計數。原始資訊清單與頁面證明保持不變。未知的計數、已變更的指紋、相互競爭的復原操作與已過期記錄都無法關閉缺口。只有包含所有預期資料列與正確雜湊鏈的最終交易，才會公開獨立的復原證明。這些是經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的頁面雜湊與認可結果。它們獨立且附帶校驗碼的遷移歷史記錄使用 Omnitron/Titan/Kysera 執行器。頁面會形成一條雜湊鏈，其最終摘要與總資料列數必須與來源資訊清單相符。遺失的回應可以重播同一頁面；資料變更、雜湊鏈中斷或識別衝突則會使交易失敗。部分匯入會明確維持部分狀態。正常的資料擷取、即時儀表、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **History before receipts · coverage and gaps**。兩者都會讀取相同的 `history` DTO：來源時間邊界、已檢查／預期資料列數、現有／已還原計數、驗證時間、保留的時間戳記精度與明確的缺口。已復原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立的來源 ID；尚未解決的缺口仍會保持可見。已驗證的來源範圍無法證明更早的歷史記錄。數量未知的缺失資料列會維持未知狀態；空的佇列無法將其轉變為零。

修復期間請遵守設定的保留原則。指標復原會拒絕超出其歷史視界的資料點。超出選定日誌視界的缺失日誌會計為 `expiredRows` 並保留在已保存的來源封存中；系統不會為了再次修剪而重新寫入它們。認可證明描述的是特定時間點的稽核結果，而非永久保留每筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無須在即時資料表中建立第二份複本。

### 可重現的原生節點套件組合 {#reproducible-native-node-bundles}

在執行中的版本旁準備原生守護進程更新。包含 `package-lock.json` 的套件組合會使用 `npm ci --omit=dev` 安裝；安裝程式在發佈候選目錄前會拒絕任何對該鎖定檔案的變更。沒有鎖定檔案的較舊套件組合會保留其安裝路徑，但其遞移相依性版本並未凍結。在準備可重複的機群部署時，請務必包含並驗證鎖定檔案。

安裝與啟用是分開的。安裝會驗證封存檔雜湊值、將其安裝至全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時會驗證其完整的安裝收據。它不會就地修復執行中的發行版本。原生相依性必須針對目標作業系統、架構與 Node 執行時期進行建置與測試；macOS 的凍結執行時期並不是 Linux 套件組合。

仍擁有應用程式進程的守護進程在進行完整節點更新時，需要受控的重啟。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則、目前框架版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依性是否獨立，或提供可逆的框架繫結契約。在維護前，請先在隔離的複本上驗證候選繫結以及先前繫結的還原。在復原期間請保留應用程式發行版本、憑證與資料；絕不可將舊的複寫資料庫還原並覆蓋備份後所收集的項目。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 執行檔、預載參數、工作目錄與私有環境，讀取先前線上應用程式的磁碟啟動宣告。若讀取失敗，系統會在停止任何進程或重新繫結相依性之前拒絕轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或復原收據。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態契約的涵蓋。讀取作業的總期限為兩分鐘。這只會針對目前的應用程式繫結驗證載入器；它無法取代在隔離複本上測試候選繫結的程序。

讀取宣告並不會匯入每個工作執行序模組。在切換隔離或釘選的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊值與原生附加元件。即使 Node 擁有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依性仍然是一個 npm 套件；以內建模組替代的資訊清單雖然能通過雜湊檢查，但在執行諸如 `process/` 的匯入時仍會失敗。請將每個註冊項目的驗證器與相依性快照連同其產物一起保留，並在停止應用程式前拒絕不完整的快照。

一次更新一個節點。在移至下一個節點之前，請驗證每個先前執行中的應用程式之健康狀態、RPC 驗證與複寫進度。僅靠執行中的守護進程不足以通過此檢查。只有在另外準備好常駐擁有者轉換之後，[後端交接工作流程](./backend-handoff.md) 才會變為可用；一般的套件組合升級不會在無聲無息中變更進程擁有權或系統帳戶。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

請獨立升級主控端與節點。新的主控端會附加帶有 `committedIds` 與 `discardedIds` 的版本化收據；舊節點會忽略這個額外欄位。新節點仍會接受舊的確認訊息，並將其記錄為未驗證。僅推送至自訂接收端的工作執行序，必須先支援已驗證的拉取機制，才能升級其控制器。在推進部署之前，請先檢查是否有最新的網狀網路狀態與新收據。

在 SQLite 遷移期間，現有的待處理 ID 會保持不變。新附加的項目在網路傳輸上會使用持久的隨機緩衝區紀元與序列。因此，新的本機資料庫不會在主控端帳本中與先前資料庫的 ID 發生衝突。來自另一個紀元的收據會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整個狀態一併還原，並與主控端協調重播。切勿手動複製資料表或重設序列。

SQLite 證據使用公開的 Omnitron 遷移執行器，其底層由 Titan 與 Kysera 支援。結構描述變更與遷移歷史記錄會一起認可。此遷移為累加式，且沒有破壞性的自動復原機制。較舊的主控端可以確認新的節點批次，但其收據仍會維持未驗證狀態。一旦節點開始發出帶有紀元限定的 ID，降級其二進位檔就需要明確的相容性計畫：較舊的產生器會退回使用數字 ID，並可能以不同的帳本金鑰重新傳送待處理項目。後端相容性檢查涵蓋主控端與本機節點的遷移登錄檔。主控端遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為先前的捨棄操作無法可靠地推斷。去重複帳本具有保留時間視窗；它並非無上限的精確一次封存。

## 交付 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在目前服務持續運作的情況下，接收經過驗證的 operator 與主機計畫。請將交付與啟用視為獨立的核准流程。請使用管理員帳號，並為每台主機保留原始的收件匣 ID、資訊清單摘要與審查紀錄。

| 階段 | 指令 | 須保留的憑證 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 鎖定的管理註冊紀錄。此指令會讀取控制器紀錄，而不會連線至該節點。 |
| 核准接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查，以及獨立的資格驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選接收對象的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回一組摘要。`install` 與 `inspect` 需要該摘要與原始資訊清單。安裝過程不會變更執行時期的選取版本。 |
| 匯入 operator 或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次交付皆具備獨立的本機收件匣與資訊清單。 |
| 交付輸入項目 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留來自 `review` 的接收對象摘要。將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審查切換 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件匣、其資訊清單、接收對象審查以及原生選取修訂版。核准前請檢查傳回的堆疊、應用程式與容器數量。 |
| 觀察直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | 檢視保留的執行時期預覽，或在 SSH／控制器連線中斷後恢復觀察，無須停止工作負載或重新執行 `apply`。 |

以上為指令名稱。請執行已鎖定 CLI 的 `--help` 以查看所需輸入參數。只有轉換流程中的 `apply` 可以請求執行已審查的切換。除了在 `--recipient-review` 中提供接收對象摘要外，`apply` 與 `recover` 皆須在 `--review` 中提供原始的準備摘要。

若要在 Linux systemd（包含 systemd 249，使用字面 `systemd-run` 引數）上對所有三個角色執行無人值守的直接冷替換（direct cold A→C replacement），當候選版本 C 宣告 `directPairRestartProtocol: 1` 時（已於 Node `22.23.4` 或 `24.10.0` 上透過連續兩份原生建置憑證 `[A, C]` 通過驗證，並演練在至少 30 秒內連續 3 次健康檢查失敗後自動回滾），請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。請使用 `xec host-client` 產生權限為 `0700` 的啟動器，透過 `runuser` 降權為服務帳號並執行其選定的 CLI。

**如果遺失回應**，請保留同一個收件匣。針對接收端安裝，請使用 `receiver inspect`。針對被動交付，請將 `delivery inbox-status` 與 `delivery inspect` 進行比對。針對轉換作業，請先檢查 `system-transition status`／`observe` 以及原始執行個體與 operator 的憑證，再考慮是否執行復原。再次傳送 apply 請求可能會中斷正在進行中的切換作業。

### 主機接手運作之處 {#linux-host-operations}

在接收對象主機上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳號與實體執行個體。`omnitron service system-preview` 會在服務帳號下讀取兩份保留的執行時期預覽，而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）則會監督已審查的 systemd 成對轉換作業。主機端的協調機制可檢查中斷的操作。外部替換後的前進啟動（forward boot）需要額外的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作者，請勿手動呼叫。

關於驗證輸入條件、准入條件、副本容量原則與復原程序，請參閱 [0.4.46 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) 與[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)。

### 叢集容量與滾動准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），即可計算所需的副本數量（根據尖峰連線數、尖峰每秒請求數與餘裕空間計算 `serving + reserveNodes`）及選用的最低主機成本。若剩餘其他就緒主機（觀測資料時間 `<= 30s`）少於 `required - 1` 台，滾動叢集部署會自動暫停；部署時會優先選擇遷移擁有者，其次是已確認為空置或已停止的插槽，並在針對個別節點進行選取前，先鎖定全堆疊的 Redis 資料庫配置。可使用 `omnitron topology capacity <project> <stack> [--draft]` 檢視並暫存新增項目。

## 多區域模式 {#multi-region-patterns}

每個獨立區域請使用不同的叢集 ID 與授權資料庫。單一跨區域控制平面要求所有參與者在租約預算時間內皆能連線到同一個可寫入的主資料庫。獨立管理的節點無須加入叢集，即可使用機群清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本機期限已過時，遭到網路分割的控制器會失去其可用的授權資格。無法讀取具授權效力主資料庫的工作者會拒絕新的停止操作效果。僅供讀取的待命資料庫無法核准停止操作。資料庫復原後，請將還原的租約歷程與接收對象已接受的紀元進行比對。若出現較舊的紀元或同一紀元下發生衝突的化身（incarnation），則需要進行協調。在重試部分完成的操作前，請保留現有的應用程式擁有者並檢查節點憑證。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機群成員與保留鎖定 | `omnitron fleet list` |
| 設定配置保留鎖定（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線且已排空的成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 單一節點連線檢查 | `omnitron node check <id>` |
| 警報傳遞演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調工作者指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀態 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將曾觀測到的領導者視為後續操作效果的授權依據。** 請要求在資料庫交易或遠端接收對象端驗證當前的紀元。
- **在同一協調命名空間中的控制器使用各自獨立的資料庫。** 所有競爭者必須使用同一個可寫入的授權資料庫，且其復原機制必須能保留紀元。
- **將舊版同儕投票與 PostgreSQL 租約混用。** 在准許協調作業前，請透過經過審查的計畫將所有已啟用的參與者完成轉換。
- **刪除已過期的租約資料列。** 這會重設隔離紀元；請在不刪除歷史紀錄的前提下釋放擁有權。
- **未設定上限的連線池／鎖定等待時間。** 請設定有限的連線池取得期限；租約操作本身已限制 SQL 陳述式與鎖定等待時間。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它屬於批次複寫機制，主節點拉取週期標稱值為 15 秒。若需即時跨守護程序協調，請直接對相關服務發起 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並期望變更會向上傳播。** 從屬節點位於主節點設定的下游，任何手動編輯都會在下次同步時遭到覆寫。

## 另請參閱 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集在整體架構中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守護程序](./daemon.md#daemon-configuration) — 叢集設定欄位
