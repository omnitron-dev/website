---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "背景程式公開的所有 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# 服務參考 {#services-reference}

請在下方的[索引原始碼](../reference/api-index.mdx)中查詢服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組決定了用戶端可發出的呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審查流程傳輸。[背景程式驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑
替換為您另外取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

該檢查會從背景程式與匯入的 Titan 健康狀態服務讀取每個服務類別及其自有的 `@Public` 方法，然後將它們與下表進行比對。請參閱
[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數 | 角色限制（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 檢視者（有效權限）+ 管理員（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | 檢視者（讀取 + 自身已讀回條）+ 操作員（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 管理員 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個需通過驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 檢視者（讀取）+ 管理員（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 檢視者（歷史記錄）+ 操作員（部署/回滾） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 檢視者 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 檢視者（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | 檢視者讀取、操作員清查與配置保留（`drainNode`/`resumeNode`）、管理員離線釋出 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員可預覽圖形並提交房間提案。管理員負責管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等端探測與回條的已註冊服務身分識別與傳輸准許。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 檢視者 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | 檢視者清查與儲存空間觀測、操作員容器控制、控制平面儲存空間准許與拒絕防護、受限的主機與閘道器動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 管理員 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資料為檢視者，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | 檢視者清查、操作員套件（bundle）操作、管理員修復、演練、系統轉換、準備階段重新驗證與 Linux 使用者管理員配對更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作皆會檢查其已註冊身分識別、簽章或特定儀式證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | 檢視者讀取與停止審查；操作員生命週期、啟動審查與版本檢查；管理員負責管理註冊、主機/遷移/配置審查、本機閘道器重新載入、已備妥的版本遷移、經審查的累加式 PostgreSQL 遷移以及機器憑證接收端通訊協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 檢視者清查、操作員測試預覽、日誌、建置與證明（attestation）、管理員清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私人本機 Unix Socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作員房間動作、回合範圍工具以及本機連線的轉接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 管理員 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限的修復以及僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 檢視者 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 檢視者（讀取）；操作員/管理員（擷取寫入） |

叢集參與介面會在控制器、背景工作節點（worker）與獨立背景程式上公開：

| 檔案 | 服務 ID（Netron） | 方法數 | 角色限制 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員降級讓位（step-down） |

加上核心監控程式（supervisor）：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[背景程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

背景程式公開了受角色保護的指標外觀（facade），並匯入 Titan 健康狀態服務：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 檢視者/控制平面讀取（包含 `getStorageStatus`）；操作員/控制平面 `flush`；管理員 `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，5 個詳細方法需要控制平面讀取存取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 檢查特定背景程式向未經驗證的連線公開了哪些診斷方法。它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用 `Omnitron<Subsystem>` 的 PascalCase 格式，且不帶
版本後綴。`Health@1.0.0` 是例外，且不會進行
重新命名：該 ID 是 Netron 自有的版本化格式，由
`@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，
因此並非 Omnitron 可自行更改的。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，背景程式會記錄它實際擁有的 ID。
該清單是本頁內容的**超集合**：受管理的應用程式會將
自己的服務註冊到相同的 Netron 登錄檔中。應用程式可以
在背景程式自有的服務旁註冊 `TransformWorker`。
該清單中出現某個名稱並不代表它是背景程式服務，而本頁未列出某個名稱
也不代表有所遺漏。

請透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與 Web 應用程式在底層正是這樣運作的。背景程式服務的
具型別用戶端介面發佈於
`@omnitron-dev/omnitron/dto/services`（包含 `IDaemonService`、
`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、
`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、
`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、
`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、
`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService`
等）；位於專用本機 Unix Socket 上的私人內部背景程式/guardian IPC 服務
（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、
`OmnitronPreservedDataOwner`）不會公開在公共背景程式匯流排上。

## 各服務摘要 {#per-service-summary}

各小節列出您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義的閾值提供警示規則與傳送（指標超過數值、應用程式當機 N 次等）。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（選用的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含選用 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId})` | 標記為已確認（確認者由已驗證的工作階段推導） |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 可投影每位使用者的讀取狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化每位使用者的警示收件匣已讀回執（`viewer`+） |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 簽發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 延長工作階段過期時間 |
| `signOut({sessionId})` | 結束工作階段 |
| `getActiveSessions()` | 列出呼叫者自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助式密碼變更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID / Token 即為憑證）。`getActiveSessions` 與 `changePassword` 為 `@Public({ auth: true })` — 任何已驗證的呼叫者皆可針對自身身分執行操作（不受管理員權限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 效果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的一次性備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定貯體）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份（包含非資料庫狀態） |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定週期性備份 |
| `getSchedule({database})` | 讀取目前排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效資料庫傳輸配額、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 擱置中的備份與還原回執，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回執；若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消確切已審查的操作修訂版 |
| `reconcileOperation({id, revision})` | 在失去後端擁有權後檢查保留的執行證據；絕不重播該效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許建立新備份的決定，同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 指令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）需要 `viewer` 權限；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的操作 ID 不會再次執行備份或還原。在取消或協調之前請先讀取最新的回執：修訂版若已變更將遭到拒絕。在完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已套用的資料庫寫入。協調操作會觀察記錄的執行資源；它無法從遺失的程序推斷成功，也無法重播未確認的操作。管理員審查會記錄已驗證的執行者與確切的修訂版；它不會認證封存檔，也不會停止執行器。有關線上／離線准許與相容執行時期需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式操作記錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕：請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤並非產物證據 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式的產物執行器 |

歷史策略標籤僅作為已記錄的請求保留，並非已實作推出（rollout）的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索 Omnitron 管理的目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 合併掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Web 應用程式會訂閱此服務以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 取消呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）呼叫。事件發佈則由常駐程式內部執行。

具型別的頻道常數與事件酬載從 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點機群（fleet）操作：註冊節點、排空（drain）、設定角色。

| 方法 | 效果 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／計數 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 設定端點配置保留（`{ success, drainRevision }`）；執行中的程序仍維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具備新鮮的心跳訊號（`<= 30s`）且 `drainRevision` 相符時，清除配置保留（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的配置保留並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；清單更新與配置保留（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需要 `operator` 權限；`releaseOfflineNode` 則需要 `admin` 權限。排程器會根據自身的註冊資訊記錄本機存活性（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康度探測 — 依需求執行 HTTP / TCP / DB 檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres / Redis 等基礎設施 |
| `checkAll()` | 完整平台健康狀態報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清單、容器控制與主機擁有的入口（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境、網路） |
| `listContainers({owner?}?)` | 所有受管理的容器（選用的 `owner` 篩選條件） |
| `getConnectionInfo({service, project?, stack?})` | 邏輯服務已解析的主機／連接埠／憑證 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 追蹤單一容器的日誌結尾 |
| `startContainer({container, expectedContainerId?})` | 啟動受管理的容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管理的容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管理的容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢查現有堆疊基礎設施以評估是否保留，但不進行協調（reconcile） |
| `provisionStack` / `inspectHostServices` | 在執行中的主機上協調或檢查基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，而不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，驗證並選取保留閘道上經過審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口擁有權或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢查擬議的變更並驗證發佈輸入 |
| `applyHostIngress` / `removeHostIngress` | 透過世代（generation）檢查發佈或移除擁有者的入口 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代還原擁有者或復原接管 |
| `recoverHostIngress` | 復原中斷的入口發佈 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘裕、掛載限制（`readyDecline?`）以及作用中／已暫停的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢查、防護未核准的拒絕、保留、提交並結算有界的控制器儲存批次憑單（`CONTROL_PLANE_ROLES`）；`storageStatus(scope)` 接受選用的 `declineId` 與 `headroom` 快照 ID（`StorageStatusRequest`），並回報 `headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard` 與 `declineAfterMs`；`guardStorageDecline` 可防止過時的控制器在發生未核准的拒絕後接受第二次寫入；支援 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 繫結（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、寫入後全新的 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及透過 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` 進行未認領的撤回 |

檢視者可讀取清單與日誌。啟動、停止與移除容器需要操作員（operator）或管理員（administrator）。連線詳細資訊、佈建、主機檢查與閘道選取允許操作員、管理員及已驗證的機器呼叫。入口設定、接管復原與復原作業需要 `admin` 或 `service_role`。服務憑證僅授予其允許呼叫的方法權限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤結尾日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮容 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。每個方法都需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 已擷取／已捨棄總數與緩衝區深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，由舊到新排序（預設為 100） |
| `readLocalLaunchLogs({handles, ...})` | 分頁讀取已確認控制代碼與啟動視窗（`service_role`）的接收端本機 `logs` 資料庫資料列（`nodeId IS NULL`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 採用輪詢方式——它會回傳截止至目前的單頁結果，並不會持續保持訂閱開啟。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康狀況歷史記錄或管理其軟體。請參閱 [Linux 傳遞與復原](./cluster.md#linux-system-delivery) 以了解操作順序。

| 方法分類 | 方法 |
| --------------- | ------- |
| 清單管理 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 健康檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端背景程式 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| 使用者管理員配對更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公開 `preflightSelectionRevision`） |

包含網頁應用程式用來繪製綠／黃／紅可用性長條的運行時間長條機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 與 Shell 自動化，由 Console、CLI 及本機 MCP 共用。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由呼叫端產生的穩定執行 ID 共用同一套持久執行合約。所有方法皆需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前先記錄稽核意圖。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 依條件替換經審閱的定義，並保留其 ID 與執行歷史記錄 |
| `getPipeline({id, workspace?})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines(query?)` | 列出已註冊的定義（可選的分頁／篩選查詢） |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行記錄則使用核准時記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 保存穩定的請求而不執行 |
| `startRun({runId, expectedDigest, params?})` | 單次認領經審閱的請求，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 繼續經審閱的檢查點，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 在不分派的情況下檢視遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備與啟動 |
| `cancelRun({runId})` | 請求取消並等待擁有的執行完成，回傳 `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | 取得單一執行記錄，包含有界限的逐步驟輸出、`remoteOutcome?: 'completed' \| 'unconfirmed'` 與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有界限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本審閱、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產生端構件識別資訊以及相對於套件的編譯進入點。執行檔由經驗證的常駐擁有者提供。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀察到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定版本釋出步驟](./automation.md#execute-a-pinned-release)。子程序並非用於執行不受信任代理程式程式碼的沙盒。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員使用：它會在受限的子行程中擷取啟動宣告，並保存上一次成功的快照。它會回傳 `refreshed` 以及各應用程式的 `failures`，並在失敗時保留先前的詮釋資料。檢視者呼叫 `getTopology` 與 `getTopologyWorkspace` 時，會回報宣告來源、擷取時間及涵蓋率警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與發行目錄進行比對，回報已修改的已安裝進入點與框架建置詮釋資料，且絕不會建立啟動收據。其在節點上的對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清冊鍵值，並允許人類讀取者以及已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限的操作，且不會出現在狀態輪詢中。請參閱[發行版本證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳帶有時間戳記的前置條件檢查、計畫變更以及明確標示的未驗證涵蓋範圍，而不會佈建或匯入應用程式啟動程式碼。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查作業。請參閱[啟動前就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發行檢查、帳號操作、基礎設施擁有權以及各節點的生命週期收據。

| 方法類別 | 方法 |
| -------- | ---- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清冊 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳號 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置規劃 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發行準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結及各程式的帳本，檢視並執行已準備好的本機發行版本遷移（`reviewStackMigrations`/`migrateStack`/`getStackMigration` 會拒絕此類操作）。`dispatchReviewedRelease`（僅限管理員）會繫結單次使用的控制器嘗試計數器，以支援可恢復的發行派送；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；此外，`stackMaintenance` 支援搭配 `userHold` 使用的已審核使用者配對維護動作 `'review' | 'hold' | 'verify' | 'release'`（並回傳 `UserMaintenanceReceipt` 與 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員使用。未傳入 `review` 時，它會針對已掛載的檢出與保留的容器，預覽兩個不同 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重載（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）時，則會在不啟動應用程式的情況下審核冷檢出閘道器（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要，即可套用該筆確切轉換並稽核 `project.infrastructure.reload-gateway`（若存在則包含 `retainedStop`），且不會記錄本機路徑、檔案內容或工作節點觀測結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）負責協調直接閘道器上傳遭拒後的已審核復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩份已安裝的應用程式樹狀結構、直接選取器、服務世代及拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳遞給 `retryPublishedApplications` 會執行單一次僅限靜態內容的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道器。

`updateProject({ name, path })` 會變更已登錄的路徑位置，同時保留專案名稱、登錄歷史記錄、已啟用的堆疊設定以及工作區命名空間。目錄基本名稱並非重新命名請求。將專案移至其他發行目錄前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。若路徑遭拒，登錄狀態將保持不變。更新時請使用不可變的發行目錄；否則可變動的 `current` 符號連結可能會導致行程定義與已安裝套件識別不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 管制；`startStack`、`stopStack` 與 `resumeInstalledStack` 受 `operator` 管制；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受 `admin` 管制。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）亦需要 `admin` 權限。這些操作保存的是目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是審核摘要、節點計畫及已簽章叢集許可證的一部分；切換此模式會使先前的審核失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入之間持續攜帶所選模式。保留模式會保留發行版本選取狀態，但與完全停止相同，會停用應用程式的自動啟動。它不會新增僅限管理員的執行路徑，也不會賦予檢視者變更的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰的 CRUD 操作。

| 方法 | 效果 |
| ---- | ---- |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵名（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，且不回傳其明文 |
| `copy({from, to})` | 在保存庫鍵之間複製密鑰，且不暴露其明文 |

一律受 `admin` 角色管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在工作節點上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始工單的工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據與酬載繫結的資料庫證明結算保留的證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已拉取的批次或結算歷史證據。管理員可透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設行為為檢查；傳入 `restore: true` 則會進行修復。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點的已驗證網狀網路連線，從各從屬節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先攝取該批次；在獲得確認前，待處理項目仍可重複嘗試。遭拒的項目會維持待處理狀態。永久捨棄的項目則會記錄為錯誤並明確予以確認。

診斷複寫問題時，請檢查待處理項目、上一次確認狀態、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ---- | ---- |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器及執行中的常駐程式。當快取快照已過期時，全新讀取會等待單一次共用的資料收集作業；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量級的 `DiskSnapshot`。 |

網頁應用程式會使用此方法來顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 供主節點（master）上已授權讀取者與機器對等端點使用的中繼統計資料 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期為 2 分鐘的單次審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證綁定的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在遺失確認回覆後查詢已提交的 `TelemetryResetResult`（或 `null`） |

工作節點（Worker）使用經過驗證的 `OmnitronSync` 協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設作業需要已啟用稽核儲存空間的 PostgreSQL 控制器（工作節點／從屬節點及僅限 SQLite 的常駐程式會拒絕這些作業）。每項審查皆會綁定至呼叫者的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`），以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在開始執行資料庫作業前即會消耗完畢。

共用的 DTO 與執行時期型別守衛匯出自
`@omnitron-dev/omnitron/dto/services`：`ITelemetryResetService`、
`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、
`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、
`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。
請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作節點與獨立常駐程式皆會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約（lease）。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限（Authority）、原因、持久紀元（durable epoch）、租約新鮮度、觀測到的領導者（leader）與對等節點數 |
| `stepDown()` | 在本機降級並釋放此控制器的紀元 |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取作業皆需要 viewer／operator／admin 角色或控制平面服務身分。
降級作業（step-down）需要管理員權限。先前的匿名投票與心跳（heartbeat）方法已被移除。租約觀測並非遠端副作用的隔離防護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍進行篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色        | 成員                               | 典型能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 唯讀檢視 |
| `operator`  | `operator`、`admin`                | 生命週期與擴縮 |
| `admin`     | 僅限 `admin`                       | 任意執行、自動化、SSH、關機、機密資訊、角色變更 |
| 匿名        | 任何具備通訊端（socket）存取權者    | `ping` 與公開登入／工作階段端點 |

同一服務上的方法可具有不同角色權限：
- `OmnitronAuth.signIn` 為匿名存取；
  `OmnitronAuth.getActiveSessions` 需要任何已驗證的呼叫者
  （`@Public({ auth: true })`），僅針對呼叫者自身身分操作
  ——不受限於管理員權限。
- `OmnitronProject.listProjects` 為 viewer 權限；
  `OmnitronProject.startStack` 為 operator 權限；`OmnitronProject.deleteStack`
  為 admin 權限。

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

只要替換 URL（`tcp://server:9700`），相同的程式碼即可對遠端常駐程式運作。`@omnitron-dev/omnitron/dto/services` 亦匯出共用控制平面輔助工具，包含 `isLostRpcAcknowledgement`（區分模糊的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝完成的啟動產物（bootstrap artifact）必須在位移後的連接埠上接收請求，同時延後具有副作用的背景任務直到明確驗證通過時，請從 `@omnitron-dev/omnitron` 使用 `defineRequestOnly(input, spec)` 匯出其定義（`RequestOnlyDefinition`、`RequestOnlySpec`）。它會過濾掉沒有監聽連接埠或公開拓撲的純背景模組、套用 `spec.portOffset`，並封閉生命週期勾點（lifecycle hook），使中繼資料讀取者與一般程序擁有者無法意外啟動已延後的工作程序。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫具變更性的（mutating）方法。** Operator 層級的方法會變更應用程式狀態——僅應在適當的驗證機制背後公開。
- **在 RPC 上進行長時間執行的呼叫。** 部分方法（例如部署、備份還原）可能執行數分鐘——請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至常駐程式。** 受管理的背景工作節點會在寄件匣（outbox）中保留複寫項目。請透過已註冊的節點及其持久化收據監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式對常駐程式的內部管線。其格式可能在不同版本間變更且不另行通知。

## 發行版本與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作人員可使用 `previewTests` 在開始建置前，先於所請求的專案修訂版本檢查測試選取範圍；`projectCommit` 與 `testBase` 皆接受完整小寫的 40 字元 SHA-1 或 64 字元 SHA-256 Git OID，且必須採用相同的物件格式。`prune`（僅限管理員）接受選用的 `project` 範圍，在刪除產物前會同時保護作用中的堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作節點或消費者證據）與稽核歷史記錄，並拒絕舊版 `apply: true`，且要求提供由其預覽作業傳回的 64 字元十六進位 `review` 摘要。在控制器的預設私有發行儲存空間中（當未設定 `OMNITRON_RELEASES_DIR` 且無進行中或排隊中的建置時），已確認的應用程式部署亦會自動淘汰未受參照的過時應用程式封存檔，同時保留復原目標、`statics/` 閘道路徑、資訊清單識別與準備日誌（並記錄 `release.retention.archived` 或 `release.retention.deferred` 稽核項目）。建置執行與產物狀態與部署歷史記錄彼此分離。相關工作流程請參閱[發行版本與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list`，兩者皆限管理員使用。在將空結果解讀為未曾執行任何操作之前，請先檢查可用性。稽核軌跡會記錄是誰請求了控制平面變更及其結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷，請參閱 [Console 存取控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於所有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩項服務皆註冊於主節點（master）上；它們並非應用程式的使用者管理 API。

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

| 檔案 | 服務 ID | 方法數量 | 角色閘道 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 作用中人類工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 已驗證的網狀（mesh）服務身分 |

`OmnitronFiles` 為僅限主節點（master）的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫皆會重新驗證人類操作權限；變更與內容讀取皆須具備稽核意圖。

`OmnitronFileNode` 執行於各個節點上，並僅為已驗證的控制平面服務對等端點（`service_role`）公開 `invoke`（用於作業系統存取、私有暫存與持久寫入收據的 v1 型別化檔案協定）與 `confirmArchiveRetirement`（僅限從屬節點的接收端通知，用於在確認發行版本升級後驗證已淘汰的傳輸封存檔）。它並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受已驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作人員協調這些作業。節點在套用效果前會驗證所有權與准入資格。發生傳輸中斷後，控制器仍可取得其持久收據。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經審查的增量式（additive）PostgreSQL 遷移，將寫入者隔離（writer fencing）與持久結果持久化委派給接收端獨立的本機 Unix 通訊端 `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 另外公開 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），與 `OmnitronAlerts.markNotificationsRead` 共同透過 Netron 同步私有收件匣的已讀收據（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作不會作用於已重建的容器上。請參閱[經審查的增量式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式（Daemon）](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務的執行位置
- [CLI](./cli.md) — 多數命令直接對應至此處的單一方法
- [Console](./console.md) — Web 應用程式使用相同的服務
