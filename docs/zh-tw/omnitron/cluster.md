---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron — 領導者選舉、狀態複寫、機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# 叢集 + 機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會由兩個子系統負責協調它們：**叢集（cluster）**（領導者選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁將涵蓋這兩項機制。單節點操作人員可以略過——除非設定 `cluster.enabled: true` 或註冊了機群節點，否則這些機制都不會執行。

已依據 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 驗證。

若想從視覺化角度了解擁有者、守護者、節點拓撲與 Console 術語，請先參閱[架構指南](./architecture.md)。

## 雙重角色、雙重層級 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集 | 少數常駐程式之間的領導者 / 跟隨者關係 | `OmnitronCluster` |
| 機群 | 節點清冊、跨節點機群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 狀態同步 | 常駐程式間的批次複寫 | `OmnitronSync` |

處於 `role: master` 的常駐程式即為控制平面。處於 `role: slave` 的常駐程式則會自主執行，並透過 `OmnitronSync` 同步回主節點（master）。可選的叢集協調會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式擁有權。

## 何時使用哪種架構 {#when-to-use-what}

| 配置 | 適用方案 |
| ----- | --- |
| 單機部署，不需高可用性（HA） | 兩者皆不需要 — 預設 `role: master`，不使用叢集 |
| 多部機器，無領導者概念（各常駐程式彼此獨立） | 機群 — 註冊節點並進行跨節點查詢 |
| 需要共享權威觀察的多個控制器 | 可選的 PostgreSQL 租約協調；外部效應仍需接收端隔離（fencing） |
| 多區域部署，自主邊緣節點同步至中央主節點 | 機群 + 主從（master-slave）角色模式（不需叢集） |

## 以 PostgreSQL 為權威的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用可選的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 資料表中的每一列會記錄控制器身分、每次行程生命週期的新執行實體（incarnation）、耐久的十進位紀元（epoch）以及由 PostgreSQL 測量的過期時間。資料庫遷移 `016_cluster_lease` 會透過 Omnitron 的遷移外觀建立此資料表，提供者本身不會在啟動期間建立資料表。

這取代了先前的同儕選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領導者、變更任期（term）或壓制選舉。其餘所有叢集 RPC 方法皆需要經過驗證的授權。

取得與續約皆會同步提交。競爭者透過同一個資料庫資料列進行序列化；釋放租約時會保留紀元而非將其刪除。新的擁有者會取得更高的紀元。已過期的授權無法續約，且舊的擁有者無法釋放其繼任者的租約。十進位字串可保留超出 JavaScript 安全整數範圍的紀元值。

PostgreSQL 提供了[衝突感知插入（conflict-aware insertion）](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定（row locking）](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘（database clock）](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用同一個可寫入資料庫，且其復原／容錯移轉原則必須能保留已提交的紀元。這是以資料庫為後盾的協調機制，而非獨立的 Raft 仲裁（quorum）或已複寫的 Omnitron 命令日誌。

### 授權與效應隔離 {#authority-and-effect-fencing}

工作節點（worker）必須先驗證控制器的 Ed25519 簽章並讀取可寫入 PostgreSQL 主節點上的目前租約，才會准許受管堆疊停止操作。已簽署的計畫會綁定已納管的叢集與節點、來源專案與堆疊、擁有者修訂版本、應用程式世代（generation）、不可變容器 ID 與過期時間。工作節點會在其耐久狀態中記住已接受的最高紀元，並在應用程式關閉、基礎架構除役與容器移除之間再次檢查授權。遺失租約可能會留下部分停止的狀態；在繼續之前，請檢視每個節點的結果並從目前的領導者取得新的計畫。領導權轉移前已准許的工作仍可完成，而無法連線的節點則會維持未確認狀態。

請在同一個 PostgreSQL 交易中使用 `PostgresLeaseStore.withLease` 來處理效應。接收端通訊協定支援 `stack.stop` 與 `stack.resume-installed`。復原操作會將最後一次節點停止、應用程式世代、保留的版本、啟動組態與配置綁定至新的已簽署操作。每個節點在開啟其擁有者之前以及派發每次啟動之前，皆會檢查即時租約。已准許的啟動可能會跨越領導權轉移而完成，但後續啟動則需要當前的授權。復原計畫具有五分鐘的准許視窗。新的部署與基礎架構佈建則需要獨立的接收端配接器，請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另需由資料服務強制執行的隔離機制，請參閱[交付閘門](./release-readiness.md)。

控制器會在發出資料庫請求**之前**便開始限制本地新鮮度（freshness），使用單調時間（monotonic time）以及用於主機休眠的牆上時鐘（wall-clock）過期保護（並在延長租約前檢查 `NodeLease.authorizeRenewal`）。延遲的回覆無法開啟新的完整生命週期。資料庫故障、遺失續約或確認過期都會使控制器退回為跟隨者。在關機或操作員要求下台（step-down）之後，待處理的請求也無法使其恢復領導權。

### 納管控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 資料庫遷移 `016_cluster_lease` 套用至共享的權威資料庫。在常駐程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。為控制器授予 `titan_database_leases` 上的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線需要設定 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。各參與者請使用相同的叢集 ID，並為每個安裝執行個體指定唯一且穩定的接收端 ID。在其堆疊拓撲中釘選各目標相符的 `nodeId`。節點的位址可以獨立於接受配置的身分之外進行變更。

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

這兩個計時欄位為選填。每次租約必須涵蓋至少三個心跳間隔。控制器還需要一個用於選舉的本地機群身分。工作節點的耐久納管機制會在重啟時拒絕遺失組態或身分不符的情況。一般的單一控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效應 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調機制、授權原因、紀元、觀察到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 在本地降級、釋放此紀元，並等待一個租約間隔後才再次參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態資訊包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化流程中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已納管工作節點與獨立常駐程式；工作節點會回報其已納管的身分。缺少診斷服務的舊版同儕節點會回傳未知的參與狀態與非零的 CLI 結束狀態碼。復原預檢（preflight）會分開檢查行程擁有者的能力與保留的證據。
`term` 為十進位紀元字串，若未觀察到任何授權則為 `null`。已過期的觀察結果沒有 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 回報的授權與原因與 Console 節點診斷畫面所呈現的內容相同。

若無法確認租約釋放，下台操作會回報失敗；本地控制器仍會維持降級狀態，且資料庫租約會正常過期，絕不會聲稱已有其他控制器接手。行程關機也會在釋放授權前使待處理的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備好可累加的架構擴充（additive schema expansion）並保留經過驗證的回滾構件。現有的主從（master/slave）行程不需要啟用叢集協調。切勿在已啟用的控制平面中混用舊版同儕選舉控制器與租約控制器：在准許新的協調模式之前，請先在所有參與者上停用舊版選舉。單靠此項變更既不會轉移執行中的工作負載，也無法保證有狀態的容錯移轉安全無虞。

## 組態同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，常駐程式會建立一個組態雜湊追蹤器。該追蹤器提供比對與同步輔助方法。控制器之間生態系檔案的自動分發尚未接入常駐程式啟動流程中，因此請在每個控制器上獨立佈建經過審核的宣告檔案。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

機群與叢集不同。機群是任何一組已註冊的節點，它們不需要進行領導者選舉。

| 方法 | 權限 | 效應 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀況與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升格 / 降級角色 |
| `drainNode({nodeId})` | operator | 設定端點配置保留（`{ success, drainRevision }`）；執行中的行程仍會保持運作 |
| `resumeNode({nodeId, drainRevision})` | operator | 當節點心跳新鮮（`<= 30s`）且 `drainRevision` 相符時，清除配置保留 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除離線節點上的配置保留並將其標記為離線 |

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

`FleetSummary` 也會在線上／離線計數旁回報 `drainingNodes`。排空（draining）會在該精確端點（不區分大小寫的 `host` + `port`）上施加准許保留，使新的配置略過該節點，而執行中的工作負載則會維持線上狀態，直到被明確遷移或停止。

### 機群存活性 {#fleet-liveness}

主節點排程器會依設定的健康檢查間隔更新其自身已註冊的資料列。遠端健康狀況與連線能力則來自對已註冊節點的檢查，以及經過驗證的網格（mesh）觀察結果。呼叫端無法透過提供節點 ID 來更新任意節點的存活性。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（預設為 `90_000 ms`）。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務持有即時登錄檔；`OmnitronNodes` 則持有**已註冊清冊**（已宣告的節點、SSH 憑證、健康歷史紀錄）。兩者有所重疊，但用途不同。

主要方法分類：

- **清冊**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron 逾時設定）。
- **Linux 推出與納管（管理員）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、預覽、轉換與使用者配對操作（共 56 個公開方法）。

### 正常運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分組的歷史健康紀錄。Web 應用程式使用此方法來繪製綠／黃／紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區段 5 分鐘） |

每個區段會將 ping / omnitron 的正常運作時間回報為 `0.0–1.0` 之間的比例。（常駐程式的健康監控工作程序會保留更長的保留視窗——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但這些設定控制的是檢查資料的儲存，而非此方法的預設視窗設定。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從複製機制。從屬節點會在本機收集指標、日誌、追蹤與警示事件。主節點每隔 15 秒會透過已驗證的 Netron 連線拉取批次資料、進行擷取，接著確認已接受、重複或明確捨棄的 ID。失敗的項目會維持待處理狀態。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬節點端：不等待週期性同步，直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 不可分割地釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 實測的佇列位元組數／存留時間、持久收據歷史記錄、連續進度與已記錄的遺失 |

若要處理保留的歷史記錄，請透過[控制器對帳](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。
僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警示傳遞演練](./observability.md#alert-drill)的工作端功能。

### 連線憑證 {#connection-credentials}

針對已註冊的節點，控制器一律會開啟通往常駐程式的 Xec SSH 通道，並僅向數字迴環監聽器出示其 Bearer 權杖。僅有可連達的公開 TCP 連接埠只允許執行存活探測。內建的 Mesh 撥號器會為每個節點鑄造一個有效期五分鐘的 `service_role` 憑證，並在過期前 30 秒於同一 Netron 對等端上更新該憑證，同時合併並行呼叫與心跳讀取。SSH 通道與執行中的操作皆會保持不變。節點會在每次叫用時獨立檢查已簽署的身分與其到期時間。

憑證更新設有十秒的期限。若失敗，會阻止等待中的操作派送並使用新憑證重新連線；但不會重播應用程式的變更操作。遭拒絕的簽章會清除快取的節點簽署密鑰，而傳輸逾時則不會判定密鑰有誤。Mesh 狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不含憑證內容本身。CLI 與 Console 會區分已過期的身分與健康且通過驗證的連線。

導入逐次呼叫權杖到期機制時，請先更新主節點再更新各節點：較舊的主節點無法更新已准入對等端的身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可更新的憑證在過期後需要建立新連線。未經驗證的純連線可探測存活狀態，但無法進行複製。

Mesh 驗證要求遠端常駐程式確認具備有限到期時間的 `service_role` 主體。Ping 可證明可連達性；而讀取用於准入的發行版本、輪詢外送佇列以及發出指令，全部都需要已驗證的對等端。若有多個已註冊的節點 ID 指向同一個常駐程式位址，在註冊明確之前，該位址將無法用於控制。

堆疊部署會使用與 Mesh 相同的已註冊常駐程式主機、連接埠與選用節點 ID。登錄檔或信任存放區失敗會在 SSH 派送之前停止部署。

進行 SSH 引導時，請先將觀察到的主機指紋與獨立信任的副本比對後再予以核准。自動化作業會使用針對確切主機、SSH 連接埠與使用者的已註冊固定指紋（pin）。若無固定指紋，Xec 需要控制器帳號的 `known_hosts` 中已存在相符項目。新機器必須經過明確的信任決策，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

專為**最終一致性**複製所設計：
- 從屬節點會將已啟用的資料類別緩衝於本機 SQLite WAL 中（採用 `synchronous=FULL`）。設定的位元組預算可能會逐出最舊的未傳遞項目；這些遺失都會被記錄下來。
- 在通過驗證的重新連線後，主節點會恢復拉取；失敗的項目仍保留在緩衝區中。
- 連線重試採用指數退避（exponential backoff）；應用程式行程會繼續獨立運作。
- 具備冪等性的批次——可安全重試。
- 衝突解決：設定方面以主節點時間戳記為準；從屬節點資料則為僅限附加（append-only）。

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

若主節點離線，從屬節點上的應用程式仍會獨立繼續運作。複製機制會保留資料，直到達到所設定的緩衝區預算上限。當主節點恢復上線時，待處理資料會在後續的掃描週期中排空；同時，狀態中也會保留任何遺失的證據。

### 分別判讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 的節點詳細資訊透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點使用相同的解讀邏輯：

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

已連線的 RPC 通道僅能證明可連達性，而非複製狀態。主節點必須取得新鮮的狀態後才會回報進度。空佇列代表已排空；有近期確認且佇列年輕代表進度跟上；存留時間較久的待處理資料代表正在追趕；而沒有近期確認的佇列則代表落後。持續時間皆在來源節點上量測，因此主機時鐘偏差不會憑空製造出延遲。

新版節點會回報確切的 UTF-8 酬載位元組數。`bufferSize` 涵蓋待處理的酬載；`retainedBufferSize` 亦包含等待保留期間結束的已釋放項目。兩者皆非 SQLite 及其索引或 WAL 的檔案系統大小。由交易觸發器維護的單例記錄加上索引搜尋，可在每次輪詢時提供狀態，無須掃描整個佇列。舊版結構描述則使用實測後備方案。

選用的 `evidence` 物件可在常駐程式替換與正常保留週期後留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`、`since`、`firstTrackedId` | 已記錄歷史的範圍；對更早的資料不推斷任何保證 |
| `producedThrough` | 在此緩衝區中產生的最高本機序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含捨棄或逐出 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久酬載收據；會在待處理、未驗證或遺失的項目處停止 |
| `committedRows` | 由初始資料庫提交或後續繫結酬載的對帳所確認的項目 |
| `discardedRows` | 在記錄拒絕後永久駁回並釋放的項目 |
| `unverifiedRows` | 沒有持久酬載證明的已釋放項目 |
| `evictedRows` | 因本機緩衝區限制而移除的未傳遞項目 |
| `lastCommittedAt`、`lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及證明範圍（`master` 或 `source`） |

`unverifiedRows` 計數為零時，其涵蓋範圍為此已記錄紀元自 `firstTrackedId` 起的資料。較舊的緩衝列可能具有 `syncOutcome = NULL`，因為其接收端早於收據帳務機制。該缺席既不代表已持久化也不代表已遺失；它們位於此對帳邊界之外，不會被默默認證。

這些序號欄位皆為字串，以保留整數精度。位於第一個追蹤項目之前的邊界，代表尚未證明任何連續收據。計數器適用於所陳述的追蹤紀元。即使佇列變空，遺失仍維持可見；重新啟動或保留清除作業不得抹除它們。

主節點會在寫入資料的同一個交易中持久化每筆收據的結果。遺失的回覆與重複的批次會保留該結果：先前已捨棄的項目絕不會變成已提交的重複項目。若記錄捨棄失敗，來源端會讓該項目維持待處理。自遷移 `015_persistent_metrics` 起，指標會於同一交易中透過 Titan 的 PostgreSQL 配接器寫入。因此，成功的收據可同時證明酬載與其帳本項目皆已提交，並會保留原始量測時間戳記與已驗證的來源節點。

在已更新的從屬節點常駐程式上，Titan 的 SQLite 配接器會在同一個交易中寫入圖表歷史與複製外送佇列。若外送佇列寫入失敗，兩者會一同回滾；以相同樣本 ID 進行的重試不會將重複項目排入佇列。這取代了可能會跳過延遲樣本的輪詢水位線機制。圖表保留清除絕不會移除未傳遞的外送佇列項目。

歷史上的 `unverifiedRows` 不會因升級而自動升級狀態。較舊的記憶體內目標端可能已接收數值，卻未持久化其原始樣本。較舊的節點可立即接收新的持久收據，但仍需更新其自身後端，才能取得不可分割的本機外送佇列。緩衝區限制與已知遺失計數器仍繼續適用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 來檢查保留的已釋放指標項目。若欲修復已識別的歷史記錄，請加上 `--restore`。分頁受項目數與位元組數限制，會固定來源紀元／邊界，並回傳鍵集游標（keyset cursor）。正常的收集與複製會繼續獨立進行。

唯有當樣本的指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，才算比對成功。重新取樣的圖表並非精確的來源樣本。以不同內容重複使用同一身分將導致交易失敗。遺失的歷史會使用與正常擷取相同的穩定樣本身分及 Titan PostgreSQL 配接器進行還原。還原舊資料點不會覆寫最新的量測值（gauge）。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、酬載雜湊、樣本身分、來源紀元、原始帳本結果、收據 ID 與驗證時間。還原的樣本、證明與摘要計數器會一起提交。原始的 `sync_ingested` 宣告會被保留：今日進行的修復並不證明舊版接收端在原始傳遞時已提交資料。

在來源端，證明必須符合仍保留的不可變酬載與紀元。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在同一個 SQLite WAL/FULL 交易中提交。確認作業會在讀取來源快照前先保留 SQLite 寫入端，因此並行的即時擷取不會使延遲的讀取轉寫入升級失效。原始的 `syncOutcome` 與 `syncedAt` 維持不變。重複的分頁與遺失的回應不會重複計算或重複還原同一個項目。失敗後請使用相同的游標重試；無須重設佇列或還原資料庫。其他資料類別、已修剪的酬載、遭拒絕的項目、內容衝突的項目以及其他紀元，皆無法透過此指標復原路徑取得認證。

此選用日誌擁有自身經過檢查碼驗證的 `sync_reconciliation_migrations` 歷史記錄，透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩張資料表，並使核心登錄保持不變。以相同程式碼建置並經過審查的工作程式（worker），可與執行中的常駐程式並行對較舊節點進行對帳，無須變更應用程式擁有權或服務單元。請先固定並驗證工作程式、使用節點現有的原生相依套件，並先測試以較舊的執行時期重新開啟其資料庫。一般 CLI 僅使用 RPC，絕不會隱含安裝工作程式。

還原作業會遵守 `monitoring.metrics.historyMaxAge`；在保留期過後遺失的已提交資料不會被默默復活。證明記錄的是過去的提交，而非無限期的酬載保留或複本／備份的可用性。證明雜誌日誌會獨立於圖表與佇列保留之外留存雜湊與身分，但不含完整酬載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，並可能停留在先前的邊界上。唯有當所有缺口皆已結案且不存在已知遺失時，邊界才會跨越該不確定性向前推進。CLI 與 Console 會區分已驗證／已還原的計數與未解決的歷史；無法讀取的證明雜誌日誌則仍會作為明確的診斷錯誤呈現。

### 傳遞收據之前的歷史紀錄 {#history-before-delivery-receipts}

在 `firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 指令會刻意保持在已追蹤的邊界內。另一項保留歷史紀錄稽核可以確認目前存在哪些資料，而不會重寫原始宣告或將該邊界向後移動。

還原舊版歷史紀錄時，請依照以下順序操作：

1. 在佇列保留機制移除更多證據之前，先在原始節點上保留一致的 SQLite 快照。盤點較舊的快照與 PostgreSQL 備份；排除驗證資料庫與合成的煙霧測試紀錄。
2. 比對重疊來源識別與其完整內容。依原始緩衝區序列或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊、確切時間範圍、資料列數以及任何遺漏的序列範圍。
3. 對照目的地檢查有界分頁。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測計並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非傳輸時的微秒序列：請以保留的精度進行比對，包含所有結構化欄位以及相等紀錄的數量。
4. 僅還原遺漏且符合資格的紀錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、分頁證明與進度計數器會搭配持久性 PostgreSQL 設定一併提交。請在經過審查的維護背景工作程式中明確維持已驗證的傳輸、原生執行時期與記憶體／分頁預算。背景服務絕不會隱含安裝或執行此類程式。
5. 還原後再次執行唯讀內容比對。保留快照與稽核報告，包含任何未解決的範圍或精度限制。

原始檔案可以提供資料庫快照中所缺少的額外事件。請在主機上保留原始檔案，包含作用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記且事件識別明確無誤的紀錄。在插入之前，請同時檢查完整結構化內容以及現有事件的時間與訊息：中繼資料不相符屬於明確的未解決案例，並不表示可以新增重複紀錄或覆寫舊資料列。將無日期的行與不完整的多行紀錄保留封存；實體行數並不等同於遺失事件的數量。

時間／訊息衝突只能透過額外的識別證據來解決。例如，兩筆相鄰的生命週期紀錄可能在同一毫秒指定了不同的 `workerId` 值。在將其視為兩個事件之前，請先比對原始行、其雜湊值以及所有已儲存的欄位。單憑不同的中繼資料值，無法判定是事件遺漏還是同一個事件經過了轉換。

將經過審查的還原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合相同節點與類別上已驗證的來源，且已知的正數缺口計數須等於新來源的預期計數。原始資訊清單與分頁證明會保持不變。未知計數、已變更的指紋、相互競爭的還原作業以及已過期紀錄皆無法關閉缺口。只有包含所有預期資料列與正確雜湊鏈的最終交易，才會公開獨立的還原證明。這些屬於經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存已排序的分頁雜湊與提交結果。它們獨立且具檢查碼的遷移歷史紀錄使用 Omnitron/Titan/Kysera 執行器。分頁會構成一條雜湊鏈，其最終摘要與總資料列數必須符合來源資訊清單。遺失的回應可以重播相同分頁；若資料遭到變更、雜湊鏈斷裂或識別衝突，交易便會失敗。部分匯入仍會明確標示為部分完成。正常擷取、即時量測計、來源計數器與應用程式擁有權皆不受影響。

可使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據之前的歷史紀錄 · 涵蓋範圍與缺口**。兩者皆會讀取相同的 `history` DTO：來源時間範圍、已檢查／預期資料列、現有／已還原計數、驗證時間、保留的時間戳記精度與明確的缺口。已還原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立的來源 ID；未解決的缺口則會持續顯示。已驗證的來源範圍並不代表更早的歷史紀錄也獲得認證。未知數量的遺漏資料列仍會維持未知狀態；空的佇列無法將其變為零。

修復期間請遵守已設定的保留原則。指標還原會拒絕超過其歷史紀錄保留期限的資料點。超出所選日誌保留期限的遺漏日誌會計為 `expiredRows` 並保留在已保存的來源封存檔中；不會僅為了再次被修剪而重新插入。提交證明描述的是特定時間點的稽核結果，而非永久保留每一筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份複本。

### 可重現的原生節點套件組合 {#reproducible-native-node-bundles}

在執行中版本的旁邊準備原生背景服務更新。包含 `package-lock.json` 的套件組合會使用 `npm ci --omit=dev` 進行安裝；安裝程式在發布候選目錄之前，會拒絕該鎖定檔案的任何變更。不含鎖定檔案的較舊套件組合會保留其安裝路徑，但其間接相依性版本並未凍結。準備可重複的機群部署時，請包含並驗證鎖定檔案。

安裝與啟用是分開進行的。安裝作業會驗證封存檔雜湊、安裝至全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時會驗證其完整的安裝收據。它不會就地修復正在執行的版本。原生相依性必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 凍結執行時期並非 Linux 套件組合。

若背景服務仍擁有應用程式程序，完整的節點更新就需要進行受控重啟。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則、目前架構版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依性是否獨立，或提供可逆的架構繫結契約。在維護前，請先在隔離複本上驗證候選繫結以及先前繫結的還原作業。在回復期間保留應用程式版本、憑證與資料；切勿將舊的複寫資料庫還原覆蓋在備份後收集的項目之上。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 可執行檔、預先載入引數、工作目錄與私有環境，讀取先前線上應用程式的磁碟上啟動宣告。若讀取失敗，系統會在任何程序停止或相依性重新繫結前拒絕轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或還原收據。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態契約涵蓋。此讀取作業的總期限為兩分鐘。這項作業會針對目前的應用程式繫結驗證載入器，但不能取代在隔離複本上測試候選繫結的步驟。

讀取宣告並不會匯入每一個背景工作程式模組。在切換隔離或釘選的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊與原生擴充元件。即使 Node 擁有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依性仍是 npm 套件；以內建模組替代的資訊清單雖然能通過雜湊檢查，但在匯入如 `process/` 時將會失敗。請將每個註冊項目的驗證器與相依性快照連同其成品一併保存，並在停止應用程式前拒絕不完整的快照。

每次僅更新一個節點。在繼續下一個節點之前，請驗證每個先前執行中應用程式的健康狀態、RPC 驗證與複寫進度。僅有執行中的背景服務不足以滿足此檢查。[後端交接工作流程](./backend-handoff.md) 僅在另行準備好常駐擁有者轉換之後才會生效；一般的套件組合升級不會在背景靜默變更程序擁有權或系統帳號。

### 滾動升級與資料庫更換 {#rolling-upgrades-and-database-replacement}

主節點與一般節點可獨立進行升級。新版主節點會附加帶有 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略此額外欄位。新版節點仍會接受舊版確認訊息，並將其記錄為未驗證。僅推送至自訂接收器的背景工作程式，在升級其控制器之前必須支援已驗證的拉取機制。在推進部署進度之前，請確認已取得最新的網狀網路狀態與新的收據。

在 SQLite 遷移期間，現有的待處理 ID 會保持不變。新附加的項目會在傳輸層上使用持久性的隨機緩衝區時期（epoch）與序列。因此，新的本機資料庫不會在主節點帳本中與先前資料庫的 ID 發生衝突。來自其他時期的收據將會被拒絕。還原資料庫快照並不等同於建立新的資料庫：請將其完整狀態一併還原，並與主節點協調重播作業。切勿手動複製資料表或重設序列。

SQLite 證據使用以 Titan 與 Kysera 為後盾的公開 Omnitron 遷移執行器。結構描述變更與遷移歷史紀錄會一併提交。此遷移屬於附加式，且沒有破壞性的自動回復機制。較舊的主節點可以確認新版節點批次，但其收據仍會維持未驗證狀態。當節點開始發出時期限定的 ID 之後，降級其二進位檔需要明確的相容性計畫：較舊的產生器會退回使用數值 ID，並可能以不同的帳本金鑰重新傳送待處理項目。後端相容性檢查涵蓋主節點與本機節點的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄紀錄。去重複帳本具有保留時間視窗；它並非無限期的精確一次封存檔。

## 交付 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可以在現有服務持續運作的同時，接收經檢定合格的操作器與主機計畫。請將交付與啟用視為各自獨立的核准流程。請使用管理員帳號，並為每台主機保留原始收件匣 ID、資訊清單摘要以及審查記錄。

| 階段 | 指令 | 應保留的憑證 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 釘選的管理員註冊資料。此指令會讀取控制器記錄，而不會聯繫節點。 |
| 准入接收器封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查記錄，以及獨立的資格檢定證明。 |
| 繫結接收器 | `omnitron fleet rollout import-receiver <binding>` | 所選接收者的本機收件匣 ID 與資訊清單。 |
| 安裝接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回摘要。`install` 與 `inspect` 需要該摘要與原始資訊清單。傳輸前與解壓後的磁碟空間預算會在 `/root` 與 `/root/.omnitron-maintenance/runtime/releases` 上保留 `runtimeReserveBytes`（容量的 1/64，即 1–8 GiB），外加封存檔、驗證器、來源、複本與捨入緩衝空間。已確認的複製前保留空間拒絕會記錄為 `runtime-copy-refused`（`copy-refused.json`，稽核狀態 `refused-before-copy`）；結果未知的空插槽則會記錄為 `passive-receiver-vacancy`（`replayAuthorized: false`）。若要完成未解決的被動接收器而不重播原始安裝，請搭配獨立已安裝的檢查器使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...`。安裝作業不會變更目前的執行時期選取項目。 |
| 匯入操作器或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次交付皆具備獨立的本機收件匣與資訊清單。 |
| 交付輸入內容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 請保留來自 `review` 的接收者摘要。將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。核心目錄暫存（`stageCatalogRuntime`）會透過標準輸入重複使用已驗證被動接收器所保留的 `runtime.tgz`，無須重新上傳相同的位元組。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 請使用 **plan** 收件匣、其資訊清單、接收者審查記錄與原生選取修訂版。核准前請先檢查傳回的堆疊以及應用程式與容器數量。 |
| 觀察或封緘直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` 會驗證保留的執行時期預覽與已儲存的回滾開機狀態（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 在失敗時會呈現單一有界限的 `refusal-<hostReview>-<uuid>.json` 診斷資訊，而不會重複執行 prepare；`observe-external --review <sha256>` 會使用主機已接受的 `runtime update status --journal` 收據摘要，在未嘗試執行的 schema-5 計畫上對帳獨立完成的直接安裝；`system-seal`（或 `xec update seal-deploy`）會透過獨立已驗證的操作器封緘未確認的直接準備作業，而不會啟動替換。 |
| Linux 使用者管理員配對 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 唯讀註冊（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、放置經檢定合格的使用者管理員操作器封存檔（`xec host-operator --user-pair`）、觀察與交付 `userDeploymentPolicy` schema-1 計畫，以及執行或觀察已核准的常駐 user-pair 指令（搭配 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

上述皆為指令名稱。請使用已釘選 CLI 的 `--help` 查看所需的輸入項目。只有轉換作業的 `apply` 才能請求已審查的切換。`apply` 與 `recover` 除了需在 `--recipient-review` 中提供接收者摘要外，亦須在 `--review` 中提供原始準備摘要。

若要在 Linux systemd（包含 systemd 249，使用字面 `systemd-run` 參數）上對所有三個角色執行無人值守的直接冷替換 A→C，當候選版本 C 宣告 `directPairRestartProtocol: 1`（於 Node `22.23.4` 或 `24.10.0` 上透過兩份連續原生建置收據 `[A, C]` 檢定合格，並演練在至少 30 秒內連續 3 次健康檢查失敗後的自動回滾）時，請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。`xec update deploy` 會將 `acceptedUnits`（擁有者／守護者單元 SHA-256 指紋）保存至 `operation.json` 以供下次原則註冊使用，支援在原則中使用 `releaseTrees` 於暫存前、接受時與回滾時驗證已核准的應用程式樹狀結構遷移，並僅在持久接受後清理已驗證的重複收件匣 `runtime.tgz` 檔案（而具 `receiverRetentionProtocol: 1` 的一般後繼接收器安裝僅會在剩餘足夠 RPC 預算時，於租約期間內汰除前一次上傳的重複 `source/` 與 `runtime.tgz`，絕不會在 `inspect` 時執行）。在傳輸大型產物前，請使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]` 檢查已配置的主機磁碟使用量（此指令會產生唯讀的 Pipeline，在執行有界限且閒置優先權的 GNU `du` 之前先檢查 SSH 釘選）。針對 Linux 使用者管理員主機（`kind: 'user'`），請使用 `omnitron --json fleet rollout user-enrollment <file>` 以唯讀方式檢查已註冊的主機，透過 `xec host-operator <commit> ... --user-pair` 將已驗證的操作器封存檔註冊於 `$OMNITRON_HOME/user-pair-operators/<review>` 下，並執行 `xec update deploy <policy>` 以進行單次審查的後端暫存、版本／接收者釘選的閘道保留／驗證／釋放（`omnitron stack maintenance --user-hold <hex>`）、常駐 user-pair 交接（`verifyManagedBoot`），以及在接受後汰除最多一個先前已退役且失效的安裝程式之未發佈 `.install-<token>` 複本。使用 `xec update fetch <commit> ... --baseline-catalog <file>` 將封存檔下載作業與針對已審查 `NATIVE.json` 的讀取器鎖定分離；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 封緘未確認的直接準備作業而不重播它；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 在已接受直接安裝或已驗證歷史遷移（絕非不確定的 apply）之後汰除本機日誌中過時的 `pending: 'prepare'` 項目；並使用 `xec host-client` 產生 `0700` 啟動器，透過 `runuser` 卸除 root 權限以執行服務帳號所選取的 CLI。

**如果遺失回覆**，請保留相同的收件匣。對於接收器安裝，請使用 `receiver inspect`。對於被動交付，請比對 `delivery inbox-status` 與 `delivery inspect`。對於轉換作業，請先檢查 `system-transition status` / `observe` 以及原始的執行個體與操作器收據，再考慮進行復原。傳送另一個 apply 請求可能會中斷已在進行中的切換作業。

### 主機接手流程 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳號與實體執行個體；`omnitron service receiver-completion` 與 `omnitron service receiver-retention` 會處理被動接收器完成與前次上傳的清理作業；`omnitron service system-preview` 會在服務帳號下同時讀取保留的執行時期預覽與已儲存的回滾開機檢查；而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）則負責監督經審查的 systemd 配對轉換（並由隱藏的 `omnitron service system-seal` 封緘未確認的直接準備作業）。針對 Linux 使用者管理員主機，`omnitron service user-enrollment`（唯讀）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）以及隱藏的 `omnitron service user-pair-maintenance` 背景工作程式會處理唯讀註冊、租約操作器放置、計畫繫結、閘道保留與單次執行。主機端對帳可檢查遭中斷的操作。外部替換後的前進開機需要獨立的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作程式，請勿手動呼叫。

請參閱 [0.4.48 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md)、[接收器完成指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md)與[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)，以瞭解資格檢定輸入、准入條件、複本容量原則與復原程序。

### 叢集容量與滾動准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），即可計算所需的複本數（依據尖峰連線數、每秒尖峰請求數與餘裕空間計算 `serving + reserveNodes`）與選用的最低主機成本。若剩餘的其他就緒主機（觀測時間 `<= 30s`）少於 `required - 1` 台，滾動叢集部署會自動暫停，並優先處理遷移擁有者，其次為已確認的空插槽或已停止的插槽，並在進行逐節點選取之前先釘選全堆疊的 Redis 資料庫配置。請使用 `omnitron topology capacity <project> <stack> [--draft]` 檢查並暫存新增項目。

## 多區域模式 {#multi-region-patterns}

每個獨立區域請使用不同的叢集 ID 與授權資料庫。單一跨區域控制平面要求每個參與者都能在其租約預算內連線到同一個可寫入的主節點。獨立管理的節點無須加入叢集，即可使用機群清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本機期限到期時，發生網路分割的控制器會失去其可用授權。無法讀取權威主節點的背景工作程式會拒絕新的停止效應。可讀取的待命節點無法授權停止作業。在資料庫復原之後，請將還原的租約歷史記錄與接收者所接受的紀元（epoch）進行比對。較舊的紀元或相同紀元下的衝突實體化（incarnation）皆需要進行對帳。在重試部分失敗的操作之前，請保留現有的應用程式擁有者並檢查節點收據。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機群成員與保留狀態 | `omnitron fleet list` |
| 設定放置保留（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線的已排空成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 單一節點連線能力 | `omnitron node check <id>` |
| 警示交付演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 對帳背景工作程式指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀況 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將先前觀察到的領導者視為後續操作效果的授權。** 必須在資料庫交易或遠端接收端點驗證目前的 epoch。
- **為同一個協調命名空間內的控制器使用各自獨立的資料庫。** 所有競爭者都必須使用單一可寫入的授權來源，且其復原程序必須能保留 epoch。
- **將舊版對等節點投票機制與 PostgreSQL 租約混用。** 在開放接受協調工作之前，請先透過經過審核的計畫轉換所有已啟用的參與者。
- **刪除已過期的租約資料列。** 這會重設 fencing epoch；請在不刪除歷史紀錄的情況下釋放擁有權。
- **無上限的連線池／鎖定等待。** 請設定有限的連線池取得期限；租約操作本身已限制 SQL 陳述式與鎖定等待時間。
- **將 `OmnitronSync` 當成低延遲 RPC 使用。** 它屬於批次複寫機制，標稱的主節點拉取週期為 15 秒。若需要即時的跨常駐程式協調，請對相關服務使用直接 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並預期變更會傳播出去。** 從屬節點位於主節點設定的下游，本地編輯會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集子系統在整體中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [常駐程式](./daemon.md#daemon-configuration) — 叢集設定欄位
