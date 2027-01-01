---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "背景服務公開的每一個 RPC 服務——包含名稱、方法與角色權限。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# 服務參考 {#services-reference}

請在下表中查詢[索引原始碼](../reference/api-index.mdx)的服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組，共同決定用戶端可以發起哪些呼叫。本機管理員與已註冊的對等節點（peer）會使用不同的服務來審查流程傳輸。[背景服務驗證](./daemon.md#auth-flow)

若要從網站儲存庫根目錄重新檢查此頁面，請將範例路徑替換為您另外取得的 Omni 原始碼簽出目錄：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

該檢查會從背景服務與匯入的 Titan 健康服務中讀取每個服務類別及其自身的 `@Public` 方法，然後與下表進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數 | 角色權限限制（典型） |
| ---- | ----------------- | ------ | -------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人工工作階段／受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（讀取 + 本身已讀回執）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署／復原回溯） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資訊） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 讀取、operator 清單與配置保留（`drainNode`/`resumeNode`）、admin 離線釋放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員可預覽圖形並提交房間提案；管理員負責管理啟用、傳遞與已讀回執。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞，並檢查接收端控制器的回執。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等探測與回執的已註冊服務身分與傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer 清單與儲存空間觀測、operator 容器控制、控制平面儲存空間准入、受限的主機與閘道器動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計為 viewer，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | viewer 清單、operator 套件組合操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作皆會檢查其已註冊身分、簽章或儀式專用證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人工工作階段／受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 讀取與審查、operator 啟動／停止、管理員負責管理註冊、本機閘道器重新載入、已準備的版本遷移、經審查的累加式 PostgreSQL 遷移以及機器憑證接收端通訊協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清單、operator 測試預覽、日誌、建置與證明、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix socket 連線的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作員房間動作、回合範圍工具以及本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復以及僅限機器執行的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator／admin（擷取寫入） |

叢集參與（cluster participation）會在控制器、工作節點與獨立背景服務上公開：

| 檔案 | 服務 ID（Netron） | 方法數 | 角色權限限制 |
| ---- | ----------------- | ------ | ------------ |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員讓位（step-down） |

加上核心監督程式：

| 檔案 | 服務 ID | 方法數 | 角色權限限制 |
| ---- | ------- | ------ | ------------ |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[背景服務](./daemon.md#rpc-surface--omnitrondaemon-service) |

背景服務會公開受角色保護的指標外觀（facade），並匯入 Titan 健康服務：

| 檔案 | 服務 ID | 方法數 | 角色權限限制 |
| ---- | ------- | ------ | ------------ |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer／控制平面讀取（含 `getStorageStatus`）；operator／控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開 `live` 與 `ready`，5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 檢查特定背景服務向未經驗證的連線公開了哪些診斷方法；它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用不含版本後綴的 `Omnitron<Subsystem>` PascalCase 格式。`Health@1.0.0` 是例外，且不會更名：該 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式宣告，因此不屬於 omnitron 可自行更改的範圍。查詢時請包含該後綴。

## `availableServices` 列出的項目 {#what-availableservices-lists}

當 `query_interface` 失敗時，背景服務會記錄它實際擁有的 ID。該清單是本頁面內容的**超集合（superset）**：受管理的應用程式也會將各自的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與背景服務自身的服務並列註冊。某個名稱出現在該清單中，並不代表它是背景服務的服務；同樣地，某個名稱未出現在本頁面中，也不代表存在缺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具型別的用戶端介面發布於 `@omnitron-dev/omnitron/dto/services` 子路徑（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 各服務摘要 {#per-service-summary}

每個子章節會列出您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義之閾值（例如指標超過數值、應用程式當機 N 次等）的警示規則與傳遞。

| 方法 | 作用 |
| ---- | ---- |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 局部更新規則（選填的 `expectedRevision` 可防護並行編輯） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含選填 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 可投影個別使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 保存個別使用者的警示收件匣已讀回執（`viewer`+） |
| `getSummary()` | 彙總計數（open / acknowledged / resolved） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理、JWT 核發。

| 方法 | 作用 |
| ---- | ---- |
| `signIn(credentials)` | 開始工作階段；回傳 JWT + 工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 延長工作階段有效期限 |
| `signOut({sessionId})` | 中止並移除工作階段 |
| `getActiveSessions()` | 列出呼叫者自身的使用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助式變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })`——任何經驗證的呼叫者皆可對自身身分操作（不受 admin 權限閘道限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 作用 |
| ---- | ---- |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份，包含非資料庫狀態 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定週期性備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 擱置中的備份與還原回執，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回執，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消經審查之確切操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端失去擁有權後檢查保留的執行證據；絕不會重播該操作的效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員的決定，以在保留未知結果與還原限制的同時允許新的備份；自 0.4.13 起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限閘道限制；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用不會再次執行備份或還原。請在取消或協調（reconciliation）前先讀取最新回執：若修訂版本已變更，請求將遭到拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原已由還原操作寫入資料庫的變更。協調操作會觀察記錄下來的執行資源；它無法從消失的程序推斷成功與否，也無法重播未確認的操作。管理員審查會記錄經驗證的操作者與確切修訂版本；這並不代表對封存檔進行認證或停止執行程式。有關線上／離線准入與相容執行時期需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

提供舊版單一應用程式作業記錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕執行；請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版作業記錄；標籤並非產物實證 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式產物執行器 |

歷史策略標籤僅作為曾記錄之請求加以保留，並不代表已實作的推出作業。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

探索 Docker 與 SSH 上由 Omnitron 管理的目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 合併掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Webapp 會訂閱此處以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 卸除呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

以上三個方法皆允許檢視者（viewer）呼叫。發布則僅限於守護行程（daemon）內部。

具型別的頻道常數與事件酬載（payload）皆從 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點叢集作業：註冊節點、騰空（drain）節點、設定角色。

| 方法 | 效果 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入叢集 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 提升／降級節點角色 |
| `drainNode({nodeId})` | 設定端點配置凍結（`{ success, drainRevision }`）；執行中的程序仍維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具備最新心跳（`<= 30s`）且 `drainRevision` 相符時，清除配置凍結（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的配置凍結，並將其標記為離線（`admin`） |

讀取作業（`listNodes`、`getNode`、`getSummary`）以 `viewer` 權限把關；清冊更新與配置凍結（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）則以 `operator` 把關；`releaseOfflineNode` 需要 `admin` 權限。排程器會針對自身註冊記錄本機存活狀態（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動式健康探測——隨需執行 HTTP／TCP／資料庫檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建基礎設施清冊、容器控制與主機自有入口流量（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管理的容器 |
| `getConnectionInfo({service})` | 邏輯服務解析後的主機／連接埠／憑證資訊 |
| `getContainerLogs({container, tail?})` | 追蹤（tail）單一容器的日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管理的容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止受管理的容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管理的容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢視現有堆疊基礎設施以進行保留評估，但不執行協調 |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止期間，於保留的閘道（gateway）上驗證並選取已審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口流量所有權或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 透過世代（generation）檢查發布或移除擁有者的入口流量 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期世代還原擁有者或回復接管作業 |
| `recoverHostIngress` | 復原中斷的入口流量發布 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘量、掛載限制與使用中／已暫停的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢視、保留、提交與結算受限的控制器儲存批次票證（`CONTROL_PLANE_ROLES`）；支援在 `StorageBatch`／`StorageReservation` 上設定 `observedSettlement: true`，以及透過 `settleStorage({ ticket, outcome, snapshot? })` 進行寫入後的即時結算 |

檢視者可讀取清冊與日誌。啟動、停止與移除容器則需要操作員（operator）或管理員（administrator）權限。連線詳細資訊、佈建、主機檢視與閘道選取允許操作員、管理員與已驗證的機器呼叫。入口流量設定、接管回復與復原則需要 `admin` 或 `service_role`。服務憑證僅授予其所允許呼叫的方法權限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤（tail）日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮副本數 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 內執行命令 |

由 `omnitron k8s ...` 驅動。所有方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式日誌大小與輪替統計 |
| `getIngestionStats()` | 擷取（ingested）／丟棄（dropped）總數與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，由舊到新排序（預設 100 筆） |
| `readLocalLaunchLogs({app, ...})` | 讀取本機 stdout／stderr 啟動檔案（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢機制——它會回傳截至目前為止的分頁結果，並不會維持開啟中的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 檢查已註冊的機器、檢視其健康歷史或管理其軟體。作業順序請參閱[Linux 交付與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 雜項 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端守護行程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組（bundle）作業 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警報發送演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動暫存復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統交付與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管理後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 webapp 用於繪製綠／黃／紅可用性長條圖的運行時間長條（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化機制。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 與呼叫端產生的穩定執行 ID（run ID）共用同一套耐久性執行合約。所有方法皆需要 `admin` 權限；人類工作階段（human session）會在服務邊界重新驗證。變更操作必須先記錄稽核意圖才能生效。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 依條件取代已審查的定義，同時保留其 ID 與執行歷史 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 回傳選定工作區的定義與歷史執行摘要。定義使用其目前的目標，而執行記錄則使用進入準入（admission）時所記錄的目標。 |
| `deletePipeline({id})` | 卸除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化儲存穩定的請求，但暫不執行 |
| `startRun({runId, expectedDigest, params?})` | 單次認領已審查的請求，或復原其現有的收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從已審查的檢查點（checkpoint）繼續執行，保留已完成的工作並阻擋不確定的副作用 |
| `reconcileRun({runId})` | 在不進行分派的情況下檢視遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定 run-ID 合約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所屬執行完成 |
| `getRunStatus({runId})` | 取得單次執行狀態，包含受限的各步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 受限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的實證 |

執行限制、修訂版審查、取消與失敗復原請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟帶有 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者產物識別（producer artifact identity）以及相對於套件的編譯進入點。已驗證的常駐擁有者（resident owner）會提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者實證與已儲存的定義分開保存。請參閱[固定發行版本步驟](./automation.md#execute-a-pinned-release)。子程序並非針對不受信任代理程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子行程中擷取啟動宣告，並將最後一次成功的快照持久化保存。它會回傳 `refreshed` 與每個應用程式的 `failures`，並在失敗時保留先前的詮釋資料。檢視者（viewer）呼叫 `getTopology` 與 `getTopologyWorkspace` 時，會回報宣告來源、擷取時間與覆蓋率警告，而不會匯入啟動程式碼。請參閱[宣告覆蓋率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與發行目錄進行比對，回報已修改的已安裝進入點與框架建置詮釋資料，且絕不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準擁有者清查鍵，並允許人類讀取者與已驗證的叢集服務身分存取。兩者皆為唯讀、受限，且不會出現在狀態輪詢中。請參閱[發行版本證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳帶有時間戳記的前置條件檢查、計畫變更與明確的未驗證覆蓋範圍，而不需佈建或匯入應用程式啟動程式。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查。請參閱[啟動前就緒檢查](./console.md#stacks)。

專案與堆疊登錄檔（registry）公開了發行檢查、帳戶操作、基礎設施擁有權與各節點的生命週期收據。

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
| 發行準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會使用個別程式帳本，針對保留的 PostgreSQL 繫結檢視並執行已備妥的本機發行遷移（會被 `reviewStackMigrations`／`migrateStack`／`getStackMigration` 拒絕）。`dispatchReviewedRelease`（僅限管理員）會為可恢復的發行分派繫結單次使用的控制器嘗試計數器，而 `checkRelease`／`deployReviewedRelease` 則會在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員呼叫。未傳入 `review` 時，它會針對已掛載的簽出目錄與保留的容器，預覽兩個相異 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重新載入（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）會檢視冷簽出閘道器而不啟動應用程式（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要，即可套用該確切轉換並稽核 `project.infrastructure.reload-gateway`（若存在則包含 `retainedStop`），且不會記錄本機路徑、檔案內容或工作者觀察資料。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）會在直接閘道器上傳遭到拒絕後協調經過檢視的復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選擇器、服務世代與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單一次純靜態重試，而不會重新安裝應用程式、變更選擇器或重新載入閘道器。

`updateProject({ name, path })` 會變更已註冊的位置，同時保留專案名稱、註冊歷史記錄、已啟用堆疊設定與工作區命名空間。目錄基底名稱並非重新命名請求。將專案移至另一個發行目錄前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。遭拒絕的路徑不會變更註冊內容。請使用不可變的發行目錄進行更新；否則可變的 `current` 符號連結可能會導致行程定義與已安裝套件識別資訊不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 權限控管；`startStack`、`stopStack` 與 `resumeInstalledStack` 需 `operator` 權限；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）需 `admin` 權限。目標異動操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 權限。它們會持久化保存目標意圖，而非可執行的部署組態。請參閱[工作區契約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 時，會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢視摘要、節點計畫與已簽署叢集許可的一部分；切換此模式會使檢視失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 與空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入時保留所選模式。保留操作會保存發行版本選擇，但與完全停止一樣會停用自動應用程式啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者進行異動的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一項目 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出金鑰（隱藏值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，不回傳其明文 |
| `copy({from, to})` | 在保存庫金鑰之間複製密鑰，不揭露其明文 |

始終受 `admin` 角色權限控管。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式（daemon）狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在工作者上排入已標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作者證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取保留歷史指標的受限分頁；需管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據繫結承載資料的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證機器呼叫。僅 `service_role` 能確認已排空的批次或結算歷史證據。管理員可透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查並修復記錄。預設為檢查模式；傳入 `restore: true` 可進行修復。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點的已驗證網狀網路連線，從每個從節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先行擷取批次；待處理項目在獲得確認前仍可進行重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目則會記錄為錯誤並明確加以確認。

診斷複寫問題時，請檢查待處理項目、最後一次確認記錄、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清查資訊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照過期時，全新讀取會等待單一共用收集作業完成；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量級的 `DiskSnapshot`。 |

Web 應用程式會使用此資訊來顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 為主節點上的授權讀取者與機器對等節點提供中繼統計資料 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`），並核發一個有效期限為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證繫結的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後，查詢已提交的 `TelemetryResetResult`（或 `null`） |

背景工作程序使用經過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複製；控制器會確認已提交的資料（請參閱[複製證據](./cluster.md)）。

重設作業需要已啟用稽核儲存空間的 PostgreSQL 控制器（背景工作程序／從屬節點及僅限 SQLite 的常駐程式會拒絕這些作業）。每筆審查皆會繫結至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`），以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在開始執行資料庫作業前予以消耗。

共用的 DTO 與執行時期型別守衛皆從 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、背景工作程序與獨立常駐程式皆會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限、原因、持久紀元（durable epoch）、租約新鮮度、觀察到的主導者與對等節點數量 |
| `stepDown()` | 於本機降級並釋放此控制器的紀元 |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取操作皆需要 viewer／operator／admin 或控制平面服務身分。
降級（step-down）需要管理員權限。先前的匿名投票與心跳檢查方法已移除。觀察到租約並不代表對遠端效果的隔離（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 推送多筆 |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色        | 成員                               | 典型權限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 唯讀檢視 |
| `operator`  | `operator`、`admin`                | 生命週期與擴縮 |
| `admin`     | 僅 `admin`                         | 任意執行、自動化、SSH、關機、機密資料、角色變更 |
| 匿名        | 任何具備 socket 存取權限者         | `ping` 與公開登入／工作階段端點 |

同一服務上的方法可以有不同的角色限制：
- `OmnitronAuth.signIn` 為匿名存取；
  `OmnitronAuth.getActiveSessions` 需要任何已驗證的呼叫端（`@Public({ auth: true })`），僅對呼叫端自身的身分進行操作 — 不受限於管理員權限。
- `OmnitronProject.listProjects` 為 viewer 權限；
  `OmnitronProject.startStack` 為 operator 權限；`OmnitronProject.deleteStack` 為 admin 權限。

## 從您的程式碼查詢服務 {#querying-a-service-from-your-code}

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

只要更換 URL（`tcp://server:9700`），相同的程式碼即可對遠端常駐程式運作。`@omnitron-dev/omnitron/dto/services` 亦匯出了共用的控制平面輔助函式，包括 `isLostRpcAcknowledgement`（用於區分不明確的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝後的啟動成品必須在位移後的連接埠上接受請求，同時將具有副作用的背景任務延遲至明確驗證之後再執行時，請使用從 `@omnitron-dev/omnitron` 匯出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）來匯出其定義。它會過濾掉沒有接聽連接埠或公開拓撲的純背景模組、套用 `spec.portOffset`，並封裝生命週期掛鉤，使中繼資料讀取器與一般程序擁有者無法意外啟動已延遲的背景工作程序。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫異動方法。** Operator 等級的方法會變更應用程式狀態 — 僅應在適當的驗證機制之後公開。
- **在 RPC 上進行長時間執行的呼叫。** 某些方法（部署、備份還原）可能會執行數分鐘 — 請優先採用射後不理（fire-and-forget）模式（啟動執行後輪詢狀態），而非長期佔用的 RPC。
- **將未經驗證的遙測資料傳送至常駐程式。** 受管背景工作程序會將複製項目保留在其待送匣（outbox）中。請透過已註冊的節點及其持久化收據來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式之間的內部通訊管線。其結構可能會在版本更新之間變更，恕不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。Operator 可使用 `previewTests` 在開始建置之前，於指定的專案修訂版本上檢視測試選取結果。`prune`（僅限管理員）接受選用的 `project` 範圍，除了稽核歷史記錄外，還會保護作用中的堆疊選擇（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作程序或取用端證據），拒絕舊版的 `apply: true`，並要求在刪除成品前提供由其預覽所傳回的 64 字元十六進位 `review` 摘要。建置執行與成品狀態獨立於部署歷史記錄之外。工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開了 `available` 與 `list`，兩者皆限制為管理員權限。在將空結果解讀為沒有發生任何作業的證明之前，請先檢查可用性。稽核軌跡會記錄誰發出了控制平面變更請求及其結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷，請參閱 [Console 存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩個服務皆註冊於主節點上；它們並非應用程式使用者管理 API。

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

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 即時人類工作階段 / 受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網狀網路服務身分 |

`OmnitronFiles` 是僅限主節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類權限；異動與內容讀取皆需要稽核意圖（audit intent）。

`OmnitronFileNode.invoke` 在每個節點上執行，且僅針對已驗證的控制平面服務對等節點接受 v1 型別化檔案通訊協定。它實作了作業系統存取、私人暫存與持久寫入收據。它並非瀏覽器或應用程式 RPC 代理。請參閱[檔案工作區](./files.md)。

`OmnitronProject` 中的接收端停止、恢復、路由與交接作業僅接受已驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表 operator 協調這些作業。節點會在套用效果之前驗證擁有權與准許狀態。在傳輸中斷之後，控制器仍可取得其持久收據。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經過審查的增量 PostgreSQL 移轉，並將寫入端隔離（writer fencing）與持久結果保存委派給接收端獨立的本機 Unix-socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 另外公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），並搭配 `OmnitronAlerts.markNotificationsRead`，透過 Netron（`daemon.inbox_changed`）同步私人收件匣已讀收據。`OmnitronInfra` 上的容器異動接受 `ManagedContainerTarget`（`expectedContainerId`），使過時的操作無法作用於已重新建立的容器。請參閱[經過審查的增量 PostgreSQL 移轉](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所在的位置
- [CLI](./cli.md) — 大多數命令皆直接對應至此處的單一方法
- [Console](./console.md) — Web 應用程式使用相同的服務
