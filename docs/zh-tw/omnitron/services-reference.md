---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "守護程式公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# 服務參考 {#services-reference}

在下方查詢[索引原始碼](../reference/api-index.mdx)的服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組，共同決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審查流程傳輸。[守護程式驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

這項檢查會從守護程式以及匯入的 Titan 健康狀態服務中讀取每個服務類別及其自身的 `@Public` 方法，然後將它們與表格進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數量 | 角色閘道（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人員工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自身已讀回條）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須經驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷程記錄）+ operator（部署／回滾） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer 讀取與 operator 清單變更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員（operator）可預覽圖表並提交聊天室提案。管理員（admin）負責管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等節點探測與回條的已註冊服務身分與傳輸準入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer 清單檢視、operator 容器控制，以及受限制的主機與閘道動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資料需為 viewer，`readLocalLaunchLogs` 需為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer 清單檢視、operator 套件組合操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作都會檢查其已註冊身分、簽章或特定儀式證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人員工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer 讀取與審查、operator 啟動／停止，管理員負責管理註冊、本機閘道重新載入、經審查的附加式 PostgreSQL 遷移以及機器憑證接收端協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清單檢視、operator 測試預覽、日誌、建置與證明，admin 清除與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私人本機 Unix Socket 存取的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 聊天室動作、回合範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限制的修復與僅限機器執行的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator／admin（擷取寫入） |

控制器、工作節點與獨立守護程式都會公開叢集參與功能：

| 檔案 | 服務 ID（Netron） | 方法數量 | 角色閘道 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員讓位 |

以及核心監督程式：

| 檔案 | 服務 ID | 方法數量 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[守護程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

守護程式會公開受角色保護的指標外觀（facade），並匯入 Titan 健康狀態服務：

| 檔案 | 服務 ID | 方法數量 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer／控制平面讀取（包含 `getStorageStatus`）；operator／控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，其餘 5 個詳細方法需要控制平面讀取存取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 來檢查特定守護程式向未經驗證的連線公開了哪些診斷方法。它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 都採用 `Omnitron<Subsystem>` 的大駝峰（PascalCase）格式，且不含版本後綴。`Health@1.0.0` 是個例外，且不會被重新命名：該 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式所宣告，因此不屬於 omnitron 可更改的範圍。查詢時請包含該後綴。

## `availableServices` 會列出哪些項目 {#what-availableservices-lists}

當 `query_interface` 失敗時，守護程式會記錄它目前擁有的服務 ID。該清單是本頁面所列服務的**超集合（superset）**：受管理的應用程式會將它們自己的服務註冊到同一個 Netron 登錄檔中。應用程式可以在守護程式本身的服務之外，另外註冊 `TransformWorker`。清單中出現某個名稱並不代表它是守護程式服務，而本頁面中未列出某個名稱也不代表存在遺漏。

請透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具型別的用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services` 子路徑（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 各服務摘要 {#per-service-summary}

以下各小節列出您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

警示規則與針對操作員定義閾值（指標超過數值、應用程式當機 N 次等）的通知發送。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（可選的 `expectedRevision` 可防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（`AlertRuleTarget`，可選附帶 `expectedRevision`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 可投影每位使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化每位使用者的警示收件匣已讀回條（`viewer`+） |
| `getSummary()` | 彙總計數（開啟／已確認／已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 核發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 延長工作階段效期 |
| `signOut({sessionId})` | 終止工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })`——任何經驗證的呼叫端皆可針對自身身分執行操作（不需具備 admin 權限）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 效果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 針對單一資料庫執行一次性備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（須明確指定儲存桶）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份，包含非資料庫狀態 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份排程 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 列出所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸預算、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回條，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在失去後端擁有權後檢查保留的執行證據；絕不會重播該操作的效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員的決定，允許在保留未知結果與還原限制的情況下執行新的備份；自 0.4.13 版起提供 |

由 `omnitron backup` 指令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限控管；每項變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的操作 ID 不會再次執行備份或還原。在取消或協調（reconciliation）之前，請先讀取最新的回條：若修訂版本已變更，請求將會遭到拒絕。在尚未確認完成狀態時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已經寫入資料庫的資料。協調作業會觀察已記錄的執行資源；它無法從遺失的程序推斷操作成功，也無法重播未經確認的操作。管理員審查會記錄經過驗證的操作者與精確的修訂版本；它不會對封存檔進行認證，也不會停止執行器。有關線上／離線準入與相容執行時期的要求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式操作記錄的相容性存取。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕：請透過堆疊工作流程選取先前發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤不代表成品證據 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式成品執行器 |

歷史策略標籤僅作為已記錄的請求保留，並不構成實際上線部署的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

探索跨 Docker 與 SSH 的 Omnitron 受管目標。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 綜合掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基於 Netron 的跨行程事件匯流排。Web 應用程式會在此訂閱以取得即時 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 取消呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者呼叫。事件發佈則由常駐程式內部執行。

具型別的通道常數與事件酬載會從 `@omnitron-dev/omnitron/dto/events` 匯出（包含 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點機群操作：註冊節點、排空工作負載、設定角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點 |
| `drainNode({nodeId})` | 排空節點上的工作負載 |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；變更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）需要 `operator` 權限。排程器會依據自身註冊記錄回報本機存活狀態。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測——依需求執行 HTTP／TCP／DB 檢查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機端所屬 Ingress。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管容器 |
| `getConnectionInfo({service})` | 邏輯服務解析後的主機／連接埠／憑證資訊 |
| `getContainerLogs({container, tail?})` | 即時追蹤單一容器的日誌末尾 |
| `startContainer({container, expectedContainerId?})` | 啟動受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢視現有堆疊基礎設施以進行保留評估，但不執行調和 |
| `provisionStack` / `inspectHostServices` | 在執行主機上調和或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，於保留的閘道上驗證並選取已審核的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定 Ingress 擁有權，或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議變更並驗證發佈輸入 |
| `applyHostIngress` / `removeHostIngress` | 搭配世代檢查發佈或移除擁有者的 Ingress |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期世代還原擁有者或回復接管 |
| `recoverHostIngress` | 復原中斷的 Ingress 發佈 |

檢視者可讀取清冊與日誌。啟動、停止與移除容器需要操作員或管理員權限。連線詳細資訊、佈建、主機檢視與閘道選取允許操作員、管理員與已驗證的機器存取。Ingress 設定、接管回復與復原則需要 `admin` 或 `service_role` 權限。服務憑證僅授予其獲准存取的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤日誌末尾 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 調整副本數 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 內執行命令 |

由 `omnitron k8s ...` 驅動。所有方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 擷取／捨棄總數與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，依最舊優先排序（預設 100 筆） |
| `readLocalLaunchLogs({app, ...})` | 讀取本機 stdout／stderr 啟動檔案（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢機制——它會回傳截至目前的單頁結果，而不會維持開啟的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康歷史記錄或管理其軟體。操作順序請參閱 [Linux 交付與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端常駐程式 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網格與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統交付與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端上線 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 應用程式用來繪製綠／黃／紅可用性長條圖的運作時間長條圖（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

供 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 與穩定的呼叫端產生執行 ID 共用同一個持久化執行合約。所有方法皆需要 `admin` 權限；人類操作工作階段會在服務邊界重新驗證。變更操作在生效前必須先記錄稽核意圖。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 條件式取代已審核的定義，並保留其 ID 與執行歷史記錄 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 回傳選定工作區的定義與歷史執行摘要。定義使用其目前目標，而執行記錄則使用准入時所記錄的目標。 |
| `deletePipeline({id})` | 刪除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化儲存穩定的請求，但不予執行 |
| `startRun({runId, expectedDigest, params?})` | 單次認領已審核的請求，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從已審核的檢查點繼續執行，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 檢視遠端啟動收據而不進行派送，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備與啟動 |
| `cancelRun({runId})` | 請求取消並等待所擁有的執行完成 |
| `getRunStatus({runId})` | 取得單一執行及其受限的每步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 受限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

執行限制、修訂版本審核、取消與失敗復原請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者成品識別與相對於套件的編譯進入點。執行檔由經驗證的常駐擁有者提供。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定發行步驟](./automation.md#execute-a-pinned-release)。子行程並非不受信任代理程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 為僅限管理員（admin-only）的操作：它會在受限的子處理程序中擷取啟動宣告，並將最後一次成功的快照持久化。它會回傳 `refreshed` 與各應用程式的 `failures`，並在失敗時保留先前的詮釋資料。檢視者（viewer）操作 `getTopology` 與 `getTopologyWorkspace` 會在不匯入啟動程式碼的情況下回報宣告來源、擷取時間與涵蓋範圍警告。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一個明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與版本目錄進行比對，回報已修改的已安裝進入點與框架建置詮釋資料，且絕不會建立啟動收據。其節點對應項目 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清冊鍵值，並允許人類讀取者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限且不會出現在狀態輪詢中。請參閱[版本證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一個檢視者操作。它會回傳帶有時間戳記的先決條件檢查、計畫變更與明確的未驗證涵蓋範圍，且不會佈建資源或匯入應用程式啟動程式。匯入的組態名稱會解析為與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查。請參閱[啟動前就緒檢查](./console.md#stacks)。

專案與堆疊登錄檔會公開版本檢查、帳號操作、基礎設施擁有權以及每節點生命週期收據。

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
| 放置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 版本準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 為僅限管理員的操作。若未傳入 `review`，它會針對已掛載的簽出（checkout）與保留的容器，預覽兩個相異的 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道重新載入（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成 `--keep-infrastructure` 停止作業的小寫 v4 UUID）會在不啟動應用程式的情況下檢閱冷簽出閘道（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要會套用該精確轉換，並稽核 `project.infrastructure.reload-gateway`（若有 `retainedStop` 則一併包含），且不會記錄本機路徑、檔案內容或工作節點觀察結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）會在直接閘道上傳遭到拒絕後協調經過檢閱的復原作業。`reviewGatewayPreparation` 會在主機租約（host lease）下驗證兩個已安裝的應用程式樹、直接選取器、提供服務的世代以及拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳遞給 `retryPublishedApplications` 會執行單一次僅限靜態內容的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道。

`updateProject({ name, path })` 會變更已註冊的位置，同時保留專案名稱、註冊歷史記錄、已啟用堆疊設定與工作區命名空間。目錄基底名稱並非重新命名請求。將專案移至另一個版本目錄之前，請先停止正在執行或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。被拒絕的路徑會使註冊保持不變。更新時請使用不可變的版本目錄；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受限於 `viewer`；`startStack`、`stopStack` 與 `resumeInstalledStack` 受限於 `operator`；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受限於 `admin`。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin`。它們會持久化目標意圖，而非可執行的部署組態。請參閱[工作區契約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留這些容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢閱摘要、節點計畫與已簽署叢集許可的一部分；切換該模式會使檢閱無效。經確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入期間保留所選模式。保留操作會保留版本選擇，但如同完整停止一樣會停用自動應用程式啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密機密 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一機密 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出金鑰（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機機密而不回傳其明文 |
| `copy({from, to})` | 在保存庫金鑰之間複製機密而不暴露其明文 |

一律受 `admin` 角色管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制端在工作節點上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取保留歷史指標的受限分頁；管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 針對繫結承載資料的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器。只有 `service_role` 可以確認已排空的批次或結算歷史證據。管理員可透過控制端上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設為檢查模式。傳入 `restore: true` 可進行修復。控制端會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點（master）已驗證的網狀連線（mesh connection）從每個從屬節點（slave）拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 之前擷取批次；待處理項目在確認前仍可供重試。被拒絕的項目會維持待處理狀態。永久捨棄的項目會以錯誤層級記錄並明確確認。

診斷複寫問題時，請檢查待處理項目、上次確認狀態、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照過期時，全新讀取（fresh read）會等待單一次共用的收集作業完成。 |

Web 應用程式會使用此方法顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 供主控節點上的授權讀取者與機器對等節點查詢的中繼統計資料 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期限為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證繫結的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核回執（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

工作節點使用經過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫憑證](./cluster.md)）。

重設操作需要已啟用稽核儲存空間的 PostgreSQL 控制器（工作節點／從屬節點及僅使用 SQLite 的常駐程式會拒絕此操作）。每次審查皆會繫結至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫開始執行前消耗完畢。

共用 DTO 與執行時期型別防衛函式從 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作節點與獨立常駐程式皆會回報其參與狀態。已納入叢集的控制器則會額外回報其 PostgreSQL 租約。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 權威狀態、原因、永續世代、租約新鮮度、觀察到的領導者及對等節點數量 |
| `stepDown()` | 在本機降級並釋放此控制器的世代 |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取操作皆需要 viewer／operator／admin 角色或控制平面服務身分。降級操作則需要系統管理員權限。先前的匿名投票與心跳偵測方法已被移除。租約觀察並不能作為遠端副作用的隔離防護；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤記錄 |
| `queryTraces(filter)` | 依服務／持續時間／狀態／時間範圍篩選 |
| `getServiceMap()` | 衍生的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色 | 成員 | 典型權限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 唯讀檢視 |
| `operator` | `operator`、`admin` | 生命週期與擴展管理 |
| `admin` | 僅限 `admin` | 任意執行、自動化、SSH、關機、機密資料、角色變更 |
| 匿名 | 任何具有 socket 存取權的使用者 | `ping` 及公開的登入／工作階段端點 |

同一服務中的不同方法可能對應不同的角色權限：
- `OmnitronAuth.signIn` 允許匿名存取；`OmnitronAuth.getActiveSessions` 需要任何已驗證身分的呼叫端（`@Public({ auth: true })`），且僅針對呼叫端自身的身分進行操作 — 不受管理員權限限制。
- `OmnitronProject.listProjects` 需要 viewer 角色；`OmnitronProject.startStack` 需要 operator 角色；`OmnitronProject.deleteStack` 則需要 admin 角色。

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

只要替換 URL（`tcp://server:9700`），相同的程式碼即可用於遠端常駐程式。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封存的啟動產物必須在偏移後的連接埠上接收請求，同時將具有副作用的背景任務延遲至明確驗證完成後再執行時，請使用 `@omnitron-dev/omnitron` 匯出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）來匯出其定義。它會篩除沒有接聽連接埠或未公開拓撲的純背景模組，套用 `spec.portOffset`，並封存生命週期勾點，使中繼資料讀取器與一般處理程序擁有者無法意外啟動已延遲的背景工作程序。

## 反模式 {#anti-patterns}

- **在未經 RBAC 控制的情況下透過公開 TCP 平面呼叫變更狀態的方法。** 操作員層級的方法會改變應用程式狀態 — 請僅在適當的驗證保護後公開這些方法。
- **在 RPC 上進行長時間執行的呼叫。** 部分方法（例如部署、備份還原）可能會執行數分鐘 — 建議採用射後不理（fire-and-forget）模式（啟動執行並輪詢狀態），而非長時間佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至常駐程式。** 受管理的背景工作節點會將複寫項目保留在其寄件匣中。請透過已註冊的節點及其持久化回執來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式之間的內部傳輸管道，其介面結構可能會在不同版本之間變更而不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作員可在啟動建置前使用 `previewTests` 檢視指定專案修訂版本的測試選取項目。建置執行與產物狀態會與部署歷史記錄分開維護。工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開了 `available` 與 `list`，兩者皆僅限系統管理員使用。在將空結果解讀為「未曾發生任何操作」之前，請先檢查稽核功能是否可用。稽核軌跡會記錄誰請求了控制平面變更以及其執行結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易處理、稽核與權限撤銷，請參閱[Console 存取控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有限二進位 I/O，請參閱[SSH 工作區](./terminal.md)。這兩項服務皆註冊於主控節點上；它們並非應用程式的使用者管理 API。

## 其他常駐程式服務方法 {#additional-daemon-service-methods}

| 服務 | 公開方法 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |

## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 即時人員工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網狀服務身分 |

`OmnitronFiles` 是僅限主控節點使用的系統管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫皆會重新驗證人員授權；變更操作與內容讀取皆須具備稽核意圖。

`OmnitronFileNode.invoke` 執行於各個節點上，且僅針對已驗證身分的控制平面服務對等節點接收 v1 型別化檔案通訊協定。它實作了作業系統層級存取、私有暫存與永續寫入回執，並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。

`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受已驗證身分的機器認證。`stopStack` 與 `resumeInstalledStack` 會代表操作員協調這些操作。節點在套用變更前會驗證擁有權與准入資格；在傳輸中斷後，控制器仍可取得其永續回執。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經審查的增量式 PostgreSQL 遷移，並將寫入端隔離防護與永續結果持久化委派給接收端獨立的本機 Unix-socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 亦公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），並與 `OmnitronAlerts.markNotificationsRead` 一同透過 Netron（`daemon.inbox_changed`）同步私有收件匣的已讀回執。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作無法作用於已重建的容器上。請參閱[經審查的增量式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務的所在位置
- [CLI](./cli.md) — 大多數指令皆直接對應至此處的某個方法
- [Console](./console.md) — Web 應用程式使用相同的服務
