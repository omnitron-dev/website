---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程公开的所有 RPC 服务 —— 名称、方法与角色。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# 服务参考 {#services-reference}

在下方[索引源码](../reference/api-index.mdx)中查找服务 ID 和公开方法数量。角色、传输限制与启用的模块共同决定了客户端可以发起哪些调用。本地管理员与已注册对等节点会使用不同的服务来审查流传输。[守护进程身份验证](./daemon.md#auth-flow)

请从网站仓库根目录重新校验本页面，并将示例路径替换为你单独获取的 Omni 源码检出目录：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该校验会读取守护进程和导入的 Titan 健康服务中的每个服务类及其自身的 `@Public` 方法，然后与下表进行比对。请参阅[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限门槛（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | 查看者（有效权限）+ 管理员（账户） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | 管理员 + 实时人工会话 / 受信任本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | 查看者（读取 + 自身已读回执）+ 操作员（变更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | 管理员 |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个已认证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | 查看者（读取）+ 管理员（变更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | 查看者（历史记录）+ 操作员（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | 查看者 |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | 查看者（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | 查看者读取，操作员清单与调度放置保留（`drainNode`/`resumeNode`），管理员离线释放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | 操作员预览图并提交房间提案。管理员管理激活、交付与已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理员负责准备、邀请、撤销、交付以及检查接收端控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用于对等探测与回执的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | 查看者 |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | 查看者清单与存储观测，操作员容器控制，控制平面存储准入，受限主机与网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | 管理员 |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询与统计为查看者，`readLocalLaunchLogs` 为 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | 查看者清单，操作员包操作，管理员修复、演练、系统转换与 Linux 用户管理器配对更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每个操作都会校验其已注册身份、签名或特定仪式证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | 管理员 + 实时人工会话 / 受信任本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | 查看者读取与停止审查；操作员生命周期、启动审查与发布检查；管理员管理注册、主机/迁移/放置审查、本地网关重载、已准备的发布迁移、已审查的增量 PostgreSQL 迁移以及机器凭据接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | 查看者清单，操作员测试预览、日志、构建与证明，管理员清理与覆写 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | 操作员房间操作、轮次作用域工具与本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | 管理员 |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复与仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | 查看者 |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`、`resetHistory`、`resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | 查看者（读取）；操作员/管理员（摄入） |

控制器、工作节点以及独立守护进程均会暴露集群参与服务：

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限门槛 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已认证读取与管理员降级让位 |

以及核心监督器：

| 文件 | 服务 ID | 方法数 | 角色权限门槛 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 —— 请参阅[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还公开了受角色保护的指标门面，并导入了 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色权限门槛 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | 查看者/控制平面读取（包含 `getStorageStatus`）；操作员/控制平面 `flush`；管理员 `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开的 `live` 与 `ready`，其余 5 个详细方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法都需要授权。使用 `omnitron doctor` 检查特定守护进程向未认证连接公开了哪些诊断方法。它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 都采用 `Omnitron<Subsystem>` 的大驼峰命名格式，不带版本后缀。`Health@1.0.0` 是唯一的例外，并且不会重命名：该 ID 是 Netron 自身的带版本格式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用声明，因此不属于 omnitron 可更改的范围。查询时请包含该后缀。

## `availableServices` 列表包含的内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录其实际拥有的服务 ID。该列表是本页面的**超集**：受管应用也会将各自的服务注册到同一个 Netron 注册表中。某个应用可以在守护进程自身服务之外注册 `TransformWorker`。某个名称出现在该列表中并不证明它是守护进程服务，它未出现在本页面中也并不意味着有所遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层执行的正是这一机制。守护进程服务的类型化客户端接口发布在 `@omnitron-dev/omnitron/dto/services` 中（包括 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；位于专用本地 Unix 套接字上的私有内部守护进程/看护进程 IPC 服务（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）不会暴露在公共守护进程总线上。

## 各服务摘要 {#per-service-summary}

每个小节列出了可直接调用的方法。完整的参数类型和返回值类型请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型定义。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

针对运维人员定义阈值的告警规则与通知投递（如指标超出阈值、应用崩溃 N 次等）。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有告警规则 |
| `createRule(...)` | 定义新规则 |
| `updateRule({id, expectedRevision?, ...})` | 修补规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 移除规则（带可选 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 已触发的告警事件 |
| `acknowledgeAlert({alertId})` | 标记为已确认（确认人从已认证会话中提取） |
| `getActiveAlerts({limit?, inboxFor?})` | 当前正在触发、尚未解决的告警（传入 `inboxFor` 以投影每用户已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化每用户告警收件箱的已读回执（`viewer`+） |
| `getSummary()` | 汇总计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户认证、会话管理与 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 验证 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 验证会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 销毁会话 |
| `getActiveSessions()` | 列出调用方自身的所有活跃会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均配置为 `allowAnonymous`（会话 ID 或令牌本身即凭证）。`getActiveSessions` 和 `changePassword` 标记为 `@Public({ auth: true })` —— 任何已认证的调用方均可调用，且仅针对自身身份进行操作（不受管理员权限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与定时调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个栈的 `storage-objects`（需显式指定存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 执行包含非数据库状态在内的完整备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置周期性备份计划 |
| `getSchedule({database})` | 读取当前备份计划 |
| `listSchedules()` | 所有已配置的备份计划 |
| `getBackupStatus()` | 有效数据库传输配额、计划执行结果、下次运行时间及栈覆盖情况 |
| `removeSchedule({database})` | 删除备份计划 |
| `listOperations()` | 待处理的备份与恢复回执，包括已复核的未知备份 |
| `getOperation({id})` | 读取保留的操作回执；若不存在则返回 `null` |
| `cancelOperation({id, revision})` | 请求取消精确指定的已复核操作修订版本 |
| `reconcileOperation({id, revision})` | 在后端失去所有权后检查保留的执行凭据；绝不重放操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员的决定，允许在保留未知结果和恢复限制的同时执行新备份；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。只读操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）要求 `viewer` 权限；所有变更操作均要求 `admin` 权限。

操作 ID 用于标识单次尝试；重复使用同一操作 ID 不会再次执行备份或恢复。在取消或对账之前请先读取最新回执：若修订版本已发生变化，请求将被拒绝。在完成状态尚未确认时，取消操作可能返回 `cancelling` 或 `unknown`，且不会撤销恢复操作已经写入数据库的数据。对账操作仅观察已记录的执行资源；无法依据进程缺失来推断执行成功，也不会重放未确认的操作。管理员复核会记录已认证的操作者及精确修订版本；它不会对归档文件进行合规认证，也不会停止执行器。有关在线/离线准入及兼容运行时要求，请参阅[未知备份复核](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

对旧版单应用操作记录的兼容性访问。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布/栈部署工作流 |
| `rollback({app, deployedBy?})` | 在发生任何变更前拒绝：请通过栈工作流选择上一版本发布 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；策略标签并非制品凭据 |
| `listDeployableApps()` | 返回空列表：未安装单应用制品执行器 |

历史策略标签仅作为已记录的请求保留，并不代表已实际执行的上线发布。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 与 SSH 发现由 Omnitron 管理的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 执行组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用通过订阅此服务获取实时界面更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅方；返回 `subscriberId` |
| `unsubscribe()` | 移除当前调用连接所持有的订阅 |
| `getStats()` | 订阅方数量 |

这三个方法均允许 `viewer` 角色调用。事件发布由守护进程内部完成。

带类型的频道常量与事件负载均从 `@omnitron-dev/omnitron/dto/events` 导出（包括 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（fleet）操作：注册节点、排空节点与设置角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 所有已注册节点 |
| `getNode({nodeId})` | 查看单个节点 |
| `getSummary()` | 汇总健康状态 / 计数 |
| `registerNode(registration)` | 向集群添加节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | 设置端点调度冻结（`{ success, drainRevision }`）；运行中的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时解除调度冻结（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 解除离线节点的调度冻结并将其标记为离线（`admin`） |

只读操作（`listNodes`、`getNode`、`getSummary`）要求 `viewer` 权限；清单更新与调度冻结操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）要求 `operator` 权限；`releaseOfflineNode` 要求 `admin` 权限。调度器会对照其自身注册信息记录本地存活性。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探测 —— 按需执行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 完整平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已置备的基础设施清单、容器控制与主机归属的入口流量（ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基础设施状态（容器、环境变量、网络） |
| `listContainers({owner?}?)` | 所有受管容器（可选 `owner` 过滤条件） |
| `getConnectionInfo({service, project?, stack?})` | 解析后的逻辑服务主机 / 端口 / 凭据 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 实时跟踪单个容器的日志末尾输出 |
| `startContainer({container, expectedContainerId?})` | 启动受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 检查现有栈基础设施以确认保留策略，而不执行对账调整 |
| `provisionStack` / `inspectHostServices` | 在执行主机上对账调整或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收方停止状态下验证并选定保留网关上已复核的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口所有权或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 通过代际校验发布或移除归属方的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用期望代际恢复归属方或回滚接管操作 |
| `recoverHostIngress` | 恢复中断的入口发布 |
| `observeStorage` / `storageActivity` | 读取本地存储余量、挂载限制（`readyDecline?`）以及活跃/暂停的存储批次预留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 检查、预留、提交并结算有界控制器存储批次凭单（`CONTROL_PLANE_ROLES`）；支持 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 绑定（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、写入后的全新 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及通过 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` 撤回未认领的配额 |

`viewer` 可读取清单与日志。启动、停止和移除容器需要 `operator` 或管理员权限。连接详情、基础设施置备、主机检查和网关选择允许 `operator`、管理员以及已认证的机器调用。入口配置、接管回滚与恢复要求 `admin` 或 `service_role` 权限。服务凭据仅授予其获准调用的方法权限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 集成。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 获取单个 Pod |
| `deletePod({name, namespace?})` | 删除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 查看尾部日志 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 扩缩容 |
| `restartDeployment({name, namespace?})` | 滚动重启 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中运行命令 |

由 `omnitron k8s ...` 驱动。每个方法都需要 `admin` 权限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日志查询与流式读取。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤日志 |
| `getLogStats()` | 获取按应用的日志大小与轮转统计 |
| `getIngestionStats()` | 获取已摄取/丢弃总量及缓冲区深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 获取最近 `tail` 条记录，按从旧到新排序（默认 100 条） |
| `readLocalLaunchLogs({handles, ...})` | 为已确认句柄和启动窗口分页读取接收方本地 `logs` 数据库行（`nodeId IS NULL`）（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数是 `search`，而不是 `grep`，且 `streamLogs` 采用轮询方式——它返回截止到当前时刻的一页日志，不会保持订阅连接持续打开。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史记录或管理其软件。操作顺序请参见[Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 资产清单 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 状态检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 杂项 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle 操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| 用户管理器双实例更新（admin） | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端发布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上公开 `preflightSelectionRevision`） |

包含 Web 应用用于绘制绿/黄/红可用性状态条的在线时间条机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由控制台、CLI 和本地 MCP 共享的 Xec 与 Shell 自动化功能。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及调用方生成的稳定运行 ID 共用同一套持久化执行契约。所有方法均需要 `admin` 权限；人工会话会在服务边界重新验证。变更操作必须在生效前记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 按条件替换经审核的定义，同时保留其 ID 和运行历史 |
| `getPipeline({id, workspace?})` | 读取单个流水线、其修订版本以及条件更新能力 |
| `listPipelines(query?)` | 列出已注册的定义（支持可选的分页/过滤查询） |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，运行记录使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化稳定的请求但不立即执行 |
| `startRun({runId, expectedDigest, params?})` | 一次性认领经审核的请求，或恢复其现有回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从经审核的检查点继续执行，保留已完成的工作并阻塞存在不确定性的副作用 |
| `reconcileRun({runId})` | 在不进行派发的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过同一套稳定运行 ID 契约完成准备并启动 |
| `cancelRun({runId})` | 请求取消并等待所持有的执行结束 |
| `getRunStatus({runId})` | 获取单次运行及其受限的逐步骤输出和诊断信息 |
| `listRuns({pipelineId?, limit?})` | 获取受限的历史摘要；不包含步骤输出和参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查物理 PostgreSQL 恢复演练及其记录的证据 |

有关执行限制、修订审查、取消和故障恢复，请参见[Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：包含已注册的项目、技术栈、应用、生产者产物标识以及相对于包的已编译入口。经验证的常驻所有者负责提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装与所有者证据与已保存的定义分开存储。请参见[固定发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于不可信代理代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它在受限子进程中捕获引导声明，并持久化保存最近一次成功的快照。它返回 `refreshed` 和按应用划分的 `failures`，并在失败时保留先前的元数据。`viewer` 角色的 `getTopology` 和 `getTopologyWorkspace` 会报告声明来源、捕获时间和覆盖率警告，而不会导入引导代码。参见[声明覆盖范围](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的观察者（`viewer`）操作。它将保留的归档哈希值和字节数与发布目录进行比对，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点侧对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人工读取者及经身份验证的集群服务身份调用。两者均为只读且受限的操作，不会包含在状态轮询中。参见[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项观察者（`viewer`）操作。它在不置备资源或导入应用引导程序的情况下，返回带时间戳的前置条件检查、计划变更以及明确的未验证覆盖范围。导入的配置名称会解析到与启动（Start）相同的运行时作用域；报告会保留公共的项目和堆栈名称。并发读取者会共享正在进行的检查。参见[启动前就绪状态](./console.md#stacks)。

项目与堆栈注册表公开了发布检查、账户操作、基础设施所有权以及按节点划分的生命周期回执。

| 方法类别 | 方法 |
| -------- | ---- |
| 项目 | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| 项目应用与拓扑 | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| 目标工作区 | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| 堆栈清单 | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| 生命周期 | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| 基础设施所有权 | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| 主机配置 | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| 堆栈账户 | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| 接收端停止与恢复 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由与交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 部署编排 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 和 `migrateRelease`（仅限管理员）基于保留的 PostgreSQL 绑定并使用按程序划分的账本，审核并运行已准备好的本地发布迁移（会被 `reviewStackMigrations`、`migrateStack` 和 `getStackMigration` 拒绝）。`dispatchReviewedRelease`（仅限管理员）为可恢复的发布分发绑定一次性控制器尝试计数器；在 `infrastructure: 'preserve'` 下，`checkRelease` 和 `deployReviewedRelease` 接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；此外，`stackMaintenance` 还支持配合 `userHold` 的经审核用户对维护操作 `'review' | 'hold' | 'verify' | 'release'`（返回 `UserMaintenanceReceipt` 和 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录和保留的容器，预览两个不同的 40 位 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入 `retainedStop`（已禁用的本地堆栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）时，会在不启动应用的情况下审核冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 位 SHA-256 `review` 摘要则会应用该确切变更并审计 `project.infrastructure.reload-gateway`（如果存在 `retainedStop` 也一并包含），且不会记录本地路径、文件内容或工作节点观测数据。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（均仅限管理员）用于在直连网关上传被拒绝后协调经审核的恢复操作。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直连选择器、当前服务的代际（serving generation）以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传入 `retryPublishedApplications` 会执行一次仅针对静态资源的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 用于更改项目的注册路径，同时保留项目名称、注册历史、已启用堆栈设置以及工作区命名空间。目录的基名（basename）并不表示重命名请求。在将项目移动到另一个发布目录之前，请先停止正在运行或正在启动的堆栈。下次启动时将从新路径重新加载配置。如果路径被拒绝，注册信息将保持不变。请使用不可变的发布目录进行更新；否则，可变的 `current` 符号链接可能会导致进程定义与已安装包的身份不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer` 角色；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator` 角色；项目增删改查（`addProject`、`updateProject`、`removeProject`）和堆栈增删改查（`createStack`、`deleteStack`）要求 `admin` 角色。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 角色。这些操作持久化的是目标意图，而非可执行的部署配置。参见[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用同一套严格的布尔模式。省略该参数或设为 `false` 会在应用停止后移除堆栈的容器；设为 `true` 则会保留这些容器及其所有权。字符串、数字和 `null` 均为无效值。该模式是审核摘要、节点计划以及已签名集群许可的组成部分；切换该模式会使审核失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 列表。公共字段 `stopOperation.keepInfrastructure` 会在页面和后端重新加载期间保留所选模式。与完全停止一样，保留模式会保留发布版本选择，但会禁用应用自动启动。它不会新增仅限管理员的执行路径，也不会授予 `viewer` 修改权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的增删改查（CRUD）。

| 方法 | 作用 |
| ---- | ---- |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储密钥 |
| `delete({key})` | 移除密钥 |
| `list()` | 列出密钥名称（隐藏密钥值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，且不返回其明文 |
| `copy({from, to})` | 在保险库密钥之间复制密钥，且不暴露其明文 |

始终受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务到服务，用于集群模式）。

| 方法 | 作用 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待同步数据 |
| `issueAlertDrill()` | 为经身份验证的控制器在工作节点上排队一个标记的测试事件 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均要求 `service_role`。 |
| `ackDrained({ids, receipt?})` | 确认调用方已持久接收的数据 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取保留历史指标的分页有界数据；需管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据与载荷绑定的数据库证明结算保留证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 允许管理员和经身份验证的机器调用。只有 `service_role` 可以确认已排空的批次或结算历史证据。管理员可通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认行为为检查；传入 `restore: true` 可执行修复。控制器会将每个批次绑定到其经身份验证的节点连接。所有 Console 读取角色以及经身份验证的机器均可调用 `getSyncStatus`。

生产环境复制会使用主节点（master）的经身份验证网格连接从每个从节点（slave）拉取 `drainBuffer` 批次。主节点会在调用 `ackDrained` 之前摄取批次数据；在确认之前，待处理条目仍可用于重试。被拒绝的条目将保持待处理状态。永久丢弃的条目会被记录为错误并显式确认。

诊断复制问题时，请检查待处理条目、最后一次确认记录、节点可达性以及网格日志。读数不可用代表状态未知，而非积压队列为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 作用 |
| ---- | ---- |
| `getSnapshot({ fresh?, section? }?)` | 主机 CPU、内存、挂载点、外部接口、容器以及正在运行的守护进程。当缓存的快照过期时，全新读取会等待一次共享采集；传入 `{ fresh: true, section: 'disks' }` 可获取轻量级的 `DiskSnapshot`。 |

Web 应用使用该方法来渲染主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 获取主节点上授权读取方与机器对等节点的转发统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`），并签发一个有效期为 2 分钟的一次性审查 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审查记录，截断所选表，并在同一事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认响应丢失后查询已提交的 `TelemetryResetResult`（或 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制；控制器会对已提交的数据进行确认（参见[复制凭据](./cluster.md)）。

重置操作要求控制器使用 PostgreSQL 且启用了审计存储（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝这些操作）。每条审查记录均绑定到调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`），有效期为 120 秒，并在数据库执行开始前被消费。

共享 DTO 和运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。参见 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 和[重置遥测历史](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作节点和独立守护进程会报告其参与状态。已加入集群的控制器还会额外报告其 PostgreSQL 租约。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久纪元、租约新鲜度、观测到的主控节点及对等节点数量 |
| `stepDown()` | 本地降级并释放该控制器的纪元 |
| `isLeader()` | 该节点是否持有已确认的新鲜租约 |

所有读取操作均需要 viewer/operator/admin 角色或控制平面服务身份。降级（step-down）操作需要管理员权限。原有的匿名投票和心跳方法已被移除。租约观测并不构成对远程副作用的隔离屏障（fence）；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪摄入与查询。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送 |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间范围筛选 |
| `getServiceMap()` | 派生的服务调用拓扑 |

## 权限角色回顾 {#auth-role-recap}

| 角色 | 成员 | 典型权限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 只读检查 |
| `operator` | `operator`、`admin` | 生命周期与扩缩容 |
| `admin` | 仅 `admin` | 任意执行、自动化、SSH、关闭、密钥与角色变更 |
| anonymous（匿名） | 任何拥有套接字访问权限的调用方 | `ping` 以及公开的登录/会话端点 |

同一服务上的不同方法可能要求不同角色：
- `OmnitronAuth.signIn` 允许匿名调用；`OmnitronAuth.getActiveSessions` 要求任意已通过身份验证的调用方（`@Public({ auth: true })`），且仅操作调用方自身的身份——不受管理员权限限制。
- `OmnitronProject.listProjects` 要求 viewer；`OmnitronProject.startStack` 要求 operator；`OmnitronProject.deleteStack` 要求 admin。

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

只需将 URL 替换为远程地址（`tcp://server:9700`），同样的代码即可作用于远程守护进程。`@omnitron-dev/omnitron/dto/services` 还导出了共享的控制平面辅助工具，包括 `isLostRpcAcknowledgement`（用于区分不明确的传输丢失与已确认的 RPC 拒绝）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 和 `projectStarterOptions`。

### 仅请求引导声明 — `defineRequestOnly` {#define-request-only}

当封装的引导构建产物需要在偏移端口上接收请求，同时将具有副作用的后台任务推迟到显式验证之后再执行时，可通过 `@omnitron-dev/omnitron` 中的 `defineRequestOnly(input, spec)` 导出其定义（`RequestOnlyDefinition`、`RequestOnlySpec`）。它会过滤掉没有监听端口或未暴露拓扑的纯后台模块，应用 `spec.portOffset`，并锁定生命周期钩子，从而防止元数据读取器和普通进程所有者意外启动被推迟的工作器。

## 反模式 {#anti-patterns}

- **在未启用 RBAC 的公共 TCP 平面上调用变更方法。** operator 级别的方法会更改应用状态——仅应在适当的身份验证保护下暴露。
- **在 RPC 上执行长耗时调用。** 某些方法（部署、备份恢复）可能运行数分钟——应优先采用“触发即返回（fire-and-forget）”模式（启动运行任务；轮询状态），而不是长时间占用 RPC 连接。
- **向守护进程发送未经身份验证的遥测数据。** 受管工作节点会在其发件箱（outbox）中保留复制条目。应通过已注册的节点及其持久化回执来监控投递状态。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间的内部通信机制，其接口结构可能在版本更新之间发生变更而恕不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。运维人员（operator）可在启动构建前使用 `previewTests` 检查所请求项目修订版本上的测试选择情况。`prune`（仅限 admin）接受可选的 `project` 作用域，会在保留审计历史的同时保护活跃堆栈的选择状态（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作节点或消费者凭据），拒绝旧版 `apply: true` 参数，并在删除构建产物前要求传入其预览操作返回的 64 位十六进制 `review` 摘要。构建执行和构建产物状态与部署历史相互独立。完整工作流参见[发布与验证](./releases.md)。

`OmnitronAudit` 暴露了 `available` 和 `list` 方法，两者均仅限管理员访问。在将空结果解读为“未发生任何操作”的依据之前，请先检查其可用性。审计跟踪会记录是谁请求了控制平面变更以及操作结果。

## 控制台管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。关于事务、审计和撤销机制，参见[控制台访问](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。关于所有权、主机验证和有界二进制 I/O，参见 [SSH 工作区](./terminal.md)。这两个服务均注册在主节点上，并非应用程序用户管理 API。

## 其他守护进程服务方法 {#additional-daemon-service-methods}

| 服务 | 公共方法 |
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

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 实时人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已验证身份的网格服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工权限；变更操作与内容读取均需要审计意图。

`OmnitronFileNode.invoke` 运行在每个节点上，仅面向已验证身份的控制平面服务对等节点接收 v1 类型化文件协议。它负责实现操作系统访问、私有暂存以及持久化写入回执，并非浏览器或应用程序 RPC 代理。参见[文件工作区](./files.md)。


`OmnitronProject` 中的接收方停止、恢复、路由和交接操作仅接受已验证身份的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表运维人员（operator）协调这些操作。节点在应用任何生效变更前都会验证所有权与准入条件。发生传输中断后，控制器仍可获取其持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审查的增量式 PostgreSQL 迁移，将写入隔离（writer fencing）与持久化结果存储委托给接收方独立的本地 Unix 套接字 `OmnitronPreservedDataOwner` 服务（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 还与 `OmnitronAlerts.markNotificationsRead` 一同暴露了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），用于通过 Netron（`daemon.inbox_changed`）同步私有收件箱已读回执。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以确保过期操作不会作用于已重建的容器。参见[经过审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与认证模型
- [架构](./architecture.md) — 这些服务所处的位置
- [CLI](./cli.md) — 大多数命令都直接对应此处的某个方法
- [控制台](./console.md) — Web 应用使用相同的服务
