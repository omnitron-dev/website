---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程暴露的所有 RPC 服务——名称、方法与角色。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# 服务参考 {#services-reference}

请在下方查阅[已索引源码](../reference/api-index.mdx)对应的服务 ID 与公共方法数量。角色、传输限制以及已启用的模块决定了客户端可以发起哪些调用。本地管理员与已注册对等节点使用不同的服务来审查流传输。[守护进程认证](./daemon.md#auth-flow)

从网站仓库根目录重新核对本页内容，并将示例路径替换为您单独获取的 Omni 源码检出路径：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会从守护进程及导入的 Titan 健康服务中读取每个服务类及其自身的 `@Public` 方法，然后与表格进行比对。参见[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限门槛（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账号） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 实时人工会话 / 受信任本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 自身已读回执）+ operator（变更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需认证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer 读取与 operator 资源清单变更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator 预览拓扑图并提交房间提案。管理员管理激活、投递与已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理员负责准备、邀请、撤销、投递以及检查接收方控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 对等探测与回执所需的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer 资源清单、operator 容器控制、受限主机与网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询与统计需 viewer 权限，`readLocalLaunchLogs` 需 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer 资源清单、operator 软件包操作、admin 修复、演练与系统状态切换 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每项操作均检查其已注册身份、签名或仪式专属证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 实时人工会话 / 受信任本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer 读取与审查、operator 启停、管理员管理注册、本地网关重载、经审查的增量 PostgreSQL 迁移及机器凭据接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 资源清单、operator 测试预览、日志、构建与证明、admin 清理与覆写 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 房间操作、轮次作用域工具及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复与仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`, `resetHistory`, `resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（写入采集） |

集群参与能力暴露在控制器、工作节点与独立守护进程上：

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限门槛 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已认证读取与管理员降级 |

以及核心监管服务：

| 文件 | 服务 ID | 方法数 | 角色权限门槛 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——参见[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程暴露其受角色保护的指标门面，并导入 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色权限门槛 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/控制平面读取（包括 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开的 `live` 与 `ready`，其余 5 个详细方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法均需要授权。使用 `omnitron doctor` 检查特定守护进程向未认证连接暴露了哪些诊断方法；它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 采用不带版本后缀的 `Omnitron<Subsystem>` 大驼峰（PascalCase）命名形式。`Health@1.0.0` 是个例外，且不会重命名：该 ID 是 Netron 自身的带版本格式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用声明，因此 Omnitron 无法更改它。查询时请包含该后缀。

## `availableServices` 列出的内容 {#what-availableservices-lists}

当 `query_interface` 调用失败时，守护进程会记录其当前拥有的所有服务 ID。该列表是本页内容的**超集**：受管应用会将各自的服务注册到同一个 Netron 注册表中。某个应用可以在守护进程自身服务之外注册 `TransformWorker`。某个名称出现在该列表中并不代表它是守护进程服务，它未出现在本页中也并不代表存在遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 与 Web 应用在底层正是这样做的。强类型客户端接口通过 `@omnitron-dev/omnitron/dto/services` 子路径发布（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服务可通过 `queryInterface(serviceId)` 以非类型化方式查询。

## 各服务摘要 {#per-service-summary}

每个小节列出了可直接调用的方法。有关完整的参数与返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型定义。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

面向操作员定义阈值（指标超限、应用崩溃 N 次等）的告警规则与通知投递。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有告警规则 |
| `createRule(...)` | 定义一条新规则 |
| `updateRule({id, expectedRevision?, ...})` | 更新规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 移除规则（`AlertRuleTarget`，带可选的 `expectedRevision`） |
| `getEvents({ruleId?, status?, limit?})` | 已触发的告警事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 标记为已确认 |
| `getActiveAlerts({limit?, inboxFor?})` | 当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户划分的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户划分的告警收件箱已读回执（`viewer`+） |
| `getSummary()` | 汇总计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户认证、会话管理与 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 校验 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 校验会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 注销会话 |
| `getActiveSessions()` | 列出调用方自身的活动会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID / 令牌本身即凭据）。`getActiveSessions` 和 `changePassword` 为 `@Public({ auth: true })`——任何已认证调用方均可操作自身身份（不受管理员角色限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个技术栈的 `storage-objects`（需显式指定存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 包含非数据库状态在内的全量备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置定期备份 |
| `getSchedule({database})` | 读取当前调度计划 |
| `listSchedules()` | 所有已配置的调度计划 |
| `getBackupStatus()` | 有效数据库传输预算、调度结果、下次运行时间及技术栈覆盖情况 |
| `removeSchedule({database})` | 移除调度计划 |
| `listOperations()` | 待处理的备份与恢复回执，包括已审查的未知状态备份 |
| `getOperation({id})` | 读取保留的操作回执，不存在时返回 `null` |
| `cancelOperation({id, revision})` | 请求取消所审查的精确操作修订版本 |
| `reconcileOperation({id, revision})` | 在后端所有权丢失后检查保留的执行证据；绝不重放该操作的效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员允许执行新备份的决定，同时保留未知结果与恢复限制；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。读取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）受 `viewer` 角色控制；所有变更操作均需要 `admin` 权限。

操作 ID 用于标识单次尝试；复用同一操作 ID 不会再次执行备份或恢复。在取消或对账之前请先读取最新回执：若修订版本已变更，请求将被拒绝。在完成状态尚未确认期间，取消操作可能返回 `cancelling` 或 `unknown`，且不会撤销恢复操作已应用的数据库写入。对账操作仅观测已记录的执行资源；它无法根据进程缺失推断执行成功，也不能重放未确认的操作。管理审查会记录已认证的操作者及精确修订版本；它不会对归档文件进行有效性认证，也不会停止执行器。有关在线/离线准入及兼容运行时要求，请参见[未知备份审查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

对旧版按应用操作记录的兼容性访问接口。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布版本 / 栈部署工作流 |
| `rollback({app, deployedBy?})` | 在执行任何变更前拒绝操作；请通过栈工作流选择上一个发布版本 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；其中的标签不构成产物凭据 |
| `listDeployableApps()` | 返回空列表：未安装按应用执行产物的执行器 |

历史策略标签仅作为已记录的请求予以保留，并不代表已实施的发布上线过程。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 和 SSH 发现由 Omnitron 托管的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用订阅此处以获取实时 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 取消当前调用连接所拥有的订阅 |
| `getStats()` | 订阅者数量 |

这三个方法均允许查看者（viewer）调用。事件发布由守护进程内部完成。

类型化的通道常量与事件载荷从 `@omnitron-dev/omnitron/dto/events` 导出（包括 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` —— 其中包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` —— `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（fleet）操作：注册节点、排空节点以及设置节点角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 列出所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 汇总健康状态与计数 |
| `registerNode(registration)` | 向集群添加节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 将工作负载从节点上排空 |

读取操作（`listNodes`、`getNode`、`getSummary`）需要 `viewer` 权限；变更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）需要 `operator` 权限。调度器会将本地存活状态记录在其自身的注册信息中。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探测 —— 按需运行 HTTP / TCP / DB 检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已调配的基础设施清单、容器控制与主机托管入口（ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 获取完整基础设施状态（容器、环境变量、网络） |
| `listContainers()` | 列出所有受管容器 |
| `getConnectionInfo({service})` | 获取逻辑服务的已解析主机 / 端口 / 凭据 |
| `getContainerLogs({container, tail?})` | 跟踪查看单个容器的末尾日志 |
| `startContainer({container, expectedContainerId?})` | 启动受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 检查现有栈基础设施以确认保留方案，不执行协调变更 |
| `provisionStack` / `inspectHostServices` | 在执行主机上协调或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，但不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收方停止状态下，在保留的网关上验证并选择经审查的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口归属权，或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 带代次校验地发布或移除归属者的入口 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代次恢复归属者或回滚接管操作 |
| `recoverHostIngress` | 恢复被中断的入口发布 |

查看者（viewer）可读取清单和日志。启动、停止和移除容器需要操作员（operator）或管理员（administrator）权限。连接详情、基础设施调配、主机检查和网关选择允许操作员、管理员以及已认证的机器调用。入口配置、接管回滚与恢复需要 `admin` 或 `service_role` 权限。服务凭据仅授予其所允许调用的方法权限。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 集成。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 获取单个 Pod |
| `deletePod({name, namespace?})` | 删除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 跟踪查看日志 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 扩缩容 |
| `restartDeployment({name, namespace?})` | 滚动重启 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中执行命令 |

由 `omnitron k8s ...` 驱动。所有方法均需要 `admin` 权限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日志查询与流式读取。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤日志 |
| `getLogStats()` | 按应用统计日志大小与轮转情况 |
| `getIngestionStats()` | 已采集 / 已丢弃总量及缓冲区深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 返回最近 `tail` 条记录，按由旧到新顺序排列（默认 100 条） |
| `readLocalLaunchLogs({app, ...})` | 读取本地 stdout/stderr 启动日志文件（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数为 `search` 而非 `grep`，且 `streamLogs` 属于轮询模式 —— 它会返回截止至当前时刻的一页日志，而不会保持打开的长连接订阅。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史或管理其软件。有关操作顺序，请参阅[Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 清单管理 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 状态检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史数据修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 软件包（Bundle）操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端滚动发布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 应用用于绘制绿/黄/红可用性状态条（uptime-bar）的相关机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 与 Shell 自动化，由 Console、CLI 和本地 MCP 共享。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及稳定的调用方生成运行 ID 共享同一套持久化执行契约。所有方法均需要 `admin` 权限；人类会话会在服务边界重新校验。变更操作在生效前必须记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义一条流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换经审查的定义，保留其 ID 和运行历史 |
| `getPipeline({id})` | 读取单条流水线、其修订版本及条件更新能力 |
| `listPipelines()` | 列出所有已注册定义 |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，运行记录则使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除一条流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化一个稳定的请求而不执行它 |
| `startRun({runId, expectedDigest, params?})` | 单次认领经审查的请求，或恢复其已有的回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从经审查的检查点继续执行，保留已完成的工作并阻断不确定效应 |
| `reconcileRun({runId})` | 在不进行分发的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过同一稳定运行 ID 契约完成准备与启动 |
| `cancelRun({runId})` | 请求取消并等待所拥有的执行结束 |
| `getRunStatus({runId})` | 获取单次运行及其有界限的按步骤输出和诊断信息 |
| `listRuns({pipelineId?, limit?})` | 获取有界限的历史摘要；不包含步骤输出与参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其已记录的凭据 |

有关执行限制、修订版本审查、取消操作与故障恢复，请参阅 [Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：已注册的项目、栈、应用、构建方产物标识以及相对于包的编译入口。经验证的常驻归属方负责提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装与归属方凭据与已保存的定义分开保存。请参阅[固定版本发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于不可信代理（agent）代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限 `admin` 调用：它在受限子进程中捕获引导声明，并持久化最近一次成功的快照。它会返回 `refreshed` 以及各个应用的 `failures`，并在失败时保留先前的元数据。具有 `viewer` 权限的 `getTopology` 和 `getTopologyWorkspace` 会报告声明来源、捕获时间及覆盖范围警告，而无需导入引导代码。请参阅[声明覆盖范围](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的 `viewer` 操作。它会将保留的归档哈希值和字节数与发布目录进行比对，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点侧对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人类读取者以及经过身份验证的集群服务身份调用。两者均为只读、有界操作，且不包含在状态轮询中。请参阅[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项 `viewer` 操作。它返回带时间戳的先决条件检查、计划更改以及明确未验证的覆盖范围，而无需置备资源或导入应用引导代码。导入的配置名称会解析为与启动（Start）相同的运行时作用域；报告会保留公开的项目名称和栈名称。并发读取者会共享同一项正在进行的检查。请参阅[启动前就绪检查](./console.md#stacks)。

项目与栈注册表对外提供发布检查、账户操作、基础设施所有权以及按节点记录的生命周期回执。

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
| 接收端停止与恢复 | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| 接收端路由与交接 | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| 放置位置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限 `admin` 调用。未传入 `review` 时，它会针对已挂载的检出目录和保留的容器，预览两个不同的 40 字符 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入 `retainedStop`（已禁用的本地栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）时，会在不启动应用的情况下审查冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 字符 SHA-256 `review` 摘要则会应用该精确转换并审计 `project.infrastructure.reload-gateway`（存在 `retainedStop` 时亦包含在内），同时不会记录本地路径、文件内容或工作进程观察结果。

`reviewGatewayPreparation` 与 `retryPublishedApplications`（均仅限 `admin` 调用）用于在直接上传网关被拒绝后协调经审查的恢复操作。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用树、直接选择器、当前服务代次以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传入 `retryPublishedApplications` 会执行一次仅针对静态资源的重试，不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 会更改已注册的位置，同时保留项目名称、注册历史、已启用栈设置以及工作区命名空间。目录的基名（basename）并不构成重命名请求。将项目移动到另一个发布目录前，请先停止正在运行或正在启动的栈。下次启动时会从新路径重新加载配置。被拒绝的路径会保持原有注册信息不变。更新时请使用不可变的发布目录；否则可变的 `current` 符号链接可能会导致进程定义与已安装包的身份不一致。

角色要求：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer` 角色；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator` 角色；项目增删改操作（`addProject`、`updateProject`、`removeProject`）和栈创建删除操作（`createStack`、`deleteStack`）要求 `admin` 角色。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 角色。它们持久化的是目标意图，而非可执行的部署配置。请参阅[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的严格布尔模式。省略或设为 `false` 会在应用停止后移除该栈的容器；设为 `true` 则会保留容器及其所有权。字符串、数字和 `null` 均为无效值。该模式属于审查摘要、节点计划以及已签名集群许可的一部分；切换该模式会使审查失效。经确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及一个空的 `removedContainers` 列表。公开的 `stopOperation.keepInfrastructure` 会在页面和后端重载期间保留所选模式。与完全停止一样，保留基础设施会保留发布版本选择，但会禁用自动应用启动。它既不会增加仅限管理员的执行路径，也不会授予查看者变更权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的增删改查（CRUD）。

| 方法 | 作用 |
| ---- | ---- |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储密钥 |
| `delete({key})` | 删除密钥 |
| `list()` | 列出密钥名称（隐藏密钥值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，且不返回其明文 |
| `copy({from, to})` | 在密钥库（vault）键之间复制密钥，且不暴露其明文 |

始终受 `admin` 角色门控。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间通信，用于集群模式）。

| 方法 | 作用 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待处理的同步数据 |
| `issueAlertDrill()` | 为已认证的控制器在工作节点上排队一个带标记的测试事件 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids})` | 确认调用方已持久化接收的数据 |
| `getSyncStatus()` | 获取当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取一页有界的保留历史指标；需要 `admin` 或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据与载荷绑定的数据库证明结算保留的证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 接受管理员和已认证的机器身份。只有 `service_role` 可以确认已排空的批次或结算历史证据。管理员可通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认行为为检查；传入 `restore: true` 可执行修复。控制器会将每个批次绑定到其已认证的节点连接。所有 Console 读取角色和已认证的机器均可调用 `getSyncStatus`。

生产环境复制使用主节点（master）经过身份验证的网格连接，从每个从节点（slave）拉取 `drainBuffer` 批次。主节点会在调用 `ackDrained` 之前摄取批次；在获得确认之前，待处理条目仍可供重试。被拒绝的条目仍保持待处理状态。永久丢弃的条目会被记录为错误并被显式确认。

诊断复制问题时，请检查待处理条目、最近一次确认记录、节点可达性以及网格日志。读数不可用代表状态未知，而非积压为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 作用 |
| ---- | ---- |
| `getSnapshot({ fresh? }?)` | 获取主机 CPU、内存、挂载点、外部网络接口、容器以及正在运行的守护进程。当缓存快照已过期时，刷新读取会等待同一次共享采集完成。 |

Web 应用使用此方法渲染主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 为主节点上已授权的读取者和机器对等节点提供中继统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`），并签发一个有效期为 2 分钟的一次性审核 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审核凭据、截断选定的表，并在同一事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认回复丢失后查询已提交的 `TelemetryResetResult`（或 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制；由控制节点确认已提交的数据（参见[复制凭据](./cluster.md)）。

重置操作需要已启用审计存储的 PostgreSQL 控制节点（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝执行）。每次审核都绑定到调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`），将在 120 秒后过期，并在开始执行数据库操作前被消耗。

共享 DTO 和运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。参见 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 与[重置遥测历史](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制节点、工作节点和独立守护进程会报告其参与状态。已注册加入集群的控制节点还会额外报告其 PostgreSQL 租约。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久纪元、租约新鲜度、观测到的主节点及对等节点数量 |
| `stepDown()` | 在本地降级并释放该控制节点的纪元 |
| `isLeader()` | 该节点是否持有经确认的有效租约 |

所有读取操作都需要 viewer/operator/admin 角色或控制平面服务身份。降级（step-down）需要管理员权限。原有的匿名投票和心跳方法已被移除。租约观测本身并不构成对远程副作用的栅栏；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪采集与查询。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送 |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 耗时 / 状态 / 时间范围过滤 |
| `getServiceMap()` | 推导出的服务调用拓扑 |

## 认证角色回顾 {#auth-role-recap}

| 角色        | 成员                            | 典型能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 只读检查 |
| `operator`  | `operator`、`admin`                | 生命周期与扩缩容 |
| `admin`     | 仅 `admin`                       | 任意执行、自动化、SSH、关停、密钥、角色变更 |
| 匿名   | 任何有套接字访问权限的调用方          | `ping` 以及公开的登录/会话端点 |

同一服务上的不同方法可以要求不同的角色：
- `OmnitronAuth.signIn` 允许匿名调用；
  `OmnitronAuth.getActiveSessions` 要求任何已通过身份验证的调用方
  （`@Public({ auth: true })`），且仅作用于调用方自身的身份
  ——不受管理员权限限制。
- `OmnitronProject.listProjects` 需要 viewer 角色；
  `OmnitronProject.startStack` 需要 operator 角色；`OmnitronProject.deleteStack`
  需要 admin 角色。

## 在代码中查询服务 {#querying-a-service-from-your-code}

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

只需替换 URL（`tcp://server:9700`），相同的代码即可用于连接远程守护进程。

### 仅请求引导声明 — `defineRequestOnly` {#define-request-only}

当封装的引导产物必须在偏移后的端口上接收请求，同时推迟会产生副作用的后台任务直至显式验证完成时，请使用从 `@omnitron-dev/omnitron` 导出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）来导出其定义。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并封装生命周期钩子，使元数据读取方和普通进程所有者不会意外启动被推迟的工作进程。

## 反模式 {#anti-patterns}

- **在没有 RBAC 保护的情况下通过公共 TCP 平面调用变更方法。** Operator 级别的方法会修改应用状态——必须仅在恰当的身份验证保护下暴露。
- **在 RPC 上执行长时间运行的方法。** 某些方法（部署、备份恢复）可能会运行数分钟——应优先使用即发即弃模式（启动任务；轮询状态），而非长时间占用 RPC 连接。
- **向守护进程发送未经过身份验证的遥测数据。** 受管工作节点会将复制条目保留在其发件箱中。应通过已注册的节点及其持久化回执来监控传输状态。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间内部使用的管道。其结构可能在版本更新之间发生变更而不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。运维人员可以在启动构建之前使用 `previewTests` 检查所请求项目修订版本上的测试选择范围。构建执行和产物状态与部署历史相互独立。工作流详见[发布与验证](./releases.md)。

`OmnitronAudit` 暴露了 `available` 和 `list`，两者均限制为仅管理员可调用。在将空结果解读为未发生任何操作的依据之前，请先检查其可用性。审计日志记录了谁请求了控制平面变更以及变更的结果。

## Console 管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。关于事务、审计与吊销机制，参见 [Console 访问控制](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。关于所有权、主机验证与有界二进制 I/O，参见 [SSH 工作区](./terminal.md)。这两个服务均注册在主节点上；它们不是应用层的用户管理 API。

## 其他守护进程服务方法 {#additional-daemon-service-methods}

| 服务 | 公共方法 |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## 文件工作区服务 {#file-workspace-services}

| 文件 | 服务 ID | 方法数 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | 管理员 + 活跃人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 经过身份验证的网格服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工权限；变更操作和内容读取都需要具备审计意图。

`OmnitronFileNode.invoke` 运行在每个节点上，仅对经过身份验证的控制平面服务对等节点接收 v1 类型化文件协议。它实现了操作系统访问、私有暂存和持久化写入回执，并非浏览器或应用层的 RPC 代理。参见[文件工作区](./files.md)。


`OmnitronProject` 中的接收端停止、恢复、路由和交接操作仅接受经过身份验证的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表运维人员协调这些操作。节点在应用效果之前会验证所有权和准入条件。在传输中断后，控制节点仍可获取它们的持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审核的增量式 PostgreSQL 迁移，并将写入者栅栏和持久化结果记录委托给接收端独立的本地 Unix 套接字 `OmnitronPreservedDataOwner` 服务（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 还会额外暴露 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），并与 `OmnitronAlerts.markNotificationsRead` 配合，通过 Netron（`daemon.inbox_changed`）同步私有收件箱已读回执。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），从而防止过期操作作用在重建后的容器上。参见[经过审核的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与认证模型
- [架构](./architecture.md) — 这些服务的驻留位置
- [CLI](./cli.md) — 大多数命令都直接对应此处的某个方法
- [Console](./console.md) — Web 应用使用相同的服务
