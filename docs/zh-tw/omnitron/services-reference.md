---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "守護程式所公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# 服務參考 {#services-reference}

請在下方的[索引來源](../reference/api-index.mdx)查詢服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組，共同決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來檢視流程傳輸。[守護程式驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

該檢查會讀取守護程式與匯入的 Titan 健康檢查服務中的每個服務類別及其自身的 `@Public` 方法，然後將它們與下表進行比較。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數 | 角色限制（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時真人工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自己的已讀回條）+ operator（變更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個需驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署／復原） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資訊） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 讀取、operator 資產清單與配置保留（`drainNode`/`resumeNode`）、admin 離線釋放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 預覽圖表並提交會議室提案；管理員負責啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 對等節點探測與回條的已註冊服務身分與傳輸准許。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer 資產清單與儲存觀測、operator 容器控制、控制平面儲存准許、受限的主機與閘道器操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資訊為 viewer，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | viewer 資產清單、operator 套件組合操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每個操作皆會檢查其已註冊身分、簽章或特定儀式證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時真人工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 讀取與停止審查；operator 生命週期、啟動審查與發佈檢查；管理員負責管理註冊、主機／遷移／配置審查、本機閘道器重新載入、預備發佈遷移、經審查的加法式 PostgreSQL 遷移，以及機器憑證接收端協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 資產清單、operator 測試預覽、日誌、建置與證明，admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私人本機 Unix socket 存取的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 會議室操作、回合範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator/admin（寫入擷取） |

叢集參與功能會在控制器、工作節點與獨立守護程式上公開：

| 檔案 | 服務 ID（Netron） | 方法數 | 角色限制 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員降級（step-down） |

加上核心監管程式（supervisor）：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 請參閱[守護程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

守護程式會公開受角色保護的指標外觀（facade），並匯入 Titan 健康檢查服務：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer／控制平面讀取（包含 `getStorageStatus`）；operator／控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，其餘 5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法都需要經過授權。請使用 `omnitron doctor` 檢查特定守護程式對未經驗證連線所公開的診斷方法，它會將觀察到的暴露情況回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用不帶版本後綴的 `Omnitron<Subsystem>` PascalCase 形式。`Health@1.0.0` 是個例外，且不會被重新命名：該 ID 是 Netron 自身帶有版本的形式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此不屬於 omnitron 可變更的範圍。查詢時請一併包含此後綴。

## `availableServices` 所列內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，守護程式會記錄其確實擁有的服務 ID。該清單是本頁內容的**超集合**：受管應用程式會將自己的服務註冊到同一個 Netron 登錄檔中。應用程式可以在守護程式自身的服務旁註冊 `TransformWorker`。出現在該清單中的名稱並不代表它就是守護程式服務，未出現在本頁也不代表有所遺漏。

透過 Netron 的標準介面機制來查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。守護程式服務的具型別用戶端介面會從 `@omnitron-dev/omnitron/dto/services` 發布（包含 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；而位於專屬本機 Unix socket 上的私人內部守護程式／guardian IPC 服務（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）則不會公開在公用守護程式匯流排上。

## 各服務摘要 {#per-service-summary}

各小節列出可直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作人員定義的閾值（指標超過特定數值、應用程式當機 N 次等）提供告警規則與傳遞功能。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有告警規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（可選的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（`AlertRuleTarget`，可選填 `expectedRevision`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的告警事件 |
| `acknowledgeAlert({alertId})` | 標記為已確認（確認者會從已驗證的工作階段推導） |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的告警（傳入 `inboxFor` 可投影個別使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化個別使用者的告警收件匣已讀回條（`viewer` 以上） |
| `getSummary()` | 彙總計數（開啟／已確認／已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 簽發。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 延長工作階段效期 |
| `signOut({sessionId})` | 終止工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID 或權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })` — 任何已驗證的呼叫端皆可對自身身分進行操作（不受管理員權限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的一次性備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份（包含非資料庫狀態） |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸預算、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回條；若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端所有權遺失後檢查保留的執行證據；絕不重播該效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員的決定，允許進行新的備份同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 指令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）需要 `viewer` 權限；所有變更操作皆須具備 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用不會再次執行備份或還原。在取消或協調（reconciliation）前請先讀取最新回條：若修訂版本已變更，請求將會被拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已套用的資料庫寫入。協調作業僅觀察記錄的執行資源；它無法從遺失的處理程序推斷是否成功，也無法重播未確認的操作。管理審查會記錄已驗證的執行者與精確的修訂版本；它不會驗證封存檔的完整性，也不會停止執行器。有關線上／離線准入與相容執行時期需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版個別應用程式操作記錄的相容性存取介面。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕：請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤不代表成品證據 |
| `listDeployableApps()` | 空清單：未安裝個別應用程式的成品執行器 |

歷史策略標籤僅作為已記錄的請求保留，並非實際已實施發布的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

探索跨 Docker 與 SSH 的 Omnitron 受管目標。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 綜合掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨處理程序事件匯流排。Web 應用程式會訂閱此服務以接收即時 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 移除呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者呼叫。事件發布則僅限於守護程式內部進行。

具型別的通道常數與事件酬載皆從 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

跨節點機群（fleet）操作：註冊節點、排空節點與設定角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 設定端點配置保留（`{ success, drainRevision }`）；執行中的處理程序會維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具備最新心跳（`<= 30s`）且 `drainRevision` 相符時，清除配置保留（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的配置保留並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；清單更新與配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需要 `operator` 權限；`releaseOfflineNode` 則需要 `admin` 權限。排程器會根據自身的註冊資訊記錄本機存活性。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測 — 依需求執行 HTTP／TCP／資料庫檢查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清單、容器控制與主機擁有的連入流量（ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境、網路） |
| `listContainers({owner?}?)` | 所有受管容器（可選 `owner` 篩選條件） |
| `getConnectionInfo({service, project?, stack?})` | 解析邏輯服務的主機／連接埠／憑證 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 即時追蹤單一容器的日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢查現有堆疊基礎設施以進行保留，而不進行協調 |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢查基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止期間驗證並選取保留閘道器上經審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定 ingress 所有權或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢查提議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 搭配世代檢查以發布或移除擁有者的 ingress |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代還原擁有者或還原接管 |
| `recoverHostIngress` | 復原中斷的 ingress 發布 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘裕、掛載限制與使用中／已暫停的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢查、保留、提交並結算有界的控制器儲存批次票證（`CONTROL_PLANE_ROLES`）；支援在 `StorageBatch`／`StorageReservation` 上使用 `observedSettlement: true`，以及透過 `settleStorage({ ticket, outcome, snapshot? })` 進行寫入後的即時結算 |

檢視者可讀取清單與日誌。啟動、停止與移除容器需要操作員或管理員權限。連線詳細資訊、佈建、主機檢查與閘道器選取則允許操作員、管理員與已驗證的機器存取。Ingress 設定、接管還原與復原則需要 `admin` 或 `service_role` 權限。服務憑證僅會授予其允許呼叫的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ---- | ---- |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤結尾日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮容 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。所有方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ---- | ---- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 已擷取／已捨棄總數與緩衝區深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最新的 `tail` 筆項目，由舊到新排列（預設 100） |
| `readLocalLaunchLogs({app, ...})` | 讀取本機 stdout/stderr 啟動檔案（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選條件為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢（poll）——它會回傳截至目前時間的分頁結果，並不會持續保持訂閱開啟。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康狀況歷史紀錄或管理其軟體。請參閱 [Linux 傳遞與復原](./cluster.md#linux-system-delivery)以瞭解操作順序。

| 方法類別 | 方法 |
| -------- | ---- |
| 清單管理 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史紀錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 雜項 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端背景服務 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網格與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`） |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含網頁應用程式用來繪製綠／黃／紅可用性長條的正常運行時間長條（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 與 shell 自動化，由 Console、CLI 與本機 MCP 共用。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由呼叫端產生的穩定執行 ID（run ID）共用同一份持久執行合約（durable execution contract）。所有方法皆需要 `admin` 權限；真人工作階段會在服務邊界重新驗證。變更操作必須在生效前記錄稽核意圖。

| 方法 | 效果 |
| ---- | ---- |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 條件式取代已檢閱的定義，保留其 ID 與執行歷史紀錄 |
| `getPipeline({id, workspace?})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines(query?)` | 列出已註冊的定義（選用的分頁／篩選查詢） |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行紀錄則使用準入時記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化儲存穩定請求但不予執行 |
| `startRun({runId, expectedDigest, params?})` | 單次認領已檢閱的請求，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 繼續執行已檢閱的檢查點，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 在不進行派發的情況下檢查遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所屬執行完成 |
| `getRunStatus({runId})` | 取得單次執行，包含受限的各步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 受限的歷史摘要；不含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本檢閱、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：包含已註冊的專案、堆疊、應用程式、產生端構件識別（producer artifact identity）以及相對於套件的編譯進入點。經過驗證的常駐擁有者會提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 紀錄會將觀察到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定發行版步驟](./automation.md#execute-a-pinned-release)。子行程並非用於執行不受信任代理程式程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子行程中擷取啟動（bootstrap）宣告，並保存最後一次成功的快照。它會回傳 `refreshed` 與個別應用程式的 `failures`，並在失敗時保留先前的詮釋資料（metadata）。檢視者（viewer）呼叫 `getTopology` 與 `getTopologyWorkspace` 時，會回報宣告來源、擷取時間與涵蓋範圍警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與發行版目錄進行比對，回報已修改的已安裝進入點與框架建置詮釋資料，且絕不會建立啟動收據（launch receipt）。其節點端對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清冊索引鍵，並允許人類讀取者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限的操作，且不會出現在狀態輪詢中。請參閱[發行版證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳帶有時間戳記的先決條件檢查、計畫變更與明確的未驗證涵蓋範圍，且不會佈建或匯入應用程式啟動設定。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查工作。請參閱[啟動前準備狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發行版檢查、帳戶操作、基礎設施擁有權與個別節點生命週期收據。

| 方法類別 | 方法 |
| -------- | ---- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清冊 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳戶 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 放置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發行版準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結檢閱並執行已準備的本機發行版遷移，並附帶個別程式總帳（此類型操作會被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒絕）。`dispatchReviewedRelease`（僅限管理員）會為可恢復的發行版派送繫結單次使用的控制器嘗試計數器，而 `checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
僅限管理員呼叫。未提供 `review` 時，它會針對已掛載的檢出目錄與保留的容器，預覽兩個不同 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重新載入（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）會檢閱冷檢出閘道器而不啟動應用程式（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要會套用該確切轉換並稽核 `project.infrastructure.reload-gateway`（當有提供時包含 `retainedStop`），且不會記錄本機路徑、檔案內容或背景工作節點（worker）觀測資料。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（皆僅限管理員）負責協調直接閘道器上傳遭拒後經檢閱的復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選取器、服務中世代（serving generation）與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單次僅限靜態檔案的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道器。

`updateProject({ name, path })` 會變更已註冊的位置，同時保留專案名稱、註冊歷史記錄、已啟用堆疊設定與工作區命名空間。目錄基底名稱並非重新命名請求。將專案移至另一個發行版目錄之前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。遭拒絕的路徑不會變更註冊內容。更新時請使用不可變的發行版目錄；否則可變的 `current` 符號連結可能會導致行程定義與已安裝套件識別不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 角色限制；`startStack`、`stopStack` 與 `resumeInstalledStack` 需 `operator` 角色；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）需 `admin` 角色。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 角色；它們會保存目標意圖，而非可執行的部署組態。請參閱[工作區契約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與
`stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢閱摘要、節點計畫與已簽署叢集許可證的一部分；切換此模式會使檢閱失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 與空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入時維持所選模式。保留模式會留存發行版選取，但與完整停止一樣會停用應用程式自動啟動；它不會新增僅限管理員的執行路徑，也不會授予檢視者變更權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰 CRUD。

| 方法 | 作用 |
| ---- | ---- |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出索引鍵（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，不回傳其明文 |
| `copy({from, to})` | 在保存庫索引鍵之間複製密鑰，不揭露其明文 |

一律受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式（daemon）狀態同步（服務對服務，用於叢集模式）。

| 方法 | 作用 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在背景工作節點上將標記的測試事件排入佇列 |
| `inspectAlertDrill(ticket)` | 讀取原始工單的背景工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據繫結承載（payload-bound）的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已汲取的批次或結算歷史證據。管理員可透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查並修復記錄。預設行為為檢查；若要修復請傳入 `restore: true`。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點（master）的已驗證網格（mesh）連線，從各從屬節點（slave）拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 之前擷取批次；待處理項目在獲得確認之前會持續保留以供重試。遭拒絕的項目仍會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫問題時，請檢查待處理項目、最後一次確認、節點可達性與網格記錄。無法取得讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 作用 |
| ---- | ---- |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取的快照過期時，全新讀取會等待一次共用收集；若要取得輕量級的 `DiskSnapshot`，請傳入 `{ fresh: true, section: 'disks' }`。 |

Web 應用程式會將此用於主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 供主節點（master）上的已授權讀取者與機器對等節點取得轉送統計資訊 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期為 2 分鐘的單次使用檢閱 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證繫結的檢閱、截斷所選資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

工作節點使用經過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設操作需要啟用稽核儲存的 PostgreSQL 控制器（工作節點／從屬節點與僅使用 SQLite 的常駐程式會拒絕執行）。每次檢閱都會繫結至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫執行開始前消耗完畢。

共用的 DTO 與執行時期型別防護（runtime type guards）會從 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作節點與獨立常駐程式皆會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約（lease）。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限狀態、原因、持久世代（durable epoch）、租約新鮮度、觀察到的領導者（leader）與對等節點數量 |
| `stepDown()` | 於本機降級並釋放此控制器的世代 |
| `isLeader()` | 此節點是否持有經確認的新鮮租約 |

所有讀取操作都需要檢視者／操作員／管理員或控制平面服務身分。降級操作則需要管理員權限。先前的匿名投票與心跳偵測方法已被移除。租約觀察並不能作為遠端副作用的隔離防護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤記錄 |
| `queryTraces(filter)` | 依服務 / 操作 / 持續時間 / 標籤 / 時間範圍篩選 |
| `getServiceMap()` | 取得推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色 | 成員 | 常見權限能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 唯讀檢視 |
| `operator` | `operator`、`admin` | 生命週期與擴展管理 |
| `admin` | 僅限 `admin` | 任意執行、自動化、SSH、關機、機密資料、角色變更 |
| 匿名（anonymous） | 任何具備 socket 存取權限者 | `ping` 與公開的登入／工作階段端點 |

同一個服務上的不同方法可能具有不同的角色要求：
- `OmnitronAuth.signIn` 為匿名；`OmnitronAuth.getActiveSessions` 則需要任何已通過驗證的呼叫端（`@Public({ auth: true })`），僅針對呼叫端自身的身分進行操作——而非限制為管理員權限。
- `OmnitronProject.listProjects` 為 `viewer`；`OmnitronProject.startStack` 為 `operator`；`OmnitronProject.deleteStack` 為 `admin`。

## 從程式碼中查詢服務 {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

只要替換 URL（`tcp://server:9700`），相同的程式碼即可用於遠端常駐程式。`@omnitron-dev/omnitron/dto/services` 亦匯出共用的控制平面輔助函式與常數，包含 `isLostRpcAcknowledgement`（用於區分不明確的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝的啟動產物（sealed bootstrap artifact）必須在偏移後的連接埠上接收請求，並將具有副作用的背景任務延遲至明確驗證完成後再執行時，請從 `@omnitron-dev/omnitron` 匯出使用 `defineRequestOnly(input, spec)` 定義的組態（`RequestOnlyDefinition`、`RequestOnlySpec`）。它會過濾掉沒有監聽連接埠或公開拓撲的純背景模組、套用 `spec.portOffset`，並封裝生命週期勾點（lifecycle hooks），使中繼資料讀取者與一般處理程序擁有者不會意外啟動延遲執行的背景工作程序。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫變更狀態的方法。** 操作員等級的方法會變更應用程式狀態——請務必在適當的驗證保護下公開。
- **在 RPC 上進行長時間執行的呼叫。** 部分方法（部署、備份還原）可能需要執行數分鐘——請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），避免長期佔用 RPC 連線。
- **向常駐程式傳送未經驗證的遙測資料。** 受管理的背景工作節點會將複寫項目保留在其寄件匣（outbox）中。請透過已註冊的節點及其持久化收據來監控傳遞狀況。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式之間的內部通訊管道，其結構可能會在版本之間變更而不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作員可在啟動建置前使用 `previewTests` 檢視所請求專案修訂版本的測試選取清單。`prune`（僅限管理員）接受選用的 `project` 範圍，會保護使用中的堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作節點或取用端證據）與稽核歷史記錄，拒絕舊版 `apply: true` 參數，並且要求在刪除產物前提供其預覽所傳回的 64 字元十六進位 `review` 摘要。建置執行與產物狀態皆與部署歷史記錄分開管理。詳細工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list` 方法，兩者皆限制僅管理員使用。在將空結果解讀為未曾發生任何操作之前，請先檢查其可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## 主控台管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷作業，請參閱[主控台存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩項服務皆註冊於主節點上；它們並非應用程式的使用者管理 API。

## 其他常駐程式服務方法 {#additional-daemon-service-methods}

| 服務 | 公開方法 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員 + 即時人員工作階段 / 受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 經驗證的網格服務身分（mesh service identity） |

`OmnitronFiles` 為僅限主節點使用的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人員權限；狀態變更與內容讀取皆須具備稽核意圖（audit intent）。

`OmnitronFileNode.invoke` 執行於每個節點上，僅接受來自已通過驗證的控制平面服務對等節點之 v1 強型別檔案通訊協定。它負責實作作業系統層級存取、私人暫存區以及持久寫入收據，並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。

`OmnitronProject` 中針對接收端（recipient）的停止、恢復、路由與交接操作僅接受經驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作員協調執行這些操作。節點會在套用效果前驗證擁有權與准入條件，且其持久收據在發生傳輸中斷後仍可供控制器讀取。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經檢閱的累加式 PostgreSQL 遷移（additive PostgreSQL migrations），並將寫入端隔離防護（writer fencing）與持久結果保存委派給接收端獨立的本機 Unix-socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），並搭配 `OmnitronAlerts.markNotificationsRead` 透過 Netron（`daemon.inbox_changed`）同步私人收件匣的已讀回條。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作無法作用於已重新建立的容器。請參閱[經檢閱的累加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另請參閱 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所在的架構位置
- [CLI](./cli.md) — 多數命令皆直接對應至此處的單一方法
- [主控台](./console.md) — Web 應用程式使用相同的服務
