---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "守護程序所公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# 服務參考 {#services-reference}

請在下方的[索引原始碼](../reference/api-index.mdx)中查詢服務 ID 與公開方法數量。角色、傳輸限制與已啟用的模組決定用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審核流程傳輸。[守護程序驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出目錄：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

此檢查會讀取守護程序與匯入的 Titan 健康狀態服務中的每個服務類別及其自身的 `@Public` 方法，然後將它們與表格進行比較。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法 | 角色閘道（典型） |
| ---- | ---------------- | ---- | ---------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時真人工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自己的已讀回條）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個已驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史記錄）+ operator（部署／回復） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | viewer 讀取與 operator 清冊變更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員預覽圖形並提交房間提案。管理員管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員準備、邀請、撤銷、傳遞並檢查接收控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 已註冊服務身分與用於對等節點探測和回條的傳輸准許。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | viewer 清冊、operator 容器控制、受限的主機與閘道器動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資料為 viewer，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | viewer 清冊、operator 封裝包操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作都會檢查其已註冊身分、簽章或儀式專屬證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時真人工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | viewer 讀取與審核、operator 啟動／停止、管理員管理註冊、本機閘道器重新載入、經審核的增量式 PostgreSQL 遷移以及機器憑證接收端協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清冊、operator 測試預覽、日誌、建置與證明（attestation）、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix Socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 房間動作、輪次範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限的修復以及僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator/admin（寫入擷取） |

叢集參與功能會在控制器、背景工作節點與獨立守護程序上公開：

| 檔案 | 服務 ID (Netron) | 方法 | 角色閘道 |
| ---- | ---------------- | ---- | -------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已驗證的讀取與管理員降級 |

再加上核心監督程式：

| 檔案 | 服務 ID | 方法 | 角色閘道 |
| ---- | ------- | ---- | -------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 請參閱[守護程序](./daemon.md#rpc-surface--omnitrondaemon-service) |

守護程序會公開其受角色保護的指標外觀（facade），並匯入 Titan 健康狀態服務：

| 檔案 | 服務 ID | 方法 | 角色閘道 |
| ---- | ------- | ---- | -------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer／控制平面讀取（包含 `getStorageStatus`）；operator／控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，5 個詳細方法需要控制平面讀取存取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 檢查特定守護程序向未經驗證的連線公開了哪些診斷方法。它會將觀察到的公開面回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 都採用 `Omnitron<Subsystem>` 的 PascalCase 格式，且沒有版本後綴。`Health@1.0.0` 是個例外，且不會被重新命名：該 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此並非 Omnitron 可自行變更的項目。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，守護程序會記錄它確實擁有的 ID。該清單是本頁內容的**超集合**：受管理的應用程式會將它們自己的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與守護程序自身的服務註冊在一起。出現在該清單中的名稱並不代表它一定是守護程序服務，而未出現在本頁中也不代表有所遺漏。

透過 Netron 的標準介面機制來查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具型別的用戶端介面是從 `@omnitron-dev/omnitron/dto/services` 子路徑發佈的（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 個別服務摘要 {#per-service-summary}

每個子章節都列出了您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義的閾值（指標超過數值、應用程式崩潰 N 次等）提供警示規則與傳遞機制。

| 方法 | 效果 |
| ---- | ---- |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（選用的 `expectedRevision` 可防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含選用 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 可投影個別使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化儲存個別使用者的警示收件匣已讀回條（`viewer`+） |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 核發。

| 方法 | 效果 |
| ---- | ---- |
| `signIn(credentials)` | 開始工作階段；回傳 JWT + 工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 更新工作階段到期時間 |
| `signOut({sessionId})` | 結束並捨棄工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助式變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 為 `@Public({ auth: true })` — 任何已驗證的呼叫端皆可針對其自身身分操作（不受管理員權限閘道限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 效果 |
| ---- | ---- |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定貯體）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 包含非資料庫狀態的完整備份 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸預算、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 刪除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已審核的未知備份 |
| `getOperation({id})` | 讀取保留的操作回條，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消經審核的確切操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端所有權遺失後檢查保留的執行證據；絕不重播該效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員的決定，允許進行新的備份同時保留未知結果與還原限制；自 0.4.13 版起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限閘道限制；所有變更操作都需要 `admin`。

操作 ID 用於識別單次嘗試；重複使用它不會再次執行備份或還原。在取消或協調（reconciliation）之前請先讀取最新回條：已變更的修訂版本將被拒絕。在完成狀態尚未確認前，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會撤銷還原作業已套用的資料庫寫入。協調機制會觀察已記錄的執行資源；它無法從遺失的處理程序推斷成功，也無法重播未確認的操作。管理員審核會記錄已驗證的執行者與確切的修訂版本；它不會對封存檔進行認證，也不會停止執行器。有關線上／離線准許及相容執行時期的需求，請參閱[未知備份審核](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

對舊版個別應用程式操作記錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前拒絕執行；請透過堆疊工作流程選擇先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤並非成品（artifact）證據 |
| `listDeployableApps()` | 空清單：未安裝個別應用程式成品執行器 |

歷史策略標籤僅作為已記錄的請求保留，並非已實作推展（rollout）的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

探索跨 Docker 與 SSH 的 Omnitron 受管目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 對指定主機進行 SSH 掃描 |
| `scanAll()` | 合併掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基於 Netron 的跨處理序事件匯流排。Web 應用程式會訂閱此處以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；傳回 `subscriberId` |
| `unsubscribe()` | 移除呼叫端連線所持有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）呼叫。發佈僅限於背景服務（daemon）內部進行。

具型別的頻道常數與事件酬載由 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` —— 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` —— `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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
| `removeNode({nodeId})` | 移除 |
| `setRole({nodeId, role})` | 提升／降級節點 |
| `drainNode({nodeId})` | 將工作負載從節點排空 |

讀取操作（`listNodes`、`getNode`、`getSummary`）以 `viewer` 權限把關；變更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）則須具備 `operator` 權限。排程器會依據自身的註冊記錄本機存活狀態（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動式健康檢查探測 —— 依需求執行 HTTP／TCP／資料庫檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機擁有的 ingress。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整的基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管容器 |
| `getConnectionInfo({service})` | 特定邏輯服務已解析的主機／連接埠／憑證 |
| `getContainerLogs({container, tail?})` | 追蹤單一容器的尾部日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢視現有的堆疊基礎設施以進行保留，但不執行協調（reconcile） |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，驗證並選取保留閘道器上經過審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定 ingress 擁有權或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視提議的變更並驗證發佈輸入 |
| `applyHostIngress` / `removeHostIngress` | 透過世代（generation）檢查發佈或移除擁有者的 ingress |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代復原擁有者或還原接管（takeover） |
| `recoverHostIngress` | 復原中斷的 ingress 發佈 |

檢視者（viewer）可讀取清冊與日誌。啟動、停止與移除容器需要操作員（operator）或管理員權限。連線詳細資訊、佈建、主機檢視與閘道器選取允許操作員、管理員與已驗證的機器呼叫。Ingress 設定、接管回復與復原則需要 `admin` 或 `service_role` 權限。服務憑證僅授予其所允許的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤尾部日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮規模 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。每個方法皆須具備 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 個別應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 已擷取／已捨棄總計與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，由舊到新排列（預設 100 筆） |
| `readLocalLaunchLogs({app, ...})` | 讀取本機 stdout／stderr 啟動檔案（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意全文篩選參數為 `search`，而非 `grep`；且 `streamLogs` 屬於輪詢（poll）方式 —— 它會傳回截至目前時間的一頁資料，而不會持續開啟訂閱。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 檢查已註冊的機器、檢視其健康歷史記錄或管理其軟體。有關操作順序，請參閱[Linux 交付與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端背景服務 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合（bundle）操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動暫存區（stage）復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統交付與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推展 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 應用程式用來繪製綠／黃／紅可用性長條圖的運作時間長條機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 shell 自動化。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及穩定的呼叫端產生執行 ID 共用同一套持久執行契約。所有方法皆須具備 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前記錄稽核意圖（audit intent）。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線（pipeline） |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地取代經過審查的定義，並保留其 ID 與執行歷史記錄 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 傳回選定工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行則使用核准（admission）時記錄的目標。 |
| `deletePipeline({id})` | 刪除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不立即執行 |
| `startRun({runId, expectedDigest, params?})` | 單次領取經過審查的請求，或復原其既有的回執（receipt） |
| `resumeRun({runId, expectedDigest, params?})` | 從經過審查的檢查點繼續執行，保留已完成的工作並阻擋不確定的效果 |
| `reconcileRun({runId})` | 在不進行派送（dispatch）的情況下檢視遠端啟動回執，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 契約準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所擁有的執行完成 |
| `getRunStatus({runId})` | 取得單次執行狀態，包含受限的各步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 受限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本審查、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者成品識別與相對於套件的已編譯進入點。經過驗證的常駐擁有者會提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定發行版本步驟](./automation.md#execute-a-pinned-release)。子處理序並非針對不受信任代理程式（agent）程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員使用：它會在受限的子處理程序中擷取啟動宣告，並將最後一次成功的快照持久化保存。它會回傳 `refreshed` 以及每個應用程式的 `failures`，並在失敗時保留先前的詮釋資料。檢視者操作 `getTopology` 與 `getTopologyWorkspace` 會在不匯入啟動程式碼的情況下，回報宣告來源、擷取時間與涵蓋範圍警告。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與發佈目錄比對，回報已修改的已安裝進入點與框架建置詮釋資料，且絕不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清查鍵，並允許人類讀取者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限，且不會出現在狀態輪詢中。請參閱[發佈證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 為檢視者操作。它會回傳帶有時間戳記的先決條件檢查、規劃的變更，以及明確未驗證的涵蓋範圍，且不會佈建資源或匯入應用程式啟動程式。匯入的組態名稱會解析為與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查。請參閱[啟動前就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔公開了發佈檢查、帳戶操作、基礎設施擁有權與每節點生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清查 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳戶 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發佈準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員使用。未傳入 `review` 時，它會針對已掛載的簽出目錄與保留的容器，預覽兩個不同 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道重新載入（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）會預覽冷啟動簽出閘道，且不啟動應用程式（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要會套用該確切的轉換，並稽核 `project.infrastructure.reload-gateway`（包含存在時的 `retainedStop`），且不記錄本機路徑、檔案內容或背景工作節點觀察資訊。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員使用）會在直接閘道上傳遭到拒絕後協調經審查的復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選擇器、服務中的世代與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單次僅限靜態內容的重試，而不重新安裝應用程式、變更選擇器或重新載入閘道。

`updateProject({ name, path })` 會變更已登錄的位置，同時保留專案名稱、登錄歷程、已啟用的堆疊設定與工作區命名空間。目錄基本名稱並非重新命名請求。在將專案移至另一個發佈目錄之前，請先停止正在執行或正在啟動的堆疊。組態會在下次啟動時從新路徑重新載入。被拒絕的路徑會使登錄保持不變。請使用不可變的發佈目錄進行更新；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝的套件身分不一致。

角色：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受限於 `viewer`；`startStack`、`stopStack` 與 `resumeInstalledStack` 受限於 `operator`；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受限於 `admin`。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin`。它們會持久化目標意圖，而非可執行的部署組態。請參閱[工作區契約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或傳入 `false` 會在應用程式停止後移除堆疊的容器；`true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是審查摘要、節點計畫與已簽署叢集許可的一部分；切換它會使審查失效。確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入之間保留所選模式。如同完整停止，保留模式會保留發佈版本選擇，但會停用自動應用程式啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者進行變更的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密機密資料 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一機密資料 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵名（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機機密資料，且不回傳其明文 |
| `copy({from, to})` | 在保存庫鍵之間複製機密資料，且不暴露其明文 |

一律受限於 `admin` 角色。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守護程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 在背景工作節點上為已驗證的控制端排入標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的背景工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已耐久接收的項目 |
| `getSyncStatus()` | 目前同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 針對繫結承載資料的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已排空的批次或結算歷史證據。管理員透過控制端上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設為檢查。若要進行修復，請傳入 `restore: true`。控制端會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點已驗證的網格連線，從每個從屬節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 之前擷取批次；待處理項目在獲得確認前仍可重試。被拒絕的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫時，請檢查待處理項目、最後一次確認、節點可達性與網格日誌。無法取得的讀數代表未知狀態，而非空白的待辦清單。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清查。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的守護程式。當快取的快照過期時，全新讀取會等待單一共用的收集作業。 |

Web 應用程式使用此方法來顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 取得主節點上供授權讀取者與機器對等節點使用的中繼統計資料 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證已綁定的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

工作節點使用經過驗證的 `OmnitronSync` 協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設操作需要已啟用稽核儲存空間的 PostgreSQL 控制器（工作節點／從屬節點及僅使用 SQLite 的常駐程式會拒絕這些操作）。每次審查都會綁定呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫開始執行前即被消耗。

共用的 DTO 與執行時期型別守衛皆從 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史紀錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作節點與獨立常駐程式都會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 權限狀態、原因、持久時期（durable epoch）、租約新鮮度、觀察到的領導者與對等節點數量 |
| `stepDown()` | 於本機降級並釋放此控制器的時期（epoch） |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取操作皆需要 viewer／operator／admin 角色或控制平面服務身分。降級操作則需要管理員權限。先前的匿名投票與心跳檢測方法已被移除。租約觀察並不能作為遠端副作用的隔離柵欄（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色摘要 {#auth-role-recap}

| 角色        | 成員                               | 典型權限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 唯讀檢視 |
| `operator`  | `operator`、`admin`                | 生命週期與擴展操作 |
| `admin`     | 僅 `admin`                         | 任意執行、自動化、SSH、關機、機密資料、角色變更 |
| 匿名        | 任何具有 socket 存取權的使用者     | `ping` 與公開的登入／工作階段端點 |

同一服務上的不同方法可能需要不同角色：
- `OmnitronAuth.signIn` 為匿名；`OmnitronAuth.getActiveSessions` 則需要任何已驗證的呼叫端（`@Public({ auth: true })`），且僅針對呼叫端自身的身分進行操作——不受限於管理員權限。
- `OmnitronProject.listProjects` 為 viewer；`OmnitronProject.startStack` 為 operator；`OmnitronProject.deleteStack` 為 admin。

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

只要更換 URL（`tcp://server:9700`），相同的程式碼即可用於連線遠端常駐程式。`@omnitron-dev/omnitron/dto/services` 亦匯出共用的控制平面輔助函式與常數，包括 `isLostRpcAcknowledgement`（用於區分不明確的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝的啟動產物必須在偏移後的連接埠接收請求，同時將具有副作用的背景工作延後至明確驗證之後才執行時，請使用 `@omnitron-dev/omnitron` 中的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）來匯出其定義。它會過濾掉沒有監聽連接埠或未公開拓撲的純背景模組、套用 `spec.portOffset`，並封裝生命週期勾點，使中繼資料讀取者與一般行程擁有者不會意外啟動已延後的工作程序。

## 反模式 {#anti-patterns}

- **未具備 RBAC 即透過公開 TCP 平面呼叫變更狀態的方法。** Operator 層級的方法會變更應用程式狀態——請務必在適當的驗證機制保護下公開。
- **在 RPC 上執行長時間運行的呼叫。** 部分方法（部署、備份還原）可能需要數分鐘才能完成——請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至常駐程式。** 受管工作節點會將複寫項目保留在其寄件匣（outbox）中。請透過已註冊的節點及其持久化收據來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它屬於常駐程式之間的內部通訊管道，其結構可能會在版本更新之間變更而不另行通知。

## 釋出與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作人員可在開始建置前，使用 `previewTests` 檢視所請求專案修訂版本的測試選取範圍。建置執行與產物狀態皆與部署歷史紀錄分開管理。詳細工作流程請參閱[釋出與驗證](./releases.md)。

`OmnitronAudit` 公開了 `available` 與 `list`，兩者皆僅限管理員存取。在將空結果解讀為未曾發生任何操作的證明之前，請先檢查可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## 主控台管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷機制，請參閱[主控台存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱[SSH 工作區](./terminal.md)。這兩項服務皆註冊於主節點上；它們並非應用程式使用者管理 API。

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

| 檔案 | 服務 ID | 方法數 | 角色權限門檻 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員＋即時真人工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網狀服務身分 |

`OmnitronFiles` 為僅限主節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類操作者權限；變更操作與內容讀取皆需要稽核意圖。

`OmnitronFileNode.invoke` 執行於各個節點上，且僅針對已驗證的控制平面服務對等節點接受 v1 型別化檔案協定。它負責實作作業系統存取、私有暫存區（staging）與持久化寫入收據。它並非瀏覽器或應用程式 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受經過驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作人員協調這些操作。節點在套用變更效果前會先驗證擁有權與准入資格。在傳輸中斷後，控制器仍可取得其持久化收據。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經過審查的附加式 PostgreSQL 移轉，並將寫入端隔離（writer fencing）與持久化結果儲存委派給接收端獨立的本機 Unix socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 另外公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），並搭配 `OmnitronAlerts.markNotificationsRead` 透過 Netron（`daemon.inbox_changed`）同步私有收件匣的已讀收據。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作無法作用於已重建的容器上。請參閱[經過審查的附加式 PostgreSQL 移轉](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務的所在位置
- [CLI](./cli.md) — 大多數指令皆直接對應此處的單一方法
- [主控台](./console.md) — Web 應用程式使用相同的服務
