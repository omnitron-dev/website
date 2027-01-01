---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集與機群"
description: "多節點 Omnitron — 領導者選舉、狀態複寫與機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# 叢集與機群 {#cluster-fleet}

當你在多於一個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**cluster**（叢集：領導者選舉、控制平面一致性）與 **fleet**（機群：節點清冊、跨節點查詢）。

本頁涵蓋這兩項機制。單節點維運人員可以略過——在未設定 `cluster.enabled: true` 或未註冊機群節點的情況下，這些功能都不會執行。

已依 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 驗證。

若想透過圖解了解 owner、guardian、節點拓撲與 Console 術語，請先閱讀[架構指南](./architecture.md)。

## 兩種角色、兩層架構 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| Cluster（叢集） | 一小群背景程式（daemon）之間的領導者 / 跟隨者 | `OmnitronCluster` |
| Fleet（機群） | 節點清冊、跨節點機群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 狀態同步（State sync） | 背景程式之間的批次複寫 | `OmnitronSync` |

處於 `role: master` 的背景程式為控制平面；處於 `role: slave` 的背景程式則自主運作，並透過 `OmnitronSync` 同步回 master。選用的叢集協調機制會透過 `OmnitronCluster` 觀察目前的資料庫租約（lease）持有者；它不會自動轉移應用程式擁有權。

## 各情境的選用方式 {#when-to-use-what}

| 部署架構 | 選用方式 |
| ----- | --- |
| 單機，不需要高可用性（HA） | 兩者皆不需要 — 預設為 `role: master`，無叢集 |
| 多台機器，無領導者概念（各背景程式獨立運作） | Fleet — 註冊節點並進行跨節點查詢 |
| 多個控制器需要共享權限觀測 | 選用的 PostgreSQL 租約協調；外部副作用仍需要接收端圍籬隔離（recipient fencing） |
| 多區域部署，自主邊緣節點同步至中央 master | Fleet + master-slave 角色模式（不需要叢集） |

## PostgreSQL 權威式協調 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 中的一筆資料列會記錄控制器識別資訊、每個行程生命週期的新 incarnation、持久化的十進位 epoch，以及由 PostgreSQL 計算的到期時間。遷移 `016_cluster_lease` 會透過 Omnitron 的遷移外觀（migration facade）建立此資料表。該提供者不會在啟動期間建立資料表。

此機制取代了先前的同儕選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領導者、變更任期（term）或抑制選舉。所有其餘叢集 RPC 方法皆需要經過驗證的授權。

租約的取得與續約皆為同步提交。競爭者會透過同一筆資料庫資料列循序排隊；釋放租約時會保留 epoch，而非將其刪除。新的持有者會取得更高的 epoch。已過期的授權無法續約，且舊持有者無法釋放其後繼者的租約。十進位字串可保留超出 JavaScript 安全整數範圍的 epoch 值。

PostgreSQL 提供[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用同一個可寫入的資料庫，且其復原與容錯移轉原則必須保留已提交的 epoch。這是以資料庫為基礎的協調機制，而非獨立的 Raft 法定人數（quorum）或複寫的 Omnitron 命令日誌。

### 權限與副作用圍籬隔離 {#authority-and-effect-fencing}

工作節點只有在驗證控制器的 Ed25519 簽章，並讀取可寫入 PostgreSQL 主節點上的目前租約後，才會允許執行受管堆疊停止作業。已簽署的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、owner 修訂版本、應用程式世代、不可變容器 ID 與到期時間。工作節點會在其持久化狀態中記住已接受的最高 epoch，並在應用程式關閉、基礎設施除役與容器移除之間再次檢查權限。遺失租約可能會留下部分停止的狀態；在繼續之前，請先檢查各節點的執行結果，並向目前的領導者取得新的計畫。在權限轉移前已允許的工作仍可完成；無法連線的節點則維持未確認狀態。

對於同一 PostgreSQL 交易（transaction）內的副作用，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原程序會將最後一次節點停止、應用程式世代、保留的釋出版本、啟動組態與配置位置繫結至新的已簽署操作。每個節點在開啟其 owner 之前，以及派發每次啟動之前，都會檢查即時租約。在領導權轉移期間，已經允許的啟動仍可完成；後續的啟動則需要當下的權限。復原計畫具有五分鐘的准入視窗。新的部署與基礎設施佈建需要獨立的接收端配接器，請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外需要由資料服務強制執行的圍籬（fence），請參閱[交付關卡](./release-readiness.md)。

控制器會從發出資料庫請求**之前**就開始計算本地新鮮度上限，並使用單調時間與防範主機休眠的掛鐘時間（wall-clock）到期防護。延遲的回應無法開啟新的完整生命週期。資料庫故障、續約失敗或確認逾時，都會使控制器轉為跟隨者；在關機或維運人員要求主動退位（step-down）之後，待處理的請求也無法使其恢復領導地位。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移 `016_cluster_lease` 套用至共享的權威資料庫，並在背景程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。賦予控制器對 `titan_database_leases` 的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線需要設定 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定以下欄位。所有參與者應使用相同的叢集 ID，並為每個安裝執行個體指定唯一且穩定的接收端 ID。請在堆疊拓撲中釘選各目標對應的 `nodeId`；節點的位址可以獨立於當初接受配置（allocation）的身份識別而變更。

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

這兩個計時欄位皆為選填。每次租約必須至少涵蓋三個心跳間隔。控制器還需要一個本地機群身份識別以進行選舉。工作節點的持久化註冊資訊會在重新啟動時拒絕缺少組態或身份識別不符的情況。一般的單一控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調模式、權限原因、epoch、觀測到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 於本地降級、釋放此 epoch，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認且仍在有效期內的授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態中包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端支援的接收端操作 `fencedOperations`。在自動化流程中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立背景程式；工作節點會回報其已註冊的身份識別。缺少診斷服務的舊版同儕節點會回傳未知的參與狀態與非零的 CLI 結束代碼。復原預檢會分別檢查行程擁有者的能力與保留的證據。`term` 為十進位 epoch 字串，若尚未觀測到任何權限則為 `null`。已過期的觀測結果不會包含 `leaderId`。原本的 `votedFor` 欄位已移除。CLI 會回報與 Console 節點診斷畫面相同的權限與原因。

若無法確認租約是否已釋放，退位操作會回報失敗；本地控制器仍會維持降級狀態，而資料庫租約會依正常時間過期。系統絕不會宣稱已有其他控制器接管。行程關閉時也會在釋放權限前，使待處理的取得或續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備好可累加的結構描述（schema）擴充，並保留經過驗證的復原產物。現有的 master/slave 行程不需要啟用叢集協調。請勿在已啟用的控制平面中混用舊版同儕選舉控制器與租約控制器：在引入新的協調模式前，請先在所有參與者上停用舊版選舉。單靠此項變更本身既不會轉移正在執行的工作負載，也不代表有狀態的容錯移轉已具備安全性。

## 組態同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，背景程式會建立一個組態雜湊追蹤器。該追蹤器會公開比對與同步輔助函式。控制器之間的生態系統檔案自動分發並未接線至背景程式啟動流程中，因此請在每個控制器上獨立佈建經過審核的宣告檔案。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

與叢集不同，機群是任意一組已註冊的節點集合，它們不需要進行領導者選舉。

| 方法 | 權限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點新增至機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級 / 降級 |
| `drainNode({nodeId})` | operator | 對端點設定配置暫緩（`{ success, drainRevision }`）；執行中的行程保持運作 |
| `resumeNode({nodeId, drainRevision})` | operator | 當節點心跳處於新鮮狀態（`<= 30s`）且 `drainRevision` 相符時，清除配置暫緩 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除離線節點的配置暫緩並將其標記為離線 |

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

`FleetSummary` 除了線上 / 離線數量外，也會回報 `drainingNodes`。進行排空（draining）會對該確切端點（不分大小寫的 `host` + `port`）設定准入暫緩，使新的配置略過該節點，同時讓執行中的工作負載保持在線上，直到明確遷移或停止為止。

### 機群存活性 {#fleet-liveness}

master 排程器會依設定的健康檢查間隔更新自己已註冊的資料列。遠端健康狀態與連線能力則來自對已註冊節點的檢查，以及經過驗證的網格（mesh）觀測結果。呼叫端無法僅透過提供節點 ID 來更新任意節點的存活性。

機群的離線偵測門檻由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 驅動（預設為 `90_000 ms`）。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存即時的登錄表；`OmnitronNodes` 則保存**已註冊的清冊**（宣告的節點、SSH 憑證、健康歷史紀錄）。兩者有所重疊，但各有不同用途。

主要方法類別：

- **清冊（Inventory）**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力（Connectivity）**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄（History）**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態（Check config）**：`getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron 逾時設定）。

### 運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會回傳依時間區段分組的歷史健康資料。Web 應用程式會以此資料顯示綠 / 黃 / 紅三色的可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區段 5 分鐘） |

每個區段會以 `0.0–1.0` 的比例回報 ping / omnitron 的運作時間。（背景程式的健康監控工作程序會保留更長的時間視窗——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但這些設定控制的是檢查紀錄的儲存期限，而非此方法的預設視窗分組。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從式複寫機制。從屬節點（slave）會在本機收集指標、日誌、追蹤與警示事件。主節點（master）每 15 秒會透過經過驗證的 Netron 連線提取批次資料、進行擷取寫入，然後確認已接受、重複或明確捨棄的 ID。失敗的項目會保持待處理（pending）狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬節點端：不等待週期性同步，立即提取待處理資料 |
| `ackDrained({ids, receipt?})` | 不可分割地釋放 ID，並記錄其已提交（committed）、已捨棄（discarded）或未驗證（unverified）結果 |
| `getSyncStatus()` | 實測的佇列位元組數／存留時間、持久性收據歷史、連續進度與已記錄的遺失項目 |

針對保留的歷史紀錄，請透過[控制器核對](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警示傳遞演練](./observability.md#alert-drill)的工作節點端支援。

### 連線憑證 {#connection-credentials}

對於已註冊的節點，控制器一律會開啟一條連往背景程式（daemon）的 Xec SSH 通道，並僅將其 Bearer Token 傳送至數值形式的本機迴路（loopback）接聽位址。單憑可連線的公開 TCP 連接埠僅允許執行存活探測（liveness probe）。內建的網格撥號器（mesh dialer）會為每個節點簽發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒透過同一個 Netron 對等端（peer）續約該憑證，同時合併並行呼叫與心跳讀取。SSH 通道與執行中的作業會維持不中斷。節點會在每次呼叫時獨立檢查已簽署的身分及其到期時間。

憑證續約有十秒的期限。若續約失敗，會阻止等待中的作業分派，並使用新憑證重新連線；不會重播應用程式的狀態變更操作（mutation）。遭拒絕的簽章會清除快取的節點簽署密鑰，而傳輸逾時則不會判定密鑰錯誤。網格狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，且不包含任何憑證機密資料。CLI 與 Console 會將已到期的身分與正常通過驗證的連線明確區分。

引入逐次呼叫權杖到期機制時，請先更新主節點再更新一般節點：較舊版本的主節點無法為已核准的對等端續約身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可續約的憑證在到期後需要建立新的連線。一般的未驗證連線僅能探測存活性，無法進行複寫。

網格驗證要求遠端背景程式確認具備有限到期時間的 `service_role` 主體（principal）。Ping 僅能證明網路可達性；讀取發行版本以進行准入檢查、輪詢寄件匣（outbox）以及下達指令，皆需要經過驗證的對等端。若有多個已註冊的節點 ID 指向同一個背景程式位址，該位址將無法進行控制，直到註冊關係明確為止。

堆疊部署會使用與網格相同的已註冊背景程式主機、連接埠及選用節點 ID。登錄檔（registry）或信任存放區（trust-store）發生失敗時，會在分派 SSH 之前中止部署。

進行 SSH 啟動引導（bootstrap）時，請先將觀測到的主機指紋與獨立可信賴的副本比對後再核准。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選（pin）指紋。若未設定釘選，Xec 會要求控制器帳號的 `known_hosts` 中必須已存在相符的項目。新機器在接收憑證前需要明確的信任決定。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

專為**最終一致性（eventually consistent）**複寫而設計：
- 從屬節點會使用 `synchronous=FULL` 將已啟用的資料類別緩衝至本機 SQLite WAL。所設定的位元組預算可能會驅逐最舊的未傳遞項目；這些遺失會被記錄下來。
- 主節點提取作業會在通過驗證重新連線後恢復；失敗的項目會繼續保留在緩衝區中。
- 連線重試採用指數退避（exponential backoff）；應用程式行程會獨立繼續執行。
- 冪等批次（idempotent batches）— 可安全重試。
- 衝突解決：設定資料以主節點時間戳記為準；從屬節點資料則為僅附加（append-only）。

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

即使主節點離線，從屬節點的應用程式仍會獨立繼續運作。複寫機制會在設定的緩衝區預算範圍內保留資料。當主節點恢復上線後，待處理資料會在後續的掃描週期中排空；狀態資訊也會保留任何資料遺失的證據。

### 分別解讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳情皆透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點使用相同的解讀邏輯：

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

已連線的 RPC 通道僅能證明可達性，而非複寫進度。主節點在回報進度前需要取得最新的狀態。空佇列代表已排空（drained）；具備近期確認且佇列存留時間較短代表進度跟上（keeping up）。存留時間較久的待處理資料代表追趕中（catching up），而沒有近期確認的佇列則代表落後（behind）。持續時間是在來源節點上量測的，因此主機時鐘偏差（clock skew）不會憑空製造延遲假象。

新節點會回報精確的 UTF-8 酬載（payload）位元組數。`bufferSize` 涵蓋待處理的酬載；`retainedBufferSize` 亦包含已釋放、正等待保留週期處理的項目。兩者皆非 SQLite 檔案、其索引或 WAL 在檔案系統上的實際大小。透過交易觸發器（transactional triggers）維護的單例（singleton）加上索引搜尋，可在每次輪詢時不掃描整個佇列即提供狀態。舊版結構描述（legacy schemas）則使用實測的備援方案。

選用的 `evidence` 物件可在背景程式替換及一般保留清除週期後持續留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史的範圍；不會對更早期的資料推論任何保證 |
| `producedThrough` | 此緩衝區中產生的最高本機序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含捨棄或驅逐項目 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久性酬載收據；會在遇到待處理、未驗證或遺失項目時停止 |
| `committedRows` | 經由初始資料庫提交或後續酬載繫結核對所確認的項目數 |
| `discardedRows` | 記錄拒絕原因後釋放的永久拒絕項目數 |
| `unverifiedRows` | 缺乏持久性酬載證明的已釋放項目數 |
| `evictedRows` | 因本機緩衝區上限而移除的未傳遞項目數 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

`unverifiedRows` 計數為零涵蓋自 `firstTrackedId` 起的此記錄紀元（epoch）。較早期的緩衝資料列可能會有 `syncOutcome = NULL`，因為當時的接收端早於收據記帳機制的實作。缺少該欄位既不代表已持久化，也不代表已遺失；它們位於此核對前沿（reconciliation frontier）之外，且不會被默默認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個受追蹤項目之前的前沿，表示尚未證明任何連續收據。計數器適用於所指定的追蹤紀元。即使佇列變空，遺失紀錄仍會保持可見；重新啟動或保留清理作業不得抹除這些紀錄。

主節點會在寫入資料的同一筆交易中持久化每張收據的結果。遺失的回覆與重複傳送的批次都會保留該結果：先前被捨棄的項目絕不會變成已提交的重複項。若記錄捨棄結果失敗，來源端會讓該項目保持待處理狀態。從遷移腳本 `015_persistent_metrics` 開始，指標會透過 Titan 的 PostgreSQL 轉接器在同一筆交易中寫入。因此，成功的收據能同時證明酬載與其帳本項目皆已提交。原始量測時間戳記與通過驗證的來源節點也會完整保留。

在已更新的從屬背景程式上，Titan 的 SQLite 轉接器會在同一筆交易中寫入圖表歷史與複寫寄件匣。若寄件匣寫入失敗，兩者會一併回復（roll back）；使用相同樣本 ID 進行重試時，不會將重複項目排入佇列。這取代了可能會略過延遲樣本的輪詢水位線（polling watermark）。圖表保留清除機制絕不會移除尚未傳遞的寄件匣項目。

歷史的 `unverifiedRows` 不會因版本升級而自動升級狀態。較舊的記憶體內（in-memory）目的地可能僅接收了數值，卻未持久化其原始樣本。較舊的節點可立即收到新的持久性收據，但仍需更新其自身的後端程式，才能具備不可分割的本機寄件匣機制。緩衝區上限與已知遺失計數器仍會繼續套用；請參閱[指標持久性診斷](./observability.md#metric-persistence-and-confirmation)。

### 核對歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可檢查已保留且已釋放的指標項目。若要修復已識別出的歷史紀錄，請加上 `--restore`。分頁會受到項目數與位元組數上限限制，並固定來源紀元／前沿，同時回傳鍵集游標（keyset cursor）。正常的收集與複寫作業會獨立繼續進行。

僅當指標名稱、應用程式、來源節點、標籤（labels）、原始時間戳記與數值皆相符時，才視為樣本相符。重新取樣的圖表並非精確的來源樣本。以不同內容重複使用同一個識別身分會導致交易失敗。遺漏的歷史紀錄會使用與正常擷取相同的穩定樣本識別身分及 Titan PostgreSQL 轉接器進行還原。還原舊的時間點資料不會覆寫最新的量表（gauge）數值。

主節點的 `sync_reconciliations` 日誌（journal）會記錄新的 `present` 或 `restored` 證明、酬載雜湊、樣本識別身分、來源紀元、原始帳本結果、收據 ID 與驗證時間。已還原的樣本、證明與摘要計數器會一起提交。原始的 `sync_ingested` 宣告會被保留：今天的修復並不能證明舊版接收端在原始傳遞當下就已提交資料。

在來源端，證明必須與仍保留的不可變酬載及紀元相符。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在單一筆 SQLite WAL/FULL 交易中提交。該確認作業會在讀取來源快照（snapshot）前先保留 SQLite 寫入權，因此並行的即時擷取不會使延遲的讀轉寫升級（read-to-write upgrade）失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會重複計算或重複還原同一個項目。失敗後請使用相同游標重試；無須重設佇列或還原資料庫。其他資料類別、已被修剪的酬載、遭拒絕的項目、衝突的內容以及不同的紀元，皆無法透過此指標復原路徑獲得認證。

選用的日誌具備其專屬、附有檢查碼（checksummed）的 `sync_reconciliation_migrations` 歷史紀錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器（migration runner）。它會新增兩張資料表，並保持核心登錄檔不變。使用相同程式碼建置並經過審查的工作程序（worker），可與較舊節點執行中的背景程式並存進行核對，而無須變更應用程式擁有權或服務單元（service units）。請釘選並驗證該工作程序、使用節點現有的原生相依套件，並先測試能否以較舊的執行時期重新開啟其資料庫。一般 CLI 使用 RPC，且絕不會隱含安裝工作程序。

還原作業會遵守 `monitoring.metrics.historyMaxAge`；在保留週期結束後已清除的已提交資料不會被默默復原。證明僅記錄過去曾發生的提交，並不代表永久保留酬載或具備複本／備份可用性。證明紀錄日誌會獨立於圖表與佇列保留機制之外，僅保存雜湊與識別身分，而不保存完整酬載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續前沿就會採取保守策略，並可能停留在其先前邊界；唯有在所有缺口皆已解決且不再有已知遺失時，它才會跨越該不確定性向前推進。CLI 與 Console 會將已驗證／已還原的計數與未解決的歷史紀錄區分開來；無法讀取的證明紀錄日誌則會維持為明確的診斷錯誤。

### 傳遞收據之前的歷史紀錄 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久性傳遞證明。一般的 `node reconcile` 指令會刻意停留在已追蹤邊界內。獨立的保留歷史稽核可以在不重寫原始宣告或將該邊界往回移動的情況下，確認目前實際存在的內容。

復原舊有歷史紀錄時，請依下列順序進行：

1. 在佇列保留機制移除更多證據前，於來源節點上保留一致的 SQLite 快照。盤點較舊的快照與 PostgreSQL 備份；排除驗證用資料庫與合成的煙霧測試紀錄。
2. 依據完整內容驗證重疊的來源識別。依原始緩衝區序號或日誌 UUID 聯集重複的快照。記錄來源檔案雜湊、精確時間邊界、資料列數以及任何遺漏的序號範圍。
3. 對照目的地檢查有界頁面。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測計並非原始量測值。舊的 SQLite 日誌僅保留毫秒而非其傳輸時的微秒序列：請以保留的精確度進行比對，包括所有結構化欄位與相同紀錄的數量。
4. 僅還原遺漏且符合資格的紀錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、頁面證明與進度計數器會連同持久性 PostgreSQL 設定一起認可。請在經過審查的維護背景程式中明確維持已驗證的傳輸、原生執行時期以及記憶體與頁面預算。背景常駐程式絕不會隱含地安裝或執行這類維護工作。
5. 復原後再次執行唯讀的內容比對。保留快照與稽核報告，包括任何未解決的範圍或精確度限制。

原始檔案可以補充資料庫快照中缺少的額外事件。請在主機上保留原始檔案，對於作用中的檔案則需保留固定的位元組範圍。僅匯入具有可信賴絕對時間戳記與明確事件識別的紀錄。在插入前請同時檢查完整結構化內容以及現有事件的時間與訊息：中繼資料不符屬於明確的未解決案例，而非允許新增重複項或覆寫舊資料列的依據。請將無日期的資料行與不完整的多行紀錄繼續封存；實體行數並不等於遺失事件的數量。

時間與訊息的碰撞只能透過額外的識別證據來解決。例如，兩筆相鄰的生命週期紀錄可能在同一毫秒內標示不同的 `workerId` 值。在將其視為兩個不同事件之前，請先比對原始資料行、其雜湊值以及所有已儲存的欄位。單憑不同的中繼資料值，並不足以判定該事件是遺漏的事件，或是同一個事件經過了轉換。

將已審查的復原記錄為帶有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已經驗證的來源，且其已知正數缺口數量等於新來源的預期數量。原始資訊清單與頁面證明維持不變。未知的數量、已變更的指紋、相互衝突的復原與已過期紀錄皆無法關閉缺口。唯有包含所有預期資料列與正確雜湊鏈的最終交易，才會公開獨立的復原證明。這些都是經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的頁面雜湊與認可結果。它們獨立且附有總和檢查碼的遷移歷史紀錄使用 Omnitron/Titan/Kysera 執行器。頁面會形成雜湊鏈，其最終摘要與總資料列數必須符合來源資訊清單。遺失的回應可以重播相同頁面；已變更的資料、斷裂的雜湊鏈或衝突的識別則會使交易失敗。部分匯入會明確維持為部分狀態。正常的資料擷取、即時量測計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開**收據之前的歷史紀錄 · 涵蓋範圍與缺口**。兩者皆讀取相同的 `history` DTO：來源時間邊界、已檢查／預期資料列數、現有／已還原數量、驗證時間、保留的時間戳記精確度與明確缺口。已復原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立來源 ID；未解決的缺口仍會保持可見。已驗證的來源範圍並不保證更早之前的歷史紀錄。未知的遺漏資料列數仍維持未知；空的佇列無法將其變為零。

修復期間請遵循已設定的保留原則。指標復原會拒絕超過其歷史保留期限的資料點。超出選定日誌保留期限的遺漏日誌會計為 `expiredRows`，並保留在已保存的來源封存檔中；不會為了再次被修剪而重新插入這些日誌。認可證明描述的是特定時間點的稽核結果，而非永久保留每一筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無需在即時資料表中建立第二份複本。

### 可重現的原生節點封裝包 {#reproducible-native-node-bundles}

在執行中版本的旁邊準備原生背景常駐程式更新。包含 `package-lock.json` 的封裝包會使用 `npm ci --omit=dev` 進行安裝；在發佈候選目錄之前，安裝程式會拒絕任何對該鎖定檔案的變更。沒有鎖定檔案的較舊封裝包會保留其安裝路徑，但其間接相依套件版本不會被凍結。在準備可重複的機群部署時，請納入並驗證鎖定檔案。

安裝與啟用是分開的。安裝會驗證封存檔雜湊、安裝至全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時會驗證其完整的安裝收據。它不會就地修復正在執行的發行版本。原生相依套件必須針對目標作業系統、架構與 Node 執行時期進行建置與測試；macOS 凍結執行時期並非 Linux 封裝包。

仍擁有應用程式行程的背景常駐程式在進行完整節點更新時，需要受控重新啟動。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則、目前框架版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆轉的框架繫結合約。進行維護前，請在隔離複本上同時驗證候選繫結與先前繫結的還原作業。復原期間請保留應用程式發行版本、憑證與資料；絕不可將舊的複寫資料庫還原覆蓋在備份之後收集的項目上。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 執行檔、預先載入引數、工作目錄與私有環境，讀取先前上線應用程式在磁碟上的啟動宣告。若讀取失敗，會在任何行程停止或相依套件重新繫結之前拒絕轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或復原收據。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康合約的涵蓋。讀取作業的總期限為兩分鐘。這會針對目前的應用程式繫結驗證載入器，但無法取代在隔離複本上測試候選繫結。

讀取宣告並不會匯入每一個背景工作模組。在切換隔離或釘選的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊與原生附加元件。即使 Node 擁有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依套件仍屬於 npm 套件；若資訊清單以內建模組替代，雖然可能通過雜湊檢查，但在執行如 `process/` 這類匯入時仍會失敗。請將每個註冊項目的驗證器與相依性快照連同其成品一併保存，並在停止應用程式前拒絕不完整的快照。

一次僅更新一個節點。在移至下一個節點之前，請先驗證每個先前執行中應用程式的健康狀態、RPC 驗證與複寫進度。僅有背景常駐程式處於執行狀態並不足以滿足這項檢查。[後端交接工作流程](./backend-handoff.md)僅在另外準備的常駐擁有者轉換完成後才會提供；一般的封裝包升級不會暗中變更行程擁有權或系統帳號。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

主節點與節點可獨立升級。新版主節點會附加包含 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略該額外欄位。新版節點仍會接受舊版確認訊息，並將其記錄為未驗證。僅會推送至自訂接收器的背景工作程式，在升級其控制器之前必須先支援已驗證的拉取機制。在推進部署之前，請先檢查最新的網格狀態與新的收據。

在 SQLite 遷移期間，現有的待處理 ID 會維持不變。新附加的項目在線上傳輸時會使用持久性的隨機緩衝區紀元（epoch）與序號。因此，新的本機資料庫不會與主節點帳本中先前資料庫的 ID 發生碰撞。來自其他紀元的收據會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整個狀態一併還原，並與主節點協調重播作業。切勿手動複製資料表或重設序號。

SQLite 證據使用以 Titan 與 Kysera 為後盾的公開 Omnitron 遷移執行器。結構描述變更與遷移歷史紀錄會一起認可。此遷移為累加式設計，且沒有具破壞性的自動回復機制。較舊的主節點可以確認新版節點的批次，但其收據仍維持未驗證狀態。當節點開始發出帶有紀元限定的 ID 後，降級其二進位檔需要明確的相容性計畫：較舊的產生器會退回使用數值 ID，並可能以不同的帳本金鑰重送待處理項目。後端相容性檢查涵蓋主節點與本機節點雙方的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄紀錄。去重複帳本具有保留時間視窗；它並非無限制的恰一次（exactly-once）封存庫。

## 交付 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可以在維持目前服務執行的同時，接收經過驗證的操作者（operator）與主機計畫（host plan）。請將交付與啟用視為兩個獨立的核准程序。請使用管理員帳號，並為每台主機保留原始收件匣 ID、資訊清單摘要（manifest digest）與審查記錄。

| 階段 | 指令 | 需保留的證據 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理註冊資訊。此操作只會讀取控制器記錄，不會聯繫節點。 |
| 准許接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查記錄與獨立的驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選接收端的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回一組摘要。`install` 與 `inspect` 需要該摘要與原始資訊清單。安裝不會變更目前的執行時期選擇。 |
| 匯入操作者或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次交付皆各自對應獨立的本機收件匣與資訊清單。 |
| 交付輸入項目 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留來自 `review` 的接收端摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件匣、其資訊清單、接收端審查結果與原生選擇修訂版。在核准前，請確認傳回的堆疊、應用程式與容器數量。 |
| 觀察直接切換 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | 檢視保留的執行時期預覽，或在 SSH／控制器斷線後恢復觀察，無需停止工作負載或重播 `apply`。 |

上述為指令名稱，請使用固定 CLI 的 `--help` 檢視所需的輸入參數。唯有轉換流程的 `apply` 才能請求執行已審查的切換。除了在 `--recipient-review` 中提供接收端摘要之外，`apply` 與 `recover` 皆須在 `--review` 中提供原始的準備階段摘要。

若要在 Linux systemd（包含 systemd 249，使用字面 `systemd-run` 引數）上對所有三個角色執行無人值守的直接冷替換（A→C），當候選版本 C 宣告 `directPairRestartProtocol: 1`（在 Node `22.23.4` 或 `24.10.0` 上通過驗證，具備連續兩筆原生建置收據 `[A, C]`，並已演練在至少 30 秒內出現 3 次不健康檢查後自動回滾）時，請使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。請使用 `xec host-client` 產生權限為 `0700` 的啟動器，透過 `runuser` 降權離開 root，以執行服務帳號所選定的 CLI。

**若回覆遺失**，請保留相同的收件匣。針對接收端安裝，請使用 `receiver inspect`；針對被動交付，請比對 `delivery inbox-status` 與 `delivery inspect`；針對系統轉換，在考慮執行復原之前，請先檢查 `system-transition status`／`observe` 以及原始執行個體與操作者收據。再次傳送 apply 請求可能會中斷正在進行中的切換作業。

### 主機端接手的階段 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳號與實體執行個體。`omnitron service system-preview` 會在服務帳號下讀取兩份保留的執行時期預覽，而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）則負責監督已審查的 systemd 配對轉換作業。主機端協調（reconciliation）可檢視遭到中斷的操作。外部替換後的前進啟動（forward boot）需要單獨的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作程序，請勿手動呼叫。

關於驗證輸入項目、准許條件、複本容量原則與復原程序，請參閱 [0.4.46 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md)與[叢集容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)。

### 叢集容量與滾動准許 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中為堆疊宣告選用的 `capacity`（`StackCapacity`），即可根據尖峰連線數、尖峰每秒請求數與餘裕空間（headroom）計算所需的複本數（`serving + reserveNodes`），以及選用的最低主機成本。若剩餘的其他就緒主機（觀測時間 `<= 30s`）少於 `required - 1` 台，滾動式叢集部署會自動暫停；部署時會優先選擇遷移擁有者（migration owner），其次為已確認的空置或已停止插槽，並在依節點挑選前先固定整個堆疊範圍的 Redis 資料庫配置。使用 `omnitron topology capacity <project> <stack> [--draft]` 可檢視並暫存新增項目。

## 多區域架構模式 {#multi-region-patterns}

每個獨立區域應使用各自專屬的叢集 ID 與授權資料庫。單一跨區域控制平面要求所有參與者都能在其租約預算（lease budget）內連線至同一個可寫入的主資料庫。獨立管理的節點無需加入叢集，即可使用機群清冊（fleet inventory）與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當續約失敗或本機期限屆滿時，發生網路分區的控制器便會失去其可用的授權。無法讀取授權主資料庫的工作程序會拒絕新的停止操作（stop effect）；可讀取的待命資料庫（standby）亦無法授權停止操作。資料庫復原後，請將還原的租約歷史記錄與接收端所接受的世代（epoch）進行比對。若出現較舊的世代或同一世代中發生執行實體（incarnation）衝突，則必須進行協調。在重試部分完成的操作之前，請保留現有的應用程式擁有者並檢視節點收據。

## 維運操作 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 列出機群成員與保留鎖定 | `omnitron fleet list` |
| 設定配置保留（排空，drain） | `omnitron fleet drain <member-id> [--apply]` |
| 恢復已排空的成員 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 釋放離線的已排空成員（管理員） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 個別節點連線檢查 | `omnitron node check <id>` |
| 警示交付演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調工作程序指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀況 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將先前觀測到的領導者視為後續操作的授權。** 必須在資料庫交易或遠端接收端驗證目前的世代（epoch）。
- **讓同一協調命名空間內的控制器使用各自獨立的資料庫。** 所有競爭者都必須使用同一個可寫入的授權資料庫，且該資料庫在復原時必須保留世代記錄。
- **將舊版對等節點投票（peer voting）與 PostgreSQL 租約混用。** 在准許協調工作之前，請先透過已審查的計畫將所有已啟用的參與者完成轉換。
- **刪除已過期的租約資料列。** 這會重設隔離世代（fencing epoch）；請在不刪除歷史記錄的情況下釋放擁有權。
- **未設定上限的連線池／鎖定等待時間。** 請設定有限的連線池取得期限；租約操作本身已限制 SQL 陳述式與鎖定的等待時間。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它是標稱每 15 秒從主節點拉取一次的批次複寫機制。若需要即時的跨常駐程式協調，請直接對相關服務使用 RPC。
- **編輯從屬節點的 `data/daemon-state.db` 並期待變更會向上傳播。** 從屬節點位於主節點設定的下游，任何本機編輯都會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集在整體架構中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [常駐程式](./daemon.md#daemon-configuration) — 叢集設定欄位
