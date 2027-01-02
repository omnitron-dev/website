---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "Daemon 公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# 服務參考 {#services-reference}

請在下方的[索引原始碼](../reference/api-index.mdx)中查詢服務 ID 與公開方法數量。角色、傳輸限制以及啟用的模組決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審查流程傳輸。[Daemon 驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出複本：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

此檢查會從 daemon 與匯入的 Titan 健康檢查服務中讀取每個服務類別及其自身的 `@Public` 方法，然後與表格進行比較。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人員工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自己的已讀回條）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個已驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署/回滾） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資訊） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer 讀取、operator 清單與配置保留（`drainNode`/`resumeNode`）、admin 離線釋放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator 預覽圖表並提交房間提案。Administrator 管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator 準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 已註冊的服務身分識別與對等節點探測及回條的傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer 清單與儲存空間觀測、operator 容器控制、控制平面儲存空間准入、受限的主機與閘道動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer 用於日誌查詢與統計資訊，`service_role` 用於 `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Viewer 清單、operator 套件組合操作、admin 修復、演練、系統轉換與 Linux user-manager 配對更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作都會檢查其已註冊的身分識別、簽章或儀式專用證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人員工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer 讀取與停止審查；operator 生命週期、啟動審查與版本檢查；administrator 管理註冊、主機/遷移/配置審查、本機閘道重新載入、已準備的版本遷移、已審查的加法式 PostgreSQL 遷移及機器憑證接收端協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 清單、operator 測試預覽、日誌、建置與證明、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix socket 操作的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 房間動作、回合範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator/admin（擷取寫入） |

叢集參與會公開於控制器、工作節點與獨立 daemon：

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已驗證的讀取與管理員卸任（step-down） |

以及核心監督程式：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱 [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

daemon 會公開受角色保護的指標外觀（facade）並匯入 Titan 健康檢查服務：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/控制平面讀取（包含 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開 `live` 與 `ready`，5 個詳細方法需要控制平面讀取存取權 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 來檢查特定 daemon 向未驗證連線公開了哪些診斷方法。它會將觀測到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 都採用無版本後綴的 `Omnitron<Subsystem>` PascalCase 格式。`Health@1.0.0` 是例外，且不會被重新命名：此 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此並不屬於 omnitron 可更改的範圍。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，daemon 會記錄它確實擁有的 ID。該清單是本頁面的**超集**：受管理的應用程式會將其自身的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與 daemon 自身的服務一起註冊。名稱出現在該清單中並不代表它是 daemon 服務，而它未出現在本頁面上也不代表有所遺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。Daemon 服務的具型別用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services`（包含 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；而位於專用本機 Unix socket 上的私有內部 daemon/guardian IPC 服務（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）則不會公開於公用 daemon 匯流排上。

## 各服務摘要 {#per-service-summary}

每個子章節會列出您可直接呼叫的方法。完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義閾值（指標超過數值、應用程式當機 N 次等）的警示規則與傳遞。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（可選的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含可選 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId})` | 標記為已確認（確認者由已驗證的連線階段推導） |
| `getActiveAlerts({limit?, inboxFor?})` | 目前觸發中且未解決的警示（傳入 `inboxFor` 以投影每位使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 保存每位使用者的警示收件匣已讀回執（`viewer`+） |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、連線階段管理、JWT 簽發。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 開始連線階段；回傳 JWT 與連線階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證連線階段 ID |
| `refreshSession({sessionId})` | 延長連線階段到期時間 |
| `signOut({sessionId})` | 終止連線階段 |
| `getActiveSessions()` | 列出呼叫者自己作用中的連線階段 |
| `changePassword({oldPassword, newPassword})` | 自助式密碼變更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（連線階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則標記為 `@Public({ auth: true })` —— 任何已驗證的呼叫者皆可針對自身身分操作（不受管理員權限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原、排程。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 對單一資料庫執行單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份，包含非資料庫狀態 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定週期性備份 |
| `getSchedule({database})` | 讀取目前排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回執，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回執，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消確切已審查的操作修訂版本 |
| `reconcileOperation({id, revision})` | 在失去後端擁有權後檢查保留的執行證據；絕不會重播其效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員的決定，允許執行新的備份同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）需具備 `viewer` 權限；所有變更操作皆須具備 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的操作 ID 不會再次執行備份或還原。在取消或核對之前，請先讀取最新的回執：若修訂版本已變更，請求將遭到拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會撤銷還原操作已經寫入資料庫的資料。核對操作會觀察記錄的執行資源；它無法從遺失的行程推斷成功，也無法重播未確認的操作。管理員審查會記錄已驗證的執行者與確切的修訂版本；它不會認證封存檔或停止執行器。有關線上／離線准入與相容執行時期的需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

對舊版個別應用程式操作記錄的相容性存取。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前拒絕執行；請透過堆疊工作流程選取先前的發行版 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤並非產物證據 |
| `listDeployableApps()` | 空清單：未安裝個別應用程式的產物執行器 |

歷史策略標籤僅作為曾記錄的請求予以保留，並非已實作推出作業的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索由 Omnitron 管理的目標。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定的主機 |
| `scanAll()` | 綜合掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨行程事件匯流排。Webapp 會訂閱此服務以接收即時 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 移除呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者呼叫。事件發布僅限守護行程內部使用。

具型別的頻道常數與事件酬載匯出自 `@omnitron-dev/omnitron/dto/events`（包含 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` —— 其中含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` —— `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點機群操作：註冊節點、排空（drain）、設定角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 設定端點放置保留（`{ success, drainRevision }`）；執行中的行程會維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具有新鮮的心跳（`<= 30s`）且符合 `drainRevision` 時，清除放置保留（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的放置保留並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）需具備 `viewer` 權限；清冊更新與放置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需具備 `operator` 權限；`releaseOfflineNode` 則需具備 `admin` 權限。排程器會針對自身的註冊資訊記錄本機存活性。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動式健康狀態探測 —— 依需求執行 HTTP / TCP / DB 檢查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres / Redis 等基礎設施 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機持有的 Ingress。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers({owner?}?)` | 所有受管容器（可選的 `owner` 篩選條件） |
| `getConnectionInfo({service, project?, stack?})` | 邏輯服務解析後的主機／連接埠／憑證資訊 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 擷取單一容器的尾部日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 在不進行協調的情況下，檢視現有堆疊基礎設施以進行保留評估 |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，而不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，驗證並選取保留閘道上的已審查 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定 Ingress 擁有權或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 透過世代檢查發布或移除擁有者的 Ingress |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代還原擁有者或反轉接管 |
| `recoverHostIngress` | 復原中斷的 Ingress 發布 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘量、掛載限制（`readyDecline?`）以及作用中／已暫停的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢視、保留、提交並結算受限的控制器儲存批次票證（`CONTROL_PLANE_ROLES`）；支援 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 繫結（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、寫入後全新的 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及透過 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` 進行未認領撤回 |

檢視者可讀取清冊與日誌。啟動、停止與移除容器需要操作員或管理員權限。連線詳細資訊、佈建、主機檢視與閘道選取允許操作員、管理員與已驗證的機器呼叫。Ingress 設定、接管回滾與復原需要 `admin` 或 `service_role` 權限。服務憑證僅授予其獲准存取的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤日誌尾端 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮容 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。每個方法都需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計資訊 |
| `getIngestionStats()` | 已擷取／已捨棄總數及緩衝區深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，由舊到新排序（預設為 100） |
| `readLocalLaunchLogs({handles, ...})` | 分頁讀取已確認控制代碼（handle）與啟動時窗之接收端本機 `logs` 資料庫資料列（`nodeId IS NULL`）（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選條件是 `search` 而非 `grep`，且 `streamLogs` 採用輪詢機制——它會回傳截至目前時間點的一頁資料，並不會維持開啟的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 檢查已註冊的機器、檢視其健康狀況歷史紀錄或管理其軟體。操作順序請參閱 [Linux 傳遞與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清單管理 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史紀錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端背景程式 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| User-manager 配對更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公開 `preflightSelectionRevision`） |

包含網頁應用程式用來繪製綠／黃／紅可用性長條圖的運作時間長條機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 與 Shell 自動化，由 Console、CLI 與本機 MCP 共用。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 與呼叫端產生的穩定執行 ID 共用同一份持久執行合約。所有方法均需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前記錄稽核意圖。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地取代經審查的定義，同時保留其 ID 與執行歷史紀錄 |
| `getPipeline({id, workspace?})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines(query?)` | 列出已註冊的定義（可選的分頁／篩選查詢） |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義使用其目前的目標，而執行紀錄則使用準入時記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化儲存穩定的請求但不立即執行 |
| `startRun({runId, expectedDigest, params?})` | 領取經審查的請求並執行一次，或復原其既有的接收憑證 |
| `resumeRun({runId, expectedDigest, params?})` | 接續經審查的檢查點，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 在不進行分派的情況下檢視遠端啟動憑證，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所屬執行作業完成 |
| `getRunStatus({runId})` | 取得單一執行作業，包含有上限的每步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有上限的歷史紀錄摘要；不含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視 PostgreSQL 實體還原演練及其記錄的證據 |

有關執行限制、修訂版本審查、取消作業與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：包含已註冊的專案、堆疊、應用程式、產生端構件身分與相對於套件的已編譯進入點。執行檔由經過驗證的常駐擁有者提供。每次嘗試的 `PipelineReleaseExecution` 紀錄會將觀察到的安裝與擁有者證據，與已儲存的定義分開保存。請參閱[固定版本步驟](./automation.md#execute-a-pinned-release)。子程序並不是用於執行不受信任代理程式（agent）程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子處理程序中擷取啟動（bootstrap）宣告，並保存最後一次成功的快照。它會回傳 `refreshed` 與各應用程式的 `failures`，若失敗則保留先前的後設資料。檢視者（viewer）的 `getTopology` 與 `getTopologyWorkspace` 會回報宣告來源、擷取時間與涵蓋率警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與發行版目錄進行比對，回報已修改的已安裝進入點與框架建置後設資料，且絕不會建立啟動收據。其在節點上的對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清查鍵，並允許人類讀取者及經過驗證的叢集服務身分呼叫。兩者皆為唯讀、受限的操作，且不會出現在狀態輪詢中。請參閱[發行版證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳帶有時間戳記的前置條件檢查、計畫變更與明確未驗證的涵蓋範圍，且不會進行佈建或匯入應用程式啟動程序。匯入的組態名稱會解析為與啟動（Start）相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用同一個進行中的檢查。請參閱[啟動前就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發行版檢查、帳號操作、基礎設施擁有權以及各節點的生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清查 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳號 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發行版準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 移轉與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結檢視並執行已備妥的本機發行版移轉，並帶有依程式區分的帳本（這些操作會被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒絕）。`dispatchReviewedRelease`（僅限管理員）會繫結單次使用的控制器嘗試計數器以支援可恢復的發行版派送；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；而 `stackMaintenance` 額外支援搭配 `userHold` 的已審查使用者配對維護動作 `'review' | 'hold' | 'verify' | 'release'`（回傳 `UserMaintenanceReceipt` 與 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
僅限管理員呼叫。若未傳入 `review`，它會針對已掛載的簽出目錄與保留的容器，預覽兩個不同
40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重載（`operation: 'reload'`
或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成 `--keep-infrastructure`
停止的小寫 v4 UUID）會檢視冷簽出閘道器而不啟動應用程式（`savedStart: null`、
`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review`
摘要將會套用該確切轉換並稽核 `project.infrastructure.reload-gateway`（若有
`retainedStop` 亦包含在內），同時不記錄本機路徑、檔案內容或工作者觀測結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）
負責在直接閘道器上傳遭拒後協調經過審查的復原。`reviewGatewayPreparation`
會在主機租約下驗證兩個已安裝的應用程式目錄樹、直接選擇器、服務世代以及拒絕證據，並回傳
`{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications`
會執行單一次僅限靜態檔案的重試，而不會重新安裝應用程式、變更選擇器或重新載入閘道器。

`updateProject({ name, path })` 會變更已登錄的路徑位置，同時保留專案名稱、登錄歷程記錄、已啟用堆疊設定與工作區命名空間。目錄基本名稱並非重新命名請求。在將專案移至另一個發行版目錄前，請先停止正在執行或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。遭拒絕的路徑不會變更原有的登錄狀態。更新時請使用不可變的發行版目錄；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、
`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受限於
`viewer`；`startStack`、`stopStack` 與 `resumeInstalledStack` 需為 `operator`；專案 CRUD
（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD
（`createStack`、`deleteStack`）需為 `admin`。目標變更操作（`saveTopologyDraft`、
`planTopology`、`applyTopologyPlan`）同樣需要 `admin`。這些操作保存的是目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與
`stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為
`false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null`
皆為無效值。此模式是審查摘要、節點計畫與已簽署叢集許可的一部分；切換此模式會使審查失效。確認保留的收據會記錄
`keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的
`stopOperation.keepInfrastructure` 會在頁面與後端重新載入時保留所選模式。保留操作會保留發行版選擇，但會像完整停止一樣停用自動啟動應用程式。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

已加密密鑰的 CRUD 操作。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單筆密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵值（隱藏密鑰值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，而不回傳其明文 |
| `copy({from, to})` | 在保管庫鍵值之間複製密鑰，而不暴露其明文 |

一律受限於 `admin` 角色。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在工作者上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作者證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 確認呼叫端已持久接收的資料 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；需管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據綁定承載的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可以確認已提取的批次或結算歷史證據。管理員可透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設為檢查模式。傳入 `restore: true` 即可進行修復。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點（master）已驗證的網狀連線，從各從屬節點（slave）拉取
`drainBuffer` 批次。主節點在呼叫 `ackDrained` 前會先擷取一個批次；在收到確認前，待處理項目仍可重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目則會記錄為錯誤並明確加以確認。

診斷複寫問題時，請檢查待處理項目、上次確認狀態、節點可達性與網狀網路日誌。無法取得的讀數代表未知狀態，而非空的待處理佇列。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清查。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照已過期時，全新讀取會等待單一共用的資料收集；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量級的 `DiskSnapshot`。 |

Web 應用程式會使用此方法來顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 供主節點上具備權限的讀取者與機器對等端使用的轉送統計資料 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期為 2 分鐘的單次使用檢閱 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證繫結的檢閱、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

工作節點使用經過驗證的 `OmnitronSync` 協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫憑證](./cluster.md)）。

重設作業需要已啟用稽核儲存空間的 PostgreSQL 控制器（工作節點／從屬節點與僅使用 SQLite 的常駐程式會拒絕這些作業）。每項檢閱皆繫結至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在開始執行資料庫作業前即被消耗。

共用的 DTO 與執行時期型別守衛皆匯出自 `@omnitron-dev/omnitron/dto/services`：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作節點與獨立常駐程式會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限歸屬、原因、持久世代（durable epoch）、租約新鮮度、觀察到的領導者與對等節點數量 |
| `stepDown()` | 在本機降級並釋放此控制器的世代（epoch） |
| `isLeader()` | 此節點是否持有經確認的有效新租約 |

所有讀取作業皆需要 viewer／operator／admin 角色或控制平面服務身分。降級作業需要管理員權限。先前的匿名投票與心跳方法已經移除。租約觀察並不構成對遠端效果的隔離保護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多筆 |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色 | 成員 | 典型權限能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 唯讀檢視 |
| `operator` | `operator`、`admin` | 生命週期與擴縮操作 |
| `admin` | 僅限 `admin` | 任意執行、自動化、SSH、關機、機密資訊、角色變更 |
| 匿名（anonymous） | 任何具有 socket 存取權的使用者 | `ping` 與公開的登入／工作階段端點 |

同一服務上的方法可具備不同的角色要求：
- `OmnitronAuth.signIn` 為匿名存取；`OmnitronAuth.getActiveSessions` 需要任何已驗證身分的呼叫端（`@Public({ auth: true })`），僅對呼叫端自身的身分進行操作 — 不受 admin 權限閘道限制。
- `OmnitronProject.listProjects` 需要 viewer；`OmnitronProject.startStack` 需要 operator；`OmnitronProject.deleteStack` 需要 admin。

## 從您的程式碼查詢服務 {#querying-a-service-from-your-code}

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

只要將 URL 替換為（`tcp://server:9700`），相同的程式碼即可針對遠端常駐程式運作。`@omnitron-dev/omnitron/dto/services` 亦匯出共用的控制平面輔助函式，包括 `isLostRpcAcknowledgement`（用於區分模糊的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝的啟動構件必須在偏移的連接埠上接收請求，同時將具有副作用的背景任務延遲至明確驗證完成後再執行時，請從 `@omnitron-dev/omnitron` 使用 `defineRequestOnly(input, spec)` 匯出其定義（`RequestOnlyDefinition`、`RequestOnlySpec`）。它會過濾掉沒有監聽連接埠或暴露拓撲的純背景模組、套用 `spec.portOffset`，並封存生命週期勾點，使中繼資料讀取端與一般程序擁有者不會意外啟動延遲的工作程序。

## 反模式 {#anti-patterns}

- **在未經 RBAC 的情況下透過公開 TCP 平面呼叫變更狀態的方法。** Operator 等級的方法會變更應用程式狀態 — 僅能在適當的驗證保護下暴露。
- **在 RPC 上執行長時間執行的呼叫。** 某些方法（部署、備份還原）可能會執行數分鐘 — 請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用 RPC 連線。
- **向常駐程式傳送未經驗證的遙測資料。** 受管理的工作節點會將複寫項目保留在其寄件匣（outbox）中。請透過已註冊的節點及其持久化收據來監控傳遞狀況。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式對常駐程式的內部管線。其格式可能在版本之間變更而不另行通知。

## 發行版本與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作人員可使用 `previewTests` 在開始建置前先檢視指定專案修訂版本的測試選取結果。`prune`（僅限管理員）接受選用的 `project` 範圍，會保護使用中的堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作節點或取用端憑證）與稽核歷史記錄，拒絕舊版的 `apply: true`，並在刪除構件前要求提供預覽時傳回的 64 字元十六進位 `review` 摘要。在控制器的預設私有發行儲存庫中（當未設定 `OMNITRON_RELEASES_DIR` 且沒有進行中或排隊中的建置時），已確認的應用程式部署也會自動淘汰未受參照的過時應用程式封存檔，同時保留復原目標、`statics/` 閘道路徑、資訊清單識別與準備日誌（並記錄 `release.retention.archived` 或 `release.retention.deferred` 稽核項目）。建置執行與構件狀態與部署歷史記錄各自獨立。相關工作流程請參閱[發行版本與驗證](./releases.md)。

`OmnitronAudit` 暴露 `available` 與 `list`，兩者皆僅限管理員存取。在將空結果解讀為「未發生任何操作」之前，請先檢查可用性。稽核軌跡會記錄誰發起了控制平面變更及其結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷機制，請參閱 [Console 存取控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩項服務皆註冊於主節點上；它們並非應用程式使用者管理 API。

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 即時人類工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 經過驗證的網格（mesh）服務身分 |

`OmnitronFiles` 是僅限主節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類操作權限；變更作業與內容讀取皆須具備稽核意圖（audit intent）。

`OmnitronFileNode.invoke` 執行於各個節點上，且僅針對經過驗證的控制平面服務對等端接受 v1 型別檔案協定。它實作了作業系統存取、私有暫存區與持久寫入收據。它並非瀏覽器或應用程式的 RPC Proxy。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接作業僅接受經過驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作人員協調這些作業。節點在套用效果前會驗證擁有權與准入資格。在傳輸中斷後，控制器仍可取得其持久收據。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經檢閱的累加式 PostgreSQL 遷移，並將寫入端隔離（writer fencing）與持久結果保存委派給接收端獨立的本機 Unix-socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 此外亦提供 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），搭配 `OmnitronAlerts.markNotificationsRead` 透過 Netron 同步私有收件匣已讀收據（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器變更作業接受 `ManagedContainerTarget`（`expectedContainerId`），使過時的操作無法作用於已重建的容器。請參閱[經檢閱的累加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所在的位置
- [CLI](./cli.md) — 大多數指令皆直接對應此處的單一方法
- [Console](./console.md) — Web 應用程式使用相同的服務
