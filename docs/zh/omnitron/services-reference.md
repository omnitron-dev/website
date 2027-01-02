---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程暴露的所有 RPC 服务——名称、方法与角色要求。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# 服务参考 {#services-reference}

在下方的[索引源码](../reference/api-index.mdx)中查找服务 ID 和公开方法数量。角色、传输限制以及已启用的模块共同决定了客户端可以发起哪些调用。本地管理员和已注册的对等节点会使用不同的服务来审查流程传输。[守护进程身份验证](./daemon.md#auth-flow)

在网站仓库根目录中重新核对此页面，并将示例路径替换为你单独获取的 Omni 源码检出目录：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会从守护进程及导入的 Titan 健康服务中读取每个服务类及其自身的 `@Public` 方法，然后与下表进行对比。请参阅[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账号） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 实时人工会话 / 受信任的本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 本人已读回执）+ operator（变更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需身份验证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 读取；operator 清单与调度暂停（`drainNode`/`resumeNode`）；admin 离线释放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 预览图谱并提交房间提案；administrator 管理激活、投递及已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | administrator 准备、邀请、撤销、投递并检查接收端控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用于对等节点探测与回执的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | viewer 清单与存储观测、operator 容器控制、控制平面存储准入、拒绝/恢复保护与提交确认，以及受限的主机和网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询和统计使用 viewer，`readLocalLaunchLogs` 需要 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | viewer 清单、operator 套件包操作、admin 修复、演练、全新 Linux 初始安装、系统切换、准备状态重验证及 Linux 用户管理器对更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每项操作都会校验其已注册的身份、签名或特定仪式证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 实时人工会话 / 受信任的本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 读取与停止审查；operator 生命周期、启动审查与发布检查；administrator 管理注册、主机/迁移/调度审查、本地网关重载、预备发布迁移、已审查的增量 PostgreSQL 迁移以及机器凭据接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清单、operator 测试预览、日志、构建与认证证明、admin 清理及覆盖操作 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 房间操作、回合作用域工具及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复及仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（采集写入） |

集群参与功能会在控制器、工作节点和独立守护进程上暴露：

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已认证读取与管理员降级让位 |

以及核心监控进程服务：

| 文件 | 服务 ID | 方法数 | 角色权限 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 参见[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还暴露了受角色保护的指标门面服务，并导入了 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色权限 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/控制平面读取（含 `getStorageStatus`）；operator/控制平面执行 `flush`；admin 执行 `cleanup` 和 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开 `live` 和 `ready`，其余 5 个详细信息方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法都需要授权。可使用 `omnitron doctor` 检查特定守护进程向未认证连接暴露了哪些诊断方法；它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 采用 `Omnitron<Subsystem>` 的帕斯卡命名格式（PascalCase），不带版本后缀。`Health@1.0.0` 是个例外，且不会重命名：该 ID 是 Netron 自身带版本号的格式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用声明，因此不属于 Omnitron 可更改的范围。查询时需包含该后缀。

## `availableServices` 列表的内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录其实际拥有的服务 ID。该列表是本页内容的**超集**：托管应用也会将自身的服务注册到同一个 Netron 注册表中。某个应用可以在守护进程自身服务之外同时注册 `TransformWorker`。列表中的名称并不意味着它一定是守护进程服务，本页未列出也不意味着存在遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层正是这样做的。守护进程服务的强类型客户端接口发布于 `@omnitron-dev/omnitron/dto/services`（包括 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；位于专用本地 Unix 套接字上的私有内部守护进程/守护器（guardian）IPC 服务（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）不会暴露在公共守护进程总线上。

## 各服务摘要 {#per-service-summary}

每个小节列出了可直接调用的方法。有关完整的参数和返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型定义。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

针对操作员定义阈值（指标超过设定值、应用崩溃 N 次等）的告警规则与投递服务。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有告警规则 |
| `createRule(...)` | 定义一条新规则 |
| `updateRule({id, expectedRevision?, ...})` | 局部更新规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 移除规则（带有可选 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已触发的告警事件 |
| `acknowledgeAlert({alertId})` | 标记为已确认（确认人从已认证会话中获取） |
| `getActiveAlerts({limit?, inboxFor?})` | 当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户区分的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户区分的告警收件箱已读回执（`viewer` 及以上） |
| `getSummary()` | 汇总计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户认证、会话管理与 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 验证 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 验证会话 ID |
| `refreshSession({sessionId})` | 续期会话有效期 |
| `signOut({sessionId})` | 注销并删除会话 |
| `getActiveSessions()` | 列出调用方自身的活跃会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID / 令牌本身即凭据）。`getActiveSessions` 和 `changePassword` 带有 `@Public({ auth: true })` —— 任何已认证调用方均可调用，且仅针对其自身身份进行操作（不受管理员权限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与定时调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个栈的 `storage-objects`（需显式指定 bucket）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 包含非数据库状态的完整备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从指定备份恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置周期性备份计划 |
| `getSchedule({database})` | 读取当前备份计划 |
| `listSchedules()` | 列出所有已配置的备份计划 |
| `getBackupStatus()` | 生效的数据库传输配额、计划执行结果、下次运行时间及栈覆盖情况 |
| `removeSchedule({database})` | 移除备份计划 |
| `listOperations()` | 待处理的备份与恢复操作回执，包括已审核的未知状态备份 |
| `getOperation({id})` | 读取保留的操作回执，不存在时返回 `null` |
| `cancelOperation({id, revision})` | 请求取消与指定审核版本号完全匹配的操作 |
| `reconcileOperation({id, revision})` | 在后端所有权丢失后检查保留的执行证据；绝不重放操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员允许创建新备份的决定，同时保留未知结果标记与恢复限制；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。读取类操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）要求 `viewer` 权限；所有变更操作均需要 `admin` 权限。

操作 ID 用于标识单次尝试；复用同一操作 ID 不会再次执行备份或恢复。在执行取消或协调（reconciliation）前请先读取最新回执：若版本号已变更，请求将被拒绝。当完成状态尚未确认时，取消操作可能返回 `cancelling` 或 `unknown`，且不会撤销恢复操作已经写入数据库的数据。协调操作会观察已记录的执行资源；它无法根据进程不存在来推断成功，也不能重放未确认的操作。管理员审核会记录已认证的操作者及精确版本号；该操作既不会对归档文件进行完整性认证，也不会停止执行器。有关在线/离线准入及兼容运行时要求，请参阅[未知备份审核](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

用于兼容访问旧版按应用维度的操作记录。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布/栈部署工作流 |
| `rollback({app, deployedBy?})` | 在发生任何变更前拒绝执行；请通过栈工作流选择上一版本发布 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；其中的标签不构成制品证据 |
| `listDeployableApps()` | 返回空列表：未安装按应用维度的制品执行器 |

历史策略标签仅作为当时请求的记录予以保留，并不代表实际执行过对应的发布策略。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 与 SSH 发现由 Omnitron 管理的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 对指定主机执行 SSH 扫描 |
| `scanAll()` | 组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用通过订阅此服务获取实时界面更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 取消调用连接所持有的订阅 |
| `getStats()` | 订阅者数量 |

这三个方法均允许 `viewer` 权限访问。事件发布仅限守护进程内部使用。

带类型的通道常量与事件载荷从 `@omnitron-dev/omnitron/dto/events` 导出（包括 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——其中含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（fleet）操作：注册节点、排空（drain）以及设置节点角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 汇总健康状态与计数 |
| `registerNode(registration)` | 将节点添加到集群 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 设置端点调度暂停标记（`{ success, drainRevision }`）；正在运行的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | 当节点具备新鲜心跳（`<= 30s`）且 `drainRevision` 匹配时清除调度暂停标记（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除离线节点上的调度暂停标记并将其标记为离线（`admin`） |

读取类操作（`listNodes`、`getNode`、`getSummary`）要求 `viewer` 权限；清单更新与调度暂停操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）要求 `operator` 权限；`releaseOfflineNode` 需要 `admin` 权限。调度器会针对自身的注册记录更新本地存活性。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探针 —— 按需执行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已置备的基础设施清单、容器控制以及主机归属的入口（ingress）管理。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基础设施状态（容器、环境变量、网络） |
| `listContainers({owner?}?)` | 所有受管容器（可选 `owner` 过滤条件） |
| `getConnectionInfo({service, project?, stack?})` | 逻辑服务解析后的主机、端口与凭据信息 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 查看单个容器的尾部日志 |
| `startContainer({container, expectedContainerId?})` | 启动受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 检查现有栈的基础设施以确认可保留状态，而不执行协调变更 |
| `provisionStack` / `inspectHostServices` | 在执行主机上协调置备或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元状态，且不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收方停止状态期间，于保留的网关上验证并选择经审核的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口所有权，或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 带代次（generation）校验地发布或移除某所有者的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代次恢复原所有者或回滚接管操作 |
| `recoverHostIngress` | 恢复中断的入口发布操作 |
| `observeStorage` / `storageActivity` | 读取本地存储余量、挂载限制（`readyDecline?`、`commitReceipts?`）以及活跃/暂停的存储批处理预留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | 针对有界控制器存储批处理凭据（`CONTROL_PLANE_ROLES`），执行检查、防护未经批准的拒绝或独占恢复会话、预留、提交、结算及确认保留的提交回执；`storageStatus(scope)` 接受可选的 `declineId`、`headroom`、`commitKey` 和 `commitSuccessor`（`StorageStatusRequest`），并返回 `headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard`、`declineAfterMs`、`recoveryPermitDigest`、`recoveryAcquiredMs`、`outstandingRetainCommit` 及 `commitReceipt`；`guardStorageDecline` 可防止过时控制器在未经批准的拒绝后接受第二次写入；`guardStorageRecovery` / `readStorageRecovery` 为每个作用域分配并释放唯一一个后继恢复会话；`acknowledgeStorageCommit` 在本地确认后释放保留的 `retainCommit: true` 结算槽位；支持 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 绑定（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、写入后的全新 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及通过 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` 进行未认领撤回 |

查看者（`viewer`）可读取清单与日志。启动、停止和移除容器需要操作员（`operator`）或管理员（`admin`）权限。获取连接详情、置备、主机检查以及网关选择允许操作员、管理员及已认证机器访问。入口配置、接管回滚与恢复需要 `admin` 或 `service_role` 权限。服务凭据仅授予明确允许其访问的方法权限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 集成。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 获取单个 Pod |
| `deletePod({name, namespace?})` | 删除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 获取尾部日志 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 扩缩容 |
| `restartDeployment({name, namespace?})` | 滚动重启 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中运行命令 |

由 `omnitron k8s ...` 驱动。所有方法均需要 `admin` 权限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日志查询与流式读取。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤日志 |
| `getLogStats()` | 按应用统计日志大小与轮转情况 |
| `getIngestionStats()` | 已采集/丢弃总数及缓冲区深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 返回最近 `tail` 条日志，按从旧到新排序（默认 100 条） |
| `readLocalLaunchLogs({handles, ...})` | 分页读取接收端本地 `logs` 数据库行（`nodeId IS NULL`），用于已确认的句柄和启动窗口（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数是 `search` 而不是 `grep`，且 `streamLogs` 采用轮询机制——它会返回截至当前时间的一页日志，而不会保持长连接订阅。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史或管理其软件。有关操作顺序，请参阅 [Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 节点清单 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 状态检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle 操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 初始 Linux 安装（admin） | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})`（`InitialNodeInstall`；需要干净的控制器构建，并审计 `node.initial.<phase>`） |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| 用户管理器配对更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端发布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公开 `preflightSelectionRevision`） |

包含 Web 应用用于绘制绿/黄/红可用性状态条的运行时间条（uptime-bar）机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 与 Shell 自动化，由 Console、CLI 和本地 MCP 共享。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及由调用方生成的稳定运行 ID 共用同一持久化执行契约。所有方法均需要 `admin` 权限；人工会话会在服务边界处重新校验。变更操作必须在生效前记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换已审核的定义，同时保留其 ID 和运行历史 |
| `getPipeline({id, workspace?})` | 读取单个流水线、其修订版本以及条件更新能力 |
| `listPipelines(query?)` | 列出已注册的定义（支持可选的分页/过滤查询） |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，而运行记录使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化稳定的请求但不执行它 |
| `startRun({runId, expectedDigest, params?})` | 单次认领已审核的请求，或恢复其现有回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从已审核的检查点继续执行，保留已完成的工作并阻止不确定的副作用 |
| `reconcileRun({runId})` | 在不派发任务的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过相同的稳定运行 ID 契约执行准备与启动 |
| `cancelRun({runId})` | 请求取消并等待所属执行完成，返回 `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | 获取单次运行状态，包含有界的分步输出、`remoteOutcome?: 'completed' \| 'unconfirmed'` 及诊断信息 |
| `listRuns({pipelineId?, limit?})` | 有界的历史摘要；不包含步骤输出和参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其记录的证据 |

有关执行限制、修订审核、取消和故障恢复，请参阅 [Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：已注册的 project、stack、app、生产者产物标识以及相对于包的编译入口。经验证的常驻所有者（resident owner）提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装和所有者证据与已保存的定义分开保存。请参阅 [固定发布步骤](./automation.md#execute-a-pinned-release)。子进程并非不受信任代理代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它会在受限的子进程中捕获引导声明，并持久化最后一次成功的快照。该方法返回 `refreshed` 和各应用的 `failures`，并在失败时保留先前的元数据。查看者调用 `getTopology` 和 `getTopologyWorkspace` 时会报告声明来源、捕获时间和覆盖范围警告，而不会导入引导代码。请参阅[声明覆盖范围](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的查看者操作。它会将保留的归档哈希值和字节数与发布目录进行比对，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人工读取者以及经过身份验证的集群服务身份调用。两者均为只读且受限的操作，不会出现在状态轮询中。请参阅[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项查看者操作。它会返回带时间戳的前置条件检查、计划更改以及显式的未验证覆盖范围，而不会置备资源或导入应用引导代码。导入的配置名称会解析到与 Start 相同的运行时作用域；报告会保留公共项目和栈名称。并发读取者会共享正在进行的检查。请参阅[启动前就绪检查](./console.md#stacks)。

项目与栈注册表暴露了发布检查、账户操作、基础设施所有权以及按节点记录的生命周期回执。

| 方法类别 | 方法 |
| -------- | ---- |
| 项目 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 项目应用与拓扑 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目标工作区 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 栈清单 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命周期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基础设施所有权 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主机配置 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 栈账户 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收方停止与恢复 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收方路由与交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 放置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 和 `migrateRelease`（仅限管理员）使用按程序记录的账本，针对保留的 PostgreSQL 绑定审阅并运行已准备的本地发布迁移（会被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒绝）。`dispatchReviewedRelease`（仅限管理员）为可恢复的发布分发绑定一次性控制器尝试计数器；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；此外，`stackMaintenance` 还通过 `userHold` 支持经审阅的用户对维护操作 `'review' | 'hold' | 'verify' | 'release'`（返回 `UserMaintenanceReceipt` 和 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录与保留的容器，预览两个不同的 40 位 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入 `retainedStop`（已禁用本地栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）时，会在不启动应用的情况下审阅冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 位 SHA-256 `review` 摘要则会应用该精确转换并审计 `project.infrastructure.reload-gateway`（若存在 `retainedStop` 则一并包含），且不会记录本地路径、文件内容或工作节点观测数据。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（两者均仅限管理员）用于在直接网关上传被拒绝后协调经审阅的恢复操作。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直接选择器、正在提供服务的代次以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传入 `retryPublishedApplications` 会执行一次仅静态资源的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 会更改已注册的位置，同时保留项目名称、注册历史、已启用栈设置以及工作区命名空间。目录基名不构成重命名请求。在将项目移动到另一个发布目录之前，请先停止正在运行或正在启动的栈。下次启动时会从新路径重新加载配置。如果路径被拒绝，注册信息将保持不变。更新时请使用不可变的发布目录；否则，可变的 `current` 符号链接可能会导致进程定义与已安装包的身份不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均受 `viewer` 角色限制；`startStack`、`stopStack` 和 `resumeInstalledStack` 受 `operator` 角色限制；项目 CRUD（`addProject`、`updateProject`、`removeProject`）和栈 CRUD（`createStack`、`deleteStack`）受 `admin` 角色限制。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 权限。它们持久化的是目标意图，而非可执行的部署配置。请参阅[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的严格布尔模式。省略或设为 `false` 会在应用停止后移除该栈的容器；设为 `true` 则会保留这些容器及其所有权。字符串、数字和 `null` 均无效。该模式是审阅摘要、节点计划以及已签名集群许可的一部分；切换模式会使审阅失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 列表。公共字段 `stopOperation.keepInfrastructure` 会在页面和后端重载期间携带所选模式。保留操作会保留发布版本选择，但会像完全停止一样禁用自动应用启动。它不会新增仅限管理员的执行路径，也不会授予查看者修改权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的增删改查（CRUD）。

| 方法 | 作用 |
| ---- | ---- |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储 |
| `delete({key})` | 删除 |
| `list()` | 列出键名（隐藏值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，且不返回其明文 |
| `copy({from, to})` | 在保险库键之间复制密钥，且不暴露其明文 |

始终受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间通信，用于集群模式）。

| 方法 | 作用 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待处理的同步数据 |
| `issueAlertDrill()` | 为经过身份验证的控制器在工作节点上将标记的测试事件加入队列 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 确认调用方已持久化接收的内容 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取保留历史指标的分页数据；需要管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据与负载绑定的数据库证明结算保留证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 接受管理员和经过身份验证的机器调用。只有 `service_role` 可以确认已拉取的批次或结算历史证据。管理员通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认执行检查操作；传入 `restore: true` 可执行修复。控制器会将每个批次绑定到其经过身份验证的节点连接。所有 Console 读取角色和经过身份验证的机器均可调用 `getSyncStatus`。

生产环境复制使用主节点经过身份验证的网格连接，从每个从节点拉取 `drainBuffer` 批次。主节点会在调用 `ackDrained` 之前摄取批次；在被确认之前，待处理条目仍可供重试。被拒绝的条目将继续保持待处理状态。永久丢弃的条目会记录为错误并被显式确认。

诊断复制问题时，请检查待处理条目、最近一次确认、节点可达性以及网格日志。读数不可用代表状态未知，而非积压队列为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 作用 |
| ---- | ---- |
| `getSnapshot({ fresh?, section? }?)` | 主机 CPU、内存、挂载点、外部网络接口、容器以及正在运行的守护进程。当缓存的快照过期时，全新读取会等待一次共享采集；传入 `{ fresh: true, section: 'disks' }` 可获取轻量级的 `DiskSnapshot`。 |

Web 应用使用此接口来渲染主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 为主节点上已授权的读取方和机器对等节点提供中继统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`）并签发有效期为 2 分钟的一次性审核 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审核凭据、截断所选表并在同一事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认回复丢失后查询已提交的 `TelemetryResetResult`（或 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志与指标复制；控制节点对已提交的数据进行确认（参见[复制凭据](./cluster.md)）。

重置操作需要已启用审计存储的 PostgreSQL 控制节点（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝这些操作）。每次审核均与调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`）绑定，在 120 秒后过期，并在数据库执行开始前消耗。

共享 DTO 与运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。参见 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 和[重置遥测历史记录](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制节点、工作节点和独立守护进程会报告其参与状态。已加入集群的控制节点还会额外报告其 PostgreSQL 租约。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久纪元（durable epoch）、租约新鲜度、观测到的主节点及对等节点数量 |
| `stepDown()` | 在本地降级并释放该控制节点的纪元 |
| `isLeader()` | 该节点是否持有经确认的新鲜租约 |

所有读取操作都需要 `viewer`、`operator`、`admin` 角色或控制平面服务身份。降级操作需要管理员权限。先前的匿名投票和心跳方法已被移除。租约观测本身并不能作为远程副作用的隔离栅栏；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪写入与查询。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送多个 span |
| `getTrace({traceId})` | 查询单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间范围过滤 |
| `getServiceMap()` | 派生的服务调用拓扑 |

## 认证角色回顾 {#auth-role-recap}

| 角色        | 成员                            | 典型权限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 只读检查 |
| `operator`  | `operator`、`admin`                | 生命周期管理与扩缩容 |
| `admin`     | 仅 `admin`                       | 任意命令执行、自动化、SSH、关机、密钥管理、角色变更 |
| 匿名（anonymous）   | 任何拥有套接字访问权限的调用方          | `ping` 以及公开的登录/会话端点 |

同一服务上的不同方法可能要求不同的角色：
- `OmnitronAuth.signIn` 为匿名访问；`OmnitronAuth.getActiveSessions` 需要任意已通过身份验证的调用方（`@Public({ auth: true })`），仅针对调用方自身身份进行操作，而非受限于管理员权限。
- `OmnitronProject.listProjects` 需要 `viewer`；`OmnitronProject.startStack` 需要 `operator`；`OmnitronProject.deleteStack` 需要 `admin`。

## 在代码中查询服务 {#querying-a-service-from-your-code}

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

只需更换 URL（`tcp://server:9700`），同样的代码即可用于远程守护进程。`@omnitron-dev/omnitron/dto/services` 还导出了共享的控制平面辅助工具，包括 `isLostRpcAcknowledgement`（用于区分不明确的传输丢失与已确认的 RPC 拒绝）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 和 `projectStarterOptions`。

### 仅请求引导声明 —— `defineRequestOnly` {#define-request-only}

当密封的引导产物必须在偏移后的端口上接收请求，同时将具有副作用的后台任务推迟到显式验证后再执行时，可以使用 `@omnitron-dev/omnitron` 中的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）导出其定义。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并封装生命周期钩子，从而防止元数据读取器和普通进程所有者意外启动延迟的工作进程。

## 反模式 {#anti-patterns}

- **在没有 RBAC 的情况下通过公共 TCP 平面调用变更方法。** 操作员级别的方法会修改应用状态——必须仅在适当的身份验证保护后暴露。
- **在 RPC 上执行长时间运行的调用。** 部分方法（部署、备份恢复）可能运行数分钟——应优先采用触发后轮询模式（启动运行，随后轮询状态），而非长时间占用 RPC 连接。
- **向守护进程发送未经身份验证的遥测数据。** 受管工作节点会在其发件箱（outbox）中保留复制条目。应通过已注册节点及其持久化回执来监控投递情况。
- **将 `OmnitronSync` 视为公开 API。** 它是守护进程之间的内部通信通道，其结构可能在版本之间变更而不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。操作员可以在开始构建之前使用 `previewTests` 检查所请求项目修订版上的测试选择；`projectCommit` 和 `testBase` 均接受完整的小写 40 位 SHA-1 或 64 位 SHA-256 Git OID，且两者必须使用相同的对象格式。`prune`（仅限管理员）接受可选的 `project` 作用域，会在保留审计历史的同时保护活动技术栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作节点或消费方凭据），拒绝旧版 `apply: true`，并在删除产物前要求传入其预览返回的 64 位十六进制 `review` 摘要。在控制节点的默认私有发布存储中（当未设置 `OMNITRON_RELEASES_DIR` 且没有正在运行或排队的构建时），已确认的应用部署还会自动归档淘汰未被引用的过时应用归档，同时保留回滚目标、`statics/` 网关路径、清单标识和准备日志（并记录 `release.retention.archived` 或 `release.retention.deferred` 审计条目）。构建执行与产物状态独立于部署历史。工作流程详见[发布与验证](./releases.md)。

`OmnitronAudit` 暴露 `available` 和 `list`，两者均仅限管理员访问。在将空结果解读为未发生任何操作之前，请先检查其可用性。审计日志记录了谁请求了控制平面变更及其结果。

## Console 管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。关于事务、审计与吊销，参见 [Console 访问控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。关于所有权、主机验证和有界二进制 I/O，参见 [SSH 工作区](./terminal.md)。这两个服务均注册在主节点上；它们不是应用程序的用户管理 API。

## 其他守护进程服务方法 {#additional-daemon-service-methods}

| 服务 | 公开方法 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## 文件工作区服务 {#file-workspace-services}

| 文件 | 服务 ID | 方法数 | 角色权限限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | `admin` + 实时人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 已认证的网格服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工权限；变更操作和内容读取均需要审计意图。

`OmnitronFileNode` 运行在每个节点上，专门面向已认证的控制平面服务对等节点（`service_role`）暴露 `invoke`（用于操作系统访问、私有暂存和持久化写入回执的 v1 类型化文件协议）和 `confirmArchiveRetirement`（仅限从节点的接收方通知，用于在确认发布提升后验证已淘汰的传输归档）。它不是浏览器或应用 RPC 代理。参见[文件工作区](./files.md)。


`OmnitronProject` 中的接收端停止、恢复、路由和交接操作仅接受已认证的机器凭据。`stopStack` 和 `resumeInstalledStack` 代表操作员对它们进行协调。节点在应用变更前会验证所有权与准入条件。在发生传输中断后，控制节点仍可获取它们的持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审核的增量式 PostgreSQL 迁移，并将写入者隔离（writer fencing）与持久化结果存储委托给接收端独立的本地 Unix 套接字 `OmnitronPreservedDataOwner` 服务（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 还与 `OmnitronAlerts.markNotificationsRead` 一起暴露了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），用于通过 Netron 同步私有收件箱的已读回执（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以防过时的操作作用于已重建的容器。参见[经审核的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) —— `OmnitronDaemon` 服务与认证模型
- [架构](./architecture.md) —— 这些服务的所在位置
- [CLI](./cli.md) —— 大多数命令直接对应此处的一个方法
- [Console](./console.md) —— Web 应用使用相同的服务
