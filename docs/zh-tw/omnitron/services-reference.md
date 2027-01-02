---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "守護程序公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# 服務參考 {#services-reference}

在下方查詢[索引來源](../reference/api-index.mdx)的服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組，共同決定了用戶端可以進行哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來檢閱流程傳輸。[守護程序驗證](./daemon.md#auth-flow)

從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

該檢查會從守護程序及匯入的 Titan 健康狀態服務中讀取每個服務類別及其自身的 `@Public` 方法，然後將它們與表格進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法數 | 角色閘道（常見） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 檢視者（有效權限）+ 管理員（帳戶） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 管理員 + 即時人類工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | 檢視者（讀取 + 自己的已讀回條）+ 操作員（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 管理員 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 檢視者（讀取）+ 管理員（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 檢視者（歷史記錄）+ 操作員（部署 / 回滾） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 檢視者 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 檢視者（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | 檢視者讀取、操作員清冊與放置保留（`drainNode`/`resumeNode`）、管理員離線釋放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作員可預覽圖表並提交聊天室提案。管理員則負責管理啟用、傳遞與已讀回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞並檢查接收端控制器的回條。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 對等探測與回條所需的已註冊服務身分與傳輸准許。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 檢視者 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | 檢視者清冊與儲存觀測、操作員容器控制、控制平面儲存准許、拒絕 / 復原防護與認可確認、受限主機與閘道器動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 管理員 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 檢視者用於日誌查詢與統計資料，`service_role` 用於 `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | 檢視者清冊、操作員套件（bundle）操作、管理員修復、演練、全新 Linux 初次安裝、系統轉換、準備狀態重新驗證以及 Linux 使用者管理員配對更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每項操作皆會檢查其已註冊身分、簽章或特定儀式證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 管理員 + 即時人類工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | 檢視者讀取與停止檢閱；操作員生命週期、啟動檢閱與發佈檢查；管理員負責管理註冊、主機 / 遷移 / 放置檢閱、本機閘道器重新載入、已準備的發佈遷移、經檢閱的附加式 PostgreSQL 遷移以及機器憑證接收端通訊協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 檢視者清冊、操作員測試預覽、日誌、建置與證明（attestation）、管理員修剪與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私人本機 Unix socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作員聊天室動作、回合範圍工具與本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 管理員 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 檢視者 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`、`resetHistory`、`resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 檢視者（讀取）；操作員 / 管理員（擷取寫入） |

叢集參與功能會公開於控制器、工作節點與獨立守護程序上：

| 檔案 | 服務 ID (Netron) | 方法數 | 角色閘道 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已驗證的讀取與管理員降級讓位 |

加上核心監督程序：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[守護程序](./daemon.md#rpc-surface--omnitrondaemon-service) |

守護程序會公開其受角色保護的指標外觀（facade），並匯入 Titan 健康狀態服務：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 檢視者 / 控制平面讀取（包含 `getStorageStatus`）；操作員 / 控制平面 `flush`；管理員 `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，其餘 5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 檢查特定守護程序向未驗證連線公開了哪些診斷方法。它會將觀測到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用無版本後綴的 `Omnitron<Subsystem>` PascalCase 形式。`Health@1.0.0` 是個例外，且不會重新命名：該 ID 是 Netron 自身帶有版本的格式，由 `@omnitron-dev/titan-health` 為每個匯入此模組的應用程式宣告，因此並不屬於 Omnitron 可自行更改的範圍。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，守護程序會記錄它實際擁有的服務 ID。該清單是本頁面的**超集（superset）**：受管理的應用程式會將自己的服務註冊到同一個 Netron 登錄檔中。應用程式可以將 `TransformWorker` 與守護程序自身的服務並列註冊。清單中出現某個名稱並不代表它是守護程序服務，且該名稱未出現在本頁面也不代表有所遺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與 Web 應用程式在底層正是這樣運作的。守護程序服務的具型別用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services`（包含 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；而位於專用本機 Unix socket 上的私人內部守護程序 / guardian IPC 服務（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）則不會公開於公用守護程序匯流排上。

## 各服務摘要 {#per-service-summary}

每個子章節列出可直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 以及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作人員定義之閾值（例如指標超過數值、應用程式當機 N 次等）的警示規則與傳遞機制。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 取得所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, expectedRevision?, ...})` | 修補規則（選用的 `expectedRevision` 用於防止並行編輯衝突） |
| `deleteRule({id, expectedRevision?})` | 移除規則（含選用 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId})` | 標記為已確認（確認者由已驗證的連線工作階段推導而得） |
| `getActiveAlerts({limit?, inboxFor?})` | 目前正在觸發且尚未解決的警示（傳入 `inboxFor` 可投影個別使用者的已讀狀態） |
| `markNotificationsRead({inboxFor, ids})` | 持久化儲存個別使用者的警示收件匣已讀回條（`viewer`+） |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、連線工作階段管理、JWT 核發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始連線工作階段；回傳 JWT + 工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 更新工作階段到期時間 |
| `signOut({sessionId})` | 結束工作階段 |
| `getActiveSessions()` | 列出呼叫端自己的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID / 權杖即為憑證）。`getActiveSessions` 與 `changePassword` 為 `@Public({ auth: true })` —— 任何已驗證的呼叫端皆可針對自身身分執行操作（不受管理員權限閘控）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 效果 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一堆疊的 `storage-objects`（明確指定貯體）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 完整備份，包含非資料庫狀態 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸預算、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回條，包含已檢閱的未知備份 |
| `getOperation({id})` | 讀取保留的操作回條，若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消經檢閱之確切操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端失去擁有權後檢查保留的執行證據；絕不會重播其效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許執行新備份的決定，同時保留未知結果與還原限制；自 0.4.13 版起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 權限閘控；所有變更操作皆需要 `admin` 權限。

一個操作 ID 識別單一次嘗試；重複使用該 ID 不會再次執行備份或還原。在取消或核對前請先讀取最新的回條：若修訂版本已變更將會遭到拒絕。當完成狀態尚未確認時，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原操作已寫入資料庫的資料。核對僅會觀察已記錄的執行資源；它無法從遺失的行程推斷成功，也無法重播未經確認的操作。管理員檢閱會記錄已驗證的操作人員與確切的修訂版本；它不會為封存檔提供認證，也不會停止執行器。有關線上 / 離線准入條件與相容執行時期需求，請參閱[未知備份檢閱](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式操作紀錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本 / 堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更前即拒絕：請透過堆疊工作流程選擇先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作紀錄；標籤並非產物證據 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式產物執行器 |

歷史策略標籤僅作為已記錄的請求保留，並不代表已實作的部署推出證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索由 Omnitron 管理的目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定的主機 |
| `scanAll()` | 合併掃描 |

由 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨行程事件匯流排。Web 應用程式會訂閱此處以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；回傳 `subscriberId` |
| `unsubscribe()` | 取消呼叫端連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者存取。事件發布為守護程式內部操作。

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

跨節點叢集操作：註冊節點、清空、設定角色。

| 方法 | 效果 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀況 / 計數 |
| `registerNode(registration)` | 將節點加入叢集 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升格 / 降格節點 |
| `drainNode({nodeId})` | 設定端點配置保留（`{ success, drainRevision }`）；執行中的行程仍會保持運作 |
| `resumeNode({nodeId, drainRevision})` | 當節點具備新鮮的心跳信號（`<= 30s`）且 `drainRevision` 相符時，清除配置保留（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除離線節點上的配置保留並將其標記為離線（`admin`） |

讀取操作（`listNodes`、`getNode`、`getSummary`）受 `viewer` 權限閘控；清冊更新與配置保留操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）受 `operator` 權限閘控；`releaseOfflineNode` 則需要 `admin` 權限。排程器會依據自身註冊資訊記錄本機活躍狀態。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動式健康探測 —— 隨需執行 HTTP / TCP / DB 檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres / Redis 等基礎設施 |
| `checkAll()` | 完整平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機擁有的入口（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers({owner?}?)` | 所有受管理的容器（選用的 `owner` 篩選條件） |
| `getConnectionInfo({service, project?, stack?})` | 已解析的邏輯服務主機 / 連接埠 / 憑證 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 追蹤讀取單一容器的日誌 |
| `startContainer({container, expectedContainerId?})` | 啟動受管理的容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管理的容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管理的容器（`ManagedContainerTarget`） |
| `reviewStack` | 檢查現有堆疊基礎設施以進行保留，但不執行協調 |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢查基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止狀態下，於保留的閘道上驗證並選擇經檢閱的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口擁有權，或讀取已設定 / 觀察到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢查提議的變更並驗證發布輸入參數 |
| `applyHostIngress` / `removeHostIngress` | 配合世代檢查發布或移除擁有者的入口 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期世代還原擁有者或復原接管操作 |
| `recoverHostIngress` | 復原中斷的入口發布 |
| `observeStorage` / `storageActivity` | 讀取本機儲存空間餘裕、掛載限制（`readyDecline?`、`commitReceipts?`）以及作用中 / 已暫停的儲存批次保留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | 針對有界控制平面儲存批次票券（`CONTROL_PLANE_ROLES`）進行檢查、防護未經核准的拒絕或獨占復原工作階段、保留、提交、結算並確認保留的提交回條；`storageStatus(scope)` 接受選用的 `declineId`、`headroom`、`commitKey` 與 `commitSuccessor`（`StorageStatusRequest`），並回報 `headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard`、`declineAfterMs`、`recoveryPermitDigest`、`recoveryAcquiredMs`、`outstandingRetainCommit` 與 `commitReceipt`；`guardStorageDecline` 可防止過時的控制器在發生未經核准的拒絕後接受第二次寫入；`guardStorageRecovery` / `readStorageRecovery` 為每個範圍指派並釋放單一後繼復原工作階段；`acknowledgeStorageCommit` 會在完成本機確認後釋放保留的 `retainCommit: true` 結算插槽；支援 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 繫結（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、寫入後即時 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及透過 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` 進行未認領撤回 |

檢視者可讀取清冊與日誌。啟動、停止與移除容器需要操作人員或管理員權限。連線詳細資訊、佈建、主機檢查與閘道選擇允許操作人員、管理員與已驗證的機器存取。入口設定、接管復原與復原操作需要 `admin` 或 `service_role` 權限。服務憑證僅會授予其所允許存取的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤尾端日誌 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮規模 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行指令 |

由 `omnitron k8s ...` 驅動。每個方法都需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 效果 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替統計資訊 |
| `getIngestionStats()` | 擷取／丟棄總數與緩衝區深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 最新的 `tail` 筆項目，由舊到新排列（預設 100 筆） |
| `readLocalLaunchLogs({handles, ...})` | 為已確認的 handle 與啟動時間窗分頁讀取接收端本地 `logs` 資料庫資料列（`nodeId IS NULL`）（`service_role`） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選條件為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢機制——它會回傳截至目前時間點的一頁結果，而不會維持開啟的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康狀況歷史紀錄或管理其軟體。操作順序請參閱 [Linux 交付與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 資源清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史紀錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端常駐程式 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史修復（管理員） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警交付演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 初始 Linux 安裝（管理員） | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})`（`InitialNodeInstall`；需要乾淨的控制器建置版本並會稽核 `node.initial.<phase>`） |
| 系統交付與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| 使用者管理員配對更新（管理員） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公開 `preflightSelectionRevision`） |

包含 Web 應用程式用來繪製綠／黃／紅可用性狀態條的正常運行時間條機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本地 MCP 共用的 Xec 與 shell 自動化服務。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由呼叫端產生的穩定執行 ID 共用同一套持久執行合約。所有方法皆需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須在生效前先記錄稽核意圖。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地替換經審查的定義，同時保留其 ID 與執行歷史紀錄 |
| `getPipeline({id, workspace?})` | 讀取單一管線、其修訂版本與有條件更新能力 |
| `listPipelines(query?)` | 列出已註冊的定義（可選的分頁／篩選查詢） |
| `listWorkspace({project, stack?, limit?})` | 回傳所選工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行紀錄則使用在准入時記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不立即執行 |
| `startRun({runId, expectedDigest, params?})` | 單次認領經審查的請求，或復原其現有的收據 |
| `resumeRun({runId, expectedDigest, params?})` | 從經審查的檢查點繼續執行，保留已完成的工作並阻擋不確定的副作用 |
| `reconcileRun({runId})` | 在不進行派送的情況下檢查遠端啟動收據，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 合約進行準備與啟動 |
| `cancelRun({runId})` | 請求取消並等待所屬執行結束，回傳 `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | 單次執行狀態，包含有界的單步驟輸出、`remoteOutcome?: 'completed' \| 'unconfirmed'` 與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有界的歷史執行摘要；不包含步驟輸出與參數 |
| `inspectPhysicalRestore({project, stack, ...})` | 檢查實體 PostgreSQL 還原演練及其記錄的證據 |

有關執行限制、修訂版本審查、取消與失敗復原，請參閱 [Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產生端構件識別資訊，以及相對於套件的已編譯進入點。執行檔由經過驗證的常駐擁有者提供。每次嘗試的 `PipelineReleaseExecution` 紀錄會將觀察到的安裝與擁有者證據與已儲存的定義分開保存。請參閱 [固定發行版本步驟](./automation.md#execute-a-pinned-release)。子處理程序並非供不受信任的代理程式碼使用的沙盒。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子處理程序中擷取啟動宣告，並將最近一次成功的快照持久化保存。它會回傳 `refreshed` 與各應用程式的 `failures`，並在失敗時保留先前的詮釋資料。檢視者呼叫 `getTopology` 與 `getTopologyWorkspace` 時，會回報宣告來源、擷取時間與涵蓋範圍警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋範圍](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是明確的檢視者操作。它會將保留的封存檔雜湊值與位元組數與版本目錄進行比對，回報已修改的已安裝進入點及框架建置詮釋資料，且永遠不會建立啟動收據。其節點端對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清單索引鍵，並允許人類讀者與已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限，且不會出現在狀態輪詢中。請參閱[版本證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會回傳附帶時間戳記的先決條件檢查、規劃的變更以及明確的未驗證涵蓋範圍，且不會佈建或匯入應用程式啟動程式。匯入的組態名稱會解析為與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用一個進行中的檢查。請參閱[啟動前就緒檢查](./console.md#stacks)。

專案與堆疊登錄檔提供版本檢查、帳號操作、基礎設施擁有權與各節點的生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓撲 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清單 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳號 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 版本準備 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 移轉與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 與 `migrateRelease`（僅限管理員）會針對保留的 PostgreSQL 繫結檢閱並執行已準備的本機版本移轉，並附帶各程式帳本（會被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒絕）。`dispatchReviewedRelease`（僅限管理員）會為可恢復的版本派發繫結單次使用的控制器嘗試計數器；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；而 `stackMaintenance` 額外支援搭配 `userHold` 的已檢閱使用者配對維護動作 `'review' | 'hold' | 'verify' | 'release'`（回傳 `UserMaintenanceReceipt` 與 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 僅限管理員呼叫。未傳入 `review` 時，它會針對已掛載的檢出目錄與保留的容器，預覽兩個不同 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重載（`operation: 'reload'` 或 `'adopt'`）。傳入 `retainedStop`（已停用本機堆疊上目前已完成 `--keep-infrastructure` 停止的小寫 v4 UUID）可檢閱冷檢出閘道器，而不啟動應用程式（`savedStart: null`、`launch: 'separate-review-required'`）。傳入回傳的 64 字元 SHA-256 `review` 摘要會套用該確切轉換並稽核 `project.infrastructure.reload-gateway`（若有 `retainedStop` 則一併包含），且不會記錄本機路徑、檔案內容或背景工作程式觀測值。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員）用於協調在直接閘道器上傳遭拒後的已檢閱復原作業。`reviewGatewayPreparation` 會在主機租約下驗證兩份已安裝的應用程式樹、直接選擇器、服務世代與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳遞給 `retryPublishedApplications` 會執行單一次僅限靜態檔案的重試，而不會重新安裝應用程式、變更選擇器或重載閘道器。

`updateProject({ name, path })` 會變更已註冊的位置，同時保留專案名稱、登錄歷史記錄、已啟用堆疊設定與工作區命名空間。目錄基底名稱並非重新命名請求。在將專案移至另一個版本目錄之前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。遭拒的路徑會使登錄保持不變。請使用不可變的版本目錄進行更新；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 管制；`startStack`、`stopStack` 與 `resumeInstalledStack` 受 `operator` 管制；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受 `admin` 管制。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 權限。它們保存的是目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或傳入 `false` 會在應用程式停止後移除堆疊的容器；`true` 則會保留這些容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是檢閱摘要、節點計畫與已簽署叢集許可的一部分；切換該模式會使檢閱失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入之間保留所選模式。如同完整停止一樣，保留模式會維持版本選擇，但會停用自動應用程式啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密機密 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一項目 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出索引鍵（隱藏數值） |
| `generate({key, bytes?, encoding?})` | 產生並儲存隨機機密，但不回傳其明文 |
| `copy({from, to})` | 在保存庫索引鍵之間複製機密，而不揭露其明文 |

一律受 `admin` 角色管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨背景服務狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制器在背景工作節點上將標記的測試事件排入佇列 |
| `inspectAlertDrill(ticket)` | 讀取原始工單的背景工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 確認呼叫端已持久接管哪些資料 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限分頁的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 根據繫結酬載的資料庫證明結算保留的證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已排空的批次或結算歷史證據。管理員透過控制器上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設行為為檢查；若要進行修復請傳入 `restore: true`。控制器會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點已驗證的網狀連線，從每個從節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 之前擷取批次；待處理項目在獲得確認前仍可供重試。遭拒的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫問題時，請檢查待處理項目、上次確認記錄、節點可達性以及網狀網路日誌。無法取得讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清單。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的背景服務。當快取的快照過期時，全新讀取會等待單一次共用的資料收集；傳入 `{ fresh: true, section: 'disks' }` 可取得輕量的 `DiskSnapshot`。 |

Web 應用程式使用此方法顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 主控端上供已授權讀取者與機器對等節點存取的中繼統計資訊 |
| `previewReset({ scope })` | `admin` | 預覽受影響的資料表大小（`TelemetryResetPreview`）並核發有效期限為 2 分鐘的單次使用審查 UUID |
| `resetHistory({ scope, review })` | `admin` | 驗證綁定的審查、清空所選資料表，並在單一交易中提交 `telemetry.reset` 稽核收據（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在確認回覆遺失後查詢已提交的 `TelemetryResetResult`（或 `null`） |

背景工作節點使用經過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫；控制器會確認已提交的資料（請參閱[複寫證據](./cluster.md)）。

重設作業需要已啟用稽核儲存的 PostgreSQL 控制器（背景工作節點／從屬節點與僅使用 SQLite 的守護程式會拒絕這些作業）。每項審查皆會綁定至呼叫端的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及資料庫／資料表識別資訊（`oid` 與 `pg_relation_filenode`），於 120 秒後過期，並在資料庫執行開始前消耗完畢。

共用 DTO 與執行時期型別防護匯出自 `@omnitron-dev/omnitron/dto/services`：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 與 `isTelemetryResetResult`。請參閱 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 與[重設遙測歷史紀錄](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、背景工作節點與獨立守護程式都會回報其參與狀態。已註冊的控制器還會額外回報其 PostgreSQL 租約。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 權限、原因、持久時期（epoch）、租約新鮮度、觀測到的領導節點與對等節點數量 |
| `stepDown()` | 在本地端降級並釋放此控制器的時期（epoch） |
| `isLeader()` | 此節點是否持有經確認的新鮮租約 |

所有讀取操作皆需要 viewer／operator／admin 角色或控制平面服務身分。卸任（step-down）則需要管理員權限。先前的匿名投票與心跳方法皆已移除。租約觀測並不能作為遠端副作用的隔離柵欄；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤紀錄 |
| `queryTraces(filter)` | 依服務／操作／持續時間／標籤／時間範圍進行篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色摘要 {#auth-role-recap}

| 角色        | 成員                               | 典型權限能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 唯讀檢視 |
| `operator`  | `operator`, `admin`                | 生命週期與擴縮操作 |
| `admin`     | 僅限 `admin`                       | 任意執行、自動化、SSH、關機、機密資訊、角色變更 |
| 匿名        | 任何具備通訊端存取權者             | `ping` 與公開登入／工作階段端點 |

同一服務上的不同方法可能具有不同的角色要求：
- `OmnitronAuth.signIn` 允許匿名存取；
  `OmnitronAuth.getActiveSessions` 需要任何已驗證的呼叫端
  （`@Public({ auth: true })`），且僅針對呼叫端自身的身分進行操作
  ——而非限制僅限管理員存取。
- `OmnitronProject.listProjects` 需要 viewer 權限；
  `OmnitronProject.startStack` 需要 operator 權限；`OmnitronProject.deleteStack`
  需要 admin 權限。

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

只要替換 URL（`tcp://server:9700`），相同的程式碼即可對遠端守護程式運作。`@omnitron-dev/omnitron/dto/services` 亦匯出共用的控制平面輔助函式，包括 `isLostRpcAcknowledgement`（用於區分不明確的傳輸遺失與已確認的 RPC 拒絕）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 與 `projectStarterOptions`。

### 僅限請求的啟動宣告 — `defineRequestOnly` {#define-request-only}

當封裝的啟動成品必須在偏移後的連接埠上接受請求，同時將具副作用的背景任務延遲至明確驗證通過後才執行時，請從 `@omnitron-dev/omnitron` 使用 `defineRequestOnly(input, spec)` 匯出其定義（`RequestOnlyDefinition`、`RequestOnlySpec`）。此函式會過濾掉沒有監聽連接埠或公開拓撲的純背景模組、套用 `spec.portOffset`，並封存生命週期鉤子，使中繼資料讀取程式與一般程序擁有者不會意外啟動已延遲的背景工作單元。

## 反模式 {#anti-patterns}

- **在未經 RBAC 的情況下透過公開 TCP 平面呼叫變更狀態的方法。** Operator 等級的方法會變更應用程式狀態——請務必僅在適當的驗證保護下公開。
- **在 RPC 上執行長時間執行的呼叫。** 部分方法（部署、備份還原）可能需要數分鐘才能完成——請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至守護程式。** 受管理的背景工作節點會將複寫項目保留在其寄件匣中。請透過已註冊的節點及其持久化收據來監控傳送狀態。
- **將 `OmnitronSync` 視為公開 API。** 它是守護程式對守護程式之間的內部基礎通訊管線，其結構可能會在版本之間變更而不另行通知。

## 發布與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments` 方法。操作人員可在啟動建置前使用 `previewTests` 檢視所請求專案修訂版本的測試選取範圍；`projectCommit` 與 `testBase` 皆接受完整小寫 40 字元 SHA-1 或 64 字元 SHA-256 Git OID，且必須採用相同的物件格式。`prune`（僅限管理員）接受可選的 `project` 範圍參數，會保護作用中的堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及背景工作節點或取用端證據）與稽核歷史紀錄，拒絕舊版的 `apply: true`，並在刪除成品前要求提供其預覽所傳回的 64 字元十六進位 `review` 摘要。在控制器的預設私有發布儲存區中（當未設定 `OMNITRON_RELEASES_DIR` 且沒有進行中或排隊中的建置時），已確認的應用程式部署亦會自動淘汰未被引用的過時應用程式封存檔，同時保留回滾目標、`statics/` 閘道路徑、資訊清單識別與準備日誌（並記錄 `release.retention.archived` 或 `release.retention.deferred` 稽核項目）。建置執行與成品狀態與部署歷史紀錄各自獨立。工作流程請參閱[發布與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list` 方法，兩者皆僅限管理員存取。在將空白結果解讀為未發生任何操作的證明之前，請先檢查可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷機制，請參閱 [Console 存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩個服務皆註冊於主控端上；它們並非應用程式的使用者管理 API。

## 其他守護程式服務方法 {#additional-daemon-service-methods}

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員＋即時人類工作階段／受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 經驗證的網格服務身分 |

`OmnitronFiles` 是僅限主控端的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類權限；變更操作與內容讀取皆須具備稽核意圖。

`OmnitronFileNode` 執行於各個節點上，並專為經過驗證的控制平面服務對等節點（`service_role`）公開 `invoke`（用於作業系統存取、私有暫存區與持久寫入收據的 v1 強型別檔案通訊協定）以及 `confirmArchiveRetirement`（僅限從屬節點的接收方通知，用於在確認發布升級後驗證已淘汰的傳輸封存檔）。它並非瀏覽器或應用程式 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收方停止、恢復、路由與交接操作僅接受經過驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表操作人員協調這些操作。節點在套用副作用前會先驗證擁有權與准入資格。在發生傳輸中斷後，控制器仍可取得其持久化收據。

`OmnitronProject` 亦透過六個方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）協調經過審查的增量式 PostgreSQL 遷移，並將寫入端隔離與持久結果保存委派給接收方獨立的本地端 Unix socket 服務 `OmnitronPreservedDataOwner`（來自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 與 `OmnitronAlerts.markNotificationsRead` 一同公開了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），透過 Netron 同步私有收件匣的已讀收據（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器變更操作會接受 `ManagedContainerTarget`（`expectedContainerId`），以確保過時的操作無法作用於已重建的容器上。請參閱[經審查的增量式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另請參閱 {#see-also}

- [守護程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務所在的位置
- [CLI](./cli.md) — 大多數命令皆直接對應至此處的某個方法
- [Console](./console.md) — Web 應用程式使用相同的服務
