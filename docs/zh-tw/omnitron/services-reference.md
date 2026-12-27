---
sidebar_position: 6
id: "zh-tw/omnitron/services-reference"
slug: "/zh-tw/docs/omnitron/services-reference"
title: "服務參考"
description: "常駐程式公開的每個 RPC 服務——名稱、方法與角色。"
locale: "zh-tw"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# 服務參考 {#services-reference}

請在下方的[索引原始碼](../reference/api-index.mdx)中查詢服務 ID 與公開方法數量。角色、傳輸限制以及已啟用的模組決定了用戶端可以發起哪些呼叫。本機管理員與已註冊的對等節點會使用不同的服務來審查流程傳輸。[常駐程式驗證](./daemon.md#auth-flow)

請從網站存放庫根目錄重新檢查此頁面，並將範例路徑替換為您另行取得的 Omni 原始碼簽出路徑：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

此檢查會從常駐程式與匯入的 Titan 健康檢查服務中讀取每個服務類別及其自有的 `@Public` 方法，然後將其與下表進行比對。請參閱[原始碼簽出說明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面讀取（狀態）；本機 Unix 管理員（控制位址與 Console 發佈） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 檢視者（有效權限）+ 管理員（帳號） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | 檢視者（讀取）+ 操作員（變更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 管理員 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 個 allowAnonymous；2 個須經驗證） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 檢視者（讀取）+ 管理員（變更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 檢視者（歷史紀錄）+ 操作員（部署/回溯） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 檢視者 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 檢視者（訂閱、取消訂閱、統計資料） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | 檢視者讀取與操作員清冊變更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | 操作員預覽圖形並提交空間提案；管理員管理啟用與傳遞。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理員準備、邀請、撤銷、傳遞並檢查接收端控制器的回執。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用於對等探測與回執的已註冊服務身分與傳輸准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 檢視者 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | 檢視者清冊、操作員容器控制、受限主機與閘道動作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 管理員 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日誌查詢與統計資料為檢視者，`readLocalLaunchLogs` 為 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | 檢視者清冊、操作員套件包操作、管理員修復、演練與系統轉換 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每個操作皆會檢查其已註冊身分、簽章或特定儀式證明。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 管理員 + 即時人工工作階段 / 受信任的本機 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | 檢視者讀取與審查、操作員啟動/停止、管理員管理註冊、機器憑證執行接收端通訊協定 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 檢視者清冊、操作員測試預覽、日誌、建置與證明、管理員清理與覆寫 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 透過私有本機 Unix Socket 的執行個體管理員。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作員空間動作、回合範圍工具與本機連線配接器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 管理員 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面讀取、受限修復與僅限機器的演練操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 檢視者 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | 經驗證的中繼統計資料 |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 檢視者（讀取）；操作員/管理員（擷取寫入） |

叢集參與功能公開於控制器、工作節點與獨立常駐程式上：

| 檔案 | 服務 ID (Netron) | 方法數 | 角色限制 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 經驗證的讀取與管理員卸任 |

加上核心監督程式：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——請參閱[常駐程式](./daemon.md#rpc-surface--omnitrondaemon-service) |

常駐程式公開其受角色保護的指標外觀，並匯入 Titan 健康檢查服務：

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 檢視者/控制平面讀取（包含 `getStorageStatus`）；操作員/控制平面 `flush`；管理員 `cleanup` 與 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公開的 `live` 與 `ready`，5 個詳細方法需要控制平面讀取權限 |

`OmnitronMetrics` 的每個方法皆需要授權。請使用 `omnitron doctor` 檢查特定常駐程式對未經驗證的連線公開了哪些診斷方法。它會將觀察到的公開範圍回報為 `auth.anonymous-surface`。

## 命名慣例 {#naming-convention}

大多數服務 ID 採用 `Omnitron<Subsystem>` 的 PascalCase 格式，不帶版本後綴。`Health@1.0.0` 是例外，且不會重新命名：該 ID 是 Netron 自有的版本化形式，由 `@omnitron-dev/titan-health` 為每個匯入此模組的應用程式宣告，因此並不屬於 Omnitron 可更改的範圍。查詢時請包含該後綴。

## `availableServices` 列出的內容 {#what-availableservices-lists}

當 `query_interface` 失敗時，常駐程式會記錄其確實擁有的 ID。該清單是本頁內容的**超集**（superset）：受管理的應用程式會將其自身的服務註冊到同一個 Netron 註冊表中。應用程式可以將 `TransformWorker` 與常駐程式自身的服務一同註冊。名稱出現在該清單中並不代表它是常駐程式服務，而它未出現在本頁中也不代表有所遺漏。

透過 Netron 的標準介面機制查詢服務：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 與 Web 應用程式在底層正是這樣運作的。具型別的用戶端介面發佈於 `@omnitron-dev/omnitron/dto/services` 子路徑（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服務則可透過 `queryInterface(serviceId)` 進行無型別查詢。

## 各服務摘要 {#per-service-summary}

每個子章節皆列出了您可以直接呼叫的方法。如需完整的參數與回傳型別，請參閱 `src/services/<name>.rpc-service.ts` 及其匯入的 `src/shared/dto/` 型別。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

針對操作員定義閾值（指標超過數值、應用程式當機 N 次等）的警示規則與發送。

| 方法 | 效果 |
| ------ | ------ |
| `getRules()` | 所有警示規則 |
| `createRule(...)` | 定義新規則 |
| `updateRule({id, updates})` | 修補更新規則 |
| `deleteRule({id})` | 移除規則 |
| `getEvents({ruleId?, status?, limit?})` | 已觸發的警示事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 標記為已確認 |
| `getActiveAlerts()` | 目前正在觸發且尚未解決的警示 |
| `getSummary()` | 彙總計數（開啟 / 已確認 / 已解決） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

使用者驗證、工作階段管理與 JWT 核發。

| 方法 | 效果 |
| ------ | ------ |
| `signIn(credentials)` | 開始工作階段；回傳 JWT 與工作階段 ID |
| `validateToken({token})` | 驗證 JWT；回傳宣告（claims） |
| `validateSession({sessionId})` | 驗證工作階段 ID |
| `refreshSession({sessionId})` | 更新工作階段過期時間 |
| `signOut({sessionId})` | 捨棄工作階段 |
| `getActiveSessions()` | 列出呼叫端自身的作用中工作階段 |
| `changePassword({oldPassword, newPassword})` | 自助式密碼變更 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 與 `signOut` 皆為 `allowAnonymous`（工作階段 ID / 權杖即為憑證）。`getActiveSessions` 與 `changePassword` 則為 `@Public({ auth: true })`——任何經驗證的呼叫端皆可對其自身身分執行操作（不受限於管理員權限）。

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
| `getBackupStatus()` | 有效的資料庫傳輸預算、排程結果、下次執行時間與堆疊涵蓋範圍 |
| `removeSchedule({database})` | 移除排程 |
| `listOperations()` | 待處理的備份與還原回執，包含已審查的未知備份 |
| `getOperation({id})` | 讀取保留的操作回執；若不存在則回傳 `null` |
| `cancelOperation({id, revision})` | 請求取消所審查的精確操作修訂版本 |
| `reconcileOperation({id, revision})` | 在後端擁有權遺失後檢視保留的執行證據；絕不重播該操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 記錄管理員允許執行新備份的決定，同時保留未知結果與還原限制；自 0.4.13 起提供 |

由 `omnitron backup` 命令驅動。讀取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受限於 `viewer` 權限；所有變更操作皆需要 `admin` 權限。

操作 ID 用於識別單次嘗試；重複使用相同的 ID 不會再次執行備份或還原。在取消或協調（reconciliation）之前，請先讀取最新的回執：修訂版本若已變更，請求將會遭到拒絕。在完成狀態尚未確認前，取消操作可能會回傳 `cancelling` 或 `unknown`，且不會復原還原作業已經寫入資料庫的變更。協調操作僅觀察已記錄的執行資源；它無法從遺失的處理程序中推斷成功與否，也無法重播未確認的操作。管理員審查會記錄經驗證的操作者與精確的修訂版本；它不會驗證封存檔的完整性，也不會停止執行器。有關線上／離線准入與相容執行時期的需求，請參閱[未知備份審查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

舊版單一應用程式作業紀錄的相容性存取。

| 方法 | 效果 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒絕：請改用發行／堆疊部署工作流程 |
| `rollback({app, deployedBy?})` | 在任何變更之前即拒絕；請透過堆疊工作流程選擇先前的發行版本 |
| `getHistory({app?, limit?})` | 保留的舊版作業紀錄；標籤並非構件（artifact）證據 |
| `listDeployableApps()` | 空清單：未安裝單一應用程式的構件執行器 |

歷史策略標籤僅作為已記錄的請求保留，並非已實作部署推出（rollout）的證據。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

探索跨 Docker 與 SSH 的 Omnitron 受管目標。

| 方法 | 效果 |
| ------ | ------ |
| `discoverContainers()` | 掃描本機 Docker |
| `discoverNodes({hosts})` | 透過 SSH 掃描指定的主機 |
| `scanAll()` | 合併掃描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

透過 Netron 運作的跨程序事件匯流排。Web 應用程式會訂閱此處以取得即時 UI 更新。

| 方法 | 效果 |
| ------ | ------ |
| `subscribe({channels, ...})` | 註冊訂閱者；傳回 `subscriberId` |
| `unsubscribe()` | 移除呼叫連線所持有的訂閱 |
| `getStats()` | 訂閱者數量 |

這三個方法皆允許檢視者（viewer）存取。發布僅限於背景服務（daemon）內部。

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

跨節點機隊（fleet）作業：註冊節點、排空（drain）、設定角色。

| 方法 | 效果 |
| ------ | ------ |
| `listNodes()` | 所有已註冊的節點 |
| `getNode({nodeId})` | 檢視單一節點 |
| `getSummary()` | 彙總健康狀態／數量 |
| `registerNode(registration)` | 將節點加入機隊 |
| `removeNode({nodeId})` | 移除 |
| `setRole({nodeId, role})` | 升級／降級節點 |
| `drainNode({nodeId})` | 將工作負載從節點排空 |

讀取（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 權限；變更（`registerNode`、`removeNode`、`setRole`、`drainNode`）則需要 `operator` 權限。排程器會根據自身的註冊資訊記錄本機存活性（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主動式健康探針 — 依需求執行 HTTP／TCP／資料庫檢查。

| 方法 | 效果 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探測單一應用程式 |
| `checkApps()` | 探測所有應用程式 |
| `checkInfrastructure()` | 探測 Postgres／Redis 等基礎設施 |
| `checkAll()` | 完整的平台健康報告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已佈建的基礎設施清單、容器控制以及主機持有的入口（ingress）。

| 方法 | 效果 |
| ------ | ------ |
| `getState()` | 完整基礎設施狀態（容器、環境變數、網路） |
| `listContainers()` | 所有受管容器 |
| `getConnectionInfo({service})` | 邏輯服務解析後的主機／連接埠／憑證 |
| `getContainerLogs({container, tail?})` | 追蹤（tail）單一容器的日誌 |
| `startContainer({container})` | 啟動受管容器 |
| `stopContainer({container})` | 停止受管容器 |
| `removeContainer({container})` | 移除受管容器 |
| `reviewStack` | 檢視現有堆疊基礎設施以評估保留狀態，但不進行協調（reconcile） |
| `provisionStack` / `inspectHostServices` | 在執行主機上協調或檢視基礎設施 |
| `observeHostStartup` | 輪詢選定的主機單元，不讀取命令列、日誌或憑證 |
| `selectGatewayModule` | 在接收端停止的狀態下，驗證並選取保留閘道上已檢閱的 Lua 模組 |
| `configureHostIngress` / `getHostIngress` | 設定入口擁有權，或讀取已設定／觀測到的狀態 |
| `checkHostIngress` / `validateHostIngress` | 檢視擬議的變更並驗證發布輸入 |
| `applyHostIngress` / `removeHostIngress` | 搭配世代（generation）檢查以發布或移除擁有者的入口 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用預期的世代來還原擁有者或復原接管 |
| `recoverHostIngress` | 復原中斷的入口發布 |

檢視者可讀取清單與日誌。啟動、停止與移除容器需要操作員（operator）或管理員（administrator）權限。連線詳細資訊、佈建、主機檢視與閘道選取允許操作員、管理員以及已驗證的機器存取。入口設定、接管復原與復原作業需要 `admin` 或 `service_role` 權限。服務憑證僅授予明確允許其存取的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 整合。

| 方法 | 效果 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 取得單一 Pod |
| `deletePod({name, namespace?})` | 刪除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追蹤日誌 |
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
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 篩選日誌 |
| `getLogStats()` | 各應用程式的日誌大小與輪替（rotation）統計 |
| `getIngestionStats()` | 擷取／捨棄總數與緩衝區深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 最新的 `tail` 筆項目，由舊到新排序（預設為 100） |

`omnitron logs` 會呼叫 `queryLogs` 或 `streamLogs`。請注意，全文篩選參數為 `search` 而非 `grep`，且 `streamLogs` 屬於輪詢（poll）機制 — 它會傳回截至目前為止的分頁，並不會保持訂閱開啟。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 來檢查已註冊的機器、檢視其健康歷史紀錄或管理其軟體。作業順序請參閱[Linux 交付與復原](./cluster.md#linux-system-delivery)。

| 方法類別 | 方法 |
| --------------- | ------- |
| 清單 | `listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode` |
| 檢查 | `checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck` |
| 歷史紀錄 | `getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries` |
| 其他 | `listSshKeys`、`getCheckConfig`、`setCheckConfig`、`getHistoryConfig` |
| 遠端背景服務 | `getNodeDaemonStatus`、`getNodeDaemonHealth`、`getNodeDaemonMetrics`、`getNodeSystemSnapshot`、`getNodeClusterState` |
| 網狀網路與遙測 | `getMeshStatus`、`getNodeRelayStats`、`getNodeSyncStatus`、`getNodeIndicators` |
| 歷史修復（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 套件組合（Bundle）作業 | `installBundleOnNode`、`activateBundleOnNode`、`recoverBundleOnNode`、`publishStaticAssets` |
| [警示交付演練](./observability.md#alert-drill) | `startAlertDrill`、`inspectAlertDrill` |
| 被動階段復原 | `inspectLegacyStageFence`、`recoverLegacyStageFence` |
| 系統交付與啟用 | `getSystemDeliveryRecipient`、`deliverSystemReceiver`、`deliverSystemInputs`、`transitionSystemPair` |
| 升級 | `planUpgrade`、`upgradeNode`、`upgradeNodes`、`getUpgradeProgress`、`cancelUpgrade` |
| 受管後端推出 | `listKernelBuilds`、`planKernelRollout`、`startKernelRollout`、`getKernelRollout`、`reconcileKernelRollout`、`reconcileSupersededKernelRollout` |

包含 Web 應用程式用來繪製綠／黃／紅可用性長條圖的運作時間長條圖（uptime-bar）機制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 與本機 MCP 共用的 Xec 與 Shell 自動化。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及穩定的呼叫端產生執行 ID 共用單一可持續執行契約（durable execution contract）。所有方法皆需要 `admin` 權限；人類工作階段會在服務邊界重新驗證。變更作業在生效前必須先記錄稽核意圖（audit intent）。

| 方法 | 效果 |
| ------ | ------ |
| `createPipeline(definition)` | 定義管線 |
| `updatePipeline({id, definition, expectedRevision})` | 在條件符合時取代已檢閱的定義，保留其 ID 與執行歷史紀錄 |
| `getPipeline({id})` | 讀取單一管線、其修訂版本與條件式更新能力 |
| `listPipelines()` | 列出所有已註冊的定義 |
| `listWorkspace({project, stack?, limit?})` | 傳回選定工作區的定義與歷史執行摘要。定義會使用其目前目標，而執行紀錄則使用核准（admission）時記錄的目標。 |
| `deletePipeline({id})` | 移除管線 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化穩定的請求而不執行它 |
| `startRun({runId, expectedDigest, params?})` | 單次認領已檢閱的請求，或復原其現有收據 |
| `resumeRun({runId, expectedDigest, params?})` | 繼續已檢閱的檢查點，保留已完成的工作並封鎖不確定的效果 |
| `reconcileRun({runId})` | 檢視遠端啟動收據而不進行派送，保留目標收斂狀態或未知結果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 透過相同的穩定執行 ID 契約進行準備並啟動 |
| `cancelRun({runId})` | 請求取消並等待所持有的執行結束 |
| `getRunStatus({runId})` | 取得單一執行及其有界限的各步驟輸出與診斷資訊 |
| `listRuns({pipelineId?, limit?})` | 有界限的歷史摘要；不含步驟輸出與參數 |

執行限制、修訂版本檢閱、取消與失敗復原請參閱[Xec 自動化](./automation.md)。`kind: "release"` 步驟會攜帶一個 `PipelineReleaseTarget`：已註冊的專案、堆疊、應用程式、產出者構件識別身分以及相對於套件的已編譯進入點。由經過驗證的常駐擁有者（resident owner）提供可執行檔。每次嘗試的 `PipelineReleaseExecution` 紀錄會將觀測到的安裝與擁有者證據與已儲存的定義分開保存。請參閱[釘選的發行步驟](./automation.md#execute-a-pinned-release)。子程序並非不受信任代理人程式碼的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 僅限管理員呼叫：它會在受限的子處理程序中擷取啟動宣告，並保存最後一次成功的快照。它會回傳 `refreshed` 以及各應用程式的 `failures`，在失敗時保留先前的中繼資料。檢視者的 `getTopology` 與 `getTopologyWorkspace` 會在不匯入啟動程式碼的情況下回報宣告來源、擷取時間與涵蓋率警告。請參閱[宣告涵蓋率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一項明確的檢視者操作。它會將保留的封存檔雜湊與位元組數與發行目錄進行比對，回報已修改的已安裝進入點與框架建置中繼資料，且絕不會建立啟動收據。其節點對應方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受標準的擁有者清冊鍵，並允許人類讀取者以及已驗證的叢集服務身分呼叫。兩者皆為唯讀、受限，且不會出現在狀態輪詢中。請參閱[發行證據](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一項檢視者操作。它會在不佈建或匯入應用程式啟動程式的情況下，回傳帶有時間戳記的先決條件檢查、計畫變更以及明確的未驗證涵蓋範圍。匯入的組態名稱會解析至與 Start 相同的執行時期範圍；報告會保留公開的專案與堆疊名稱。並行讀取者會共用進行中的檢查作業。請參閱[啟動前就緒狀態](./console.md#stacks)。

專案與堆疊登錄檔提供發行版本檢查、帳號操作、基礎設施擁有權以及各節點生命週期收據。

| 方法類別 | 方法 |
| --------------- | ------- |
| 專案 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 專案應用程式與拓樸 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目標工作區 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆疊清冊 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命週期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基礎設施擁有權 | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主機組態 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆疊帳號 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止與恢復 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由與交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 配置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 發行準備 | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 遷移與復原 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` 會變更已登錄的位置，同時保留專案名稱、登錄歷程、已啟用的堆疊設定與工作區命名空間。目錄基本名稱並非重新命名請求。在將專案移至另一個發行目錄之前，請先停止執行中或啟動中的堆疊。組態會在下次啟動時從新路徑重新載入。被拒絕的路徑會使登錄維持不變。請使用不可變的發行目錄進行更新；否則可變的 `current` 符號連結可能會導致處理程序定義與已安裝套件身分不一致。

角色權限：所有讀取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）皆受限於 `viewer`；`startStack`、`stopStack` 與 `resumeInstalledStack` 受限於 `operator`；專案 CRUD（`addProject`、`updateProject`、`removeProject`）與堆疊 CRUD（`createStack`、`deleteStack`）受限於 `admin`。目標變更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同樣需要 `admin`。這些操作保存的是目標意圖，而非可執行的部署組態。請參閱[工作區合約](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 與 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的嚴格布林模式。省略或傳入 `false` 會在應用程式停止後移除該堆疊的容器；`true` 則會保留容器及其擁有權。字串、數字與 `null` 皆為無效值。此模式是審核摘要、節點計畫與已簽章叢集許可的一部分；切換模式會使審核失效。已確認的保留收據會記錄 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 清單。公開的 `stopOperation.keepInfrastructure` 會在頁面與後端重新載入期間保留所選模式。保留機制會留存發行版本選擇，但與完全停止一樣會停用應用程式自動啟動。它不會新增僅限管理員的執行路徑，也不會授予檢視者變更權限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密鑰 CRUD。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密並讀取單一項目 |
| `set({key, value})` | 加密並儲存 |
| `delete({key})` | 移除 |
| `list()` | 列出鍵名（隱藏值） |

始終受限於 `admin` 角色。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨常駐程式狀態同步（服務對服務，用於叢集模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 提取待處理的同步資料 |
| `issueAlertDrill()` | 為已驗證的控制端在背景工作節點上將已標記的測試事件排入佇列 |
| `inspectAlertDrill(ticket)` | 讀取原始票證的背景工作節點證據。兩種演練方法皆需要 `service_role`。 |
| `ackDrained({ids})` | 確認呼叫端已持久接收的項目 |
| `getSyncStatus()` | 目前的同步狀態 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 讀取受限頁面的保留歷史指標；限管理員或服務身分 |
| `acknowledgeReconciliation({proofs})` | 依據繫結承載的資料庫證明結算保留證據（僅限服務身分） |

`drainBuffer` 與 `readUnverifiedMetrics` 接受管理員與已驗證的機器呼叫。僅 `service_role` 可確認已提取的批次或結算歷史證據。管理員可透過控制端上的 `OmnitronNodes.reconcileNodeMetrics` 檢查與修復記錄。預設為檢查模式。若要修復請傳入 `restore: true`。控制端會將每個批次繫結至其已驗證的節點連線。所有 Console 讀取角色與已驗證的機器皆可呼叫 `getSyncStatus`。

正式環境複寫會使用主節點（master）的已驗證網狀連線從各從屬節點（slave）提取 `drainBuffer` 批次。主節點會在呼叫 `ackDrained` 前先行擷取批次；待處理項目在獲得確認前皆可重試。遭拒絕的項目會維持待處理狀態。永久捨棄的項目會記錄為錯誤並明確確認。

診斷複寫問題時，請檢查待處理項目、上次確認記錄、節點可達性與網狀網路日誌。無法取得的讀數代表狀態未知，而非待辦項目為空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主機清冊。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主機 CPU、記憶體、掛載點、外部介面、容器與執行中的常駐程式。當快取快照已過期時，重新讀取會等待單一共用收集作業完成。 |

Web 應用程式會使用此方法顯示主機資訊卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` 會將中繼統計資料回傳給主節點上獲得授權的讀取者與機器對等端。背景工作節點會使用已驗證的 `OmnitronSync` 通訊協定進行日誌與指標複寫。控制端會確認已認可的資料。請參閱[複寫證據](./cluster.md)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制端、背景工作節點與獨立常駐程式皆會回報其參與狀態。已納入註冊的控制端還會額外回報其 PostgreSQL 租約。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 權限狀態、原因、持久世代、租約新鮮度、觀測到的領導者與對等節點數 |
| `stepDown()` | 於本機降級並釋放此控制端的世代 |
| `isLeader()` | 此節點是否持有已確認的新鮮租約 |

所有讀取操作皆需要 viewer/operator/admin 或控制平面服務身分。降級操作需要管理員權限。先前的匿名投票與心跳方法已移除。租約觀測並不能作為遠端副作用的隔離柵欄；請參閱[叢集協調](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分散式追蹤資料擷取與查詢。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送單一 span |
| `ingestBatch({spans})` | 批次推送多個 span |
| `getTrace({traceId})` | 取得單一追蹤 |
| `queryTraces(filter)` | 依服務 / 持續時間 / 狀態 / 時間範圍篩選 |
| `getServiceMap()` | 推導出的服務呼叫拓樸 |

## 驗證角色摘要 {#auth-role-recap}

| 角色        | 成員                               | 典型權限           |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 唯讀檢查 |
| `operator`  | `operator`, `admin`                | 生命週期與擴縮 |
| `admin`     | `admin` only                       | 任意執行、自動化、SSH、關機、密鑰、角色變更 |
| 匿名        | 任何具備 socket 存取權者           | `ping` 與公開登入/工作階段端點 |

同一項服務上的方法可能有不同的角色限制：
- `OmnitronAuth.signIn` 為匿名存取；`OmnitronAuth.getActiveSessions` 則需要任何已驗證的呼叫端（`@Public({ auth: true })`），且僅針對呼叫端自身的身分進行操作——不受限於管理員。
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

只需替換 URL（`tcp://server:9700`），相同的程式碼即可針對遠端常駐程式運作。

## 反模式 {#anti-patterns}

- **在沒有 RBAC 的情況下透過公開 TCP 平面呼叫變更方法。** Operator 層級的方法會變更應用程式狀態——請務必僅在適當的驗證機制後方公開。
- **在 RPC 上執行長時間呼叫。** 部分方法（例如部署、備份還原）可能會執行數分鐘——請優先採用射後不理（fire-and-forget）模式（啟動執行後輪詢狀態），而非長期佔用 RPC 連線。
- **將未經驗證的遙測資料傳送至常駐程式。** 受管理的背景工作節點會將複寫項目保留在其寄件匣中。請透過已登錄的節點及其持久化收據來監控傳遞狀況。
- **將 `OmnitronSync` 視為公開 API。** 它是常駐程式之間的內部通訊管線，其結構可能會在不同發行版本之間變更而不另行通知。

## 發布與稽核服務 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、
`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 與
`deployments`。維運人員可在啟動建置前，使用 `previewTests` 檢視所請求專案修訂版本的
測試選取範圍。建置執行與產物狀態會與部署紀錄分開管理。相關工作流程請參閱[發布與驗證](./releases.md)。

`OmnitronAudit` 公開 `available` 與 `list`，兩者皆僅限管理員使用。
在將空結果解讀為未曾發生任何操作之前，請先檢查可用性。
稽核軌跡會記錄誰發出了控制平面變更請求以及其執行結果。

## Console 管理與 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。關於交易、稽核與撤銷機制，請參閱[Console 存取](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。關於擁有權、主機驗證與有界二進位 I/O，請參閱[SSH 工作區](./terminal.md)。這兩個服務皆註冊於主節點上；它們並非應用程式的使用者管理 API。


## 檔案工作區服務 {#file-workspace-services}

| 檔案 | 服務 ID | 方法數 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理員 + 作用中的真人工作階段 / 受信任的本機 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已驗證的網狀網路服務身分 |

`OmnitronFiles` 為僅限主節點使用的管理員 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次呼叫都會重新驗證真人權限；變更操作與內容讀取皆須具備稽核意圖。

`OmnitronFileNode.invoke` 執行於各個節點上，僅針對已驗證的控制平面服務對等節點接受 v1 型別化檔案協定。它實作了作業系統存取、私有暫存以及持久性寫入回執，並非瀏覽器或應用程式的 RPC Proxy。請參閱[檔案工作區](./files.md)。


`OmnitronProject` 中的接收端停止、恢復、路由與交接操作僅接受已驗證的機器憑證。
`stopStack` 與 `resumeInstalledStack` 會代表維運人員協調這些操作。
節點會在套用效果前驗證擁有權與准入資格；在傳輸中斷後，
控制器仍可取得其持久性回執。

## 延伸閱讀 {#see-also}

- [常駐程式](./daemon.md) — `OmnitronDaemon` 服務與驗證模型
- [架構](./architecture.md) — 這些服務的所屬位置
- [CLI](./cli.md) — 大多數指令皆直接對應至此處的單一方法
- [Console](./console.md) — Web 應用程式使用相同的服務
