---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "背景程式公開的每項 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# 服務參考 {#services-reference}

請在下方查詢[索引原始碼](../reference/api-index.mdx)的服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組，決定了用戶端可以發出哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審查流程傳輸。[背景程式驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另行取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

該檢查會從背景程式及匯入的 Titan 健康服務讀取每個服務類別及其自身的 `@Public` 方法，然後與表格進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法數 | 角色閘道（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人員工作階段／受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自身已讀回條）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署／復原） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer 讀取與 operator 清冊變更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 預覽圖表並提交房間提案；管理員管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等探測與回條的已註冊服務身分與傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer 清冊、operator 容器控制、受限的主機與閘道器操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計為 viewer，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer 清冊、operator 套件組合操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作皆會檢查其已註冊的身分、簽章或儀式專屬證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人員工作階段／受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer 讀取與審查、operator 啟動／停止、管理員管理註冊、本機閘道器重新載入、經審查的增量式 PostgreSQL 遷移及機器憑證接收方協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清冊、operator 測試預覽、日誌、建置與證明、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 房間操作、回合範圍工具以及本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 已驗證的中繼統計資料 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator／admin（擷取） |

叢集參與會在控制器、工作節點與獨立背景程式上公開：

| 檔案 | 服務 ID (Netron) | 方法數 | 角色閘道 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已驗證讀取與管理員降級 |

加上核心監管程式：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[背景程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

背景程式公開了受角色保護的指標外觀，並匯入 Titan 健康服務：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer／控制平面讀取（包含 `getStorageStatus`）；operator／控制平面執行 `flush`；admin 執行 `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法皆需要授權。請使用 `omnitron doctor` 檢查特定背景程式對未驗證連線公開了哪些診斷方法。它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 都採用沒有版本後綴的 `Omnitron<Subsystem>` PascalCase 命名形式。`Health@1.0.0` 是例外，且不會被重新命名：該 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此並不由 omnitron 決定變更。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，背景程式會記錄它所擁有的 ID。該清單是本頁面的**超集合**：受管理的應用程式會將各自的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與背景程式自身的服務一同註冊。該清單中的名稱並不代表它是背景程式服務，而未列於本頁面也並不代表有所遺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具備型別的用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services` 子路徑（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 各服務摘要 {#per-service-summary}

每個小節皆列出您可以直接呼叫的方法。若需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義閾值（指標超過數值、應用程式當機 N 次等）的警示規則與傳遞。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（選填的 `expectedRevision` 可防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含選填 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發、尚未解決的警示（傳入 `inboxFor` 以投影每位使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化每位使用者的警示收件匣已讀回條（`viewer`+） |
| `getSummary()` | 彙總計數（開啟／已確認／已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理、JWT 核發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告 |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 更新工作階段到期時間 |
| `signOut({sessionId})` | 結束工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })`——任何已驗證的呼叫端皆可針對自身身分執行操作（不受 admin 角色限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 效果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 包含非資料庫狀態的完整備份 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 刪除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回條，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端所有權遺失後檢查保留的執行證據；絕不重播效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許執行新備份的決定，同時保留未知結果與還原限制；自 0.4.13 版起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限閘道控管；每項變更操作皆需要 `admin`。

操作 ID 用於識別單次嘗試；重複使用相同的操作 ID 不會再次執行備份或還原。在取消或協調之前請先讀取最新回條：若修訂版本已變更，請求將會被拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已經套用的資料庫寫入。協調作業僅觀察已記錄的執行資源；它無法從遺失的處理程序推斷成功，也無法重播未確認的操作。管理審查會記錄已驗證的執行者與精確的修訂版本；它不會認證封存檔，也不會停止執行器。有關線上／離線准入與相容執行時期的需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

提供舊版單一應用程式操作記錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發佈／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即予以拒絕；請透過堆疊工作流程選取先前的發佈版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤不代表構件憑證 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式的構件執行器 |

歷史策略標籤僅作為已記錄的請求保留，而非實際執行滾動部署（rollout）的憑證。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索由 Omnitron 管理的目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 對指定主機執行 SSH 掃描 |
| `scanAll()` | 合併掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Web 應用程式會在此訂閱以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 移除呼叫端連線所持有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）呼叫。事件發佈則由守護程序（daemon）內部處理。

具型別的通道常數與事件酬載由 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點機群（fleet）操作：註冊節點、排空工作負載、設定角色。

| 方法 | 效果 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點 |
| `drainNode({nodeId})` | 將節點上的工作負載排空 |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；變更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）則需要 `operator` 權限。排程器會根據自身的註冊資訊記錄本機存活性（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測——依需求執行 HTTP／TCP／DB 檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清單、容器控制與主機擁有的連入流量（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管理的容器 |
| `getConnectionInfo({service})` | 解析後的邏輯服務主機／連接埠／憑證 |
| `getContainerLogs({container, tail?})` | 追蹤單一容器的最新日誌 |
| `startContainer({container})` | 啟動受管理的容器 |
| `stopContainer({container})` | 停止受管理的容器 |
| `removeContainer({container})` | 移除受管理的容器 |
| `reviewStack` | 在不進行狀態調和的情況下，檢視現有堆疊的基礎設施以進行保留 |
| `provisionStack` / `inspectHostServices` | 在執行主機上調和或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，而不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，驗證並選取保留閘道器上經過審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定連入流量擁有權，或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發佈輸入 |
| `applyHostIngress` / `removeHostIngress` | 搭配世代（generation）檢查，發佈或移除擁有者的連入流量 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代還原擁有者或撤銷接管 |
| `recoverHostIngress` | 復原中斷的連入流量發佈 |

檢視者可讀取清單與日誌。啟動、停止及移除容器需要操作員或管理員權限。連線詳細資訊、佈建、主機檢視與閘道器選取允許操作員、管理員及經過驗證的機器呼叫。連入流量設定、接管回復與復原則需要 `admin` 或 `service_role` 權限。服務憑證僅授予其明確允許的方法權限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 調整副本數 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行指令 |

由 `omnitron k8s ...` 驅動。每個方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 單一應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 擷取／捨棄總數與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆記錄，由舊到新排序（預設 100 筆） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 採用輪詢機制——它會回傳截至目前時間的單頁資料，而不會維持開啟的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康歷史或管理其軟體。操作順序請參閱 [Linux 傳遞與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清單 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端守護程序 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合（bundle）操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動暫存區復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端滾動部署 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 應用程式用來繪製綠／黃／紅可用性狀態條的運作時間長條圖機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化服務。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由呼叫端產生的穩定執行 ID（run ID）共用同一套持久化執行合約。所有方法皆需要 `admin` 權限；人類操作工作階段會在服務邊界重新驗證。變更操作在生效前必須記錄稽核意圖。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地取代經過審查的定義，並保留其 ID 與執行歷史 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行記錄則使用准入時所記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不執行 |
| `startRun({runId, expectedDigest, params?})` | 領取一次經過審查的請求，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從經過審查的檢查點繼續執行，保留已完成的工作並阻擋不確定的副作用 |
| `reconcileRun({runId})` | 在不分派的情況下檢視遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待持有的執行結束 |
| `getRunStatus({runId})` | 單次執行的資料，包含有界的單步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有界的歷史執行摘要；不包含步驟輸出與參數 |

關於執行限制、修訂版本審查、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：包含已註冊的專案、堆疊、應用程式、生產端構件識別以及相對於套件的編譯進入點。執行檔由經過驗證的常駐擁有者（resident owner）提供。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者憑證與已儲存的定義分開保存。請參閱[釘選發佈步驟](./automation.md#execute-a-pinned-release)。子程序並非針對不受信任代理程式碼的沙箱（sandbox）。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子行程中擷取啟動宣告（bootstrap declarations）並保存最後一次成功的快照。它會回傳 `refreshed` 與個別應用程式的 `failures`，並在失敗時保留先前的中繼資料。檢視者（viewer）呼叫的 `getTopology` 與 `getTopologyWorkspace` 會回報宣告來源、擷取時間以及涵蓋範圍警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存雜湊值與位元組數和發行目錄（release catalog）進行比對，回報已修改的已安裝進入點及框架建置中繼資料，且絕對不會建立啟動收據（launch receipts）。其節點端對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準擁有者清冊鍵值，並允許人類讀取者與已驗證的叢集服務身分存取。兩者皆為唯讀、受限的操作，且不會出現在狀態輪詢中。請參閱[發行版本證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳帶有時間戳記的前置檢查、計畫變更以及明確標示未驗證的涵蓋範圍，過程中不會佈建資源或匯入應用程式啟動程序。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查作業。請參閱[啟動前的就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發行檢查、帳號操作、基礎設施擁有權與逐節點生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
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
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發行準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` 僅限管理員呼叫。若未傳入 `review`，它會針對已掛載的簽出目錄與保留的容器，在兩個不同的 40 字元 Git 提交之間，預覽單一 `lua/*.lua` 變更的本機工作樹閘道器重新載入（`operation: 'reload'` 或 `'adopt'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要值即可套用該確切轉換並稽核 `project.infrastructure.reload-gateway`，同時不會記錄本機路徑、檔案內容或工作者觀察結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）會在直接閘道器上傳遭拒後協調經過審核的復原作業。`reviewGatewayPreparation` 會在主機租約（host lease）下驗證兩個已安裝的應用程式樹、直接選取器、提供服務的世代（serving generation）以及拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單一次僅限靜態檔案的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道器。

`updateProject({ name, path })` 會變更已登錄的路徑位置，同時保留專案名稱、登錄歷史記錄、已啟用的堆疊設定與工作區命名空間。目錄基本名稱（basename）並不代表重新命名請求。將專案移動至其他發行目錄前，請先停止正在執行或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。遭拒的路徑會維持原有的登錄狀態不變。請使用不可變（immutable）的發行目錄進行更新；否則可變的 `current` 符號連結可能會導致行程定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受限於 `viewer` 角色；`startStack`、`stopStack` 與 `resumeInstalledStack` 需要 `operator`；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）則需要 `admin`。目標狀態變更（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 權限；這些操作僅持久化目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式屬於審核摘要、節點計畫與已簽署叢集許可（signed cluster permit）的一部分；切換該模式會使審核失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面重新整理與後端重新載入之間保留所選模式。保留模式會維持發行版本選擇，但會如同完整停止一般停用應用程式自動啟動。它不會新增僅限管理員的執行路徑，也不會賦予檢視者變更狀態的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰的 CRUD 操作。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵名（隱藏值） |

一律受限於 `admin` 角色。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式（daemon）狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 提取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制端在工作者上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作者證據。兩種演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；需具備管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據與酬載繫結的資料庫證明（payload-bound database proofs）結算保留的證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可以確認已提取的批次或結算歷史證據。管理員透過控制端上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄；預設為檢查模式，傳入 `restore: true` 則進行修復。控制端會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點（master）的已驗證網狀網路連線，從各從屬節點（slave）提取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先行擷取並寫入批次；在獲得確認前，待處理項目仍可重試。遭拒的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確予以確認。

診斷複寫問題時，請檢查待處理項目、最後一次確認記錄、節點可達性與網狀網路日誌。無法讀取數據代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主機 CPU、記憶體、掛載點、外部網路介面、容器以及執行中的常駐程式。當快取的快照過期時，即時讀取會等待單一共用的收集作業完成。 |

Web 應用程式使用此方法顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` 會將中繼統計資訊回傳給主節點上獲得授權的讀取者與機器對等節點。工作者使用已驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫。控制端會確認已提交的資料。請參閱[複寫證據](./cluster.md)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制端、工作者與獨立常駐程式會回報其參與狀態。已納入註冊的控制端還會額外回報其 PostgreSQL 租約狀態。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限狀態、原因、持久紀元（durable epoch）、租約新鮮度（lease freshness）、觀察到的領導者（leader）與對等節點數量 |
| `stepDown()` | 在本機降級並釋放此控制端的紀元 |
| `isLeader()` | 此節點是否持有經確認的新鮮租約 |

所有讀取操作皆需要 viewer/operator/admin 角色或控制平面（control-plane）服務身分。降級操作需要管理員權限。先前的匿名投票與心跳偵測方法已被移除。租約觀察結果並非遠端影響的隔離防護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤（trace）擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一跨度（span） |
| `ingestBatch({spans})` | 批次推送多個跨度 |
| `getTrace({traceId})` | 取得單一追蹤記錄 |
| `queryTraces(filter)` | 依服務 / 持續時間 / 狀態 / 時間範圍篩選 |
| `getServiceMap()` | 衍生的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色 | 成員 | 典型權限範圍 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`, `operator`, `admin` | 唯讀檢查 |
| `operator` | `operator`, `admin` | 生命週期與擴縮操作 |
| `admin` | 僅限 `admin` | 任意執行、自動化、SSH、關機、密鑰、角色變更 |
| 匿名（anonymous） | 任何具備 socket 存取權限者 | `ping` 與公開的登入／工作階段端點 |

同一服務上的不同方法可能具有不同的角色要求：
- `OmnitronAuth.signIn` 允許匿名存取；`OmnitronAuth.getActiveSessions` 需要任何已驗證的呼叫端（`@Public({ auth: true })`），僅對呼叫端自身的身分進行操作——而非限制為管理員。
- `OmnitronProject.listProjects` 需要 viewer 權限；`OmnitronProject.startStack` 需要 operator 權限；`OmnitronProject.deleteStack` 則需要 admin 權限。

## 從程式碼查詢服務 {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

只要更換 URL（`tcp://server:9700`），同一份程式碼就能對遠端守護程序運作。

### 僅限請求的引導宣告 — `defineRequestOnly` {#define-request-only}

當封裝的引導產物必須在偏移後的連接埠接收請求，同時將具有副作用的背景任務延遲至明確驗證之後再執行時，請使用 `@omnitron-dev/omnitron` 提供的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）來匯出其定義。它會過濾掉沒有監聽連接埠或公開拓撲的純背景模組，套用 `spec.portOffset`，並封閉生命週期鉤子，使中繼資料讀取器與一般處理程序擁有者不會意外啟動已延遲的背景工作者。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫變更方法。** 維運人員層級的方法會改變應用程式狀態 — 請僅在適當的驗證機制後方公開。
- **透過 RPC 進行長時間執行的呼叫。** 某些方法（部署、備份還原）可能會執行數分鐘 — 相較於長時間維持連線的 RPC，應優先採用射後不理（fire-and-forget）模式（啟動執行後輪詢狀態）。
- **向守護程序傳送未經驗證的遙測資料。** 受管理的背景工作者會在發件匣中保留複寫項目。請透過已註冊的節點及其持久化回執來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是守護程序之間的內部管線，介面結構可能會在版本間未經通知即變更。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。維運人員可以在啟動建置前，使用 `previewTests` 檢視所請求專案修訂版本的測試選取範圍。建置執行與產物狀態會與部署歷史分開記錄。相關工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list`，兩者皆僅限管理員存取。在將空結果解讀為未曾發生任何操作之前，請先檢查可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易處理、稽核與撤銷作業，請參閱 [Console 存取控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩項服務皆註冊於主節點（master）上；它們並非應用程式的使用者管理 API。


## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員 + 即時人類工作階段 / 受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網格服務身分 |

`OmnitronFiles` 是僅限主節點使用的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類權限；變更操作與內容讀取皆須具備稽核意圖。

`OmnitronFileNode.invoke` 執行於每個節點上，僅接受來自已驗證控制平面服務對等節點的 v1 強型別檔案協定。它實作了作業系統存取、私有暫存與持久化寫入回執，並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受已驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表維運人員協調這些操作。節點會在套用效果前驗證擁有權與准入資格，且其持久化回執在傳輸中斷後仍可供控制器讀取。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經審查的增量式 PostgreSQL 遷移，將寫入端隔離（writer fencing）與持久化結果儲存委派給接收端獨立的本機 Unix socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 也公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），與 `OmnitronAlerts.markNotificationsRead` 共同透過 Netron（`daemon.inbox_changed`）同步私人收件匣已讀回執。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以防止過時的操作作用於已重新建立的容器。請參閱[經審查的增量式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [守護程序](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所處的位置
- [CLI](./cli.md) — 大多數指令皆直接對應此處的單一方法
- [Console](./console.md) — Web 應用程式使用相同的服務
