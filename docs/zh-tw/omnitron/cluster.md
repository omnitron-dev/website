---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集與機群"
description: "多節點 Omnitron —— 領導者選舉、狀態複寫與機群作業。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# 叢集與機群 {#cluster-fleet}

當您在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領導者選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁將涵蓋這兩者。單一節點的維運人員可略過此頁——若未設定 `cluster.enabled: true` 或註冊機群節點，這些機制皆不會執行。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 完成驗證。

若需了解擁有者（owner）、守護者（guardian）、節點拓撲及 Console 術語的視覺化介紹，請先參閱[架構指南](./architecture.md)。

## 雙重角色，雙層架構 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集 | 少數守護行程之間的領導者／跟隨者協調 | `OmnitronCluster` |
| 機群 | 節點清冊、跨節點機群作業 | `OmnitronFleet`、`OmnitronNodes` |
| 狀態同步 | 守護行程之間的批次複寫 | `OmnitronSync` |

處於 `role: master` 的守護行程即為控制平面。處於 `role: slave` 的守護行程則會自主執行，並透過 `OmnitronSync` 同步回主節點。選用的叢集協調機制會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 使用時機 {#when-to-use-what}

| 部署組態 | 適用方式 |
| ----- | --- |
| 單機部署，無需高可用性（HA） | 兩者皆不需要——使用預設 `role: master`，不啟用叢集 |
| 多台主機，無領導者概念（各守護行程獨立運作） | 機群——註冊節點並進行跨節點查詢 |
| 多個控制器需要共享的權威狀態觀察 | 選用的 PostgreSQL 租約協調；外部效應仍需接收端隔離防護 |
| 多區域架構，自治邊緣節點同步至中央主節點 | 機群搭配 master-slave 角色模式（無需叢集） |

## 以 PostgreSQL 為權威來源的協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現已改用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 中的資料列會記錄控制器身分識別、每次程序生命週期專屬的新啟動代次（incarnation）、持久化的十進位紀元（epoch），以及由 PostgreSQL 計算的到期時間。遷移指令碼 `016_cluster_lease` 會透過 Omnitron 的遷移門面（migration facade）建立此資料表。該提供者不會在啟動期間自行建立資料表。

這取代了先前的對等選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告成為領導者、變更任期（term）或抑制選舉。所有其餘的叢集 RPC 方法皆需要經過驗證的授權權限。

租約的取得與續約均採同步提交。競爭者透過同一筆資料庫資料列進行序列化；釋放租約時會保留該紀元而非將其刪除。新的持有者會獲得更高的紀元值。已過期的授權無法續約，且舊持有者無法釋放其繼任者的租約。使用十進位字串可保留超出 JavaScript 安全整數範圍的紀元值。

PostgreSQL 提供了[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用同一個可寫入的資料庫，且其復原／容錯移轉原則必須保留已提交的紀元。這是一種由資料庫支援的協調機制，而非獨立的 Raft 法定人數（quorum）或複寫的 Omnitron 命令日誌。

### 權限與效應隔離 {#authority-and-effect-fencing}

工作節點僅會在驗證控制器的 Ed25519 簽章，並於可寫入的 PostgreSQL 主資料庫上讀取目前租約後，才會准許受管堆疊的停止作業。已簽章的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、擁有者修訂版本、應用程式世代（generation）、不可變容器 ID 以及到期時間。工作節點會在其持久化狀態中記住已接受的最高紀元，並在應用程式關閉、基礎架構除役與容器移除之間再次檢查權限。租約遺失可能會導致部分停止的狀態；在繼續執行前，請先檢查各節點的執行結果並向目前的領導者取得新計畫。在領導權轉移前已准許的工作可繼續完成，而無法連線的節點則會維持未確認狀態。

若效應發生於同一個 PostgreSQL 交易內，請使用 `PostgresLeaseStore.withLease`。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原流程會將最後一次節點停止、應用程式世代、保留的釋出版本、啟動組態與配置位置繫結至新的已簽章操作。每個節點在開啟其擁有者之前，以及派送每次啟動作業之前，都會檢查即時租約。已准許的啟動作業即使跨越領導權轉移仍可完成，後續的啟動作業則必須具備目前的權限。復原計畫具有五分鐘的准許時間視窗。新的部署與基礎架構佈建則需要獨立的接收端配接器，請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。有狀態的容錯移轉另外需要由資料服務強制執行的隔離柵欄（fence），請參閱[交付閘門](./release-readiness.md)。

控制器會從資料庫請求**之前**開始限制本地端的新鮮度，利用單調時間（monotonic time）與針對主機休眠的牆上時鐘（wall-clock）到期防護機制來進行計算。延遲的回應無法開啟新的完整生命週期。資料庫故障、續約失敗或確認逾時，都會使控制器轉為跟隨者；在關機或維運人員要求主動卸任（step-down）後，尚未完成的待決請求亦無法使其恢復領導地位。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移指令碼 `016_cluster_lease` 套用至共享的權威資料庫。在守護行程服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。為控制器授予 `titan_database_leases` 資料表的 `SELECT`、`INSERT` 與 `UPDATE` 權限；工作節點僅需 `SELECT` 權限。遠端連線必須設定 `sslmode=verify-full`，並採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定下列欄位。所有參與者應使用相同的叢集 ID，且每個安裝個體需具備唯一且穩定的接收端 ID。在堆疊拓撲中釘選每個目標相符的 `nodeId`。節點的位址可獨立於接受配置時的身分識別進行變更。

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

這兩個時間欄位皆為選填。每次租約必須涵蓋至少三個心跳（heartbeat）間隔。控制器亦需要本地端的機群身分識別以進行選舉。若重新啟動時遺失組態或身分識別不相符，工作節點的持久化註冊將會拒絕啟動。一般的單一控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調狀態、權限原因、紀元、觀察到的領導者與租約新鮮度 |
| `stepDown()` | administrator | 於本地端降級、釋放此紀元，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態輸出包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化腳本中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立運作的守護行程；工作節點會回報其註冊的身分識別。若舊版對等節點未具備診斷服務，則會顯示未知的參與狀態並傳回非零的 CLI 結束狀態碼。復原前檢查（recovery preflight）會分別檢查程序擁有者的能力與保留的證據。`term` 為十進位紀元字串，若未觀察到任何權限則為 `null`。過期的觀察結果不會包含 `leaderId`，而先前的 `votedFor` 欄位已被移除。CLI 所回報的權限與原因與傳回給 Console 節點診斷畫面的資訊完全一致。

若無法確認租約是否已釋放，卸任操作會回報失敗；本地控制器仍會維持降級狀態，且資料庫租約會依正常時間到期。系統絕不會宣稱另一台控制器已接管領導權。程序關閉亦會在釋放權限前，使待決的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

在替換後端之前，請先準備附加式的結構描述（schema）擴充並保留經過驗證的復原（rollback）構件。現有的 master/slave 程序無需啟用叢集協調。請勿在已啟用的控制平面中混用舊版對等選舉控制器與租約控制器：在啟用新的協調模式前，請先停用所有參與者上的舊版選舉機制。僅此變更本身既不會轉移執行中的工作負載，也無法證明有狀態容錯移轉的安全性。

## 組態同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，守護行程會建立一個組態雜湊追蹤器，該追蹤器提供比對與同步輔助函式。控制器之間的生態系（ecosystem）檔案自動分發尚未整合至守護行程的啟動流程中，因此請在每台控制器上獨立佈建經過審查的宣告檔案。

## `OmnitronFleet` RPC 服務 —— 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

機群與叢集不同。機群是任何已註冊節點的集合，彼此之間無需進行領導者選舉。

| 方法 | 權限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級／降級節點角色 |
| `drainNode({nodeId})` | operator | 排空此節點上的工作負載 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### 機群存活狀態 {#fleet-liveness}

主節點排程器會依設定的健康檢查間隔更新自身已註冊的資料列。遠端健康狀態與連線能力則來自針對已註冊節點的檢查及已驗證的網狀網路（mesh）觀察結果。呼叫端無法僅憑提供節點 ID 來更新任意節點的存活狀態。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（預設為 `90_000 ms`）。

## `OmnitronNodes` —— 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務持有即時登錄表；而 `OmnitronNodes` 則持有**已註冊清冊**（已宣告的節點、SSH 憑證、健康狀態歷史紀錄）。兩者功能有所重疊，但各自服務於不同的目的。

主要方法類別：

- **清冊管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線檢查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史紀錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。

### 正常運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分桶（bucketed）的歷史健康狀態。Web 應用程式會利用此資料來繪製綠／黃／紅三色的可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每桶 5 分鐘） |

每個時間桶會將 ping／omnitron 正常運作時間回報為 `0.0–1.0` 的百分比。（守護行程的健康監控背景工作程式保留了更長的保存視窗——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但這些設定僅控制檢查紀錄的儲存，而非此方法的預設時間視窗。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

主從複製機制。從屬節點會在本機收集指標、日誌、追蹤資料與警示事件。主節點每 15 秒透過已驗證的 Netron 連線拉取批次資料並加以寫入，接著確認已接受、重複或明確捨棄的 ID。失敗的項目則會維持待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬端：無需等待定期同步即可拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 不可分割地釋放 ID，並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 測得的佇列位元組數／存留時間、持久性收據歷史、連續進度與已記錄的遺失 |

針對保留的歷史資料，請透過[控制器對帳](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警示傳遞演練](./observability.md#alert-drill)的工作程序端功能。

### 連線憑證 {#connection-credentials}

對於已註冊的節點，控制器一律會開啟通往守護程序的 Xec SSH 通道，並僅向數值型迴路（loopback）接聽程式出示其持有人權杖（bearer token）。單純可連線的公開 TCP 連接埠僅允許執行存活探測（liveness probe）。內建的網狀網路撥號器（mesh dialer）會為每個節點核發效期五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron 對等節點上續約該憑證，同時合併並行呼叫與心跳讀取。SSH 通道與執行中的作業會維持不中斷。節點在每次叫用時都會獨立檢查已簽章的身分及其到期時間。

憑證續約設有十秒的期限。若續約失敗，系統會阻止派送等待中的作業並以新憑證重新連線，但不會重播應用程式的變更操作。遭拒絕的簽章會清除快取的節點簽章密鑰，而傳輸逾時則不會判定密鑰錯誤。網狀網路狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，且不包含任何憑證機密資料。CLI 與 Console 會將已過期的身分區別於正常的已驗證連線。

導入每次呼叫的權杖到期檢查時，請先更新主節點再更新一般節點：舊版主節點無法為已核准的對等節點續約身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可續約的憑證在到期後必須建立新連線。未經身分驗證的純連線可探測存活狀態，但無法進行資料複製。

網狀網路驗證要求遠端守護程序確認具有有限效期的 `service_role` 主體（principal）。Ping 僅能證明網路可達性；讀取發行版本以進行准入檢查、輪詢待送匣（outbox）以及下達指令，皆需要經過驗證的對等節點。若有多個已註冊的節點 ID 指向同一個守護程序位址，該位址將無法用於控制操作，直到註冊資訊明確無歧義為止。

堆疊部署會使用與網狀網路相同的已註冊守護程序主機、連接埠及選用節點 ID。登錄檔（registry）或信任存放區（trust store）若發生失敗，系統會在派送 SSH 前中止部署。

進行 SSH 啟動程序時，請先將觀測到的主機指紋與獨立信任的複本比對，再予以核准。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選（pin）資訊。若未設定釘選資訊，Xec 會要求控制器帳號的 `known_hosts` 中必須已有相符的項目。新機器必須經過明確的信任決策後，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步組態 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

專為**最終一致性（eventually consistent）**複製而設計：
- 從屬節點會使用開啟 `synchronous=FULL` 的本機 SQLite WAL，緩衝已啟用的資料類別。所設定的位元組預算可能會逐出最舊且尚未傳遞的項目；這些遺失都會被記錄下來。
- 主節點拉取會在完成驗證並重新連線後恢復；失敗的項目會繼續留在緩衝區中。
- 連線重試採用指數退避（exponential backoff）；應用程式行程則會獨立持續運作。
- 冪等批次——可安全重試。
- 衝突解決：組態以主節點的時間戳記為準；從屬節點資料則為僅附加（append-only）。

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

即使主節點離線，從屬節點上的應用程式仍會獨立繼續運作。複製機制會依設定的緩衝區預算上限保留資料。當主節點恢復連線時，待處理資料會在後續的掃描週期中排空；狀態資訊也會保留任何遺失的證據。

### 分別判讀連線、積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 節點詳細資料頁面皆透過瀏覽器安全的 `@omnitron-dev/omnitron/sync-reading` 進入點採用相同的判讀邏輯：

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

已連線的 RPC 通道僅能證明網路可達性，並不代表複製正常運作。主節點必須先取得最新狀態才會回報進度。空佇列代表已排空；有近期確認且佇列留存時間短代表進度同步中；較舊的待處理資料代表正在追趕進度；而沒有近期確認的佇列則代表落後。持續時間皆於來源節點上量測，因此主機時鐘偏差不會造成誤判延遲。

新版節點會回報精確的 UTF-8 酬載位元組數。`bufferSize` 涵蓋待處理的酬載；`retainedBufferSize` 則同時包含已釋放、正等待保留週期處理的項目。兩者皆非 SQLite 檔案、其索引或 WAL 在檔案系統上的大小。系統透過交易觸發器維護的單例記錄搭配索引搜尋來提供狀態，無需在每次輪詢時掃描整個佇列。舊版結構描述則使用實測的備援方案。

選用的 `evidence` 物件可在守護程序替換與一般資料保留清理後繼續保留：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`、`since`、`firstTrackedId` | 已記錄歷史資料的涵蓋範圍；更早之前的資料不附帶任何保證 |
| `producedThrough` | 此緩衝區中產生的最高本機序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含已捨棄或已逐出的項目 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久性酬載收據；會在待處理、未驗證或遺失的項目處停止 |
| `committedRows` | 經由初始資料庫提交或後續酬載繫結對帳確認的項目 |
| `discardedRows` | 記錄拒絕原因後釋放的永久拒絕項目 |
| `unverifiedRows` | 缺乏持久性酬載證明即已釋放的項目 |
| `evictedRows` | 因本機緩衝區上限而遭移除的未傳遞項目 |
| `lastCommittedAt`、`lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

`unverifiedRows` 計數為零代表涵蓋自 `firstTrackedId` 起的這個已記錄紀元（epoch）。較舊的緩衝區資料列可能帶有 `syncOutcome = NULL`，因為當時的接收端早於收據記帳機制。該值缺失既不能證明資料已持久化，也不代表資料已遺失；這些資料列位於此對帳邊界之外，不會被隱含認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個受追蹤項目之前的邊界表示尚未證實任何連續收據。計數器僅適用於指定的追蹤紀元。即使佇列已清空，遺失記錄仍會維持可見；重新啟動或資料保留清理作業不得將其抹除。

主節點會在與資料相同的交易中持久化每筆收據的結果。即使回應遺失並重送批次資料，仍會保留該結果：先前已捨棄的項目絕不會變成重複提交。若記錄捨棄結果失敗，來源端會將該項目維持在待處理狀態。自遷移 `015_persistent_metrics` 起，指標會於同一筆交易中透過 Titan 的 PostgreSQL 配接器寫入。因此，成功的收據能同時證明酬載與其帳本項目皆已提交，並會保留原始量測時間戳記與已驗證的來源節點。

在已更新的從屬節點守護程序上，Titan 的 SQLite 配接器會在單一交易中同時寫入圖表歷史資料與複製待送匣（outbox）。若待送匣寫入失敗，兩者會一併回復（rollback）；以相同取樣 ID 重試不會將重複項目排入佇列。這取代了可能會略過延遲取樣的輪詢浮水印機制。圖表資料保留清理絕不會移除尚未傳遞的待送匣項目。

歷史的 `unverifiedRows` 不會因系統升級而自動升級為已確認。較舊的記憶體內目標端可能已接收數值，卻未持久化其原始取樣。舊版節點可以立即接收新的持久性收據，但仍須更新其自身的後端，才能獲得不可分割的本機待送匣功能。緩衝區上限與已知遺失計數器仍繼續適用；請參閱[指標持續化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標收據 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 來檢查已保留且已釋放的指標項目。若打算修復所識別出的歷史資料，請加上 `--restore`。分頁受項目數與位元組數限制，會固定來源紀元／邊界，並傳回鍵集游標（keyset cursor）。正常的資料收集與複製作業會獨立持續進行。

只有當取樣的指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，才視為符合。經過重新取樣的圖表資料並非精確的來源取樣。以不同內容重複使用同一識別碼會導致交易失敗。遺失的歷史資料會使用與一般寫入相同的穩定取樣識別碼及 Titan PostgreSQL 配接器來還原。還原舊資料點不會覆寫最新的量表（gauge）數值。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、酬載雜湊、取樣識別碼、來源紀元、原始帳本結果、收據 ID 與驗證時間。已還原的取樣、證明與摘要計數器會一併提交。原始的 `sync_ingested` 聲明會予以保留：今日進行的修復並不能證明舊版接收端在當初傳遞時就已提交該筆資料。

在來源端上，證明必須與仍保留的不可變酬載及紀元相符。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增，會在單一 SQLite WAL/FULL 交易中提交。確認作業會在讀取來源快照前先保留 SQLite 寫入鎖定，因此並行的即時寫入作業不會使延遲的讀取升級為寫入（read-to-write upgrade）失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會使同一項目被計數或還原兩次。失敗後請使用相同游標重試；無需重設佇列或還原資料庫。其他資料類別、已清除的酬載、遭拒絕的項目、衝突的內容以及不同紀元的資料，皆無法透過此指標復原路徑進行認證。

選用的日誌擁有各自含總和檢查碼（checksum）的 `sync_reconciliation_migrations` 遷移歷史，透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器管理。它會新增兩張資料表，且不更動核心登錄檔。以相同程式碼建置並經過審查的工作程序可與執行中的守護程序並存，對較舊的節點執行對帳，無需變更應用程式擁有權或服務單元。請釘選並驗證該工作程序、使用節點現有的原生相依套件，並先以較舊的執行時期測試重新開啟其資料庫。一般 CLI 使用 RPC 通訊，絕不會隱含安裝工作程序。

還原作業會遵守 `monitoring.metrics.historyMaxAge` 設定；已提交但因超過保留期限而移除的資料不會被悄悄恢復。證明僅記錄過去曾發生提交，並不保證酬載會無限期保留，也不代表複本或備份仍可使用。證明紀錄日誌會獨立於圖表與佇列保留機制之外，僅保存雜湊與識別碼而不保留完整酬載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界就會採取保守策略，可能停留在先前的邊界上；唯有在所有缺口皆已解決且不再有已知遺失時，邊界才會向前推進並超越該不確定區間。CLI 與 Console 會將已驗證／已還原的數量與未解決的歷史資料區分開來；無法讀取的證明紀錄日誌則會維持為明確的診斷錯誤。

### 交付回執之前的歷史記錄 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久性交付證明。一般的 `node reconcile` 指令會刻意維持在已追蹤的邊界之內。獨立的保留歷史稽核可以在不重寫原始聲明或將該邊界向後移動的情況下，確認目前實際存在的資料。

還原舊有歷史記錄時，請遵循以下順序：

1. 在佇列保留機制移除更多證據之前，先在原始節點上保留一致的 SQLite 快照。清點較舊的快照與 PostgreSQL 備份；排除驗證用資料庫與合成的冒煙測試記錄。
2. 依據完整內容驗證重疊的來源身分。依原始緩衝區序列或日誌 UUID 合併重複的快照。記錄來源檔案雜湊值、確切時間範圍、資料列數以及任何遺漏的序列範圍。
3. 針對目標端檢查有界頁面（bounded pages）。指標必須符合其原始名稱、數值、時間戳記與正規化標籤。重新取樣的量測計（gauge）並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非傳輸時的微秒序列：請以保留的精度進行比對，包含所有結構化欄位以及相同記錄的數量。
4. 僅還原遺漏且符合資格的記錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料（payload）、頁面證明與進度計數器會隨持久性 PostgreSQL 設定一同提交。請在經過審查的維護工作程序（maintenance worker）中明確設定已驗證的傳輸方式、原生執行時期與記憶體／頁面預算。背景服務（daemon）絕不會隱含地安裝或執行這類工作程序。
5. 還原後再次執行唯讀內容比對。保留快照與稽核報告，包含任何未解決的範圍或精度限制。

原始檔案可提供資料庫快照中缺少的額外事件。請在主機上保留原始檔案，包括使用中檔案的固定位元組範圍。僅匯入具有可信絕對時間戳記與明確事件身分的記錄。插入前請同時檢查完整的結構化內容以及現有事件的時間與訊息：中繼資料不符屬於明確的未解決案例，而非允許新增重複項目或覆寫舊資料列的依據。將無日期標記的文字行與不完整的多行記錄保持封存狀態；實體行數並不等於遺失的事件數。

時間／訊息衝突只能透過額外的身分證據來解決。例如，兩筆相鄰的生命週期記錄可能在同一毫秒內指定了不同的 `workerId` 值。在將它們視為兩個獨立事件之前，請先比對原始文字行、其雜湊值與所有儲存的欄位。單憑不同的中繼資料值，並不足以判定該事件是遺漏還是同一事件經過轉換。

將經過審查的還原作業記錄為帶有 `resolvesGap` 的新 `HistoryManifest`，其中包含 `sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已驗證的來源，且其已知正數缺口計數須等於新來源的預期計數。原始資訊清單（manifest）與頁面證明維持不變。未知的計數、變更的指紋、相互衝突的還原作業以及已過期的記錄，皆無法關閉缺口。唯有包含所有預期資料列且具備正確雜湊鏈的最終交易，才會公開獨立的還原證明。這些都是經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存已排序的頁面雜湊值與提交結果。它們獨立且附帶校驗碼的遷移歷史記錄使用 Omnitron/Titan/Kysera 執行器。頁面構成一條雜湊鏈，其最終摘要與總資料列數必須符合來源資訊清單。遺失的回應可以重播同一頁面；但資料變更、雜湊鏈斷裂或身分衝突都會導致交易失敗。部分匯入會明確維持為部分完成狀態。正常的資料擷取、即時量測計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **History before receipts · coverage and gaps**（回執之前的歷史記錄 · 涵蓋範圍與缺口）。兩者皆讀取相同的 `history` DTO：來源時間範圍、已檢查／預期資料列數、現有／已還原計數、驗證時間、保留的時間戳記精度與明確缺口。已還原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立的來源 ID；未解決的缺口仍會維持可見。已驗證的來源範圍並不代表更早的歷史記錄已獲認證。未知的遺漏資料列數仍維持為未知；空的佇列無法將其轉為零。

修復期間請遵守設定的保留原則。指標還原會拒絕超出其歷史保留期限（history horizon）的資料點。位於所選日誌保留期限之外的遺漏日誌會計為 `expiredRows`，並保留在已保存的來源封存中；系統不會為了再次修剪而將它們重新插入。提交證明描述的是特定時間點的稽核結果，而非永久保留每筆承載資料。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，而無須在即時資料表中建立第二份複本。

### 可重現的原生節點套件組合 {#reproducible-native-node-bundles}

在執行中版本的旁側準備原生背景服務更新。包含 `package-lock.json` 的套件組合（bundle）會使用 `npm ci --omit=dev` 安裝；安裝程式在發佈候選目錄之前，會拒絕任何對該鎖定檔案的變更。不含鎖定檔案的較舊套件組合會保留其安裝路徑，但其間接相依套件（transitive dependency）版本並未凍結。準備可重複執行的機群（fleet）部署時，請務必包含並驗證鎖定檔案。

安裝與啟用是分開的。安裝作業會驗證封存檔雜湊值、安裝到全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時，會驗證其完整的安裝回執。它不會就地修復正在執行的發行版本。原生相依套件必須針對目標的作業系統、架構與 Node 執行時期進行建置與測試；macOS 凍結執行時期並非 Linux 套件組合。

若背景服務仍擁有應用程式程序，完整的節點更新就需要受控的重啟。請先擷取確切的執行中與已停止應用程式清冊、專案開機原則（boot policy）、目前架構版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依套件是否獨立，或提供可逆的架構繫結（framework-binding）合約。維護前請先在隔離複本上驗證候選繫結以及先前繫結的還原。回滾期間請保留應用程式發行版本、憑證與資料；切勿將舊的複寫資料庫覆蓋還原至備份之後才收集的項目上。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 執行檔、預先載入引數、工作目錄與私有環境，讀取先前在線應用程式的磁碟啟動（bootstrap）宣告。若讀取失敗，系統會在停止任何程序或重新繫結相依套件之前拒絕此次轉換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或還原回執。相同的啟動路徑只會檢查一次，離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態合約涵蓋。讀取作業設有兩分鐘的總期限。這項檢查是針對目前應用程式繫結驗證載入器；它無法取代在隔離複本上測試候選繫結的工作。

讀取宣告並不會匯入每一個工作模組。在切換隔離或釘選版本的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖表，以及套件雜湊值與原生附加元件（native addons）。即使 Node 具有同名的內建模組，宣告為 `process`、`buffer` 或 `events` 的相依套件仍屬於 npm 套件；若資訊清單以內建模組替代，雖然可能通過雜湊檢查，但在執行諸如 `process/` 等匯入時便會失敗。請將每個註冊項目的驗證器與相依性快照連同其產物一併保存，並在停止應用程式之前拒絕不完整的快照。

一次更新一個節點。在移至下一個節點之前，請先驗證每個先前執行中應用程式的健康狀態、RPC 驗證與複寫進度。僅有背景服務處於執行狀態並不足以通過此檢查。[後端交接工作流程](./backend-handoff.md) 僅在另外準備好常駐擁有者（resident-owner）轉換後才會啟用；一般的套件組合升級不會在背後悄悄變更程序擁有權或系統帳號。

### 滾動式升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

主節點與一般節點可獨立升級。新版主節點會隨附帶有 `committedIds` 與 `discardedIds` 的版本化回執；舊版節點會忽略此額外欄位。新版節點仍會接受舊版確認訊息，並將其記錄為未驗證。僅推送至自訂接收端的工作程序，必須先支援已驗證的拉取（authenticated pull）才能升級其控制器。推進部署前，請先確認獲得最新的網狀網路（mesh）狀態與新版回執。

在 SQLite 遷移期間，現有的待處理 ID 會維持不變。新附加的項目在網路傳輸時會使用持久性隨機緩衝區紀元（epoch）與序列。因此，新的本機資料庫不會在主節點帳本（ledger）中與先前資料庫的 ID 發生衝突。來自另一個紀元的回執將會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其完整狀態一併還原，並與主節點協調重播。切勿手動複製資料表或重設序列。

SQLite 證據使用以 Titan 與 Kysera 為後盾的公開 Omnitron 遷移執行器。結構描述（schema）變更與遷移歷史記錄會一同提交。此遷移屬於附加式（additive），且沒有破壞性的自動回滾機制。較舊的主節點可以確認新版節點的批次，但其回執會維持為未驗證狀態。一旦節點開始發出帶有紀元限定的 ID，若要降級其二進位檔，就必須具備明確的相容性計畫：較舊的產生器會退回使用數值 ID，並可能以不同的帳本鍵重新傳送待處理項目。後端相容性檢查涵蓋主節點與本機節點的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄記錄。去重複帳本具有保留視窗（retention window）；它並非無限期的恰一次（exactly-once）封存庫。

## 派送 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在現有服務持續運作的情況下，接收經過驗證的 operator 與主機計畫（host plan）。請將派送（delivery）與啟用（activation）視為各自獨立的核准步驟。請使用管理員帳號，並為每台主機保留原始的收件匣 ID（inbox ID）、資訊清單摘要（manifest digest）與審查紀錄（review）。

| 階段 | 指令 | 需保留的證據 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 釘選（pinned）的管理註冊紀錄。此指令會直接讀取控制器紀錄，而不會連線至節點。 |
| 納入接收端封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審查紀錄與獨立的資格驗證證明。 |
| 繫結接收端 | `omnitron fleet rollout import-receiver <binding>` | 所選接收端對應的本機收件匣 ID 與資訊清單。 |
| 安裝接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會傳回一組摘要。`install` 與 `inspect` 都需要該摘要以及原始資訊清單。安裝作業不會變更目前的執行時期選擇。 |
| 匯入 operator 或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次派送各自獨立的本機收件匣與資訊清單。 |
| 派送輸入內容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 請保留來自 `review` 的接收端摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審查切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 請使用 **plan** 收件匣、其資訊清單、接收端審查紀錄，以及原生選擇修訂版本（native selection revision）。核准前請先確認傳回的堆疊（stack），以及應用程式與容器數量。 |

以上皆為指令名稱。如需瞭解必要輸入參數，請參閱已釘選 CLI 的 `--help`。僅轉換（transition）的 `apply` 能夠請求執行已審查的切換作業。`apply` 與 `recover` 除了需透過 `--recipient-review` 傳入接收端摘要外，也都需要透過 `--review` 傳入原始的準備（preparation）摘要。

**若遺失回覆**，請保留同一個收件匣。針對接收端安裝，請使用 `receiver inspect`。針對被動派送（passive delivery），請比對 `delivery inbox-status` 與 `delivery inspect`。針對轉換作業，請先檢查原始執行個體與 operator 回執（receipt），再考慮進行復原。再次傳送新的 apply 請求可能會中斷正在進行中的切換作業。

### 由主機接手的階段 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前檢查已註冊的端點、帳號與實體執行個體。`omnitron service system-transition` 則負責監督已審查的 systemd 成對（pair）轉換。主機端的協調（reconciliation）機制可檢查中斷的操作。若在外部替換後需要向前開機（forward boot），則必須另行取得一組 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作程式（worker），請勿手動呼叫。

如需資格驗證輸入、納入條件與復原程序的詳細資訊，請參閱 [0.4.43 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)。

## 多區域架構模式 {#multi-region-patterns}

每個獨立區域請使用各自不同的叢集 ID 與授權資料庫（authority database）。單一跨區域控制平面（control plane）要求所有參與者都必須在租約預算時間（lease budget）內連線至同一個可寫入的主節點（primary）。獨立管理的節點無須加入叢集，即可使用機群清冊（fleet inventory）與複寫（replication）功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當發生網路分割（partitioned）的控制器續約失敗或超過本機期限時，便會失去可用的授權。無法讀取權威主節點（authoritative primary）的工作程式（worker）會拒絕新的停止作用（stop effect）。僅供讀取的待命節點（readable standby）無法授權停止作業。資料庫復原後，請將還原的租約歷史紀錄與接收端已接受的世代（epoch）進行比對。若出現較舊的世代，或同一世代存在相互衝突的化身（incarnation），則必須進行協調。在重試部分完成的操作之前，請保留現有的應用程式擁有者並檢查節點回執。

## 操作指令 {#operations}

| 目標 | 指令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 排空（drain）節點 | `omnitron --json` 接著呼叫 `OmnitronFleet.drainNode`（尚無 CLI 捷徑指令） |
| 個別節點連線檢查 | `omnitron node check <id>` |
| 警報派送演練 | `omnitron node alert-drill <node> [--reconnect]` |
| 協調工作程式指標 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 機群（Fleet）狀態 | `omnitron fleet status` |
| 機群健康狀態 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將先前觀測到的領導者視為後續作業的授權依據。** 請在資料庫交易或遠端接收端上要求驗證當前的世代（epoch）。
- **在同一個協調命名空間中為控制器使用獨立的資料庫。** 所有競爭者都必須使用同一個可寫入的授權來源，且其復原機制必須能保留世代資訊。
- **混用舊版對等節點投票（peer voting）與 PostgreSQL 租約。** 在允許執行協調作業前，請先透過經過審查的計畫轉換所有已啟用的參與者。
- **刪除已過期的租約資料列。** 這會重設防護世代（fencing epoch）；釋放擁有權時不應刪除其歷史紀錄。
- **無上限的連線池或鎖定等待。** 請設定有限的連線池取得期限；租約操作本身已對 SQL 陳述式與鎖定等待設定了上限。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它是批次複寫機制，主節點（master）標稱拉取週期為 15 秒。若需跨常駐程式（daemon）的即時協調，請直接對相關服務使用 RPC。
- **編輯從屬節點（slave）的 `data/daemon-state.db` 並預期變更會自動同步傳播。** 從屬節點位於主節點設定的下游，任何本機編輯都會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集子系統的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [常駐程式](./daemon.md#daemon-configuration) — 叢集設定欄位
