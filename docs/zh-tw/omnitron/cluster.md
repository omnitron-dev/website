---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron — 領袖選舉、狀態複寫與機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# 叢集 + 機群 {#cluster-fleet}

當您在多於一個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領袖選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點操作人員可以略過 — 若未設定 `cluster.enabled: true` 或未註冊機群節點，這些功能都不會執行。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 進行驗證。

如需關於擁有者（owner）、守護者（guardian）、節點拓撲與 Console 術語的視覺化介紹，請參閱[架構指南](./architecture.md)。

## 兩種角色、兩層架構 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集 | 少數守護程式之間的領袖 / 跟隨者角色 | `OmnitronCluster` |
| 機群 | 節點清冊、跨節點機群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 狀態同步 | 守護程式之間的批次複寫 | `OmnitronSync` |

處於 `role: master` 的守護程式即為控制平面。處於 `role: slave` 的守護程式會自主運行，並透過 `OmnitronSync` 同步回主節點。選用的叢集協調機制會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 適用情境 {#when-to-use-what}

| 配置方式 | 使用方案 |
| ----- | --- |
| 單機部署，無需高可用性 | 兩者皆不需使用 — 預設 `role: master`，無叢集 |
| 多台機器，無領袖概念（各守護程式獨立運作） | 機群 — 註冊節點並進行跨節點查詢 |
| 需要共享權威觀察的多個控制器 | 選用 PostgreSQL 租約協調；外部效應仍需接收端隔離（fencing） |
| 多區域部署，自主邊緣節點同步至中央主節點 | 機群 + 主從角色模式（不需叢集） |

## 以 PostgreSQL 為權威的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現在使用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 中的每一列會記錄控制器身分、每個處理程序生命週期的新實例代號（incarnation）、持久化的十進位紀元（epoch），以及由 PostgreSQL 量測的到期時間。遷移 `016_cluster_lease` 會透過 Omnitron 的遷移外觀（facade）建立此資料表。該提供者不會在啟動期間建立資料表。

這取代了先前的對等選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 不再是 RPC 方法。遠端呼叫端無法自行宣告為領袖、變更任期或抑制選舉。其餘所有叢集 RPC 方法皆需要經過驗證的授權。

租約的取得與續約會同步提交。競爭者透過同一個資料庫資料列進行序列化；釋放租約時會保留紀元而非將其刪除。新的擁有者會取得更高的紀元。已過期的授權無法續約，且舊擁有者無法釋放其繼任者的租約。十進位字串可保留超出 JavaScript 安全整數範圍的紀元值。

PostgreSQL 提供了[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)以及[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者都必須使用同一個可寫入的資料庫，且其復原/容錯移轉原則必須保留已提交的紀元。這是一種以資料庫為後端的協調機制，而非獨立的 Raft 法定人數（quorum）或複寫的 Omnitron 指令日誌。

### 授權與效應隔離 {#authority-and-effect-fencing}

背景工作節點（worker）只有在驗證控制器的 Ed25519 簽章，並讀取可寫入 PostgreSQL 主節點上的目前租約後，才會准許受管堆疊的停止操作。經簽署的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、擁有者修訂版、應用程式世代、不可變容器 ID 與到期時間。背景工作節點會在其持久化狀態中記住已接受的最高紀元，並在應用程式關閉、基礎設施除役與容器移除之間再次檢查授權。若租約遺失，可能會導致部分停止的狀態。請繼續前先檢查每個節點的結果，並向目前的領袖取得新的計畫。在移轉前已准許的工作仍可完成；無法連線的節點則會保持未確認狀態。

對於同一個 PostgreSQL 交易內的效應，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原操作會將最後一次節點停止、應用程式世代、保留的發行版本、啟動組態與配置繫結至新的已簽署操作。每個節點在開啟其擁有者之前以及派發每次啟動之前，都會檢查即時租約。已經准許的啟動可能會跨越領袖移轉而完成；後續的啟動則需要目前的授權。復原計畫具有五分鐘的准許時間窗。新部署與基礎設施佈建需要獨立的接收端配接器。請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外需要由資料服務強制執行的隔離機制。請參閱[交付閘門](./release-readiness.md)。

控制器會從送出資料庫請求**之前**開始計算本機新鮮度界限，並使用單調時間（monotonic time）與針對主機休眠的牆上時鐘到期保護機制（並在延長租約前檢查 `NodeLease.authorizeRenewal`）。延遲的回覆無法啟動新的完整生命週期。資料庫故障、失去續約或確認過期都會使控制器轉為跟隨者。在關機或操作人員要求主動退位（step-down）之後，待處理的請求無法使它重新恢復領袖身分。

### 註冊控制器或背景工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移 `016_cluster_lease` 套用至共享的權威資料庫。在守護程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。為控制器授予 `titan_database_leases` 上的 `SELECT`、`INSERT` 與 `UPDATE` 權限；背景工作節點僅需 `SELECT` 權限。遠端連線需要設定 `sslmode=verify-full`。請使用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。所有參與者請使用相同的叢集 ID，並為每個安裝執行個體指派唯一且穩定的接收端 ID。在其堆疊拓撲中固定每個目標對應的 `nodeId`。節點的位址可以獨立於接受配置的身分之外進行變更。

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

兩個時間欄位皆為選填。每次租約必須涵蓋至少三個心跳間隔。控制器還需要一個本機機群身分以進行選舉。背景工作節點的持久化註冊在重新啟動時會拒絕缺少組態或不同的身分。一般的單控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效應 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調狀態、授權原因、紀元、觀察到的領袖與租約新鮮度 |
| `stepDown()` | administrator | 在本機降級、釋放此紀元，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化腳本中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的背景工作節點與獨立守護程式。背景工作節點會回報其已註冊的身分。沒有診斷服務的舊版對等節點會產生未知的參與狀態與非零的 CLI 結束狀態碼。復原前檢查（preflight）會分開檢查處理程序擁有者的能力與保留的證據。
`term` 為十進位紀元字串，若未觀察到任何授權則為 `null`。過期的觀察結果沒有 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 會回報與回傳至 Console 節點診斷畫面相同的授權與原因。

如果無法確認租約釋放，主動退位（step-down）會回報失敗；本機控制器仍維持降級狀態，而資料庫租約會正常過期。它絕不會聲稱另一個控制器已經接管。處理程序關機也會在釋放授權前使待處理的取得/續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備累加式的結構描述（schema）擴充並保留經過驗證的回滾（rollback）成品。現有的 master/slave 處理程序不需要啟用叢集協調。切勿在已啟用的控制平面中混用舊版對等選舉控制器與租約控制器：在准許新的協調模式之前，請先在所有參與者上停用舊版選舉。單靠此變更既不會轉移執行中的工作負載，也不代表有狀態的容錯移轉已具備安全性。

## 組態同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，守護程式會建立一個組態雜湊追蹤器。該追蹤器提供比對與同步輔助程式。控制器之間生態系檔案的自動分發並未整合至守護程式啟動流程中。請在每個控制器上獨立佈建經過審查的宣告檔案。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

與叢集不同，機群是任意一組已註冊的節點；它們不需要進行領袖選舉。

| 方法 | 權限 | 效應 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙整的健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級 / 降級 |
| `drainNode({nodeId})` | operator | 設定端點配置暫停（`{ success, drainRevision }`）；執行中的處理程序仍保持啟動 |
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

`FleetSummary` 也會在線上/離線數量旁回報 `drainingNodes`。排空（draining）會在該確切端點（不分大小寫的 `host` 加上 `port`）上設定准許暫停，使新的配置跳過該端點，同時執行中的工作負載會保持上線，直到明確遷移或停止為止。

### 機群存活性 {#fleet-liveness}

主排程器會依設定的健康檢查間隔更新自身已註冊的資料列。遠端健康狀態與連線能力來自針對已註冊節點的檢查及經過驗證的網狀（mesh）觀察結果。呼叫端無法僅透過提供 ID 來更新任意節點的存活性。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 驅動（預設為 `90_000 ms`）。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存即時登錄資訊；`OmnitronNodes` 則保存**已註冊清冊**（宣告的節點、SSH 憑證、健康歷史記錄）。兩者有所重疊，但服務於不同目的。

主要方法類別：

- **清冊**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史記錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 逾時設定）。
- **Linux 推出與註冊（admin）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、預覽、轉換與使用者配對操作（共計 56 個公開方法）。

### 運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分桶的歷史健康狀態。Web 應用程式會使用此資料來顯示綠/黃/紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每桶 5 分鐘） |

每個時間桶會將 ping / omnitron 的運作時間回報為 `0.0–1.0` 的百分比。（守護程式的健康監控背景工作程式會保留較長的時間窗 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — 但這些設定控制的是檢查資料的儲存，而非此方法的預設時間窗。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從複寫機制。從節點會在本地收集指標、日誌、追蹤與警報事件。主節點每 15 秒透過經過驗證的 Netron 連線拉取批次資料、進行擷取寫入，然後確認已接受、重複或明確捨棄的 ID。失敗的項目會維持待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從節點端：不等待週期性同步直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 不可分割地釋放 ID，並記錄其已認可、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 測得的佇列位元組數／存活時間、持久收據歷史、連續進度與已記錄的遺失 |

針對保留的歷史紀錄，請透過[控制器對帳](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。
僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警報傳遞演練](./observability.md#alert-drill)的 Worker 端功能。

### 連線憑證 {#connection-credentials}

對於已註冊的節點，控制器一律會開啟通往常駐程式的 Xec SSH 通道，並僅向數值型迴路監聽器出示其持有者權杖（bearer token）。僅可連線的公開 TCP 連接埠只允許存活度探測。內建的網狀網路撥號器會為每個節點簽發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron 對等端（peer）上更新該憑證，同時合併並行呼叫與心跳讀取。SSH 通道與執行中的作業皆會維持不變。節點會在每次呼叫時獨立檢查已簽章的身分及其到期時間。

憑證更新有十秒的期限。若失敗，會阻止等待中的作業派發，並改用新憑證重新連線；不會重播應用程式的變更操作。遭拒絕的簽章會清除快取的節點簽章密鑰，而傳輸逾時則不會判定密鑰有誤。網狀網路狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不包含憑證內容本身。CLI 與 Console 會將已過期的身分與健全的已驗證連線區分開來。

在導入逐次呼叫的權杖到期機制時，請先更新主節點再更新其他節點：較舊的主節點無法更新已准入對等端的身分。自訂撥號器可以提供 `refreshCredential` 與 `expiresAt`；不可更新的憑證在到期後需要重新建立連線。純未經驗證的連線僅能探測存活度，無法進行複寫。

網狀網路驗證要求遠端常駐程式確認具備有限效期的 `service_role` 主體（principal）。Ping 僅能證明可達性。讀取發佈版本以進行准入判斷、輪詢寄件匣與發出命令，全都需要經過驗證的對等端。若有多個已註冊的節點 ID 指向同一個常駐程式位址，該位址將無法用於控制操作，直到註冊關係明確為止。

堆疊部署會使用與網狀網路相同的已註冊常駐程式主機、連接埠與選用的節點 ID。登錄檔或信任存放區失敗會在 SSH 派發前中止部署。

進行 SSH 引導時，請先將觀測到的主機指紋與獨立信任的複本進行比對，再予以核准。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選（pin）。若無釘選，Xec 會要求控制器帳號的 `known_hosts` 中必須已有相符項目。新機器必須先有明確的信任決定，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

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
- 從節點會將已啟用的資料類別緩衝在本地 SQLite WAL 中，並設定 `synchronous=FULL`。當達到設定的位元組預算上限時，可能會逐出最舊的未傳遞項目；這些遺失都會被記錄下來。
- 主節點拉取會在通過驗證重新連線後恢復；失敗的項目會繼續保留在緩衝區中。
- 連線重試採用指數退避；應用程式行程會繼續獨立運作。
- 冪等批次 — 可安全重試。
- 衝突解決：設定方面以主節點時間戳記為準；從節點資料則為僅限附加（append-only）。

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

若主節點離線，從節點上的應用程式仍會繼續獨立運作。複寫機制最多會保留達所設定緩衝區預算上限的資料。當主節點恢復連線時，待處理資料會在後續的掃描週期中排空；狀態資訊亦會保留任何資料遺失的證據。

### 分別解讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資訊透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點使用相同的解讀邏輯：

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

已連線的 RPC 通道僅能證明可達性，不代表複寫正常運作。主節點必須先取得最新的狀態，才會回報進度。空佇列代表已排空；有近期確認且佇列停留時間短代表進度同步中。較舊的待處理資料代表正在追趕中，而缺乏近期確認的佇列則代表落後中。持續時間皆在來源節點上量測，因此主機時鐘偏差不會產生虛假的延遲。

新節點會回報精確的 UTF-8 負載位元組數。`bufferSize` 涵蓋待處理的負載；`retainedBufferSize` 則同時包含等待保留期限屆滿的已釋放項目。兩者皆非 SQLite、其索引或 WAL 的檔案系統大小。由交易觸發程序維護的單例搭配索引搜尋，可在每次輪詢時提供狀態，無須掃描整個佇列。舊版結構描述則使用實測的後備方案。

選用的 `evidence` 物件可在常駐程式替換與一般保留週期後留存：

| 欄位 | 含義 |
| ----- | ------- |
| `epoch`、`since`、`firstTrackedId` | 已記錄歷史的範圍；對於更早的資料不做任何保證推論 |
| `producedThrough` | 此緩衝區中產生的最高本地序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含已捨棄或已逐出的項目 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久負載收據；會在待處理、未驗證或遺失的項目處停止 |
| `committedRows` | 經由初始資料庫認可或後續負載綁定對帳所確認的項目 |
| `discardedRows` | 在記錄拒絕原因後釋放的永久遭拒項目 |
| `unverifiedRows` | 缺乏持久負載證明的已釋放項目 |
| `evictedRows` | 因本地緩衝區上限而移除的未傳遞項目 |
| `lastCommittedAt`、`lastLossAt` | 已確認認可與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

為零的 `unverifiedRows` 計數涵蓋自 `firstTrackedId` 起的此記錄時期（epoch）。較舊的緩衝列可能會有 `syncOutcome = NULL`，因為當時的接收端早於收據記帳機制的導入。這種缺失既不代表已持久化也不代表已遺失；它們位於此對帳邊界之外，不會被靜默認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個受追蹤項目之前的邊界，表示尚未證實任何連續收據。計數器適用於所宣告的追蹤時期。即使佇列變空，遺失紀錄仍會保持可見；重新啟動或保留清理作業不得將其抹除。

主節點會在與資料相同的交易中持久化每筆收據的結果。遺失的回覆與重複的批次都會保留該結果：先前已捨棄的項目永遠不會變成已認可的重複資料。若記錄捨棄結果失敗，來源端會讓該項目維持待處理狀態。自遷移 `015_persistent_metrics` 起，指標會透過 Titan 的 PostgreSQL 配接器在同一筆交易中寫入。因此，成功的收據能同時證明負載與其帳本項目皆已認可。原始量測時間戳記與經過驗證的來源節點也會一併保留。

在已更新的從節點常駐程式上，Titan 的 SQLite 配接器會在單一交易中同時寫入圖表歷史與複寫寄件匣（outbox）。若寄件匣寫入失敗，兩者皆會回溯；使用相同樣本 ID 進行重試時，不會重複排入佇列。這取代了可能會略過延遲樣本的輪詢浮水印機制。圖表保留清理永遠不會移除尚未傳遞的寄件匣項目。

歷史的 `unverifiedRows` 不會因升級而自動獲得提升。較舊的記憶體內目的地可能曾接收數值，但未將原始樣本持久化。較舊的節點可立即接收新的持久收據，但仍須更新其自身的後端，才能具備不可分割的本地寄件匣功能。緩衝區上限與已知遺失計數器會繼續適用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可檢查已保留且已釋放的指標項目。若打算修復所識別出的歷史資料，請加上 `--restore`。分頁會受到項目數與位元組數上限的限制，並固定來源時期／邊界，同時傳回鍵集游標。正常的收集與複寫作業會繼續獨立運作。

僅當指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，樣本才算匹配。重新取樣的圖表並非精確的來源樣本。以不同內容重複使用同一身分將會導致交易失敗。遺失的歷史紀錄會使用與正常擷取寫入相同的穩定樣本身分及 Titan PostgreSQL 配接器來進行還原。還原舊資料點不會覆寫最新的量測值。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、負載雜湊、樣本身分、來源時期、原始帳本結果、收據 ID 與驗證時間。已還原的樣本、證明與摘要計數器會一起認可。原始的 `sync_ingested` 宣告會被保留：今日進行的修復並不能證明舊版接收端在最初傳遞時曾認可過資料。

在來源端，證明必須與仍保留著的不可變負載及時期相符。其日誌記錄、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在單一 SQLite WAL/FULL 交易中認可。確認動作會在讀取來源快照前先保留 SQLite 寫入器，因此並行的即時擷取寫入不會使延遲的讀取升級寫入（read-to-write upgrade）失效。原始的 `syncOutcome` 與 `syncedAt` 維持不變。重複的分頁與遺失的回應不會將同一個項目重複計數或還原兩次。失敗後請使用相同游標重試；無須重設佇列或還原資料庫。其他資料類別、已修剪的負載、遭拒的項目、衝突的內容以及不同時期皆無法透過此指標復原路徑獲得認證。

此選用日誌擁有自身附帶總和檢查碼的 `sync_reconciliation_migrations` 歷史紀錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩張資料表，並維持核心登錄檔不變。使用相同程式碼建置並經過審查的 Worker 可與執行中的常駐程式並行運作以對舊節點進行對帳，無須變更應用程式擁有權或服務單元。請釘選並驗證該 Worker，使用節點現有的原生相依套件，並先以較舊的執行時期測試重新開啟其資料庫。一般的 CLI 使用 RPC，絕不會隱含安裝 Worker。

還原作業會遵守 `monitoring.metrics.historyMaxAge`；在保留期後已遺失的先前已認可資料不會被靜默恢復。證明僅記錄過去的認可事實，不代表負載無限期保留或複本／備份可用性。證明日誌會獨立於圖表與佇列保留機制之外保留雜湊與身分資訊，而不保存完整負載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，可能停留在先前的邊界上；僅當所有缺口皆已釐清且無任何已知遺失時，才會推進跨越該不確定區間。CLI 與 Console 會將已驗證／已還原計數與未解決的歷史區分開來；無法讀取的證明日誌仍會顯示為明確的診斷錯誤。

### 傳遞收據前的歷史資料 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久性傳遞證明。一般的 `node reconcile` 指令會刻意停留在已追蹤的邊界內。另外進行的保留歷史稽核，可以在不改寫原始聲明或將該邊界往回移動的情況下，確認目前已存在哪些資料。

復原舊版歷史資料時，請依下列順序進行：

1. 在佇列保留機制移除更多證據前，先在原始節點上保留一致的 SQLite 快照。清點較舊的快照與 PostgreSQL 備份；排除驗證用資料庫與合成的冒煙測試紀錄。
2. 根據完整內容驗證重疊的來源身分。依原始緩衝區序列或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊值、確切時間邊界、資料列數以及任何遺漏的序列範圍。
3. 將有界限的頁面與目的地進行比對檢查。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。經重新取樣的測量計（gauge）並非原始量測值。舊版 SQLite 日誌僅保留至毫秒，而非其傳輸的微秒序列：請以保留的精度進行比對，包含所有結構化欄位以及相同紀錄的數量。
4. 僅還原遺漏且符合資格的紀錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料（payload）、頁面證明與進度計數器會搭配持久性 PostgreSQL 設定一同提交。在經過審查的維護工作器中，保持明確的已驗證傳輸、原生執行時期與記憶體／頁面預算。守護進程永遠不會隱含安裝或執行這類工作器。
5. 復原完成後，再次執行唯讀內容比對。保留快照與稽核報告，包含任何未解決的範圍或精度限制。

原始檔案可以提供資料庫快照中所欠缺的額外事件。請在主機上保留原始檔案，包含作用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記與明確事件身分的紀錄。插入前請同時檢查完整結構化內容以及現有事件的時間與訊息：中繼資料不相符屬於明確的未解決案例，而非允許新增重複項或覆寫舊資料列。將無日期的資料行與不完整的多行紀錄封存保留；實體行數並不代表遺失的事件數。

時間／訊息衝突只能透過額外的身分證據來解決。例如，兩筆相鄰的生命週期紀錄可能在同一毫秒內列出不同的 `workerId` 值。在將其視為兩個獨立事件前，請先比對原始資料行、其雜湊值與所有儲存的欄位。單憑不同的中繼資料值，並無法判定該事件是遺漏，還是同一事件遭到轉換。

將經過審查的復原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已經過驗證的來源，且其已知正數缺口計數等於新來源的預期計數。原始資訊清單與頁面證明保持不變。未知的計數、已變更的指紋、相互競爭的復原以及過期紀錄都無法關閉缺口。只有包含每一筆預期資料列與正確雜湊鏈的最終交易，才會公開這份獨立的復原證明。這些是經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的頁面雜湊與提交結果。它們獨立且具檢查碼的遷移歷史使用 Omnitron／Titan／Kysera 執行器。頁面會形成一條雜湊鏈，其最終摘要與總資料列數必須符合來源資訊清單。遺失的回應可以重播同一頁面；已變更的資料、中斷的雜湊鏈或衝突的身分則會使交易失敗。部分匯入會明確保持為部分狀態。正常的擷取、即時測量計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據前歷史 · 涵蓋範圍與缺口**（History before receipts · coverage and gaps）。兩者都會讀取相同的 `history` DTO：來源時間邊界、已檢查／預期資料列、現存／已還原計數、驗證時間、保留的時間戳記精度以及明確的缺口。已復原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立的來源 ID；未解決的缺口仍會保持可見。經驗證的來源範圍並不會認證更早期的歷史資料。未知數量的遺漏資料列仍會維持未知；空佇列無法將其轉為零。

修復期間請遵守已設定的保留原則。指標復原會拒絕超出其歷史視界（horizon）的資料點。超出所選日誌視界的遺漏日誌會計入 `expiredRows`，並保留於已保存的來源封存中；不會為了再次被修剪而重新插入。提交證明描述的是特定時間點的稽核，而非永久保留每一筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份複本。

### 可重現的原生節點套件包 {#reproducible-native-node-bundles}

在執行中版本旁準備原生守護進程更新。包含 `package-lock.json` 的套件包會使用 `npm ci --omit=dev` 安裝；安裝程式會在發布候選目錄前拒絕該鎖定檔案的任何變更。不包含鎖定檔案的較舊套件包會保留其安裝路徑，但其傳遞相依套件版本並未凍結。準備可重複的機群推出時，請包含並驗證鎖定檔案。

安裝與啟用是分開的。安裝會驗證封存檔雜湊、安裝到全新的同層目錄、執行其 CLI，並記錄產生的相依性樹。重複使用該版本時，會驗證其完整的安裝收據。它不會就地修復執行中的發行版本。原生相依套件必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 的凍結執行時期並非 Linux 套件包。

仍擁有應用程式進程的守護進程需要受控重啟，才能進行完整的節點更新。請先擷取確切的執行中與已停止應用程式清查、專案開機原則、目前框架版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆的框架繫結契約。進行維護前，請先在隔離複本上驗證候選繫結以及先前繫結的還原。回滾期間請保留應用程式發行版本、憑證與資料；切勿將舊的複寫資料庫還原覆蓋至備份後收集的項目上。

在啟用前，Omnitron 會使用候選版本的隔離讀取器、服務中的 Node 可執行檔、預載參數、工作目錄與私有環境，讀取先前線上應用程式的磁碟上啟動宣告。讀取失敗會在任何進程停止或相依套件重新繫結前拒絕此次轉換；CLI 與 Console 會收到相同的升級失敗訊息。該環境會保留在節點上，不會寫入清查或復原收據中。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康契約涵蓋。整個讀取作業共有兩分鐘的總期限。這會針對目前的應用程式繫結驗證載入器；但不能取代在隔離複本上測試候選繫結。

宣告讀取並不會匯入每一個工作器模組。在切換隔離或釘選的應用程式執行時期前，請驗證其完整的實體 npm 相依性圖表以及套件雜湊與原生附加元件。即使 Node 具有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依套件仍屬於 npm 套件；以內建模組替代的資訊清單或許能通過雜湊檢查，卻會在諸如 `process/` 的匯入時失敗。請將每筆註冊的驗證器與相依性快照與其成品保存在一起，並在停止應用程式前拒絕不完整的快照。

一次更新一個節點。在移至下一個節點前，請先驗證先前執行中的每個應用程式之健康狀態、RPC 驗證與複寫進度。僅有執行中的守護進程並不足以滿足此項檢查。[後端交接工作流程](./backend-handoff.md)僅在另外準備好常駐擁有者轉換後才會開放使用；一般的套件包升級不會無聲無息地變更進程擁有權或系統帳戶。

### 滾動式升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

獨立升級主節點與節點。新的主節點會附加帶有 `committedIds` 與 `discardedIds` 的版本化收據；舊節點會忽略額外欄位。新節點仍會接受舊的確認訊息，並將其記錄為未驗證。僅推送到自訂接收器的工作器，在升級其控制器前需要先支援已驗證的拉取（pull）。在推進滾動部署前，請確認已取得最新的網格狀態與新收據。

在 SQLite 遷移期間，現有的待處理 ID 會保持不變。新附加的項目會在傳輸層上使用持續性的隨機緩衝區紀元（epoch）與序列。因此，新的本機資料庫不會在主節點帳本中與先前資料庫的 ID 發生衝突。來自另一個紀元的收據會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整個狀態一併還原，並與主節點協調重播。切勿手動複製資料表或重設序列。

SQLite 證據使用由 Titan 與 Kysera 支援的公開 Omnitron 遷移執行器。結構描述變更與遷移歷史會一同提交。此遷移屬於附加式，且沒有具破壞性的自動回滾。較舊的主節點可以確認新的節點批次，但其收據仍會保持未驗證。當節點開始發出含紀元限定的 ID 後，降級其二進位檔需要明確的相容性計畫：較舊的產生器會退回使用數值 ID，並可能以不同的帳本索引鍵重送待處理項目。後端相容性檢查涵蓋主節點與本機節點兩者的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄操作。去重帳本具有保留視窗；它並非無限制的恰一次（exactly-once）封存。

## 交付 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可以在目前服務持續執行的情況下，接收經過驗證的操作員與主機計畫。請將交付與啟用視為獨立的核准步驟。請使用管理員帳號，並為每部主機保留原始收件匣 ID、資訊清單摘要以及審查記錄。

| 階段 | 命令 | 需保留的證據 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 鎖定的管理註冊資訊。此命令會讀取控制器記錄，而不會連線至節點。 |
| 准入接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查與獨立的驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選收件者的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回摘要。`install` 與 `inspect` 需要該摘要以及原始資訊清單。傳輸前與解壓縮後的磁碟區預算會在 `/root` 與 `/root/.omnitron-maintenance/runtime/releases` 上保留 `runtimeReserveBytes`（1/64 容量，1–8 GiB）加上封存檔、驗證器、來源、複本與進位空間（當存在完整磁碟區讀數時，空間不足的拒絕訊息會依角色附加確切的位元組缺口）。已確認的複製前保留空間拒絕會記錄 `runtime-copy-refused`（`copy-refused.json`，稽核記錄 `refused-before-copy`）；結果不明的空插槽則會記錄 `passive-receiver-vacancy`（`replayAuthorized: false`）。請搭配已安裝的獨立檢查器使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...`，以完成未解析的被動接收端，而無需重播原始安裝。淘汰被動接收端上傳會記錄耐久的 `upload-retired.json` 收據，使後續目錄暫存僅在已淘汰的插槽上執行 `verify-tree`，然後再回復為一般目錄傳輸。安裝不會變更目前的執行時期選取狀態。 |
| 匯入操作員或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自獨立的本機收件匣與資訊清單。 |
| 交付輸入資料 | `omnitron fleet rollout delivery <operation> <inboxId>` | 請保留來自 `review` 的收件者摘要，並將其用於 `operator` 或 `plan` 以及後續的 `inbox-status` 或 `inspect`。核心目錄暫存（`stageCatalogRuntime`）會透過 stdin 重複使用已驗證被動接收端所保留的 `runtime.tgz`，而不重新上傳相同的位元組。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 請使用 **plan** 收件匣、其資訊清單、收件者審查摘要與原生選取修訂版本。核准前請檢查傳回的堆疊以及應用程式與容器數量。 |
| 觀察、封存或重新驗證直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` 會驗證保留的執行時期預覽與已儲存的回溯開機設定（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 在失敗時會呈現單一有界限的 `refusal-<hostReview>-<uuid>.json` 診斷資訊，而不重複執行 prepare；`observe-external --review <sha256>` 會使用主機已接受的 `runtime update status --journal` 收據摘要，在未嘗試的 schema-5 計畫上對帳獨立完成的直接安裝；`system-seal`（或 `xec update seal-deploy`）會透過已驗證的獨立操作員封存未確認的直接準備作業，而不啟動替換；`system-revalidate`（或 `xec update revalidate-deploy`）會透過獨立的續期操作員，搭配耐久的嘗試／確認／驗證項目（`node.system-transition.revalidate.<op>`），將已封存的保留堆疊啟動選取項目續期一次。 |
| Linux 使用者管理員配對 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 唯讀註冊（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、放置經過驗證的使用者管理員操作員封存檔（`xec host-operator --user-pair`）、觀察並交付 `userDeploymentPolicy` schema-1 計畫，以及執行或觀察已核准的常駐使用者配對命令（搭配 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

這些皆為命令名稱。請使用鎖定 CLI 的 `--help` 檢視必要輸入參數。
只有轉換程序的 `apply` 才能請求已審查的切換作業。除了 `--recipient-review` 中的收件者摘要之外，`apply` 與 `recover` 皆需要在 `--review` 中提供原始準備摘要。

#### 將空白 Linux 主機啟用為常駐從屬節點 {#commission-empty-linux-slave}

對於尚未安裝任何 Omnitron systemd 服務的新 Linux 主機（系統與使用者 systemd 管理員皆回報缺少 `omnitron-owner.service` 與 `omnitron-daemon.service`），請分三個獨立步驟來啟用已停止的單元配對：

1. 在專屬的非 root 服務帳號下（將 `OMNITRON_HOME` 設為其 `~/.omnitron`），僅檢查並寫入常駐從屬節點原則（包含 `executionHost.enabled: true` 的 `config.json`，並由 `runtime/initial-slave.json` 追蹤）：
   依序執行 `omnitron --json service initialize-system-slave --check` 與 `omnitron --json service initialize-system-slave <review>`。
2. 在同一個專屬帳號下，使用 `omnitron service install --scope system --prepare` 準備系統單元，接著發佈第一筆私密監管記錄（`supervision.json` 與 `execution/`，由 `runtime/initial-supervision.json` 追蹤）：
   依序執行 `omnitron --json service publish-initial-system-plan --check` 與 `omnitron --json service publish-initial-system-plan <review>`。
3. 以主機管理員身分（`root`，在乾淨環境中使用獨立的已驗證執行時期，設定 `HOME=/root` 且不設定 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH`），審查、安裝或觀察已停止的 `/etc/systemd/system` 單元配對（會在 `/var/lib/omnitron-system-pair` 下寫入標記，並在發生 `partial` 時以結束代碼 `1` 結束）：
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`。

若要在 Linux systemd 上（包含 systemd 249，使用字面 `systemd-run` 引數）針對所有三個角色執行無人值守的直接冷啟動 A→C 替換，當候選版本 C 宣告 `directPairRestartProtocol: 1` 時（已在 Node `22.23.4` 或 `24.10.0` 上透過兩筆連續原生建置收據 `[A, C]` 完成驗證，並演練在至少 30 秒內連續 3 次健康檢查失敗後自動回溯），請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。`xec update deploy` 會在 `operation.json` 中保存 `acceptedUnits`（擁有者／守護者單元的 SHA-256 指紋）以供下次原則註冊使用，支援在原則中使用 `releaseTrees` 於暫存前、驗收時與回溯時驗證核准的應用程式樹狀目錄遷移，並且在耐久驗收後僅清理已驗證的重複收件匣 `runtime.tgz` 檔案（而在 RPC 預算充足時，具備 `receiverRetentionProtocol: 1` 的一般後續接收端安裝會在租約下僅淘汰前一次上傳的重複 `source/` 與 `runtime.tgz`，絕不會在 `inspect` 時執行；且在確認 Linux 系統範圍或使用者範圍的冷啟動更新後，控制器會自動推導連續已接受的推行邊緣並分派獨立的保留租約——`service system-transition retire --retention <hex>` 或 `service user-pair-retention --request <hex>`——在卸離並移除被取代的執行時期及稽核 `node.runtime.retention` 之前，驗證所有四個本機 SQLite 存放區、作用中程序以及目前／回溯／啟動引導成品）。在傳輸大型成品之前，請使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` 檢查已配置的主機磁碟使用量（會產生唯讀管線，在執行有界限的閒置優先順序 GNU `du`，或搭配 `--tree capacity` 執行 `/` 與 `/home` 的 `df` 容量／inode 檢查之前，先檢查 SSH 鎖定指紋）。對於 Linux 使用者管理員主機（`kind: 'user'`），請使用 `omnitron --json fleet rollout user-enrollment <file>` 以唯讀方式檢查已註冊的主機，使用 `xec host-operator <commit> ... --user-pair [--native-archive <file>]` 將已驗證的操作員封存檔註冊於 `$OMNITRON_HOME/user-pair-operators/<review>` 下，並執行 `xec update deploy <policy>` 以進行單一審查後端暫存、版本／收件者鎖定閘道暫停／驗證／釋放（`omnitron stack maintenance --user-hold <hex>`）、常駐使用者配對交接（`verifyManagedBoot`），以及在驗收後淘汰至多一個先前已淘汰且失效安裝程式之未發佈 `.install-<token>` 複本。請使用 `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` 來將封存檔下載與針對已審查 `NATIVE.json` 的讀取器鎖定分離，或重複使用私密的已驗證 GitHub Actions ZIP；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 在不重播的情況下封存未確認的直接準備作業；使用 `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` 透過獨立的續期操作員將已封存的保留堆疊啟動選取項目續期一次；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 在已接受的直接安裝或已驗證的歷史遷移之後，淘汰本機日誌中過時的 `pending: 'prepare'` 項目（絕不用於不確定的 apply）；並使用 `xec host-client` 為服務帳號所選取的 CLI 產生一個透過 `runuser` 降級 root 權限的 `0700` 啟動器。

**如果回覆遺失**，請保留同一個收件匣。對於接收端安裝，請使用
`receiver inspect`。對於被動傳遞，請比較 `delivery inbox-status`
與 `delivery inspect`。對於轉換作業，請先檢查 `system-transition status` /
`observe` 以及原始執行個體與
操作員回執，再考慮進行復原。傳送另一個套用請求
可能會中斷已在進行中的切換。

### 主機接手之處 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的
端點、帳號與實體執行個體；
`omnitron service receiver-completion` 與 `omnitron service receiver-retention`
會處理被動接收端完成與先前上傳的清理；
`omnitron service system-preview` 會在服務帳號下同時讀取保留的執行時期預覽與已儲存的
回溯開機檢查；而
`omnitron service system-transition`（`prepare`、`apply`、`recover`、
`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、
`verify-forward`、`retire` 搭配 `--retention <hex>`）會監督經過審核的
systemd 配對轉換（同時由隱藏的 `omnitron service system-seal` 封存
未確認的直接準備作業，並由隱藏的 `omnitron service system-revalidate`
單次續約已封存的保留堆疊啟動選取項目）。對於空主機
啟用，專用帳號會執行 `initialize-system-slave` 與
`publish-initial-system-plan`，而 root 管理員則會執行
`system-pair-initial`。對於 Linux user-manager 主機，
`omnitron service user-enrollment`（唯讀）、`omnitron service user-operator`、
`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、
隱藏的 `omnitron service user-pair-maintenance` 背景工作程式與隱藏的
`omnitron service user-pair-retention` 背景工作程式會處理唯讀註冊、
租約式操作員配置、計畫繫結、閘道保留、單次使用執行與
已被取代之執行時期的退役。主機端協調可檢查中斷的操作。
外部替換後的前進開機需要獨立的 `review-forward`
摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作程式，
請勿手動呼叫。

請參閱 [0.4.49 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md)、
[接收端完成指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md)、
[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md) 與
[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)，
以了解資格驗證輸入、准入條件、複本容量原則與復原程序。

### 叢集容量與滾動准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），以
計算所需的複本數（根據峰值連線數、每秒峰值請求數與餘裕空間計算 `serving + reserveNodes`）
以及選用的最低主機成本。若剩餘的其他就緒主機（觀測時間在 `<= 30s` 以內）少於 `required - 1` 台，
滾動叢集部署會自動暫停；部署時會優先選擇遷移擁有者，其次為
已確認的空置或已停止插槽，並在逐節點選取之前固定全堆疊的 Redis 資料庫配置。
使用 `omnitron topology capacity <project> <stack> [--draft]` 檢查並暫存新增項目。

## 多區域模式 {#multi-region-patterns}

為每個獨立區域使用不同的叢集 ID 與權威資料庫。單一跨區域控制平面
要求每個參與者都能在租約預算內連線到同一個可寫入的主節點。
獨立管理的節點可使用機群清冊與複寫功能，而無需加入叢集。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本地期限屆滿時，發生網路分割的控制器會失去其可用權限。
無法讀取權威主節點的背景工作程式會拒絕新的停止效果。
可讀取的待命節點無法授權停止操作。
資料庫復原後，請將還原的租約歷史紀錄與接收端接受的紀元（epoch）進行比較。
較舊的紀元或同一紀元中的衝突實例（incarnation）需要進行協調。
請保留現有的應用程式擁有者，並在重試部分完成的操作前先檢查節點回執。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機群成員與保留 | `omnitron fleet list` |
| 放置配置保留（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線的已排空成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 逐節點連線檢查 | `omnitron node check <id>` |
| 警示傳遞演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調背景工作程式指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀況 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將觀察到的領導者視為後續效果的授權。** 應要求
  在資料庫交易或遠端接收端具備目前的紀元（epoch）。
- **在同一個協調命名空間中為控制器使用獨立的資料庫。** 所有
  競爭者都必須使用同一個可寫入的權威資料庫，且其復原機制必須保留紀元。
- **將舊版對等節點投票與 PostgreSQL 租約混用。** 在准入協調工作之前，
  應透過經過審核的計畫轉換所有已啟用的參與者。
- **刪除過期的租約資料列。** 這會重設隔離紀元（fencing epoch）；應釋放擁有權
  而不刪除其歷史紀錄。
- **無上限的連線池／鎖定等待。** 請設定有限的連線池取得期限；
  租約操作本身已對 SQL 陳述式與鎖定等待設定上限。
- **將 `OmnitronSync` 視為低延遲的 RPC。** 它是標稱 15 秒主節點拉取週期的批次複寫。
  若需要跨守護進程的即時協調，請直接對相關服務使用 RPC。
- **編輯從節點的 `data/daemon-state.db` 並預期它會傳播。**
  從節點位於主節點設定的下游。編輯內容會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集在架構中的位置
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、
  `OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守護進程](./daemon.md#daemon-configuration) — 叢集設定欄位
