---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "常駐程式公開的每項 RPC 服務 — 名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# 服務參考 {#services-reference}

在下方查詢[索引來源](../reference/api-index.mdx)的服務 ID 與公開方法數量。角色、傳輸限制與已啟用的模組決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來檢視流程傳輸。[常駐程式驗證](./daemon.md#auth-flow)

請從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為
您另行取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

此檢查會從常駐程式與匯入的 Titan 健康檢查服務讀取每個服務類別及其自身的 `@Public` 方法，然後與表格進行比較。請參閱
[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 檢視者（有效權限）+ 管理員（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | 檢視者（讀取 + 自身已讀回條）+ 操作員（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 管理員 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個需驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 檢視者（讀取）+ 管理員（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 檢視者（歷史記錄）+ 操作員（部署/復原） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 檢視者 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 檢視者（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | 檢視者讀取、操作員清冊與配置保留（`drainNode`/`resumeNode`）、管理員離線釋放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員預覽圖表並提交房間提案。管理員管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等探測與回條的已註冊服務身分識別與傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 檢視者 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | 檢視者清冊與儲存觀測、操作員容器控制、控制平面儲存准入、受限主機與閘道器動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 管理員 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 檢視者用於日誌查詢與統計資料，`service_role` 用於 `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | 檢視者清冊、操作員套件包操作、管理員修復、演練、系統轉換與 Linux 使用者管理員配對更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每個操作皆會檢查其已註冊的身分識別、簽章或儀式特定證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | 檢視者讀取與停止檢視；操作員生命週期、啟動檢視與發行檢查；管理員管理註冊、主機/移轉/配置檢視、本機閘道器重新載入、預備的發行移轉、已審查的擴增式 PostgreSQL 移轉與機器憑證接收方通訊協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 檢視者清冊、操作員測試預覽、日誌、建置與證明、管理員修剪與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix Socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作員房間動作、回合範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 管理員 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 檢視者 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 檢視者（讀取）；操作員/管理員（資料擷取） |

叢集參與介面會公開於控制器、工作節點與獨立常駐程式上：

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已驗證讀取與管理員降級退位 |

加上核心監督程式：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 請參閱[常駐程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

常駐程式會公開其受角色保護的指標外觀並匯入 Titan 健康檢查服務：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 檢視者/控制平面讀取（包含 `getStorageStatus`）；操作員/控制平面 `flush`；管理員 `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，5 個詳細方法需要控制平面讀取存取權 |

`OmnitronMetrics` 的每個方法皆需要授權。請使用 `omnitron doctor` 來檢查特定常駐程式對未驗證連線公開了哪些診斷方法。它會將觀測到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 皆採用不帶版本後綴的 `Omnitron<Subsystem>` PascalCase 形式。`Health@1.0.0` 是例外，且不會被重新命名：該 ID 是 Netron 自身的版本化形式，由 `@omnitron-dev/titan-health` 為每個匯入該模組的應用程式所宣告，因此並非 Omnitron 可自行變更的項目。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，常駐程式會記錄它所擁有的 ID。該清單是本頁面的**超集合**：受管理的應用程式會將其自身的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與常駐程式自身的服務一同註冊。出現在該清單中的名稱並不代表它就是常駐程式服務，而未出現在本頁面中也並不代表有所遺漏。

請透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與 Web 應用程式在底層正是這樣運作的。常駐程式服務的具型別用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services`（包含 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；位於專用本機 Unix Socket 上的私有內部常駐程式/守護程序 IPC 服務（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）則不會公開於公用常駐程式匯流排上。

## 各服務摘要 {#per-service-summary}

每個小節皆列出您可直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對維運人員定義閾值（指標超過數值、應用程式崩潰 N 次等）的警示規則與傳送機制。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 取得所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（可選的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含可選 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId})` | 標記為已確認（確認者會從已驗證的工作階段推導） |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 以投影個別使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化個別使用者的警示收件匣已讀回條（`viewer` 以上權限） |
| `getSummary()` | 彙總計數（開啟中 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 簽發。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 建立工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 更新工作階段過期時間 |
| `signOut({sessionId})` | 終止工作階段 |
| `getActiveSessions()` | 列出呼叫者自身使用中的工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID 或權杖即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })` — 任何已驗證的呼叫者皆可使用，且僅針對其自身身分進行操作（不限管理員權限）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（指定儲存貯體）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 包含非資料庫狀態的完整備份 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份排程 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 列出所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程執行結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已審查的未知狀態備份 |
| `getOperation({id})` | 讀取保留的操作回條；若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端失去擁有權後檢查保留的執行證據；絕不會重播該操作的副作用 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許執行新備份的決定，同時保留未知結果狀態與還原限制；自 0.4.13 版起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）需要 `viewer` 權限；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的 ID 不會再次執行備份或還原。在進行取消或協調前請先讀取最新回條：若修訂版本已變更，請求將遭拒絕。在完成狀態尚未確認前，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會撤銷還原操作已套用的資料庫寫入。協調操作僅會觀察已記錄的執行資源；它無法依據找不到處理程序而推斷執行成功，也無法重播未確認的操作。管理員審查會記錄已驗證的操作者與精確的修訂版本；這不會驗證封存檔的完整性，也不會停止執行器。關於線上／離線准許條件與相容執行時期需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式操作記錄的相容性存取介面。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕執行；請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤不代表成品證據 |
| `listDeployableApps()` | 回傳空清單：未安裝單一應用程式的成品執行器 |

歷史策略標籤僅作為已記錄的請求保留，並不代表實際已實作的部署上線證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

透過 Docker 與 SSH 探索受 Omnitron 管理的目標。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定主機 |
| `scanAll()` | 執行綜合掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基於 Netron 的跨處理程序事件匯流排。Web 應用程式會訂閱此服務以接收即時 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 移除呼叫連線所持有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者呼叫。事件發佈則由守護程式內部處理。

具備型別定義的頻道常數與事件酬載皆由 `@omnitron-dev/omnitron/dto/events` 匯出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` — 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 與 `EventChannel` 型別）：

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

跨節點機群操作：註冊節點、清空節點（drain）與設定角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態與數量統計 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 設定端點配置暫停（`{ success, drainRevision }`）；執行中的處理程序會維持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具有近期心跳（`<= 30s`）且 `drainRevision` 相符時，清除配置暫停狀態（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點的配置暫停狀態並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；清單更新與配置暫停操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需要 `operator` 權限；`releaseOfflineNode` 則需要 `admin` 權限。排程器會根據自身的註冊資訊記錄本機活躍狀態。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測 — 依需求執行 HTTP / TCP / DB 檢查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres / Redis 等基礎設施 |
| `checkAll()` | 完整平台健康狀態報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清單、容器控制與主機擁有的入口流量（ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers({owner?}?)` | 所有受管理的容器（可選的 `owner` 篩選條件） |
| `getConnectionInfo({service, project?, stack?})` | 邏輯服務解析後的主機／連接埠／憑證資訊 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 追蹤單一容器的即時日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管理的容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管理的容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管理的容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢查現有堆疊基礎設施以評估保留項目，而不進行協調變更 |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢查基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止期間，驗證並選取保留閘道器上經過審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口流量擁有權或讀取已設定／觀察到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢查擬議的變更並驗證發佈輸入 |
| `applyHostIngress` / `removeHostIngress` | 搭配世代檢查發佈或移除擁有者的入口流量設定 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代還原擁有者或反轉接管操作 |
| `recoverHostIngress` | 復原中斷的入口流量發佈 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘裕、掛載限制（`readyDecline?`）與使用中／暫停中的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 檢查、保留、提交並結算受限的控制器儲存批次票證（`CONTROL_PLANE_ROLES`）；支援 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 繫結（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、寫入後的全新 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及透過 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` 進行未認領撤回 |

檢視者（viewer）可讀取清單與日誌。啟動、停止與移除容器需要操作員（operator）或管理員（administrator）權限。連線詳細資訊、佈建、主機檢查與閘道器選取允許操作員、管理員與已驗證的機器呼叫。入口流量設定、接管回溯與復原則需要 `admin` 或 `service_role` 權限。服務憑證僅授權呼叫其所允許的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 擷取最新日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 調整副本規模 |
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
| `getIngestionStats()` | 擷取／捨棄總數與緩衝區深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，依最舊優先順序排列（預設 100 筆） |
| `readLocalLaunchLogs({handles, ...})` | 針對已確認的句柄與啟動時間視窗，分頁讀取接收端本機 `logs` 資料庫資料列（`nodeId IS NULL`）（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選條件為 `search` 而非 `grep`，且 `streamLogs` 採用輪詢機制——它會回傳截至目前時間的單頁資料，而不會持續開啟訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康狀況歷史紀錄或管理其軟體。操作順序請參閱[Linux 傳遞與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 資產清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 狀態檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史紀錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端背景服務 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史資料修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警報傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統傳遞與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| 使用者管理員配對更新（admin） | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公開 `preflightSelectionRevision`） |

包含 Web 應用程式用來繪製綠／黃／紅可用性長條圖的運作時間長條圖機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化服務。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及穩定的呼叫端產生執行 ID 共用同一個持久執行合約。所有方法都需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前記錄稽核意圖。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 依條件替換已審查的定義，並保留其 ID 與執行歷史紀錄 |
| `getPipeline({id, workspace?})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines(query?)` | 列出已註冊的定義（可選的分頁／篩選查詢） |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行紀錄則使用準入時所記錄的目標。 |
| `deletePipeline({id})` | 刪除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不執行它 |
| `startRun({runId, expectedDigest, params?})` | 認領已審查的請求一次，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從已審查的檢查點繼續執行，保留已完成的工作並封鎖不確定的副作用 |
| `reconcileRun({runId})` | 在不進行派送的情況下檢視遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所屬執行完成 |
| `getRunStatus({runId})` | 取得單次執行及其有限的每步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有限的歷史摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢視實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本審查、取消與失敗復原，請參閱[Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：包含已註冊的專案、堆疊、應用程式、產生端構件識別身分以及相對於套件的編譯進入點。已驗證的常駐擁有者會提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 紀錄會將觀察到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定版本發布步驟](./automation.md#execute-a-pinned-release)。子程序並非針對不受信任代理程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員使用：它會在受限的子程序中擷取啟動（bootstrap）宣告，並永久保存最後一次成功的快照。它會傳回 `refreshed` 與個別應用程式的 `failures`，並在失敗時保留先前的中繼資料。檢視者的 `getTopology` 與 `getTopologyWorkspace` 會在不匯入啟動程式碼的情況下回報宣告來源、擷取時間與涵蓋範圍警告。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊與位元組數與發佈目錄進行比對，回報已修改的已安裝進入點與框架建置中繼資料，且絕對不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準擁有者清查鍵，並允許人類讀取者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限的操作，且不會出現在狀態輪詢中。請參閱[發佈證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會傳回帶有時間戳記的前置條件檢查、規劃的變更與明確未驗證的涵蓋範圍，而不會佈建或匯入應用程式啟動（bootstrap）程式。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查作業。請參閱[啟動前就緒檢查](./console.md#stacks)。

專案與堆疊登錄檔提供發佈檢查、帳號操作、基礎架構擁有權與個別節點的生命週期收據。

| 方法分類 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清單 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎架構擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳號 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 放置配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發佈準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 移轉與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結檢閱並執行已準備好的本機發佈移轉，並附帶個別程式的帳本（`reviewStackMigrations`／`migrateStack`／`getStackMigration` 會拒絕此類操作）。`dispatchReviewedRelease`（僅限管理員）會繫結單次使用的控制器嘗試計數器，以支援可恢復的發佈派送；`checkRelease`／`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；而 `stackMaintenance` 另外支援已檢閱的使用者配對維護動作 `'review' | 'hold' | 'verify' | 'release'` 與 `userHold`（傳回 `UserMaintenanceReceipt` 與 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員使用。未提供 `review` 時，它會針對已掛載的檢出目錄與保留的容器，預覽兩個不同的 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重載（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成之 `--keep-infrastructure` 停止作業的小寫 v4 UUID）可在不啟動應用程式的情況下檢閱冷檢出閘道器（`savedStart: null`、`launch: 'separate-review-required'`）。傳入傳回的 64 字元 SHA-256 `review` 摘要會套用該精確轉換並稽核 `project.infrastructure.reload-gateway`（若存在則包含 `retainedStop`），且不會記錄本機路徑、檔案內容或工作者觀察結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）會在直接閘道器上傳遭到拒絕後，協調已檢閱的復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選取器、服務世代與拒絕證據，並傳回 `{ gatewayReview }`。將 `gatewayReview` 傳入 `retryPublishedApplications` 會執行單一次僅限靜態檔案的重試，而不會重新安裝應用程式、變更選取器或重新載入閘道器。

`updateProject({ name, path })` 會在保留專案名稱、註冊歷史記錄、已啟用堆疊設定與工作區命名空間的同時變更註冊位置。目錄的基底名稱並非重新命名請求。將專案移至另一個發佈目錄前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。被拒絕的路徑不會變更註冊內容。請使用不可變的發佈目錄進行更新；否則可變的 `current` 符號連結可能會導致程序定義與已安裝的套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 權限管制；`startStack`、`stopStack` 與 `resumeInstalledStack` 受 `operator` 權限管制；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）則受 `admin` 權限管制。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 權限。它們會永久保存目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢閱摘要、節點計畫與已簽章叢集許可的一部分；切換模式會使檢閱失效。確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入時保留所選模式。保留機制會保留發佈選取項目，但如同完整停止一樣會停用應用程式自動啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更狀態的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰 CRUD。

| 方法 | 作用 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出金鑰（隱藏數值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機密鑰，而不傳回其明文 |
| `copy({from, to})` | 在保存庫金鑰之間複製密鑰，而不公開其明文 |

一律受 `admin` 角色權限管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 提取待處理的同步資料 |
| `issueAlertDrill()` | 在工作者上為已驗證的控制器排入標記的測試事件 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的工作者證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 確認呼叫端已耐久接收的項目 |
| `getSyncStatus()` | 目前同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；需管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 針對繫結酬載的資料庫證明結算保留的證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器。僅 `service_role` 可以確認已汲取的批次或結算歷史證據。管理員可透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設為檢查模式。傳入 `restore: true` 即可執行修復。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點已驗證的網狀連線，從每個從屬節點提取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 之前擷取批次；待處理項目在獲得確認前仍可供重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫問題時，請檢查待處理項目、最後一次確認、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清查。

| 方法 | 作用 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取的快照過期時，全新讀取會等待單一共用的收集作業；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量級的 `DiskSnapshot`。 |

Web 應用程式會使用此方法來顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 主節點上授權讀取者與機器對等端點的中繼統計資訊 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`）並核發有效期限為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證綁定的審查、截斷選定的資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

背景工作節點使用經身分驗證的 `OmnitronSync` 協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設作業需要已啟用稽核儲存的 PostgreSQL 控制器（背景工作節點／從屬節點及僅使用 SQLite 的常駐程式會拒絕執行）。每筆審查皆會綁定呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫開始執行前即會被消耗。

共用的 DTO 與執行時期型別防護由 `@omnitron-dev/omnitron/dto/services` 匯出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史記錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、背景工作節點與獨立常駐程式會回報其參與狀態。已登錄的控制器還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限、原因、持久世代（epoch）、租約新鮮度、觀察到的主導節點與對等節點數量 |
| `stepDown()` | 在本機降級並釋放此控制器的世代 |
| `isLeader()` | 此節點是否持有已確認的最新租約 |

所有讀取作業皆需要 viewer／operator／admin 權限或控制平面服務身分。降級（step-down）作業需要管理員權限。先前的匿名投票與活動訊號（heartbeat）方法已遭移除。租約觀察並不能作為遠端副作用的隔離防護（fence）；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一跨距（span） |
| `ingestBatch({spans})` | 批次推送多筆跨距 |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務／作業／持續時間／標籤／時間範圍進行篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色        | 成員                               | 典型權限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 唯讀檢視 |
| `operator`  | `operator`、`admin`                | 生命週期與擴展縮放 |
| `admin`     | 僅限 `admin`                       | 任意執行、自動化、SSH、關機、機密管理、角色變更 |
| 匿名        | 任何具備 socket 存取權限者         | `ping` 與公開登入／工作階段端點 |

同一服務上的不同方法可能具有不同的角色需求：
- `OmnitronAuth.signIn` 為匿名存取；`OmnitronAuth.getActiveSessions` 則需要任何已驗證的呼叫端（`@Public({ auth: true })`），僅對呼叫端自身的身分進行操作——而非限制為管理員。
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

只要將 URL 替換為 `tcp://server:9700`，相同的程式碼即可針對遠端常駐程式運作。`@omnitron-dev/omnitron/dto/services` 亦匯出共用的控制平面輔助函式與常數，包括 `isLostRpcAcknowledgement`（用於區分不明確的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 —— `defineRequestOnly` {#define-request-only}

當已封裝的啟動產物必須在偏移後的連接埠接收請求，同時將具有副作用的背景任務延遲至明確驗證之後再執行時，請使用來自 `@omnitron-dev/omnitron` 的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）匯出其定義。它會篩除沒有接聽連接埠或暴露拓撲的純背景模組，套用 `spec.portOffset`，並封存生命週期勾點（lifecycle hooks），使中繼資料讀取程式與一般程序擁有者無法意外啟動已延遲的背景工作程序。

## 反模式 {#anti-patterns}

- **在未經 RBAC 的情況下透過公開 TCP 平面呼叫異動方法。** Operator 等級的方法會變更應用程式狀態——請務必僅在適當的驗證機制後方暴露。
- **在 RPC 上執行長時間執行的呼叫。** 某些方法（如部署、備份還原）可能會執行數分鐘——請優先採用射後不理（fire-and-forget）模式（啟動執行後再輪詢狀態），而非長時間佔用 RPC 連線。
- **向常駐程式傳送未經身分驗證的遙測資料。** 受管理的背景工作節點會將複寫項目保留在其寄件匣（outbox）中。請透過已註冊的節點及其持久性收據來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式之間的內部連線管道，其結構可能會在版本更新之間變更而不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。操作人員可在開始建置前，使用 `previewTests` 檢視指定專案修訂版本的測試選取範圍。`prune`（僅限管理員）接受選用的 `project` 範圍，會保護使用中的堆疊選擇（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及背景工作節點或取用端證據）與稽核歷史記錄，拒絕舊版 `apply: true` 參數，並要求提供其預覽所傳回的 64 字元十六進位 `review` 摘要後才會刪除產物。建置執行與產物狀態皆與部署歷史記錄分開管理。工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開了 `available` 與 `list`，兩者皆限制為管理員存取。在將空結果解讀為未曾發生任何操作之前，請先檢查其可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷，請參閱 [Console 存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩個服務皆註冊於主節點上；它們並非應用程式的使用者管理 API。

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

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 即時人工操作工作階段／受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 經身分驗證的網狀（mesh）服務身分 |

`OmnitronFiles` 為僅限主節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人工操作權限；異動與內容讀取皆須提供稽核意圖（audit intent）。

`OmnitronFileNode.invoke` 執行於各個節點上，且僅針對經身分驗證的控制平面服務對等節點接受 v1 型別化檔案協定。它實作了作業系統存取、私人暫存（private staging）以及持久性寫入收據。它並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受經身分驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作人員協調這些操作。節點會在套用效果前驗證擁有權與准入資格。其持久性收據在發生傳輸中斷後仍可提供給控制器存取。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經審查的附加式 PostgreSQL 遷移，並將寫入端隔離（writer fencing）與持久性結果儲存委派給接收端獨立的本機 Unix socket `OmnitronPreservedDataOwner` 服務（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 另外公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），並搭配 `OmnitronAlerts.markNotificationsRead` 透過 Netron（`daemon.inbox_changed`）同步私人收件匣已讀回條。`OmnitronInfra` 上的容器異動接受 `ManagedContainerTarget`（`expectedContainerId`），確保過期的動作不會作用於已重建的容器上。請參閱[經審查的附加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務的所在位置
- [CLI](./cli.md) — 大多數命令皆直接對應至此處的單一方法
- [Console](./console.md) — 網頁應用程式亦使用相同的服務
