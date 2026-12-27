---
sidebar_position: 9
id: "zh-tw/omnitron/cluster"
slug: "/zh-tw/docs/omnitron/cluster"
title: "叢集 + 機群"
description: "多節點 Omnitron — 領袖選舉、狀態複寫、機群操作。"
locale: "zh-tw"
canonicalId: "omnitron/cluster"
canonicalSha256: "fbf8aeac9871a062"
---

# 叢集 + 機群 {#cluster-fleet}

當你在多個節點上執行 Omnitron 時，會有兩個子系統負責協調它們：**叢集（cluster）**（領袖選舉、控制平面一致性）與**機群（fleet）**（節點清冊、跨節點查詢）。

本頁面涵蓋這兩者。單節點操作人員可以跳過——若未設定 `cluster.enabled: true` 或未註冊機群節點，這些功能皆不會執行。

已針對 `apps/omnitron/src/cluster/` 與 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 進行驗證。

若想視覺化認識擁有者（owner）、守護者（guardian）、節點拓撲與 Console 術語，請先參閱[架構指南](./architecture.md)。

## 兩種角色、兩個層級 {#two-roles-two-layers}

| 層級 | 概念 | 服務 ID |
| ----- | ------- | ---------- |
| 叢集 | 一小群常駐程式之間的領袖 / 跟隨者 | `OmnitronCluster` |
| 機群 | 節點清冊、跨節點機群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 狀態同步 | 常駐程式對常駐程式的批次複寫 | `OmnitronSync` |

處於 `role: master` 的常駐程式為控制平面。處於 `role: slave` 的常駐程式會自主執行，並透過 `OmnitronSync` 同步回主節點。選用的叢集協調功能會透過 `OmnitronCluster` 觀察目前的資料庫租約持有者；它不會自動轉移應用程式的擁有權。

## 使用時機 {#when-to-use-what}

| 架構配置 | 使用方式 |
| ----- | --- |
| 單機，不需高可用性（HA） | 皆不使用 — 預設為 `role: master`，無叢集 |
| 多台機器，無領袖概念（各常駐程式獨立運作） | 機群 — 註冊節點並進行跨節點查詢 |
| 需要共享權威觀察的多個控制器 | 選用 PostgreSQL 租約協調；外部副作用仍需接收端隔離（fencing） |
| 自主邊緣節點同步至中央主節點的多區域架構 | 機群 + 主從角色模式（不需叢集） |

## PostgreSQL 權威協調機制 {#postgresql-authoritative-coordination}

`LeaderElection` 現在使用選用的 `@omnitron-dev/titan-database/coordination` 提供者。`titan_database_leases` 資料表中的一筆資料列會記錄控制器身分、每個程序生命週期的全新化身（incarnation）、持久性的十進位紀元（epoch），以及由 PostgreSQL 測量的到期時間。遷移 `016_cluster_lease` 會透過 Omnitron 的遷移外觀介面建立此資料表。提供者不會在啟動期間建立資料表。

這取代了先前的對等選舉（peer-election）實作。`requestVote` 與 `leaderHeartbeat` 已不再是 RPC 方法。遠端呼叫端無法自行宣告為領袖、變更任期或抑制選舉。其餘所有的叢集 RPC 方法皆需要經過驗證的授權。

租約取得與續約會以同步方式提交。競爭者會透過同一個資料庫資料列進行序列化；釋放租約時會保留該紀元而非將其刪除。新的擁有者會取得更高的紀元。已過期的授權無法續約，且舊的擁有者無法釋放其繼任者的租約。十進位字串可保留超過 JavaScript 安全整數範圍的紀元值。

PostgreSQL 提供[衝突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[資料列鎖定](https://www.postgresql.org/docs/current/explicit-locking.html)與[資料庫時鐘](https://www.postgresql.org/docs/current/functions-datetime.html)。所有競爭者必須使用同一個可寫入的資料庫。其復原與容錯移轉原則必須保留已提交的紀元。這是以資料庫為後盾的協調機制，而非獨立的 Raft 法定人數（quorum）或複寫的 Omnitron 命令日誌。

### 授權與副作用隔離 {#authority-and-effect-fencing}

工作節點只有在驗證控制器的 Ed25519 簽章並讀取可寫入之 PostgreSQL 主節點上的目前租約後，才會准許受管堆疊停止操作。已簽署的計畫會繫結已註冊的叢集與節點、來源專案與堆疊、擁有者修訂版、應用程式世代、不可變的容器 ID 與到期時間。工作節點會在其持久性狀態中記住已接受的最高紀元，並在應用程式關閉、基礎設施汰除與容器移除之間再次檢查授權。遺失租約可能會導致部分停止的狀態。繼續前請先檢查各節點的結果，並從目前的領袖取得新計畫。在所有權轉移前已准許的工作仍可完成。無法連線的節點則會保持未確認狀態。

在同一個 PostgreSQL 交易中使用 `PostgresLeaseStore.withLease` 來執行副作用。接收端協定支援 `stack.stop` 與 `stack.resume-installed`。復原操作會將最後一次節點停止、應用程式世代、保留的發行版本、啟動組態與配置繫結至一個新的已簽署操作。每個節點會在開啟其擁有者前以及分派每次啟動前檢查即時租約。已經准許的啟動可能會在領袖轉移期間完成；後續的啟動則需要目前的授權。復原計畫具有五分鐘的准許時間窗。新的部署與基礎設施佈建需要個別的接收端配接器。請參閱[恢復已安裝的應用程式](./projects.md#resume-installed-applications)。具狀態的容錯移轉另外還需要由資料服務強制執行的隔離機制。請參閱[交付閘門](./release-readiness.md)。

控制器會從其資料庫請求**之前**開始，使用單調時間與用於主機休眠防護的掛鐘到期保護來限制本地的新鮮度。延遲的回覆無法開啟一個新的完整生命週期。資料庫故障、續約失敗或確認過期都會使控制器退回為跟隨者。在關機或操作人員要求降級（step-down）後，待處理的請求也無法使其重新恢復為領袖。

### 註冊控制器或工作節點 {#enroll-a-controller-or-worker}

將 Omnitron 遷移 `016_cluster_lease` 套用至共享的權威資料庫。在常駐程式服務環境中設定 `OMNITRON_CLUSTER_DATABASE_URL`。賦予控制器對 `titan_database_leases` 的 `SELECT`、`INSERT` 與 `UPDATE` 權限。工作節點僅需 `SELECT` 權限。遠端連線需要 `sslmode=verify-full`。請採用能保留已確認租約寫入的資料庫容錯移轉原則。

在執行個體私有的 `$OMNITRON_HOME/config.json` 中設定以下欄位。所有參與者應使用相同的叢集 ID，並為每個安裝執行個體指定唯一且穩定的接收端 ID。在堆疊拓撲中固定每個目標相符的 `nodeId`。節點的位址可獨立於接受配置的身分之外進行變更。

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

這兩個計時欄位為選填。每個租約必須涵蓋至少三個心跳間隔。控制器還需要一個本地機群身分以進行選舉。工作節點的持久性註冊設定在重新啟動時若發現缺少組態或身分不同，將會予以拒絕。一般的單一控制器機群可使用預設的停用模式。

## `OmnitronCluster` RPC 服務 {#omnitroncluster-rpc-service}

| 方法 | 權限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服務 | 協調狀態、授權原因、紀元、觀察到的領袖與租約新鮮度 |
| `stepDown()` | administrator | 在本地降級、釋放此紀元，並等待一個租約間隔後再重新參與競爭 |
| `isLeader()` | viewer/operator/admin 或控制平面服務 | 此控制器目前是否持有已確認的新鮮授權 |

```bash
omnitron cluster status
omnitron cluster step-down
```

狀態包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此後端在 `fencedOperations` 中支援的接收端操作。在自動化流程中請使用 `omnitron --json cluster status`。`participant` 用於區分控制器、已註冊的工作節點與獨立常駐程式。工作節點會回報其已註冊的身分。不具備診斷服務的舊版對等節點會產生未知的參與狀態與非零的 CLI 結束狀態碼。復原預檢會分別檢查程序擁有者的能力與保留的證據。`term` 為十進位紀元字串，若未觀察到授權則為 `null`。過期的觀察結果不會有 `leaderId`。先前的 `votedFor` 欄位已移除。CLI 會回報與傳回給 Console 節點診斷畫面相同的授權與原因。

如果無法確認租約釋放，降級操作會回報失敗；本地控制器仍會保持降級狀態，且資料庫租約會正常過期。它絕不會宣稱已有另一個控制器接管。程序關機也會在釋放授權前使待處理的取得／續約結果失效。

### 升級邊界 {#upgrade-boundary}

升級前請先準備好累加式的結構擴充，並保留經過驗證的回復構件再行替換後端。現有的 master/slave 程序不需啟用叢集協調功能。切勿在已啟用的控制平面中混用舊版對等選舉控制器與租約控制器：在准許新的協調模式之前，請先停用所有參與者上的舊版選舉功能。單憑此變更既不會轉移執行中的工作負載，也不會證明具狀態容錯移轉是安全的。

## 組態同步 — `ConfigSyncService` {#config-sync--configsyncservice}

當控制器上的叢集啟動成功時，常駐程式會建立一個組態雜湊追蹤器。該追蹤器提供比對與同步輔助函式。常駐程式啟動流程並未內建控制器之間生態系檔案的自動分發機制。請在每個控制器上獨立佈建經過審查的宣告檔案。

## `OmnitronFleet` RPC 服務 — 節點清冊 {#omnitronfleet-rpc-service--node-inventory}

與叢集不同。機群是任何一組已註冊的節點；它們不需要進行領袖選舉。

| 方法 | 權限 | 效果 |
| ------ | ---- | ---- |
| `listNodes()` | viewer | 所有已註冊的機群節點 |
| `getNode({nodeId})` | viewer | 依 ID 取得單一節點 |
| `getSummary()` | viewer | 彙總健康狀況與數量統計 |
| `registerNode(registration)` | operator | 將節點加入機群 |
| `removeNode({nodeId})` | operator | 移除節點 |
| `setRole({nodeId, role})` | operator | 升級 / 降級 |
| `drainNode({nodeId})` | operator | 將工作負載從此節點排空 |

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

### 機群存活性 {#fleet-liveness}

主排程器會依照設定的健康檢查間隔更新自己已註冊的資料列。遠端健康狀況與連線能力來自對已註冊節點的檢查與經過驗證的網格（mesh）觀察結果。呼叫端無法僅憑提供節點 ID 來更新任意節點的存活性。

機群的離線偵測閾值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（預設為 `90_000 ms`）。

## `OmnitronNodes` — 擴充節點管理 {#omnitronnodes--extended-node-management}

機群服務保存即時註冊表；`OmnitronNodes` 則保存**已註冊清冊**（宣告的節點、SSH 憑證、健康歷史記錄）。兩者有所重疊，但服務於不同目的。

主要方法分類：

- **清冊**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **連線能力**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **歷史記錄**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **檢查組態**：`getCheckConfig`、`setCheckConfig`（ping／SSH／omnitron 逾時設定）。

### 正常運作時間長條圖 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 會傳回依時間區段分桶的歷史健康狀況。Web 應用程式會使用此資料來顯示綠／黃／紅可用性長條圖。

| 參數 | 預設值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每個區段 5 分鐘） |

每個區段會以 `0.0–1.0` 百分比回報 ping／omnitron 的正常運作時間。（常駐程式的 health-monitor 工作程序會保留較長的資料保留時間窗 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — 但這些設定控制的是檢查資料的儲存，而非此方法的預設時間窗。）

## 狀態同步 — `OmnitronSync` 服務 {#state-sync--omnitronsync-service}

這套主從複製機制會由從屬節點在本地端收集指標、日誌、追蹤與警示事件。主節點每隔 15 秒會透過經過驗證的 Netron 連線拉取批次資料、進行匯入，接著確認已接受、重複或明確捨棄的 ID。失敗的項目則會保留為待處理狀態。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 從屬端：不等待定期同步，直接拉取待處理資料 |
| `ackDrained({ids, receipt?})` | 原子性釋放 ID 並記錄其已提交、已捨棄或未驗證的結果 |
| `getSyncStatus()` | 測得的佇列位元組數／存留時間、持久回執歷史、連續進度與已記錄的遺失情況 |

針對保留的歷史資料，請透過[控制器對帳](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 與 `acknowledgeReconciliation`。僅限機器呼叫的方法 `issueAlertDrill` 與 `inspectAlertDrill` 則提供[警示傳遞演練](./observability.md#alert-drill)的工作端功能。

### 連線憑證 {#connection-credentials}

對於已註冊的節點，控制器一律會開啟通往背景服務的 Xec SSH 通道，並僅向數值型本機迴環接聽程式提交其 Bearer 權杖。單憑可連線的公開 TCP 連接埠僅允許執行存活探測。內建的 Mesh 撥號器會為每個節點鑄造一個有效期五分鐘的 `service_role` 憑證，並在到期前 30 秒於同一個 Netron 對等點上續期該憑證，同時合併併發呼叫與心跳讀取。SSH 通道與執行中的作業會維持不變。節點會在每次呼叫時獨立檢查簽章身分及其到期時間。

憑證續期有十秒的期限。若失敗，會阻止分派等待中的作業並改以新憑證重新連線；但不會重播應用程式的變更操作。簽章遭到拒絕時會清除快取的節點簽章密鑰，而傳輸逾時則不會認定密鑰有誤。Mesh 狀態會公開 `credentialExpiresAt`、`credentialRefreshedAt` 與 `lastCredentialError`，且不含憑證機敏資料。CLI 與 Console 會區分已過期的身分與健全的已驗證連線。

導入逐次呼叫的權杖到期機制時，請先更新主節點再更新其他節點：較舊的主節點無法為已准入的對等點續期身分。自訂撥號器可提供 `refreshCredential` 與 `expiresAt`；不可續期的憑證在到期後需要建立新連線。未經驗證的純連線可進行存活探測，但無法進行複製。

Mesh 驗證要求遠端背景服務確認具有有限到期時間的 `service_role` 主體。Ping 僅能證明可達性；讀取用於准入的發行版本、輪詢發件匣以及發出指令，全部都需要經過驗證的對等點。若多個已註冊的節點 ID 指向同一個背景服務位址，在註冊狀態明確之前，該位址將無法進行控制。

堆疊部署會使用與 Mesh 相同的已註冊背景服務主機、連接埠以及選用的節點 ID。登錄檔或信任存放區發生失敗時，會在 SSH 分派之前中止部署。

進行 SSH 引導設定時，請先將觀察到的主機指紋與獨立信任的副本比對，再予以核准。自動化流程會針對確切的主機、SSH 連接埠與使用者採用已註冊的釘選（pin）。若無釘選，Xec 會要求控制器帳戶的 `known_hosts` 中已有相符的項目。新機器必須經過明確的信任決策後，才能接收憑證。[檢查並核准主機金鑰。](./terminal.md#verify-the-host-before-connecting)

### 同步設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

專為**最終一致性**複製而設計：
- 從屬節點會在設定為 `synchronous=FULL` 的本地 SQLite WAL 中緩衝已啟用的資料類別。已設定的位元組預算可能會逐出最舊且尚未傳遞的項目；這些遺失都會被記錄下來。
- 主節點在經過驗證的重新連線後會恢復拉取；失敗的項目仍會保留在緩衝區中。
- 連線重試採用指數退避策略；應用程式程序會繼續獨立運作。
- 冪等批次 — 可安全重試。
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

若主節點離線，從屬節點上的應用程式仍會獨立運作。複製機制會依設定的緩衝區預算上限保留資料。當主節點恢復上線時，待處理資料會在後續掃描中排空；狀態中也會保留任何遺失的證據。

### 分別判讀連線、待處理積壓與傳遞狀態 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 與 Console 的節點詳細資訊採用相同的判讀邏輯。已連線的 RPC 通道僅證明可達性，而非已完成複製。主節點必須先取得最新狀態，才會回報進度。空佇列表示已排空；近期的確認搭配存留時間短的佇列表示進度正常跟上。存留時間長的待處理資料表示正在追趕進度，而缺乏近期確認的佇列則表示落後。持續時間皆在來源節點上量測，因此主機時鐘偏差不會憑空造成延遲假象。

新節點會回報精確的 UTF-8 負載位元組數。`bufferSize` 涵蓋待處理的負載；`retainedBufferSize` 亦包含等待保留清理的已釋放項目。兩者皆非 SQLite、其索引或 WAL 的檔案系統大小。由交易式觸發器維護的單例搭配索引搜尋，可在每次輪詢時提供狀態而無須掃描整個佇列。舊版結構則會使用量測型後備方案。

選用的 `evidence` 物件會在背景服務替換與一般保留作業期間持續留存：

| 欄位 | 意義 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已記錄歷史的範圍；不會對更早期的資料推論任何保證 |
| `producedThrough` | 此緩衝區中所產生的最高本地序號 |
| `releasedThrough` | 不再處於待處理狀態的連續序號；可能包含捨棄或逐出項目 |
| `committedThrough` | 自 `firstTrackedId` 起的連續持久負載回執；遇待處理、未驗證或遺失項目即停止 |
| `committedRows` | 經初始資料庫提交或後續負載綁定對帳確認的項目數 |
| `discardedRows` | 在記錄拒絕原因後釋放的永久拒絕項目數 |
| `unverifiedRows` | 缺乏持久負載證明的已釋放項目數 |
| `evictedRows` | 因本地緩衝區限制而被移除的未傳遞項目數 |
| `lastCommittedAt`, `lastLossAt` | 已確認提交與已知遺失的持久化時間戳記 |
| `reconciliation` | 後續的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 與證明範圍（`master` 或 `source`） |

`unverifiedRows` 計數為零時，代表涵蓋自 `firstTrackedId` 起的這段已記錄紀元（epoch）。較舊的緩衝列可能因接收端早於回執帳務機制而帶有 `syncOutcome = NULL`。此一缺失既不構成已持久化，也不代表已遺失；它們位處此對帳邊界之外，不會被靜默認證。

這些序號欄位皆為字串，以保留整數精確度。位於第一個追蹤項目之前的邊界代表尚未證明任何連續回執。計數器僅適用於所指明的追蹤紀元。即使佇列變空，遺失紀錄仍會維持可見；重新啟動或保留清理階段不得將其抹除。

主節點會在與資料相同的交易中持久化每筆回執的結果。遺失的回覆與重複的批次皆會保留該結果：先前已捨棄的項目絕不會變成已提交的重複項目。若記錄捨棄失敗，來源端會將該項目保留為待處理。自遷移 `015_persistent_metrics` 起，指標會在同一交易中透過 Titan 的 PostgreSQL 配接器寫入。因此，成功的回執可同時證明負載與其帳本項目皆已提交，並保留原始量測時間戳記與經過驗證的來源節點。

在已更新的從屬背景服務上，Titan 的 SQLite 配接器會在單一交易中寫入圖表歷史與複製發件匣。若發件匣寫入失敗，兩者會一併回滾；以相同樣本 ID 重試不會將重複項目排入佇列。這取代了可能會略過延遲樣本的輪詢水位線機制。圖表保留作業絕不會移除尚未傳遞的發件匣項目。

歷史上的 `unverifiedRows` 不會因升級而自動升格。較舊的記憶體內目的地可能曾接收數值，卻未持久化其原始樣本。較舊的節點可立即接收新的持久回執，但需要更新自身的後端，才能獲得原子性本地發件匣功能。緩衝區限制與已知遺失計數器仍會繼續適用；請參閱[指標持續化診斷](./observability.md#metric-persistence-and-confirmation)。

### 對帳歷史指標回執 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 檢查已保留且已釋放的指標項目。若打算修復所識別出的歷史資料，請加上 `--restore`。分頁受項目數與位元組數限制，會固定來源紀元／邊界，並傳回鍵集游標（keyset cursor）。一般收集與複製作業會繼續獨立運作。

僅當指標名稱、應用程式、來源節點、標籤、原始時間戳記與數值皆相符時，樣本才算匹配。經重新取樣的圖表並非精確的來源樣本。以不同內容重複使用同一身分會導致交易失敗。遺失的歷史資料會使用與一般匯入相同的穩定樣本身分與 Titan PostgreSQL 配接器進行還原。還原舊資料點不會取代最新的量表（gauge）數值。

主節點的 `sync_reconciliations` 日誌會記錄新的 `present` 或 `restored` 證明、負載雜湊、樣本身分、來源紀元、原始帳本結果、回執 ID 與驗證時間。已還原的樣本、證明與摘要計數器會一併提交。原始的 `sync_ingested` 聲明會被保留：今日進行的修復並不能證明舊版接收端在原始傳遞時已提交資料。

在來源端，證明必須與仍然保留的不可變負載及紀元相符。其日誌、`unverifiedRows` 的遞減以及 `committedRows` 的遞增會在單一 SQLite WAL/FULL 交易中提交。確認機制會在讀取來源快照之前先保留 SQLite 寫入端，因此併發的即時匯入不會使延遲的讀轉寫升級失效。原始的 `syncOutcome` 與 `syncedAt` 保持不變。重複的分頁與遺失的回應不會重複計算或還原同一個項目。失敗後可使用相同游標重試；無須重設佇列或還原資料庫。其他類別、已修剪的負載、已拒絕的項目、衝突內容以及另一個紀元皆無法透過此指標復原路徑獲得認證。

此選用日誌擁有自身附帶校驗碼的 `sync_reconciliation_migrations` 歷史紀錄，並透過 Titan/Kysera 使用公開的 Omnitron 遷移執行器。它會新增兩張資料表，並保持核心登錄檔不變。以相同程式碼建置且經過審查的背景工作者（worker），可在不變更應用程式擁有權或服務單元的情況下，與執行中的背景服務並行對較舊的節點進行對帳。請釘選並驗證該背景工作者、使用節點既有的原生相依套件，並先測試以較舊的執行時期重新開啟其資料庫。一般 CLI 使用 RPC，絕不會隱式安裝背景工作者。

還原作業會遵循 `monitoring.metrics.historyMaxAge`；在保留期限過後已提交卻缺失的資料不會被靜默復活。證明所記錄的是過去曾發生提交，而非無限期的負載保留或複本／備份可用性。證明記錄日誌會獨立於圖表與佇列保留機制之外保留雜湊與身分，而不保存完整負載。只要仍存在任何未解決的歷史缺口或已記錄的遺失，連續邊界便會採取保守策略並可能停留在原先的邊界。唯有當所有缺口均已結算且不再有任何已知遺失時，邊界才會推進至該不確定區間之後。CLI 與 Console 會區分已驗證／已還原的計數與未解決的歷史；無法讀取的證明記錄日誌仍會維持為明確的診斷錯誤。

### 傳遞收據之前的歷史紀錄 {#history-before-delivery-receipts}

`firstTrackedId` 之前的資料沒有原始的持久傳遞證明。一般的 `node reconcile` 指令會刻意停留在已追蹤的邊界內。另一項獨立的保留歷史稽核可以在不重寫原始宣告、也不將該邊界往回移動的情況下，確認目前實際存在哪些資料。

復原舊有歷史紀錄時，請依下列順序操作：

1. 在佇列保留策略移除更多證據之前，先在原始節點上保留一致的 SQLite 快照。盤點較舊的快照與 PostgreSQL 備份；排除驗證用資料庫與合成的冒煙測試紀錄。
2. 依據完整內容驗證重疊的來源識別碼。依照原始緩衝區序號或日誌 UUID 合併重複的快照。記錄來源檔案雜湊值、精確的時間邊界、列數以及任何遺漏的序號範圍。
3. 針對目的地檢查有限定範圍的分頁。指標必須與其原始名稱、數值、時間戳記及正規化標籤相符。重新取樣的量測計（gauge）並非原始量測值。舊版 SQLite 日誌保留的是毫秒而非傳輸時的微秒序號：請以保留的精確度進行比對，包括所有結構化欄位與相同紀錄的數量。
4. 僅還原遺漏且符合資格的紀錄。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 交易配接器；承載資料、分頁證明與進度計數器會搭配持久化的 PostgreSQL 設定一同提交。請在經過審查的維護工作執行緒中明確指定經過驗證的傳輸通道、原生執行時期以及記憶體／分頁預算。背景常駐程式絕不會隱含安裝或執行這類工作執行緒。
5. 復原完成後重複執行一次唯讀內容比對。保留快照與稽核報告，包括任何尚未解決的範圍或精確度限制。

原始檔案可提供資料庫快照中欠缺的額外事件。請在主機上保留原始檔案，針對仍在寫入中的檔案則應包含固定的位元組範圍。僅匯入具有可信絕對時間戳記與明確事件識別碼的紀錄。插入前應同時檢查完整的結構化內容，以及現有事件的時間與訊息：中繼資料不相符屬於明確的未解決個案，而非新增重複項或覆寫舊列的許可。請將未標註日期的行與不完整的多行紀錄封存保留；實體行數並不等同於遺失的事件數量。

時間／訊息碰撞僅能透過額外的識別證據來解決。例如，兩筆相鄰的生命週期紀錄可能在同一毫秒內指定了不同的 `workerId` 值。在將它們視為兩個獨立事件之前，請先比對原始行內容、其雜湊值以及所有已儲存的欄位。單憑不同的中繼資料值，並不足以判定該事件是遺漏了，還是同一事件經過了轉換。

將經過審查的復原操作記錄為一個帶有 `resolvesGap` 的新 `HistoryManifest`，包含：`sourceId`、`gapIndex`、`gapDigest`（來自 `historyGapDigest`）、`evidenceDigest` 以及簡潔的 `explanation`。該參照必須符合同一節點與類別上已驗證的來源，且其已知的正數缺口數量必須等於新來源的預期數量。原始資訊清單與分頁證明維持不變。未知的數量、變更過的指紋、相互競爭的復原作業以及已過期的紀錄皆無法關閉缺口。唯有包含所有預期資料列且具備正確雜湊鏈的最終交易，才會公開該獨立的復原證明。這些皆屬於經過審查的維護操作，而非接受任意解決旗標的新 RPC。

`sync_history_sources` 儲存不可變的資訊清單與進度；`sync_history_pages` 儲存有序的分頁雜湊值與提交結果。兩者各自獨立且附帶總和檢查碼的遷移歷史紀錄，採用 Omnitron/Titan/Kysera 執行器。分頁會構成一條雜湊鏈，其最終摘要與總列數必須與來源資訊清單相符。遺失的回應可重播同一分頁；變更過的資料、中斷的雜湊鏈或相互衝突的識別碼則會導致交易失敗。部分匯入仍會明確標記為部分完成。正常的資料擷取、即時量測計、來源計數器與應用程式擁有權皆不受影響。

使用 `omnitron node check <node>` 檢查涵蓋範圍，或在 Console 節點診斷中展開 **收據前歷史紀錄 · 涵蓋範圍與缺口**。兩者讀取相同的 `history` DTO：來源時間邊界、已檢查／預期列數、現有／已還原數量、驗證時間、保留的時間戳記精確度以及明確的缺口。已復原的缺口會在 `resolved` 下顯示其說明、驗證時間與獨立來源 ID；未解決的缺口則會持續顯示。已驗證的來源範圍並不能證明更早的歷史紀錄。未知的遺漏列數仍維持未知狀態；空的佇列無法將其轉為零。

修復期間請遵守已設定的保留原則。指標復原會拒絕超出其歷史保留期限的資料點。超出所選日誌保留期限的遺漏日誌會計入 `expiredRows` 並保留在已保存的來源封存檔中；系統不會為了再次修剪而重新插入這些日誌。提交證明描述的是特定時間點的稽核結果，而非對每一筆承載資料的永久保留。資料庫備份可以獨立證明現有的日誌 UUID 及其完整內容，無需在即時資料表中建立第二份複本。

### 可重現的原生節點套件組合 {#reproducible-native-node-bundles}

在執行中版本的旁邊準備原生背景常駐程式更新。包含 `package-lock.json` 的套件組合會以 `npm ci --omit=dev` 安裝；在發佈候選目錄之前，安裝程式會拒絕任何對該鎖定檔的變更。不含鎖定檔的較舊套件組合仍保留其安裝路徑，但其遞移相依性版本並未凍結。在準備可重複執行的叢集機群部署時，請納入並驗證鎖定檔。

安裝與啟用是分開的步驟。安裝會驗證封存檔雜湊值、安裝至全新的同層目錄、執行其 CLI，並記錄產生的相依性樹狀結構。重複使用該版本時，會驗證其完整的安裝收據。它不會原地修復正在執行的發行版本。原生相依套件必須針對目標環境的作業系統、架構與 Node 執行時期進行建置與測試；macOS 的凍結執行時期並非 Linux 套件組合。

仍然擁有應用程式處理程序的背景常駐程式，在進行完整節點更新時需要受控重新啟動。請先擷取確切的執行中與已停止應用程式清冊、專案開機啟動原則、目前架構版本、服務單元、私有狀態與複寫佇列。每個應用程式都必須宣告其相依性是否獨立，或是提供可逆的架構繫結契約。進行維護前，請先在隔離複本上同時驗證候選繫結與先前繫結的還原流程。復原期間請保留應用程式發行版本、憑證與資料；切勿將舊的複寫資料庫還原並覆蓋備份之後才收集到的項目。

在啟用之前，Omnitron 會使用候選版本的隔離讀取器、提供服務的 Node 執行檔、預先載入引數、工作目錄與私有環境，讀取先前上線應用程式在磁碟上的啟動宣告。若讀取失敗，系統會在停止任何處理程序或重新繫結相依性之前拒絕切換；CLI 與 Console 會收到相同的升級失敗訊息。環境變數會留在節點上，不會寫入清冊或復原收據。相同的啟動路徑只會檢查一次、離線應用程式不會被匯入，而傳統應用程式仍受其繫結與健康狀態契約的涵蓋。讀取作業設有兩分鐘的總期限。這項檢查是用於針對目前的應用程式繫結驗證載入器；它並不能取代在隔離複本上測試候選繫結的步驟。

讀取宣告並不會匯入每一個工作執行緒模組。在切換隔離或釘選版本的應用程式執行時期之前，請驗證其完整的實體 npm 相依性圖譜，以及套件雜湊值與原生附加元件。宣告為 `process`、`buffer` 或 `events` 的相依套件屬於 npm 套件，儘管 Node 擁有同名的內建模組；以內建模組替換的資訊清單可能會通過雜湊檢查，但在執行如 `process/` 這類匯入時就會失敗。請將每個註冊項目的驗證器與相依性快照連同其產出物一併保存，並在停止應用程式之前拒絕不完整的快照。

每次僅更新一個節點。在繼續下一個節點之前，請先驗證先前每個執行中應用程式的健康狀態、RPC 驗證以及複寫進度。僅有正在執行的背景常駐程式並不足以通過此項檢查。只有在經過另外準備的常駐擁有者轉換之後，才能使用[後端交接工作流程](./backend-handoff.md)；一般的套件組合升級不會在背後悄悄變更處理程序擁有權或系統帳戶。

### 滾動升級與資料庫替換 {#rolling-upgrades-and-database-replacement}

獨立升級主節點與工作節點。新版主節點會附帶包含 `committedIds` 與 `discardedIds` 的版本化收據；舊版節點會忽略這個額外欄位。新版節點仍會接受舊版確認訊息，並將其記錄為未驗證。僅會推送至自訂接收器的工作執行緒，在升級其控制器之前必須先支援經過驗證的拉取機制。在推進部署流程前，請先確認網格狀態是最新的並已收到新的收據。

在 SQLite 遷移期間，現有的待處理 ID 會維持不變。新附加的項目在網路傳輸上會使用持續性的隨機緩衝區紀元（epoch）與序號。因此，新的本機資料庫不會與主節點帳本中先前資料庫的 ID 發生碰撞。來自其他紀元的收據會遭到拒絕。還原資料庫快照並不等同於建立新資料庫：請將其整體狀態一併還原，並與主節點協調重播。切勿手動複製資料表或重設序號。

SQLite 證據採用由 Titan 與 Kysera 支援的公開 Omnitron 遷移執行器。結構描述變更與遷移歷史紀錄會一同提交。此遷移為累加式變更，且沒有具破壞性的自動復原機制。較舊的主節點可以確認新版節點批次，但其收據仍會維持未驗證狀態。一旦節點開始發出帶有紀元限定的 ID，降級其二進位檔就需要明確的相容性計畫：較舊的產生器會退回使用數值 ID，並可能以不同的帳本金鑰重新傳送待處理項目。後端相容性檢查涵蓋主節點與本機節點兩者的遷移登錄檔。主節點遷移 `014_replication_receipts` 會將歷史結果標記為未驗證，因為無法可靠地推斷先前的捨棄紀錄。去重複帳本設有保留時間視窗；它並非無限期保存的精確一次（exactly-once）封存庫。

## 傳遞 Linux 系統更新 {#linux-system-delivery}

已註冊的 Linux 主機可在目前服務持續運作的情況下，接收經過驗證的操作器與主機計畫。請將傳遞與啟用視為各自獨立的核准步驟。請使用管理員帳號，並保留每台主機的原始收件匣 ID、資訊清單摘要以及審核紀錄。

| 階段 | 命令 | 須保留的佐證資料 |
| --- | --- | --- |
| 識別主機 | `omnitron fleet rollout delivery-recipient <node>` | 鎖定的管理註冊資訊。此命令會讀取控制器紀錄，而不會連線至節點。 |
| 准入接收器封存檔 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始封存檔的本機目錄審核與獨立驗證證明。 |
| 繫結接收器 | `omnitron fleet rollout import-receiver <binding>` | 所選接收端的本機收件匣 ID 與資訊清單。 |
| 安裝接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 會回傳摘要。`install` 與 `inspect` 需要該摘要以及原始資訊清單。安裝作業不會變更目前的執行時期選取狀態。 |
| 匯入操作器或計畫 | `omnitron fleet rollout delivery-import <binding>` | 每次傳遞各自對應的獨立本機收件匣與資訊清單。 |
| 傳遞輸入項目 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留來自 `review` 的接收端摘要，並將其用於 `operator` 或 `plan`，以及後續的 `inbox-status` 或 `inspect`。 |
| 審核切換作業 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件匣、其資訊清單、接收端審核以及原生選取修訂版本。核准前請檢查回傳的堆疊、應用程式與容器數量。 |

以上為命令名稱。請透過鎖定版本的 CLI `--help` 檢視必要輸入參數。只有轉換流程的 `apply` 能請求執行已審核的切換。`apply` 與 `recover` 除了需要在 `--recipient-review` 中提供接收端摘要之外，也需要在 `--review` 中提供原始準備階段的摘要。

**如果遺失回覆**，請保留相同的收件匣。若為接收器安裝，請使用 `receiver inspect`。若為被動傳遞，請比對 `delivery inbox-status` 與 `delivery inspect`。若為系統轉換，在考慮執行復原前，請先檢查原始執行個體與操作器回執。重新送出另一筆 apply 請求可能會中斷正在進行中的切換作業。

### 主機接手運作的階段 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 會在接收檔案前先檢查已註冊的端點、帳號與實體執行個體。`omnitron service system-transition` 則負責監督已審核的 systemd 配對轉換。主機端協調機制可檢查中斷的操作。若於外部替換後進行向前開機，則需要另外的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由轉換機制啟動的隱藏背景工作者，請勿手動呼叫。

有關驗證輸入項目、准入條件與復原程序，請參閱 [0.4.40 主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)。

## 多區域模式 {#multi-region-patterns}

每個獨立區域請使用各自專屬的叢集 ID 與授權資料庫。單一跨區域控制平面要求所有參與者在租約時間預算內都能連線至同一個可寫入的主資料庫。獨立管理的節點可在不加入叢集的情況下使用機群清冊與複寫功能。

## 連線中斷與資料庫容錯移轉 {#connectivity-loss-and-database-failover}

當發生網路分割時，若續約失敗或本機期限已過，控制器便會失去可用的授權。無法讀取授權主資料庫的工作者會拒絕執行新的停止效果；僅可讀取的待命資料庫也無法授權停止操作。在資料庫復原之後，請將還原的租約歷史紀錄與接收端所接受的世代進行比對。若出現較舊的世代，或在相同世代下發生實例衝突，則必須執行協調。在重試部分失敗的操作之前，請保留現有的應用程式擁有者並檢查節點回執。

## 維運操作 {#operations}

| 目標 | 命令 |
| ---- | ------- |
| 檢查叢集狀態 | `omnitron cluster status` |
| 釋放目前的領導權（管理員） | `omnitron cluster step-down` |
| 註冊節點 | `omnitron node add --name N --host H ...` |
| 檢查所有節點 | `omnitron node check` |
| 排空節點 | 先執行 `omnitron --json`，再呼叫 `OmnitronFleet.drainNode`（目前尚無 CLI 捷徑命令） |
| 個別節點連線狀態 | `omnitron node check <id>` |
| 機群狀態 | `omnitron fleet status` |
| 機群健康狀態 | `omnitron fleet health` |
| 機群指標 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **將先前觀察到的領導者視為後續效果的授權依據。** 請要求在資料庫交易或遠端接收端驗證當前的世代。
- **在同一個協調命名空間內為控制器使用獨立的資料庫。** 所有競爭者必須使用同一個可寫入的授權資料庫，且其復原機制必須能保留世代紀錄。
- **混用舊版同儕投票與 PostgreSQL 租約。** 在准許執行協調工作之前，請透過經過審核的計畫將所有已啟用的參與者完成轉換。
- **刪除已過期的租約資料列。** 這會重設隔離世代；請在不刪除歷史紀錄的情況下釋放擁有權。
- **未設限的連線集區／鎖定等待時間。** 請設定有限的連線集區取得期限；租約操作本身已限制 SQL 陳述式與鎖定等待時間。
- **將 `OmnitronSync` 視為低延遲 RPC。** 它屬於批次複寫機制，主節點拉取的標稱週期為 15 秒。若需即時的跨常駐程式協調，請直接對相關服務使用 RPC。
- **編輯從屬節點的 `state.json` 並預期變更會向外傳播。** 從屬節點位於主設定的下游，任何修改都會在下次同步時被覆寫。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md#cluster-subsystem) — 叢集在整體架構中的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服務參考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [常駐程式](./daemon.md#daemon-configuration) — 叢集設定欄位
