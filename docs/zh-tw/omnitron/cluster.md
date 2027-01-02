---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron —— 領導者選舉、狀態複寫、機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# 叢集 + 機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領導者選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點維運人員可以略過此節——在未啟用 `cluster.enabled: true` 或未註冊機群節點的情況下，這些功能都不會執行。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 進行驗證。

如需關於擁有者（owner）、守護進程（guardian）、節點拓撲與 Console 術語的視覺化介紹，請先參閱[架構指南](./architecture.md)。

## 兩個角色、兩個層級 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ---- | ---- | ------- |
| 叢集（Cluster） | 一小組常駐程式之間的領導者／跟隨者（Leader / follower） | `OmnitronCluster` |
| 機群（Fleet） | 節點清冊、跨節點機群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 狀態同步（State sync） | 常駐程式對常駐程式的批次複寫 | `OmnitronSync` |

處於 `role: master` 的常駐程式即為控制平面。處於 `role: slave` 的常駐程式會自主執行，並透過 `OmnitronSync` 同步回主節點（master）。選用的叢集協調機制會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 適用情境對照 {#when-to-use-what}

| 架構配置 | 使用方式 |
| -------- | -------- |
| 單機部署，無需高可用性（HA） | 兩者皆不需要——預設為 `role: master`，無叢集 |
| 多台機器，無領導者概念（各常駐程式獨立運作） | 機群（Fleet）——註冊節點並跨節點查詢 |
| 多個控制器需要共享的權限狀態觀察 | 選用的 PostgreSQL 租約協調；外部副作用仍需接收端隔離保護（fencing） |
| 多區域部署，自主邊緣節點同步至中央主節點 | 機群（Fleet）+ 主從（master-slave）角色模式（無需叢集） |

## 以 PostgreSQL 為權威來源的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 目前使用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 中的每一筆資料列會記錄控制器身分識別、每次程序生命週期的新實例（incarnation）、持久化的十進位紀元（epoch）以及由 PostgreSQL 計量的到期時間。遷移檔 `016_cluster_lease` 會透過 Omnitron 的遷移外觀（migration facade）建立此資料表。該提供者在啟動期間不會建立資料表。

這取代了先前的同儕選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領導者、變更任期（term）或抑制選舉。其餘所有叢集 RPC 方法皆需要經過驗證的權限。

租約的取得與續約皆採同步提交。競爭者會透過同一筆資料庫資料列進行序列化；釋放租約時會保留該紀元而非將其刪除。新的擁有者會取得更高的紀元。已過期的授權無法續約，而舊擁有者也無法釋放繼任者的租約。十進位字串可保留超過 JavaScript 安全整數範圍的紀元值。

PostgreSQL 提供[衝突感知插入（conflict-aware insertion）](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定（row locking）](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用相同的可寫入資料庫，且其復原／容錯移轉（failover）策略必須保留已提交的紀元。這是一種以資料庫為後盾的協調機制，而非獨立的 Raft 法定人數（quorum）或已複寫的 Omnitron 指令日誌。

### 權限與副作用隔離保護 {#authority-and-effect-fencing}

工作節點（worker）僅會在驗證控制器的 Ed25519 簽章並讀取可寫入 PostgreSQL 主節點上的目前租約後，才會允許停止受管堆疊（managed stack）。已簽章的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、擁有者修訂版、應用程式世代、不可變的容器 ID 與到期時間。工作節點會在其持久化狀態中記錄目前接受過的最高紀元，並在應用程式關閉、基礎設施除役與容器移除之間再次檢查權限。遺失租約可能會導致部分停止的狀態。請繼續前先檢查每個節點的執行結果，並從目前的領導者取得新的計畫。在權限轉移前已允許的工作可以完成；無法連線的節點則會維持未確認狀態。

對於同一 PostgreSQL 交易內的副作用，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原程序會將上次的節點停止、應用程式世代、保留的發佈版本、啟動組態與部署配置繫結至新的已簽章操作。每個節點在開啟其擁有者之前及派送每次啟動之前，皆會檢查作用中的租約。已獲准的啟動作業在領導權轉移期間仍可完成，後續的啟動作業則需要當前的有效權限。復原計畫具有五分鐘的准入時間窗。新的部署與基礎設施佈建需要獨立的接收端配接器。請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外需要由資料服務強制執行的隔離保護（fence）。請參閱[交付閘門](./release-readiness.md)。

控制器會從發出資料庫請求**之前**開始限制本地新鮮度，使用單調時間（monotonic time）與用於防範主機休眠的掛鐘到期防護（並在延長租約前檢查 `NodeLease.authorizeRenewal`）。延遲的回覆無法開啟一個新的完整存留期。資料庫故障、續約失敗或確認逾期皆會使控制器降級為跟隨者。在關閉或維運人員要求主動讓位（step-down）之後，待處理的請求無法使其恢復領導地位。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移檔 `016_cluster_lease` 套用至共享的權限資料庫。在常駐程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。為控制器授予 `titan_database_leases` 資料表的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線需設定 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉策略。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。所有參與者應使用相同的叢集 ID，且每個安裝個體應具備唯一且穩定的接收端 ID。請在堆疊拓撲中釘選每個目標相符的 `nodeId`。節點的位址可獨立於接收配置時所使用的身分識別進行變更。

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

這兩個計時欄位為選填。每次租約必須涵蓋至少三個心跳（heartbeat）間隔。控制器亦需要一個本地機群身分識別以進行選舉。工作節點的持久化註冊機制會在重新啟動時拒絕缺少組態或身分識別不符的情況。一般的單一控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調方式、權限原因、紀元、觀察到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 在本地降級、釋放此紀元，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態輸出包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化腳本中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立常駐程式。工作節點會回報其註冊的身分識別。若舊版同儕節點未具備診斷服務，則會傳回未知的參與身分與非零的 CLI 結束狀態碼。復原預檢（preflight）會分開檢查程序擁有者的能力與保留的憑證。`term` 為十進位紀元字串，若未觀察到任何權限則為 `null`。過期的觀察結果不會包含 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 回報的權限與原因與傳回給 Console 節點診斷畫面的內容相同。

若無法確認租約釋放，主動讓位（step-down）會回報失敗；本地控制器仍會維持降級狀態，且資料庫租約會正常到期。系統絕不會宣稱已有其他控制器接管。程序關閉時，亦會在釋放權限前使待處理的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備附加式的結構描述（schema）擴充並保留經過驗證的復原（rollback）產物。現有的 master/slave 程序無需啟用叢集協調。切勿在已啟用的控制平面中混用舊版同儕選舉控制器與租約控制器：在啟用新的協調模式之前，請先停用所有參與節點上的舊版選舉機制。僅此變更本身既不會轉移執行中的工作負載，也不足以證明有狀態的容錯移轉是安全的。

## 組態同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，常駐程式會建立一個組態雜湊追蹤器。該追蹤器提供比對與同步輔助函式。控制器之間生態系檔案的自動分發並未接線整合至常駐程式啟動流程中。請在每個控制器上獨立佈建經過審查的宣告檔案。

## `OmnitronFleet` RPC 服務 —— 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

與叢集不同。機群（fleet）是任意一組已註冊的節點集合；它們不需要進行領導者選舉。

| 方法 | 權限 | 效果 |
| ---- | ---- | ---- |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升階／降階 |
| `drainNode({nodeId})` | operator | 對端點設定配置暫停鎖定（`{ success, drainRevision }`）；執行中的程序維持運作 |
| `resumeNode({nodeId, drainRevision})` | operator | 當節點心跳為最新狀態（`<= 30s`）且 `drainRevision` 相符時，清除配置暫停鎖定 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除離線節點上的配置暫停鎖定並將其標記為離線 |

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

`FleetSummary` 亦會在線上／離線計數旁回報 `drainingNodes`。清空（draining）操作會對該確切端點（不分大小寫的 `host` + `port`）設定准入暫停鎖定，使新的部署配置略過該節點，同時執行中的工作負載會保持上線，直到明確遷移或停止為止。

### 機群存活狀態 {#fleet-liveness}

主排程器會依設定的健康檢查間隔更新自身註冊的資料列。遠端健康狀態與連線能力來自對已註冊節點的檢查與經驗證的網格（mesh）觀測結果。呼叫端無法僅憑提供節點 ID 來更新任意節點的存活狀態。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`（預設為 `90_000 ms`）控制。

## `OmnitronNodes` —— 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務持有即時註冊表；`OmnitronNodes` 則持有**已註冊清冊**（已宣告的節點、SSH 憑證、健康檢查歷史紀錄）。兩者功能有所重疊，但服務於不同的用途。

主要方法分類：

- **清冊**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。

### 正常運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分組的歷史健康狀態資料。網頁應用程式會使用這些資料來繪製綠／黃／紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ---- | ------------------ |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區段 5 分鐘） |

每個區段都會以 `0.0–1.0` 的比例回報 ping／omnitron 正常運作時間。（常駐程式的健康監控背景工作會保留較長的資料留存時間窗——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但這些設定僅規範檢查紀錄的儲存，不影響此方法的預設時間窗。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

此為主從複製機制。從屬節點會在本機收集指標、日誌、追蹤與警示事件。主節點每隔 15 秒會透過經過驗證的 Netron 連線拉取批次資料並進行擷取，接著確認已接受、重複或明確捨棄的 ID。失敗的項目則會維持待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬節點端：不等待定期同步，直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 不可分割地釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 測量的佇列位元組數／存留時間、持久收據歷史記錄、連續進度與已記錄的遺失 |

針對保留的歷史資料，請透過[控制器對帳](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警示傳遞演練](./observability.md#alert-drill)的工作程序端功能。

### 連線憑證 {#connection-credentials}

針對已註冊的節點，控制器一律會開啟通往常駐程式的 Xec SSH 通道，並僅向數值型本機迴路接聽程式出示其持有人權杖（bearer token）。僅憑可連線的公開 TCP 連接埠只允許進行存活性探測。內建的網狀撥號程式（mesh dialer）會為每個節點簽發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron 對等節點上續期該憑證，同時合併並行呼叫與心跳讀取。SSH 通道與執行中的作業皆會維持不變。節點會在每次叫用時獨立檢查已簽署的身分及其到期時間。

憑證續期的時限為十秒。若失敗，系統會阻止分派等待中的作業並使用新憑證重新連線，但不會重播應用程式異動。遭拒絕的簽章會清除快取的節點簽署密鑰，而傳輸逾時則不會認定密鑰錯誤。網狀網路狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，但不包含憑證內容。CLI 與 Console 會區分已過期的身分與健全的已驗證連線。

導入每次呼叫權杖到期機制時，請先更新主節點再更新一般節點：較舊的主節點無法為已核准的對等節點續期身分。自訂撥號程式可提供 `refreshCredential` 與 `expiresAt`；不可續期的憑證在到期後需要建立新的連線。純未經驗證的連線僅能探測存活性，無法進行複製。

網狀網路驗證要求遠端常駐程式確認具有有限到期時間的 `service_role` 主體。Ping 僅能證明可達性；讀取用於准入的版本資訊、輪詢寄件匣以及發出指令，皆需要經過驗證的對等節點。若有多個已註冊的節點 ID 指向同一個常駐程式位址，該位址在註冊釐清之前將無法用於控制。

堆疊部署會使用與網狀網路相同的已註冊常駐程式主機、連接埠與選用節點 ID。登錄檔或信任存放區失敗會在 SSH 分派之前停止部署。

針對 SSH 引導程序，請在核准之前將觀察到的主機指紋與獨立信任的複本進行比對。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選指紋（pin）。若沒有釘選指紋，Xec 會要求控制器帳號的 `known_hosts` 中必須已有相符的項目。新機器必須先經過明確的信任決策，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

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
- 從屬節點會將已啟用的資料類別緩衝儲存在具備 `synchronous=FULL` 的本機 SQLite WAL 中。所設定的位元組上限可能會驅逐最舊的未傳遞項目；這些遺失都會被記錄下來。
- 經過驗證的重新連線完成後，主節點會恢復拉取作業；失敗的項目仍保留在緩衝區中。
- 連線重試採用指數退避；應用程式處理程序會獨立繼續運作。
- 冪等批次 — 可安全重試。
- 衝突解決：設定以主節點時間戳記為準；從屬節點資料為僅限附加（append-only）。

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

若主節點離線，從屬節點的應用程式仍會獨立繼續執行。複製機制會依設定的緩衝區上限保留資料。當主節點恢復上線時，待處理資料會在後續的掃描中排空；狀態資訊也會保留任何遺失的證據。

### 分別判讀連線、待處理積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資訊會透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點使用相同的判讀邏輯：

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

已連線的 RPC 通道僅能證明可達性，無法證明複製正在進行。主節點必須取得最新的狀態，才會回報進度。空佇列代表已排空；有近期確認且佇列存留時間較短代表進度正常。存留較久的待處理資料代表正在追趕，而沒有近期確認的佇列則代表進度落後。持續時間是在來源節點上測量的，因此主機時鐘偏差不會造成虛假的延遲。

新節點會回報精確的 UTF-8 酬載位元組數。`bufferSize` 涵蓋待處理酬載；`retainedBufferSize` 則額外包含等待保留期處理的已釋放項目。兩者皆非 SQLite 檔案、其索引或 WAL 的檔案系統大小。由交易觸發程序維護的單例（singleton）加上索引搜尋，可在每次輪詢時提供狀態而不必掃描整個佇列。舊版結構描述則使用實測的備援方案。

選用的 `evidence` 物件在更換常駐程式與一般保留清理後仍會留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史資料的範圍；不對更早期的資料推論任何保證 |
| `producedThrough` | 此緩衝區中產生的最高本機序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含已捨棄或已驅逐的項目 |
| `committedThrough` | 從 `firstTrackedId` 起的連續持久酬載收據；會在待處理、未驗證或遺失的項目處停止 |
| `committedRows` | 經由初次資料庫提交或後續酬載繫結對帳所確認的項目 |
| `discardedRows` | 在記錄拒絕原因後釋放的永久拒絕項目 |
| `unverifiedRows` | 缺少持久酬載證明的已釋放項目 |
| `evictedRows` | 因本機緩衝區上限而移除的未傳遞項目 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

計數為零的 `unverifiedRows` 涵蓋自 `firstTrackedId` 起的這個已記錄紀元（epoch）。較舊的緩衝資料列可能具有 `syncOutcome = NULL`，因為其接收端早於收據記帳機制上線之前。缺少該值既不代表已持久化也不代表已遺失；它們位於此對帳邊界之外，且不會被靜默認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個追蹤項目之前的邊界代表尚未證明任何連續收據。計數器適用於所宣告的追蹤紀元。即使佇列變空，遺失紀錄仍會保持可見；重新啟動或保留期清理程序絕不會將其抹除。

主節點會在與資料相同的交易中持久化每筆收據的結果。遺失的回覆與重複的批次都會保留該結果：先前已捨棄的項目絕不會變成已提交的重複項目。若記錄捨棄結果失敗，來源端會讓該項目維持待處理狀態。自遷移 `015_persistent_metrics` 起，指標會透過 Titan 的 PostgreSQL 配接器在同一個交易中寫入。因此，成功的收據能同時證明酬載與其總帳項目皆已提交。原始測量時間戳記與經過驗證的來源節點也會一併保留。

在已更新的從屬節點常駐程式上，Titan 的 SQLite 配接器會在單一交易中寫入圖表歷史資料與複製寄件匣。若寄件匣寫入失敗，兩者都會回復；使用相同樣本 ID 進行重試時不會將重複項目排入佇列。這取代了可能會略過延遲樣本的輪詢水位線機制。圖表保留清理絕不會移除尚未傳遞的寄件匣項目。

歷史的 `unverifiedRows` 不會因升級而自動獲得認證提升。較舊的記憶體內目標端可能已接收數值，但並未持久化其原始樣本。較舊的節點可立即接收新的持久收據，但仍需更新其自身的後端，才能具備不可分割的本機寄件匣功能。緩衝區上限與已知遺失計數器仍會繼續適用；請參閱[指標持久化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 來檢查已保留且已釋放的指標項目。若打算修復已識別的歷史資料，請加上 `--restore`。分頁會受到項目數與位元組數上限的限制，並固定來源紀元／邊界，同時傳回鍵集游標。正常的收集與複製作業會獨立繼續進行。

唯有當指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值完全相符時，樣本才算符合。重新取樣的圖表並非精確的來源樣本。以不同內容重複使用相同識別資訊會導致交易失敗。遺失的歷史資料會使用與正常擷取相同的穩定樣本識別資訊及 Titan PostgreSQL 配接器進行還原。還原舊的資料點不會取代最新的量表（gauge）數值。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、酬載雜湊、樣本識別資訊、來源紀元、原始總帳結果、收據 ID 與驗證時間。已還原的樣本、證明與摘要計數器會一同提交。原始的 `sync_ingested` 宣告會維持不變：今日的修復作業並不證明舊版接收端在最初傳遞時已提交資料。

在來源端，證明必須符合仍保留中的不可變酬載與紀元。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在單一 SQLite WAL/FULL 交易中提交。該確認作業會在讀取來源快照之前先保留 SQLite 寫入器，因此並行的即時擷取不會使延遲的讀轉寫升級失效。原始的 `syncOutcome` 與 `syncedAt` 維持不變。重複的分頁與遺失的回應不會重複計算或重複還原項目。失敗後請使用相同游標重試；不需要重設佇列或還原資料庫。其他類別、已修剪的酬載、遭拒絕的項目、相互衝突的內容以及不同的紀元，皆無法透過此指標復原路徑獲得認證。

此選用日誌擁有自己附帶總和檢查碼的 `sync_reconciliation_migrations` 歷史記錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩張資料表，且不更動核心登錄檔。使用相同程式碼建置並經審查的工作程序，可與正在執行的常駐程式並行運作來為較舊的節點對帳，無須變更應用程式擁有權或服務單元。請釘選並驗證該工作程序、使用節點現有的原生相依套件，並先測試以較舊的執行時期重新開啟其資料庫。一般 CLI 會使用 RPC，絕不會隱含安裝工作程序。

還原作業會遵循 `monitoring.metrics.historyMaxAge`；在保留清理後已遺失的先前已提交資料不會被靜默復活。證明所記錄的是過去的提交事實，而非無限期的酬載保留或複本／備份可用性。證明日誌會獨立於圖表與佇列保留機制之外保存雜湊與識別資訊，但不包含完整酬載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，並可能停留在先前的邊界上。唯有當所有缺口皆已解決且不再存在已知遺失時，邊界才會推進超越該不確定區間。CLI 與 Console 會將已驗證／已還原的計數與未解決的歷史資料區分開來；無法讀取的證明日誌仍會呈現為明確的診斷錯誤。

### 傳遞收據之前的歷史資料 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 指令刻意維持在已追蹤邊界內運作。另外的保留歷史記錄稽核可以確認目前存在哪些資料，而不會重寫原始宣告或將該邊界往回移動。

復原舊版歷史記錄時，請依下列順序進行：

1. 在佇列保留機制移除更多證據之前，先在原始節點上保留一致的 SQLite 快照。清查較舊的快照與 PostgreSQL 備份；排除驗證資料庫與合成煙霧測試記錄。
2. 根據完整內容驗證重疊的來源身分識別。依原始緩衝區序列或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊、確切時間邊界、資料列數以及任何遺失的序列範圍。
3. 比對目的地檢查有界頁面。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測值（gauge）並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非其傳輸的微秒序列：請以保留的精確度進行比對，包括所有結構化欄位以及相等記錄的數量。
4. 僅還原遺失且符合資格的記錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、頁面證明與進度計數器會搭配持久性 PostgreSQL 設定一同提交。在經過審查的維護 worker 中，請明確維持已驗證的傳輸、原生執行時期與記憶體／頁面預算。背景服務（daemon）絕不會隱式安裝或執行此類 worker。
5. 復原完成後，再次執行唯讀的內容比對。保留快照與稽核報告，包括任何未解決的範圍或精確度限制。

原始檔案可以提供資料庫快照中所沒有的額外事件。請在原始主機上保留原始檔案，包括作用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記與明確事件身分的記錄。在插入前請同時檢查完整的結構化內容以及現有事件的時間與訊息：中繼資料不符屬於明確的未解決案例，而非允許新增重複項目或覆寫舊資料列。請將未標註日期的行與不完整的多行記錄保持封存狀態；實體行數並不代表遺失事件的數量。

時間／訊息衝突只能透過額外的身分證據來解決。例如，兩個相鄰的生命週期記錄可能在同一個毫秒內指定了不同的 `workerId` 值。在將它們視為兩個獨立事件之前，請先比對原始行、其雜湊值以及所有儲存的欄位。單憑不同的中繼資料值並不足以判定該事件是遺失了，還是同一個事件經過了轉換。

將已審查的復原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別中已驗證的來源，且其已知正數缺口計數等於新來源的預期計數。原始清單（manifest）與頁面證明維持不變。未知的計數、變更的指紋、相互衝突的復原以及已過期的記錄都無法關閉缺口。只有包含每個預期資料列與正確雜湊鏈的最終交易，才會公開獨立的復原證明。這些都是經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的清單與進度；`sync_history_pages` 儲存有序的頁面雜湊與提交結果。它們獨立且帶有總和檢查碼的遷移歷史記錄使用 Omnitron/Titan/Kysera 執行器。頁面會形成雜湊鏈，其最終摘要與總資料列數必須與來源清單相符。遺失的回應可以重播同一頁面；但資料變更、雜湊鏈中斷或身分衝突會使交易失敗。部分匯入會明確維持為部分狀態。正常的擷取作業、即時量測值（live gauges）、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據之前的歷史資料 · 涵蓋範圍與缺口**。兩者都會讀取相同的 `history` DTO：來源時間邊界、已檢查／預期資料列數、現有／已還原計數、驗證時間、保留的時間戳記精確度以及明確的缺口。已復原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立來源 ID；未解決的缺口則會保持可見。已驗證的來源範圍並不代表更早期的歷史記錄已獲得認證。未知數量的遺失資料列仍會維持為未知；空的佇列無法將其轉為零。

修復期間請遵守已設定的保留原則。指標復原會拒絕超出其歷史視界（history horizon）的資料點。超出所選日誌視界的遺失日誌會計為 `expiredRows` 並保留在已保存的來源封存中；不會為了再次被修剪而重新插入。提交證明描述的是特定時間點的稽核，而非永久保留每一份承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份複本。

### 可重現的原生節點套件組 {#reproducible-native-node-bundles}

請在執行中的版本旁準備原生背景服務（daemon）更新。包含 `package-lock.json` 的套件組會使用 `npm ci --omit=dev` 進行安裝；在發佈候選目錄之前，安裝程式會拒絕任何對該鎖定檔的變更。不含鎖定檔的舊版套件組雖保留其安裝路徑，但其遞移相依套件版本並未凍結。準備可重複的機群（fleet）推出作業時，請務必包含並驗證鎖定檔。

安裝與啟用是分開的。安裝會驗證封存檔雜湊、安裝到全新的同層目錄、執行其 CLI，並記錄產生的相依性樹。重複使用該版本時，會驗證其完整的安裝收據，而不會就地修復執行中的發行版本。原生相依套件必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 的凍結執行時期並非 Linux 套件組。

仍然擁有應用程式行程的背景服務需要受控重新啟動，才能進行完整的節點更新。請先擷取確切的執行中與已停止應用程式清查、專案啟動原則、目前架構版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆的架構繫結（framework-binding）合約。維護前，請先在隔離的複本上驗證候選繫結以及先前繫結的還原。回滾期間請保留應用程式發行版本、憑證與資料；絕不要將舊的複寫資料庫還原覆蓋至備份之後收集的項目上。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 可執行檔、預載（preload）引數、工作目錄與私有環境，讀取先前線上應用程式的磁碟上啟動宣告。讀取失敗會在任何行程停止或相依套件重新繫結之前拒絕轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清查或復原收據中。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態合約涵蓋。該讀取作業有兩分鐘的總期限。這只會針對目前的應用程式繫結驗證載入器；並不能取代在隔離複本上測試候選繫結。

讀取宣告並不會匯入每一個 worker 模組。在切換隔離或釘選（pinned）的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊與原生附加元件。即使 Node 具有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依套件仍屬於 npm 套件；以內建模組替代的清單可能通過雜湊檢查，卻會在諸如 `process/` 的匯入上失敗。請將每個註冊項目的驗證器與相依性快照連同其構件一併保存，並在停止應用程式之前拒絕不完整的快照。

一次更新一個節點。在移動到下一個節點之前，請確認每個先前執行中的應用程式都具備健康狀態、RPC 驗證與複寫進度。僅有執行中的背景服務並不足以滿足此項檢查。[後端交接工作流程](./backend-handoff.md) 只有在另外準備好常駐擁有者（resident-owner）轉換後才會開放使用；一般的套件組升級不會默默變更行程擁有權或系統帳戶。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

主控端（master）與節點可以獨立升級。新版主控端會附上帶有 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略該額外欄位。新版節點仍會接受舊版確認訊息（acknowledgements），並將其記錄為未驗證。僅推送至自訂接收器的 worker 在升級其控制器之前，必須先支援已驗證的拉取（pull）。在推進推出作業之前，請先檢查是否有最新的網格（mesh）狀態與新的收據。

在 SQLite 遷移期間，現有的待處理 ID 會保持不變。新附加的項目會在網路連線（wire）上使用持久的隨機緩衝區世代（buffer epoch）與序列。因此，新的本機資料庫不會與主控端總帳（ledger）中先前資料庫的 ID 發生衝突。來自另一個世代的收據會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整個狀態一併還原，並與主控端協調重播作業。請勿手動複製資料表或重設序列。

SQLite 證據使用公開的 Omnitron 遷移執行器，並由 Titan 與 Kysera 支援。結構描述（schema）變更與遷移歷史記錄會一同提交。此遷移屬於附加式（additive），且沒有破壞性的自動回滾。較舊的主控端可以確認新版節點批次，但其收據會維持未驗證狀態。節點開始發出帶有世代限定（epoch-qualified）的 ID 之後，降級其二進位檔需要明確的相容性計畫：較舊的產生器（producer）會退回為數值 ID，並可能以不同的總帳索引鍵重新傳送待處理項目。後端相容性檢查涵蓋主控端與本機節點的遷移登錄檔。主控端遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄項目。去重複總帳（deduplication ledger）具有保留視窗；它並非無限制的精確一次（exactly-once）封存。

## 遞送 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在其現有服務持續運作的同時，接收經資格驗證的 operator 與主機計畫。請將遞送與啟用視為兩個獨立的核准步驟。請使用管理員帳戶，並為每台主機保留原始收件匣 ID、資訊清單摘要與審查記錄。

| 階段 | 指令 | 應保留的證據 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 鎖定的管理註冊記錄。此指令會讀取控制器記錄，而不會連線至節點。 |
| 准入接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查記錄與獨立的資格驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選收件者的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回一組摘要。`install` 與 `inspect` 需要該摘要與原始資訊清單。安裝作業不會變更執行時期選取狀態。 |
| 匯入 operator 或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次遞送各自的本機收件匣與資訊清單。 |
| 遞送輸入項目 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留來自 `review` 的收件者摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件匣、其資訊清單、收件者審查記錄與原生選取修訂版。請在核准前確認傳回的堆疊以及應用程式與容器數量。 |
| 觀察直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | 檢視保留的執行時期預覽、在 SSH 或控制器斷線後恢復觀察，或針對尚未嘗試執行的 schema-5 計畫協調已獨立完成的直接安裝（使用主機已接受的 `runtime update status --journal` 收據摘要執行 `observe-external --review <sha256>`），而無需停止工作負載或重播 `apply`。 |
| Linux user-manager 配對 | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 放置經資格驗證的 user-manager operator 封存檔（`xec host-operator --user-pair`）、觀察並遞送 `userDeploymentPolicy` schema-1 計畫，以及執行或觀察已核准的常駐 user-pair 指令（搭配 `kind: 'user'` 執行 `xec update deploy <policy>`）。 |

以上為指令名稱。請透過已鎖定 CLI 的 `--help` 查看必要輸入參數。只有轉換作業的 `apply` 可以請求執行已審查的切換。除了 `--recipient-review` 中的收件者摘要外，`apply` 與 `recover` 皆需在 `--review` 中提供原始準備摘要。

在 Linux systemd 上進行無人值守的直接冷替換（A→C 替換全部三個角色，包含使用字面 `systemd-run` 引數的 systemd 249）時，若候選版本 C 宣告了 `directPairRestartProtocol: 1`（已於 Node `22.23.4` 或 `24.10.0` 上透過兩筆連續的原生建置收據 `[A, C]` 完成資格驗證，並已演練在持續至少 30 秒內出現 3 次不健康檢查後自動回復），請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。對於 Linux user-manager 主機（`kind: 'user'`），`xec host-operator <commit> ... --user-pair` 會將已驗證的 user-manager operator 封存檔註冊至 `$OMNITRON_HOME/user-pair-operators/<review>`，而 `xec update deploy <policy>` 則會驅動單一審查的後端暫存、閘道暫停／驗證／釋放（`omnitron stack maintenance --user-hold <hex>`），以及常駐 user-pair 交接（其中 `verifyManagedBoot` 會在常駐重新啟動之間重新驗證已安裝的收據、執行檔、基礎設施與發行目錄樹）。請使用 `xec update fetch <commit> ... --baseline-catalog <file>` 將封存檔下載作業與針對已審查 `NATIVE.json` 的讀取鎖定分離；在直接安裝獲得接受後（切勿用於不確定的 apply），使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file>` 汰除本機日誌中過時的 `pending: 'prepare'` 項目；並使用 `xec host-client` 產生權限為 `0700` 的啟動器，透過 `runuser` 降權為服務帳戶所選用的 CLI 執行。

**若回覆遺失**，請保留相同的收件匣。對於接收端安裝，請使用 `receiver inspect`。對於被動遞送，請比對 `delivery inbox-status` 與 `delivery inspect`。對於轉換作業，請先檢查 `system-transition status`／`observe` 以及原始執行個體與 operator 收據，再考慮進行復原。傳送另一次 apply 請求可能會中斷已在進行中的切換作業。

### 主機接手階段 {#linux-host-operations}

在收件者端，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳戶與實體執行個體。`omnitron service system-preview` 會讀取服務帳戶下保留的兩份執行時期預覽，而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）則負責監督經審查的 systemd 配對轉換。對於 Linux user-manager 主機，`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）以及隱藏的 `omnitron service user-pair-maintenance` 背景工作程式會處理租約式 operator 放置、計畫繫結、閘道暫停與單次執行作業。主機端協調機制可檢視遭中斷的操作。外部替換後的前向開機需要額外的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作程式，請勿手動呼叫。

有關資格驗證輸入、准入條件、複本容量原則與復原程序，請參閱 [0.4.47 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) 與[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)。

### 叢集容量與滾動准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），即可根據尖峰連線數、每秒尖峰請求數與餘裕空間計算所需複本數（`serving + reserveNodes`），並設定選用的最低主機成本。若其餘處於就緒狀態的主機（觀測時間距離現在 `<= 30s`）少於 `required - 1` 台，滾動式叢集部署會自動暫停；系統會優先挑選遷移擁有者，其次是已確認為空或已停止的插槽，並在進行各節點選取之前鎖定全堆疊範圍的 Redis 資料庫配置。請使用 `omnitron topology capacity <project> <stack> [--draft]` 檢視並暫存新增項目。

## 多區域模式 {#multi-region-patterns}

每個獨立區域請使用各自獨立的叢集 ID 與權威資料庫。單一跨區域控制平面要求所有參與者在租約預算時間內都能連線至同一個可寫入的主節點。獨立管理的節點無需加入叢集，即可使用機群清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本機期限逾時時，遭網路分割的控制器會失去其可用權限。無法讀取權威主節點的背景工作程式會拒絕新的停止效應。可讀取的待命節點無法核准停止作業。資料庫復原後，請將還原的租約歷史記錄與收件者所接受的 epoch 進行比對。較舊的 epoch 或同一 epoch 下發生衝突的實體化版本（incarnation）皆須進行協調。在重試部分完成的操作之前，請保留現有的應用程式擁有者並檢視節點收據。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機群成員與暫停狀態 | `omnitron fleet list` |
| 設定放置暫停（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線的已排空成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 單一節點連線能力檢查 | `omnitron node check <id>` |
| 警示遞送演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調背景工作程式指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀態 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將觀察到的領導者視為後續效應的授權依據。** 在資料庫交易或遠端收件者端必須要求具備當前的 epoch。
- **在同一個協調命名空間中為控制器使用獨立的資料庫。** 所有競爭者必須使用同一個可寫入的權威資料庫，且該資料庫在復原時能保留 epoch。
- **混用舊版同儕投票與 PostgreSQL 租約。** 在准入協調工作之前，請透過經審查的計畫將所有已啟用的參與者完成轉換。
- **刪除已過期的租約資料列。** 這會重設隔離保護 epoch；請在不刪除歷史記錄的情況下釋放擁有權。
- **無上限的連線池／鎖定等待。** 請設定有限的連線池取得期限；租約操作本身已限制 SQL 陳述式與鎖定等待時間。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它是標稱每 15 秒由主節點拉取一次的批次複寫機制。若需即時跨守護程序協調，請直接對相關服務使用 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並預期其會傳播。** 從屬節點位於主節點組態的下游，任何修改都會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集在整體架構中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守護程序](./daemon.md#daemon-configuration) — 叢集組態欄位
