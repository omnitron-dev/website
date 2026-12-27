---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "Daemon 公開的每一個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# 服務參考 {#services-reference}

請在下方查詢[已索引原始碼](../reference/api-index.mdx)的服務 ID 與公開方法數量。用戶端可以發起哪些呼叫，取決於角色、傳輸限制以及已啟用的模組。本機管理員與已註冊的同儕節點（enrolled peer）會使用不同的服務來審查流程傳輸。[Daemon 驗證](./daemon.md#auth-flow)

您可以從網站儲存庫根目錄重新檢查此頁面，並將範例路徑替換為您另外取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

這項檢查會從 daemon 與匯入的 Titan 健康狀態服務讀取每個服務類別及其自身的 `@Public` 方法，然後與下表進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID（Netron） | 方法數 | 角色閘道（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效權限）+ admin（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 即時人工工作階段／受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer（讀取）+ operator（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（讀取）+ admin（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（歷史紀錄）+ operator（部署／回復） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer 讀取與 operator 清冊變更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operator 負責預覽圖表與提交 room 提案；管理員負責管理啟用與傳遞。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員負責準備、邀請、撤銷、傳遞並檢查接收端控制器的回執。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於同儕節點探測與回執的已註冊服務身分及傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer 清冊、operator 容器控制、受限主機與閘道器操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計使用 viewer，`readLocalLaunchLogs` 使用 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer 清冊、operator 套件組合（bundle）操作、admin 修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每個操作都會檢查其已註冊身分、簽章或儀式專用證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 即時人工工作階段／受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Viewer 讀取與檢視、operator 啟動／停止、管理員管理註冊、本機閘道器重新載入與機器憑證接收端協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 清冊、operator 測試預覽、日誌、建置與證明（attestation）、admin 清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator room 操作、輪次（turn）範圍工具以及本機連線的配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 經身分驗證的中繼（relay）統計資料 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（讀取）；operator／admin（擷取寫入） |

叢集參與功能會在控制器、背景工作節點（worker）與獨立 daemon 上公開：

| 檔案 | 服務 ID（Netron） | 方法數 | 角色閘道 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經身分驗證的讀取與管理員降級（step-down） |

加上核心監控程式（supervisor）：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱 [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Daemon 會公開其受角色保護的指標外觀（facade），並匯入 Titan 健康狀態服務：

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer／控制平面讀取（包含 `getStorageStatus`）；operator／控制平面 `flush`；admin `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，其餘 5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法都需要授權。請使用 `omnitron doctor` 檢查特定 daemon 對未經身分驗證的連線公開了哪些診斷方法，它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用不含版本後綴的 `Omnitron<Subsystem>` PascalCase 格式。`Health@1.0.0` 是唯一的例外，而且不會重新命名：該 ID 是 Netron 自帶的版本化格式，由 `@omnitron-dev/titan-health` 為每個匯入此模組的應用程式宣告，因此不屬於 Omnitron 可自行更改的範圍。查詢時請包含此後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，daemon 會記錄它實際擁有的服務 ID。該清單是本頁內容的**超集合**（superset）：受管理的應用程式會將自己的服務註冊到同一個 Netron 登錄檔中。應用程式可以在 daemon 自身的服務之外另外註冊 `TransformWorker`。出現在該清單中的名稱並不代表它一定是 daemon 服務，而未出現在本頁也並不代表有所遺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與網頁應用程式在底層正是這樣運作的。具型別的用戶端介面是從 `@omnitron-dev/omnitron/dto/services` 子路徑發佈的（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 以無型別方式查詢。

## 各服務摘要 {#per-service-summary}

以下各小節列出您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義的閾值（例如指標超過特定數值、應用程式當機 N 次等）提供警示規則與傳送功能。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 取得所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, updates})` | 修補（更新）規則 |
| `deleteRule({id})` | 移除規則 |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts()` | 目前正在觸發且尚未解決的警示 |
| `getSummary()` | 彙總計數（開啟中／已確認／已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者身分驗證、工作階段管理與 JWT 核發。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 建立工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 展延工作階段到期時間 |
| `signOut({sessionId})` | 結束並移除工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助變更密碼 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID／權杖本身即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })`——任何通過身分驗證的呼叫端皆可呼叫，且僅針對自身身分進行操作（不受 admin 角色限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

資料庫備份、還原與排程。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 單一資料庫的單次備份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 擷取單一 stack 的 `storage-objects`（需明確指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 備份所有已註冊的資料庫 |
| `createFullBackup(...)` | 包含非資料庫狀態的完整備份 |
| `listBackups({database?})` | 列出可用的備份 |
| `restoreBackup({backupId, operationId?})` | 從備份還原 |
| `deleteBackup({backupId})` | 刪除備份檔案 |
| `setSchedule({database, cron})` | 設定定期備份 |
| `getSchedule({database})` | 讀取目前的排程 |
| `listSchedules()` | 列出所有已設定的排程 |
| `getBackupStatus()` | 有效的資料庫傳輸配額、排程執行結果、下次執行時間與 stack 涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回執，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回執；若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在遺失後端擁有權後檢查保留的執行證據；絕不會重播該操作的影響 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許執行新備份的決定，同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）由 `viewer` 權限控管；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的操作 ID 不會再次執行備份或還原。在進行取消或協調（reconciliation）前，請先讀取最新回執：若修訂版本已變更，請求將遭拒絕。在完成狀態尚未確認前，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已經寫入資料庫的資料。協調作業只會觀察已記錄的執行資源；它無法從遺失的處理程序推論作業是否成功，也無法重播未經確認的操作。管理審查會記錄通過身分驗證的操作者與精確的修訂版本；它不會驗證封存檔（archive）的完整性，也不會停止執行器。有關線上／離線准入與相容執行時期需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式操作記錄的相容性存取介面。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕執行：請改用發行版本／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在進行任何變更前即拒絕：請透過堆疊工作流程選取先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版操作記錄；標籤並不代表成品證據 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式成品執行器 |

歷史策略標籤僅作為已記錄的請求保留，並不構成已實作滾動發布的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 與 SSH 探索由 Omnitron 管理的目標。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定的主機 |
| `scanAll()` | 合併掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Webapp 會訂閱此服務以取得即時 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；傳回 `subscriberId` |
| `unsubscribe()` | 移除呼叫連線所擁有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）存取。事件發布僅限常駐程式內部進行。

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

跨節點機群（fleet）操作：註冊節點、排空（drain）、設定角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／計數 |
| `registerNode(registration)` | 將節點加入機群 |
| `removeNode({nodeId})` | 移除節點 |
| `setRole({nodeId, role})` | 升級／降級節點角色 |
| `drainNode({nodeId})` | 排空節點上的工作負載 |

讀取操作（`listNodes`、`getNode`、`getSummary`）需具備 `viewer` 權限；變更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）需具備 `operator` 權限。排程器會根據自身的註冊資訊記錄本機存活性（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動健康探測 — 依需求執行 HTTP / TCP / 資料庫檢查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres / Redis 等基礎設施 |
| `checkAll()` | 完整平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清冊、容器控制與主機擁有的 ingress。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管理的容器 |
| `getConnectionInfo({service})` | 邏輯服務解析後的主機／連接埠／憑證 |
| `getContainerLogs({container, tail?})` | 追蹤單一容器的日誌尾端 |
| `startContainer({container})` | 啟動受管理的容器 |
| `stopContainer({container})` | 停止受管理的容器 |
| `removeContainer({container})` | 移除受管理的容器 |
| `reviewStack` | 檢視現有堆疊基礎設施以進行保留，而不進行協調（reconcile） |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，且不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止期間驗證並選取保留閘道器上經審查的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定 ingress 擁有權，或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 配合世代（generation）檢查發布或移除擁有者的 ingress |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期世代還原擁有者或回復接管（takeover） |
| `recoverHostIngress` | 復原中斷的 ingress 發布 |

檢視者（viewer）可讀取清冊與日誌。啟動、停止與移除容器需要操作員（operator）或管理員權限。連線詳細資訊、佈建、主機檢視與閘道器選取允許操作員、管理員以及已驗證的機器存取。Ingress 設定、接管回復與復原則需要 `admin` 或 `service_role`。服務憑證僅授予其所允許存取的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤日誌尾端 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 擴縮複本數 |
| `restartDeployment({name, namespace?})` | 滾動重啟 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中執行命令 |

由 `omnitron k8s ...` 驅動。所有方法皆需要 `admin` 權限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日誌查詢與串流。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 每個應用程式的日誌大小與輪替統計 |
| `getIngestionStats()` | 已擷取／已捨棄總計與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最後 `tail` 筆項目，依由舊到新排序（預設 100 筆） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢機制——它會傳回截至目前為止的單頁資料，而不會維持開啟的訂閱連線。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康歷史記錄或管理其軟體。請參閱[Linux 交付與復原](./cluster.md#linux-system-delivery)以了解操作順序。

| 方法分類 | 方法 |
| --------------- | ------- |
| 清冊 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 檢查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 歷史記錄 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 遠端常駐程式 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh 與遙測 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 歷史修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件包（Bundle）操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [警示傳遞演練](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被動階段（Stage）復原 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系統交付與啟用 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升級 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 受管後端滾動發布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 webapp 用於繪製綠／黃／紅可用性長條圖的運作時間長條（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 及 Shell 自動化服務。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 與穩定的呼叫端產生執行 ID 共用同一個持久執行契約（durable execution contract）。所有方法皆需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更操作必須先記錄稽核意圖（audit intent）才能生效。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 有條件地取代經審查的定義，並保留其 ID 與執行歷史記錄 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 傳回所選工作區的定義與歷史執行摘要。定義使用其目前的目標，而執行則使用准入時所記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不立即執行 |
| `startRun({runId, expectedDigest, params?})` | 僅認領一次經審查的請求，或復原其現有的收據 |
| `resumeRun({runId, expectedDigest, params?})` | 繼續經審查的檢查點，保留已完成的工作並阻擋不確定的副作用 |
| `reconcileRun({runId})` | 檢視遠端啟動收據而不進行分派，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 契約進行準備與啟動 |
| `cancelRun({runId})` | 請求取消並等待已擁有的執行完成 |
| `getRunStatus({runId})` | 取得單次執行結果，包含有界（bounded）的逐步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有界的歷史記錄摘要；不包含步驟輸出與參數 |

有關執行限制、修訂版本審查、取消與失敗復原的說明，請參閱[Xec 自動化](./automation.md)。`kind: "release"` 步驟帶有一個 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者成品識別身分以及相對於套件的編譯進入點。經過驗證的常駐擁有者（resident owner）會提供該可執行檔。每次嘗試的 `PipelineReleaseExecution` 記錄會將觀測到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[固定發行步驟](./automation.md#execute-a-pinned-release)。子程序並非針對不受信任代理程式（agent）程式碼的沙盒。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子行程中擷取啟動宣告，並持久化最後一次成功的快照。它會回傳 `refreshed` 與各應用程式的 `failures`，並在失敗時保留先前的中繼資料。`viewer` 權限的 `getTopology` 與 `getTopologyWorkspace` 會回報宣告來源、擷取時間與涵蓋率警告，而不會匯入啟動程式碼。請參閱[宣告涵蓋率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的 `viewer` 操作。它會將保留的封存檔雜湊值與位元組數與發行目錄進行比對，回報已修改的已安裝進入點與框架建置中繼資料，且絕不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準擁有者清冊鍵值，並允許人類檢視者以及已通過驗證的叢集服務身分存取。兩者皆為唯讀、受限的操作，且不包含在狀態輪詢中。請參閱[發行證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項 `viewer` 操作。它會回傳帶有時間戳記的前置條件檢查、計畫變更與明確的未驗證涵蓋範圍，且不會佈建或匯入應用程式啟動程式。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告則保留公開的專案與堆疊名稱。並行檢視者會共用正在進行中的檢查作業。請參閱[啟動前整備度](./console.md#stacks)。

專案與堆疊登錄檔提供發行檢查、帳號操作、基礎設施擁有權以及各節點生命週期收據。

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

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` 僅限管理員呼叫。若未傳入 `review`，它會針對已掛載的簽出目錄與保留容器（`operation: 'reload'` 或 `'adopt'`），預覽兩個相異的 40 字元 Git 提交之間單一 `lua/*.lua` 變更的本機工作樹閘道器重載。傳入回傳的 64 字元 SHA-256 `review` 摘要後，系統會套用該確切轉換並稽核 `project.infrastructure.reload-gateway`，同時不會記錄本機路徑、檔案內容或背景工作節點觀測結果。

`reviewGatewayPreparation` 與 `retryPublishedApplications`（兩者皆僅限管理員呼叫）會在直接閘道器上傳遭拒後協調經過審核的復原流程。`reviewGatewayPreparation` 會在主機租約下驗證兩個已安裝的應用程式樹、直接選擇器、服務世代與拒絕證據，並回傳 `{ gatewayReview }`。將 `gatewayReview` 傳遞給 `retryPublishedApplications` 會執行單一次僅限靜態資源的重試，而不會重新安裝應用程式、變更選擇器或重新載入閘道器。

`updateProject({ name, path })` 會變更已註冊的路徑位置，同時保留專案名稱、註冊歷史紀錄、已啟用堆疊設定與工作區命名空間。目錄基本名稱並非重新命名請求。將專案移至另一個發行目錄前，請先停止執行中／啟動中的堆疊。組態將於下次啟動時從新路徑重新載入。若路徑遭拒，註冊資訊將維持不變。更新時請使用不可變的發行目錄；否則可變的 `current` 符號連結可能會導致行程定義與已安裝套件識別不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受 `viewer` 管制；`startStack`、`stopStack` 與 `resumeInstalledStack` 受 `operator` 管制；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）則受 `admin` 管制。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin` 權限。這些操作持久化的是目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或設為 `false` 會在應用程式停止後移除堆疊的容器；設為 `true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是審核摘要、節點計畫與已簽署叢集許可的一部分；切換模式會使先前的審核失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入之間保留所選模式。保留模式會維持發行版本選擇，但會停用自動應用程式啟動，這點與完整停止相同。它不會新增僅限管理員的執行路徑，也不會授予 `viewer` 變更狀態的權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一密鑰 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵值（隱藏數值） |

始終受 `admin` 角色管制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待處理的同步資料 |
| `issueAlertDrill()` | 為已通過驗證的控制端在背景工作節點上將標記的測試事件排入佇列 |
| `inspectAlertDrill(ticket)` | 讀取原始工單的背景工作節點證據。兩個演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取分頁受限的保留歷史指標；需管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 針對繫結酬載的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已通過驗證的機器呼叫。僅 `service_role` 能確認已排空的批次或結算歷史證據。管理員可透過控制端上的 `OmnitronNodes.reconcileNodeMetrics` 檢查並修復紀錄。預設為檢查模式；若要修復請傳入 `restore: true`。控制端會將每個批次繫結至其已通過驗證的節點連線。所有 Console 讀取角色與已通過驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點已通過驗證的網狀網路連線，從各個從屬節點拉取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先行擷取批次；待處理項目在獲得確認前仍可供重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫問題時，請檢查待處理項目、最後一次確認紀錄、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦佇列為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照過期時，重新讀取會等待單一共用的資料蒐集作業完成。 |

網頁應用程式會使用此方法顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` 會將中繼統計資料回傳給主節點上已授權的檢視者與機器對等端。背景工作節點會使用已通過驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫。控制端會確認已提交的資料。請參閱[複寫證據](./cluster.md)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制端、背景工作節點與獨立常駐程式皆會回報其參與狀態。已納入登錄的控制端還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限歸屬、原因、持久世代、租約新鮮度、觀測到的領導者與對等節點數 |
| `stepDown()` | 在本機降級並釋放此控制端的世代 |
| `isLeader()` | 此節點是否持有經確認的新鮮租約 |

所有讀取操作皆需要 viewer / operator / admin 權限或控制平面服務身分。降級操作需要管理員權限。先前的匿名投票與心跳方法已移除。租約觀測結果並不構成對遠端副作用的隔離防護；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一區段 |
| `ingestBatch({spans})` | 批次推送多個區段 |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務 / 持續時間 / 狀態 / 時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓撲 |

## 驗證角色總覽 {#auth-role-recap}

| 角色        | 成員                               | 典型權限能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 唯讀檢視 |
| `operator`  | `operator`、`admin`                | 生命週期與擴縮容 |
| `admin`     | 僅 `admin`                         | 任意執行、自動化、SSH、關機、密鑰、角色變更 |
| 匿名        | 任何具備通訊端存取權者             | `ping` 與公開的登入／工作階段端點 |

同一服務上的不同方法可能具有不同的角色要求：
- `OmnitronAuth.signIn` 為匿名存取；`OmnitronAuth.getActiveSessions` 則需要任何已通過驗證的呼叫端（`@Public({ auth: true })`），僅對呼叫端自身的身分進行操作——不受管理員權限管制。
- `OmnitronProject.listProjects` 需要 `viewer`；`OmnitronProject.startStack` 需要 `operator`；`OmnitronProject.deleteStack` 需要 `admin`。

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

只要替換 URL（`tcp://server:9700`），相同的程式碼也能對遠端常駐程式運作。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫變更方法。** 維運人員層級的方法會改變應用程式狀態——請僅在適當的驗證機制之後公開。
- **在 RPC 上執行長時間呼叫。** 部分方法（例如部署、備份還原）可能需要執行數分鐘——請優先採用射後不理（fire-and-forget）模式（啟動執行；輪詢狀態），而非長時間佔用的 RPC。
- **向常駐程式傳送未經驗證的遙測資料。** 受管 Worker 會將複寫項目保留在其寄件匣（outbox）中。請透過已註冊的節點及其持久化回執來監控傳遞狀態。
- **將 `OmnitronSync` 視為公開 API。** 這是常駐程式之間的內部通訊管道。其介面結構可能會在不同版本之間變更而不另行通知。

## 發行與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與 `deployments`。維運人員可在啟動建置之前，使用 `previewTests` 檢查所請求專案修訂版本的測試選取項目。建置執行與產物狀態會與部署歷史分開記錄。相關工作流程請參閱[發行與驗證](./releases.md)。

`OmnitronAudit` 公開了 `available` 與 `list`，兩者皆僅限管理員存取。在將空白結果解讀為未曾發生任何操作之前，請先檢查可用性。稽核軌跡會記錄是誰請求了控制平面變更以及其執行結果。

## 主控台管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷機制，請參閱[主控台存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與受限二進位 I/O，請參閱 [SSH 工作區](./terminal.md)。這兩項服務皆註冊於主控節點（master）上；它們並非應用程式的使用者管理 API。


## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色閘道 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員 + 即時人類工作階段 / 受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 經驗證的網格服務身分 |

`OmnitronFiles` 是僅限主控節點的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證人類操作權限；變更操作與內容讀取皆須具備稽核意圖。

`OmnitronFileNode.invoke` 在每個節點上執行，且僅針對經驗證的控制平面服務對等節點接受 v1 型別化檔案協定。它實作了作業系統存取、私有暫存與持久寫入回執。它並非瀏覽器或應用程式的 RPC 代理。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受經驗證的機器憑證。`stopStack` 與 `resumeInstalledStack` 會代表維運人員協調這些操作。節點在套用變更效果前會先驗證擁有權與准入資格。在傳輸中斷後，控制器仍可取得其持久回執。

## 另請參閱 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務 + 驗證模型
- [架構](./architecture.md) — 這些服務所在的位置
- [CLI](./cli.md) — 大多數指令皆直接對應此處的一個方法
- [主控台](./console.md) — Web 應用程式使用相同的服務
