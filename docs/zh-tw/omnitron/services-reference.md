---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "由 daemon 公開的所有 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# 服務參考 {#services-reference}

請在下方的[已編索引的原始碼](../reference/api-index.mdx)中查詢服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點（peer）會使用不同的服務來檢視流程傳輸。[Daemon 驗證](./daemon.md#auth-flow)

請從網站存放庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出目錄：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

此檢查會從 daemon 與匯入的 Titan 健康檢查服務中讀取每個服務類別及其自有的 `@Public` 方法，然後與表格進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數 | 角色閘道（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人工工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 自身已讀回條）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署/回滾） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer 讀取、operator 清單與放置保留（`drainNode`/`resumeNode`）、admin 離線釋出 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator 可預覽圖形並提交房間提案；管理員負責管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等探測與回條的已註冊服務身分與傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer 清單與儲存空間觀察、operator 容器控制、控制平面儲存空間准入、受限主機與閘道器操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資料為 viewer，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Viewer 清單、operator 套件組合（bundle）操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作皆會檢查其已註冊身分、簽章或儀式專用證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人工工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer 讀取與檢視、operator 啟動/停止、管理員管理註冊、本機閘道器重新載入、預備版本遷移、經審查的累加式 PostgreSQL 遷移以及機器憑證接收方協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 清單、operator 測試預覽、日誌、建置與證明（attestation）、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 房間操作、回合範圍工具以及本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復以及僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator/admin（擷取寫入） |

叢集參與介面會公開於控制器、worker 與獨立運行的 daemon 上：

| 檔案 | 服務 ID（Netron） | 方法數 | 角色閘道 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員降級（step-down） |

外加核心監控程式（supervisor）：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱 [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

daemon 會公開受角色保護的指標外觀（metrics facade），並匯入 Titan 健康檢查服務：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/控制平面讀取（包含 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，其餘 5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法皆需要授權。請使用 `omnitron doctor` 來檢查特定 daemon 向未驗證連線公開了哪些診斷方法。它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

多數服務 ID 採用 `Omnitron<Subsystem>` 的 PascalCase 形式且不帶版本後綴。`Health@1.0.0` 是唯一的例外，且不會重新命名：該 ID 是 Netron 自身帶有版本的形式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此不屬於 omnitron 可更改的範圍。查詢時請包含該後綴。

## `availableServices` 列出的項目 {#what-availableservices-lists}

當 `query_interface` 失敗時，daemon 會記錄它實際擁有的 ID。該清單是本頁內容的**超集合**：受管理的應用程式會將自身的服務註冊到同一個 Netron 登錄檔中。應用程式可以在 daemon 自身的服務之外，另外註冊 `TransformWorker`。出現在該清單中的名稱並不代表它一定是 daemon 服務，而未列於本頁也不代表存在缺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具型別的用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services` 子路徑（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 各服務摘要 {#per-service-summary}

每個子章節列出您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對 operator 所定義閾值（指標超過特定值、應用程式崩潰 N 次等）的警示規則與傳遞機制。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 取得所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（選填的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（帶選填 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 以投影每位使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化每位使用者的警示收件匣已讀回條（`viewer`+） |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 簽發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳聲明（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 延長工作階段到期時間 |
| `signOut({sessionId})` | 結束工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID / 權杖即為憑證）。`getActiveSessions` 與 `changePassword` 為 `@Public({ auth: true })`——任何通過驗證的呼叫端皆可針對自身身分操作（不受 admin 閘道限制）。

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
| `setSchedule({database, cron})` | 設定定期備份排程 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 列出所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程執行結果、下次執行時間以及堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原收據，包含已檢視的未知備份 |
| `getOperation({id})` | 讀取保留的操作收據，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消經檢視的確切操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端擁有權遺失後檢查保留的執行證據；絕不重播其效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許新備份的決定，同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限閘道控管；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的 ID 不會再次執行備份或還原。在取消或協調（reconciliation）之前，請先讀取最新的收據：若修訂版本已變更，請求將會被拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會撤銷還原程序已經套用的資料庫寫入。協調會觀察已記錄的執行資源；它無法從消失的行程推斷成功與否，也無法重播未確認的操作。管理審查會記錄已驗證的執行者與確切的修訂版本；它並不會認證封存檔或停止執行器。有關線上/離線准入以及相容執行時期的需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

對舊版個別應用程式操作記錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕執行；請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤不代表產物證據 |
| `listDeployableApps()` | 空白清單：未安裝個別應用程式的產物執行器 |

歷史策略標籤僅作為已記錄的請求保留，並不代表已實作發布（rollout）的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索由 Omnitron 管理的目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 綜合掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Web 應用程式會訂閱此服務以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；傳回 `subscriberId` |
| `unsubscribe()` | 移除由呼叫端連線持有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）存取。發布動作僅限於守護行程內部。

具型別的頻道常數與事件酬載（payload）匯出自 `@omnitron-dev/omnitron/dto/events`（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 型別）：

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
| `listNodes()` | 列出所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 設定端點配置暫停（`{ success, drainRevision }`）；執行中的程序仍維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具有最新心跳（`<= 30s`）且 `drainRevision` 相符時，清除配置暫停（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的配置暫停並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；清冊更新與配置暫停操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需要 `operator` 權限；`releaseOfflineNode` 需要 `admin` 權限。排程器會針對其自身的註冊項目記錄本機存活狀態。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測 — 依需求執行 HTTP／TCP／DB 檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機持有的入口（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管容器 |
| `getConnectionInfo({service})` | 邏輯服務解析後的主機／連接埠／憑證資訊 |
| `getContainerLogs({container, tail?})` | 追蹤讀取單一容器的日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢視現有堆疊基礎設施以進行保留，而不進行協調（reconcile） |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，而不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，於保留的閘道器上驗證並選取已審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口所有權，或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 透過世代檢查發布或移除擁有者的入口 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期世代還原擁有者或復原接管作業 |
| `recoverHostIngress` | 復原中斷的入口發布 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘量、掛載限制以及作用中／已暫停的儲存批次保留項目（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢視、保留、提交與結算受限的控制器儲存批次票證（`CONTROL_PLANE_ROLES`） |

檢視者（viewer）可讀取清冊與日誌。啟動、停止及移除容器需要操作員（operator）或管理員（administrator）權限。連線詳細資訊、佈建、主機檢視與閘道器選取允許操作員、管理員與已驗證的機器存取。入口設定、接管復原與災難復原需要 `admin` 或 `service_role` 權限。服務憑證僅會授予允許該憑證的方法存取權。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤讀取日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 調整副本規模 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。每個方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計資料 |
| `getIngestionStats()` | 已擷取／已捨棄總數與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，依時間從舊到新排序（預設為 100） |
| `readLocalLaunchLogs({app, ...})` | 讀取本機 stdout／stderr 啟動檔案（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意全文篩選參數為 `search`，而非 `grep`，且 `streamLogs` 屬於輪詢（poll）機制 — 它會傳回截至目前時間為止的一頁資料，而不會持續開啟訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 檢查已註冊的機器、檢視其健康狀態歷史記錄或管理其軟體。有關操作順序，請參閱 [Linux 傳遞與復原](./cluster.md#linux-system-delivery)。

| 方法分類 | 方法 |
| --------------- | ------- |
| 清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端守護行程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合（Bundle）操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動暫存區復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端發布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 應用程式用來繪製綠／黃／紅可用性長條圖的運行時間長條（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化服務。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由呼叫端產生的穩定執行 ID 共用同一套持久執行契約。所有方法皆需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前記錄稽核意圖。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地取代已審查的定義，同時保留其 ID 與執行歷史記錄 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 傳回選定工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行記錄則使用核准時所記錄的目標。 |
| `deletePipeline({id})` | 刪除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不立即執行 |
| `startRun({runId, expectedDigest, params?})` | 領取已審查的請求執行一次，或復原其現有的收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從已審查的檢查點繼續執行，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 檢視遠端啟動收據而不進行分派，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 契約進行準備與啟動 |
| `cancelRun({runId})` | 請求取消並等待已持有的執行完成 |
| `getRunStatus({runId})` | 取得單次執行狀態，包含受限的各步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 取得受限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本審查、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者產物識別身分，以及相對於套件的編譯進入點。已驗證的常駐擁有者會提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者證據與已儲存的定義分開保存。請參閱 [釘選的發行版本步驟](./automation.md#execute-a-pinned-release)。子程序並非不受信任代理程式碼的沙盒。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員（`admin`）使用：它會在受限的子處理程序中擷取啟動宣告，並將最後一次成功的快照持久化。它會回傳 `refreshed` 以及各應用程式的 `failures`，並在失敗時保留先前的中繼資料。檢視者呼叫 `getTopology` 與 `getTopologyWorkspace` 時，會在不匯入啟動程式碼的情況下回報宣告來源、擷取時間與涵蓋範圍警告。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊與位元組計數和發佈目錄進行比對，回報已修改的已安裝進入點與框架建置中繼資料，且絕不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清冊鍵值，並允許人類讀取者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限且不包含於狀態輪詢中。請參閱[發佈證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會在不佈建或匯入應用程式啟動程序的情況下，回傳附帶時間戳記的前置條件檢查、計畫變更以及明確的未驗證涵蓋範圍。已匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查作業。請參閱[啟動前就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發佈檢查、帳戶操作、基礎設施擁有權以及各節點的生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓樸 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清冊 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳戶 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發佈準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結檢閱並執行已準備好的本機發佈遷移，並搭配各程式帳本（會被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒絕）。`dispatchReviewedRelease`（僅限管理員）會繫結單次使用的控制器嘗試計數器，以支援可接續的發佈派送；而 `checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 模式下可接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員使用。未傳入 `review` 時，它會針對已掛載的檢出目錄與保留容器（`operation: 'reload'` 或 `'adopt'`），預覽兩個相異的 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道重新載入。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）會在不啟動應用程式的情況下檢閱冷檢出閘道（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要會套用該確切轉換並稽核 `project.infrastructure.reload-gateway`（存在時包含 `retainedStop`），且不會記錄本機路徑、檔案內容或工作者觀察結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（皆僅限管理員）負責協調直接閘道上傳遭拒後的經檢閱復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選取器、服務世代與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單次僅限靜態內容的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道。

`updateProject({ name, path })` 會變更已註冊的路徑位置，同時保留專案名稱、註冊歷史記錄、已啟用堆疊設定與工作區命名空間。目錄基本名稱並非重新命名請求。將專案移至另一個發佈目錄前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。被拒絕的路徑不會變更註冊內容。更新時請使用不可變的發佈目錄；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 管制；`startStack`、`stopStack` 與 `resumeInstalledStack` 受 `operator` 管制；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受 `admin` 管制。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin`。這些操作會持久化目標意圖，而非可執行的部署組態。請參閱[工作區契約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢閱摘要、節點計畫與已簽章叢集許可的一部分；切換模式會使檢閱失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 與空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入時保留所選模式。保留模式會保留發佈選擇，但與完整停止一樣會停用應用程式自動啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

已加密密鑰 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵名（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，且不回傳明文 |
| `copy({from, to})` | 在保存庫鍵之間複製密鑰，且不公開其明文 |

一律受 `admin` 角色管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在工作者上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作者證據。兩項演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據繫結至酬載的資料庫證明結算保留的證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已排空的批次或結算歷史證據。管理員透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設行為為檢查；傳入 `restore: true` 即可進行修復。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點已驗證的網狀連線，從各個從節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先行擷取批次；在獲得確認前，待處理項目仍可重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目會以錯誤層級記錄並明確確認。

診斷複寫時，請檢查待處理項目、最後一次確認記錄、節點可達性與網狀網路日誌。無法取得的讀數代表未知狀態，而非空的待辦積壓。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照過期時，全新讀取會等待單一共用收集作業完成；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量級的 `DiskSnapshot`。 |

網頁應用程式會使用此方法呈現主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 為主節點上的已授權讀取者與機器對等節點提供中繼統計資訊 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發有效期為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證繫結的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核回條（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在遺失確認回覆後查詢已提交的 `TelemetryResetResult`（或 `null`） |

背景工作節點使用經過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫；控制端會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設操作需要已啟用稽核儲存的 PostgreSQL 控制端（背景工作節點／從屬節點與僅使用 SQLite 的守護行程會拒絕這些操作）。每次審查都會繫結至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表身分（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫開始執行前消耗完畢。

共用 DTO 與執行時期型別守衛皆從 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史紀錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制端、背景工作節點與獨立守護行程皆會回報其參與狀態。已註冊的控制端還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限、原因、持久 epoch、租約新鮮度、觀察到的領導節點與對等節點數量 |
| `stepDown()` | 於本機降級並釋放此控制端的 epoch |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取操作皆需要 viewer／operator／admin 或控制平面服務身分。降級（step-down）需要管理員權限。先前的匿名投票與心跳方法已移除。租約觀察並非遠端效果的隔離防護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色摘要 {#auth-role-recap}

| 角色 | 成員 | 常見權限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 唯讀檢視 |
| `operator` | `operator`、`admin` | 生命週期與擴展 |
| `admin` | 僅 `admin` | 任意執行、自動化、SSH、關閉、機密資訊、角色變更 |
| 匿名（anonymous） | 任何擁有 socket 存取權的使用者 | `ping` 與公開的登入／工作階段端點 |

同一服務上的方法可能具有不同的角色需求：
- `OmnitronAuth.signIn` 為匿名；`OmnitronAuth.getActiveSessions` 需要任何已驗證的呼叫端（`@Public({ auth: true })`），且僅針對呼叫端自身的身分運作 — 並非僅限管理員。
- `OmnitronProject.listProjects` 為 viewer；`OmnitronProject.startStack` 為 operator；`OmnitronProject.deleteStack` 為 admin。

## 從程式碼中查詢服務 {#querying-a-service-from-your-code}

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

只要替換 URL（`tcp://server:9700`），相同的程式碼就能針對遠端守護行程運作。`@omnitron-dev/omnitron/dto/services` 亦匯出了共用的控制平面輔助函式，包括 `isLostRpcAcknowledgement`（區分模糊的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝的啟動產物必須在偏移後的連接埠接收請求，同時將具有副作用的背景任務延後至明確驗證後再執行時，請使用 `@omnitron-dev/omnitron` 中的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）來匯出其定義。它會過濾掉沒有監聽連接埠或暴露拓撲的僅限背景模組、套用 `spec.portOffset`，並封存生命週期勾點，使中繼資料讀取器與一般程序擁有者不會意外啟動延後的背景工作程序。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫變更性方法。** 操作員等級的方法會變更應用程式狀態 — 請僅在適當驗證的保護下公開。
- **在 RPC 上執行長時間執行的呼叫。** 部分方法（部署、備份還原）可能需要數分鐘才能完成 — 請優先使用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至守護行程。** 受管理的背景工作節點會將複寫項目保留在其發件匣（outbox）中。請透過已註冊的節點及其持續性回條來監控傳遞狀況。
- **將 `OmnitronSync` 視為公開 API。** 它是守護行程之間的內部管線，其結構可能會在各版本之間變更而不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作員可以使用 `previewTests`，在開始建置前先檢視所要求專案修訂版的測試選取結果。`prune`（僅限管理員）接受選用的 `project` 範圍，會保護使用中的堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及背景工作節點或消費者證據）連同稽核歷史紀錄，拒絕舊版 `apply: true`，並在刪除產物前要求提供由其預覽回傳的 64 字元十六進位 `review` 摘要。建置執行與產物狀態與部署歷史紀錄各自獨立。有關工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list`，兩者皆僅限管理員存取。在將空結果解讀為沒有發生任何操作之前，請先檢查可用性。稽核軌跡會記錄誰要求了控制平面變更及其結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。有關交易、稽核與撤銷，請參閱 [Console 存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。有關擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩個服務皆註冊於主節點上；它們並非應用程式使用者管理 API。

## 其他守護行程服務方法 {#additional-daemon-service-methods}

| 服務 | 公開方法 |
| --- | --- |
| `OmnitronBackend` (3) | `status`、`controlAddress`、`startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus`、`flush`、`cleanup`、`evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`、`enroll`、`begin`、`getChallenge`、`approve`、`claim`、`acknowledge`、`status`、`cancel` |
| `OmnitronRetainedBindings` (4) | `identity`、`approve`、`apply`、`revoke` |
| `OmnitronFlows` (13) | `catalog`、`preview`、`list`、`get`、`save`、`submitProposal`、`activate`、`deactivate`、`submitEvent`、`history`、`retryDelivery`、`notifications`、`markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`、`invite`、`revoke`、`incomingReceipt`、`deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`、`receive` |
| `OmnitronStudio` (18) | `list`、`thread`、`send`、`createTeam`、`configureTeam`、`addMember`、`retireMember`、`post`、`writeNote`、`flowProposal`、`teamTool`、`cancel`、`adapters`、`connectAdapter`、`nextTurn`、`heartbeat`、`finishTurn`、`disconnectAdapter` |


## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員 + 線上真人工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網格服務身分 |

`OmnitronFiles` 是僅限主節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證真人權限；變更與內容讀取皆需要稽核意圖。

`OmnitronFileNode.invoke` 執行於每個節點上，且僅接受來自已驗證控制平面服務對等節點的 v1 強型別檔案通訊協定。它實作了作業系統存取、私有暫存與持久寫入回條，並非瀏覽器或應用程式 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受已驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作員協調這些操作。節點會在套用效果前驗證擁有權與准入資格。在傳輸中斷後，控制端仍可取得其持久回條。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經審查的累加式 PostgreSQL 遷移，將寫入端隔離防護（writer fencing）與持久結果保存委派給接收端獨立的本機 Unix-socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 另公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），連同 `OmnitronAlerts.markNotificationsRead` 透過 Netron 同步私人收件匣已讀回條（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器變更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作無法作用於已重建的容器。請參閱[經審查的累加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [守護行程](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所在的位置
- [CLI](./cli.md) — 大多數命令都直接對應至此處的某個方法
- [Console](./console.md) — Web 應用程式使用相同的服務
