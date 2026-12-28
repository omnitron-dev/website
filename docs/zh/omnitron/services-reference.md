---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程公开的所有 RPC 服务——名称、方法与角色。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "6779cee7f73337f9"
---

# 服务参考 {#services-reference}

可在下方的[索引源码](../reference/api-index.mdx)中查询服务 ID 和公共方法数量。角色、传输限制及已启用的模块决定了客户端可以发起哪些调用。本地管理员与已注册对等节点使用不同的服务来审阅流传输。[守护进程身份验证](./daemon.md#auth-flow)

请在网站仓库根目录重新核对此页面，并将示例路径替换为你单独获取的 Omni 源码检出路径：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会从守护进程以及导入的 Titan 健康服务中读取每个服务类及其自身的 `@Public` 方法，然后将其与下表进行比对。请参阅[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色门槛（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账户） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 实时人工会话 / 受信任的本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 本人已读回执）+ operator（变更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需身份验证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Viewer 读取及 operator 资产清单变更 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 预览图谱并提交房间提案。管理员管理激活、投递与已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理员准备、邀请、撤销、投递并检查接收控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用于对等节点探测和回执的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Viewer 资产清单查看、operator 容器控制、受限主机与网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询与统计使用 viewer，`readLocalLaunchLogs` 使用 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Viewer 资产清单查看、operator 包操作、admin 修复、演练与系统转换 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每个操作都会校验其已注册身份、签名或仪式特定证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 实时人工会话 / 受信任的本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Viewer 读取与审阅，operator 启停，管理员管理注册、本地网关重载、已审阅的增量式 PostgreSQL 迁移以及机器凭据接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 资产清单查看，operator 测试预览、日志、构建与证明，admin 清理与覆盖 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 房间操作、轮次作用域工具及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复及仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（写入采集） |

集群参与服务会在控制器、工作节点以及独立守护进程上公开：

| 文件 | 服务 ID（Netron） | 方法数 | 角色门槛 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 经身份验证的读取与管理员降级卸任 |

此外还有核心监督器：

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合——请参阅 [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还会公开受角色保护的指标门面，并导入 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/控制平面读取（包括 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开的 `live` 与 `ready`，其余 5 个详细方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法均要求授权。可使用 `omnitron doctor` 检查特定守护进程向未认证连接公开了哪些诊断方法。它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 采用不带版本后缀的 `Omnitron<Subsystem>` 帕斯卡命名形式（PascalCase）。`Health@1.0.0` 是个例外，且不会重命名：该 ID 是 Netron 自身的带版本格式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用程序声明，因此 Omnitron 无权更改它。查询时请务必包含该后缀。

## `availableServices` 列出的内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录它实际拥有的服务 ID。该列表是本页面的**超集**：受管应用程序也会将各自的服务注册到同一个 Netron 注册表中。应用程序可以在守护进程自身服务之外注册 `TransformWorker`。某个名称出现在该列表中并不能证明它是守护进程服务，而本页未列出某个名称也并不意味着文档存在遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层正是这样做的。类型化客户端接口由 `@omnitron-dev/omnitron/dto/services` 子路径导出（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服务则可通过 `queryInterface(serviceId)` 以非类型化方式查询。

## 各服务摘要 {#per-service-summary}

每个小节列出了可直接调用的方法。有关完整的参数和返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

针对操作员所定义阈值（指标超过某值、应用崩溃 N 次等）的告警规则与投递。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 获取所有告警规则 |
| `createRule(...)` | 定义新规则 |
| `updateRule({id, expectedRevision?, ...})` | 局部更新规则（可选 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 移除规则（带可选 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 获取已触发的告警事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 标记为已确认 |
| `getActiveAlerts({limit?, inboxFor?})` | 当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户划分的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户划分的告警收件箱已读回执（`viewer`+） |
| `getSummary()` | 汇总计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户身份验证、会话管理及 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 校验 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 校验会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 注销会话 |
| `getActiveSessions()` | 列出调用方自身的活跃会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID / 令牌本身即凭据）。`getActiveSessions` 和 `changePassword` 为 `@Public({ auth: true })`——任何经身份验证的调用方均可调用，仅作用于其自身身份（不设管理员权限门槛）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与定时调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个技术栈的 `storage-objects`（显式存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 包含非数据库状态在内的全量备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置周期性备份 |
| `getSchedule({database})` | 读取当前调度计划 |
| `listSchedules()` | 列出所有已配置的调度计划 |
| `getBackupStatus()` | 获取有效数据库传输预算、调度结果、下次运行时间及技术栈覆盖情况 |
| `removeSchedule({database})` | 删除调度计划 |
| `listOperations()` | 待处理的备份与恢复回执，包括已审阅的未知状态备份 |
| `getOperation({id})` | 读取保留的操作回执，若不存在则返回 `null` |
| `cancelOperation({id, revision})` | 请求取消经审阅的精确操作修订版本 |
| `reconcileOperation({id, revision})` | 在后端所有权丢失后检查保留的执行证据；绝不重放操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员允许执行新备份的决定，同时保留未知结果状态与恢复限制；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。读取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）的权限门槛为 `viewer`；所有变更操作均需要 `admin`。

一个操作 ID 标识一次尝试；重复使用该 ID 不会再次执行备份或恢复。在取消或对账前请先读取最新回执：修订版本发生变更时请求将被拒绝。在完成状态尚未确认时，取消操作可能会返回 `cancelling` 或 `unknown`，并且不会撤销恢复操作已经写入数据库的更改。对账操作仅观测已记录的执行资源；它无法根据进程缺失推断操作成功，也无法重放未确认的操作。管理员审阅会记录经身份验证的操作者与精确修订版本；它既不会认证归档文件，也不会停止执行器。有关在线/离线准入及兼容运行时要求，请参阅[未知备份审阅](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

提供对旧版单应用操作记录的兼容访问。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布/技术栈（release/stack）部署工作流 |
| `rollback({app, deployedBy?})` | 在发生任何变更前拒绝执行；请通过技术栈工作流选择先前的发布版本 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；标签不构成产物证据 |
| `listDeployableApps()` | 返回空列表：未安装单应用产物执行器 |

历史策略标签仅作为已记录的请求保留，并不表示存在已实现的发布上线机制。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 与 SSH 发现由 Omnitron 托管的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 执行组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用在此订阅以获取实时 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 取消当前调用连接所持有的订阅 |
| `getStats()` | 获取订阅者数量 |

这三个方法均允许 `viewer` 调用。事件发布仅在守护进程内部进行。

类型化的频道常量与事件载荷从 `@omnitron-dev/omnitron/dto/events` 导出（包括 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` —— 其中包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` —— `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（fleet）操作：注册节点、排空负载、设置角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 列出所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 获取汇总的健康状态与计数 |
| `registerNode(registration)` | 向集群添加节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 将工作负载从节点排空 |

读取操作（`listNodes`、`getNode`、`getSummary`）要求 `viewer` 权限；变更操作（`registerNode`、`removeNode`、`setRole`、`drainNode`）要求 `operator` 权限。调度器会将其本地存活状态记录在自身的注册条目上。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探测——按需执行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已配置的基础设施清单、容器控制以及主机自有入口（host-owned ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 获取完整基础设施状态（容器、环境变量、网络） |
| `listContainers()` | 列出所有托管容器 |
| `getConnectionInfo({service})` | 获取逻辑服务解析后的主机 / 端口 / 凭据 |
| `getContainerLogs({container, tail?})` | 跟踪查看单个容器的日志 |
| `startContainer({container, expectedContainerId?})` | 启动托管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止托管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除托管容器（`ManagedContainerTarget`） |
| `reviewStack` | 审查现有技术栈基础设施以评估保留情况，但不执行调谐 |
| `provisionStack` / `inspectHostServices` | 在执行主机上调谐或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，但不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收端停止状态下，于保留的网关上验证并选择经审查的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口归属关系或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 结合代际检查发布或移除所有者的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代际恢复所有者或回滚接管操作 |
| `recoverHostIngress` | 恢复中断的入口发布操作 |

`viewer` 可读取清单和日志。启动、停止和移除容器需要 `operator` 或管理员（administrator）权限。连接详情、配置部署、主机检查和网关选择允许 `operator`、管理员及已认证机器调用。入口配置、接管回滚及恢复需要 `admin` 或 `service_role` 权限。服务凭据仅授予允许其调用的方法权限。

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
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤查询日志 |
| `getLogStats()` | 各应用的日志大小与轮转统计 |
| `getIngestionStats()` | 采集/丢弃总量及缓冲区深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 返回最近 `tail` 条日志，按从旧到新排序（默认 100 条） |
| `readLocalLaunchLogs({app, ...})` | 读取本地标准输出/标准错误启动日志文件（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数名为 `search` 而非 `grep`，且 `streamLogs` 采用轮询模式——它返回截止到当前时间的一页日志，不会保持长连接订阅。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史或管理其软件。操作顺序请参阅[Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 资产清单 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 状态检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh 与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 制品包操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端上线 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

包含 Web 应用用于绘制绿/黄/红可用性状态条的在线时间柱状图（uptime-bar）机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

供 Console、CLI 和本地 MCP 共用的 Xec 与 Shell 自动化能力。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及稳定的调用方生成运行 ID 共用同一套持久化执行契约。所有方法均需要 `admin` 权限；人类用户会话会在服务边界重新校验。变更操作在生效前必须记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义一条流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换经审查的定义，同时保留其 ID 与运行历史 |
| `getPipeline({id})` | 读取单个流水线、其修订版本及条件更新能力 |
| `listPipelines()` | 列出所有已注册的定义 |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义与历史运行摘要。定义使用其当前目标，运行记录则使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化稳定的执行请求而不立即执行 |
| `startRun({runId, expectedDigest, params?})` | 仅认领一次经审查的请求，或恢复其现有回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从经审查的检查点继续执行，保留已完成的工作并阻塞不确定副作用 |
| `reconcileRun({runId})` | 在不进行派发的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过相同的稳定运行 ID 契约执行准备与启动 |
| `cancelRun({runId})` | 请求取消并等待已持有的执行结束 |
| `getRunStatus({runId})` | 获取单次运行及其有界限的逐步骤输出与诊断信息 |
| `listRuns({pipelineId?, limit?})` | 有界限的历史摘要；不包含步骤输出与参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其记录的证据 |

有关执行限制、修订审查、取消操作与故障恢复，请参阅[Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：已注册的项目、技术栈、应用、生产者产物标识以及相对于包的编译入口。经验证的常驻所有者会提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装状态及所有者证据与已保存的定义分开保存。参阅[固定版本发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于隔离不可信智能体代码的沙盒。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它在受限子进程中捕获引导（bootstrap）声明，并持久化最近一次成功的快照。它返回 `refreshed` 和按应用划分的 `failures`，并在失败时保留先前的元数据。具有查看者权限的 `getTopology` 和 `getTopologyWorkspace` 无需导入引导代码即可报告声明来源、捕获时间和覆盖警告。参见[声明覆盖范围](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的查看者操作。它将保留的归档哈希值和字节数与发布目录进行比对，报告被修改的已安装入口点和框架构建元数据，且绝不创建启动回执。其节点侧对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人类读取者及经过身份验证的集群服务身份调用。两者均为只读且受限操作，且不包含在状态轮询中。参见[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项查看者操作。它返回带时间戳的前置条件检查、计划变更以及明确的未验证覆盖范围，而不会执行置备或导入应用引导代码。导入的配置名称会解析为与 Start 相同的运行时作用域；报告保留公开的项目和堆栈名称。并发读取者共享同一正在进行的检查。参见[启动前就绪检查](./console.md#stacks)。

项目与堆栈注册表公开了发布检查、账户操作、基础设施所有权以及按节点划分的生命周期回执。

| 方法类别 | 方法 |
| --------------- | ------- |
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
| 放置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录和保留容器，预览两个不同 40 字符 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入返回的 64 字符 SHA-256 `review` 摘要将应用该精确转换，并记录 `project.infrastructure.reload-gateway` 审计日志，同时不记录本地路径、文件内容或工作节点观测结果。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（均仅限管理员调用）用于在直接网关上传被拒绝后协调经审核的恢复流程。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直接选择器、正在提供服务的代次（serving generation）以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传入 `retryPublishedApplications` 会执行一次仅静态内容的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 会更改已注册的路径，同时保留项目名称、注册历史、已启用堆栈的设置以及工作区命名空间。目录基名（basename）并不构成重命名请求。在将项目移动到另一个发布目录之前，请先停止正在运行或正在启动的堆栈。配置将在下次启动时从新路径重新加载。被拒绝的路径不会改变现有注册信息。更新时请使用不可变的发布目录；否则可变的 `current` 符号链接可能导致进程定义与已安装包的身份标识不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer`；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator`；项目增删改（`addProject`、`updateProject`、`removeProject`）和堆栈增删（`createStack`、`deleteStack`）要求 `admin`。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 权限。它们持久化的是目标意图，而非可执行的部署配置。参见[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 与 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用同一套严格的布尔模式。省略或设为 `false` 会在应用停止后移除堆栈的容器；设为 `true` 则保留这些容器及其所有权。字符串、数字和 `null` 均为无效值。该模式是审核摘要、节点计划和签名集群许可的一部分；切换该模式会使审核失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 列表。公开的 `stopOperation.keepInfrastructure` 会在页面和后端重载期间保留所选模式。与完全停止一样，保留模式会保留发布版本选择，但会禁用应用自动启动。它不会新增仅限管理员的执行路径，也不会授予查看者变更权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的增删改查（CRUD）。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储 |
| `delete({key})` | 删除 |
| `list()` | 列出键名（隐藏密钥值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，且不返回其明文 |
| `copy({from, to})` | 在保险库键之间复制密钥，且不暴露其明文 |

始终受 `admin` 角色权限控制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间通信，用于集群模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待同步数据 |
| `issueAlertDrill()` | 为已验证的控制器在工作节点上将标记的测试事件加入队列 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids})` | 确认调用方已持久化接收的数据 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取保留历史指标的有界分页；仅限管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 依据与负载绑定的数据库证明结算保留的证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 允许管理员和经过身份验证的机器调用。只有 `service_role` 可以确认已排空的批次或结算历史证据。管理员可通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认为检查模式；传入 `restore: true` 可执行修复。控制器会将每个批次绑定到其经过身份验证的节点连接。所有 Console 读取角色和经过身份验证的机器均可调用 `getSyncStatus`。

生产环境复制通过主节点（master）经过身份验证的网格（mesh）连接从各从节点（slave）拉取 `drainBuffer` 批次。主节点在调用 `ackDrained` 之前会先摄取批次；待处理条目在被确认前会保持可用以供重试。被拒绝的条目仍保持待处理状态。永久丢弃的条目会记录为错误并被显式确认。

诊断复制问题时，请检查待处理条目、最近一次确认、节点可达性以及网格日志。无法获取的读数代表状态未知，而非积压为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | 主机 CPU、内存、挂载点、外部接口、容器及运行中的守护进程。当缓存快照过期时，实时读取会等待一次共享采集完成。 |

Web 应用使用此方法展示主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` 向主节点上获得授权的读取者和机器对等节点返回中继统计信息。工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制。控制器会对已提交的数据进行确认。参见[复制证据](./cluster.md)。

管理员通过 `previewReset({ scope })` 查看涉及的表，并通过 `resetHistory({ scope, review })` 确认。控制器在同一事务中保存回执。可使用 `resetReceipt({ scope, review })` 查询回执。 [`omnitron telemetry reset`](./cli.md#telemetry-reset)

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作节点和独立守护进程会报告其集群参与状态。已加入的控制器还会额外报告其 PostgreSQL 租约。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久纪元（durable epoch）、租约新鲜度、观测到的主节点以及对等节点数量 |
| `stepDown()` | 在本地降级并释放该控制器的纪元 |
| `isLeader()` | 此节点是否持有经确认的新鲜租约 |

所有读取操作均需要 viewer/operator/admin 角色或控制平面服务身份。降级（step-down）需要管理员权限。先前的匿名投票和心跳方法已被移除。租约观测本身并不构成对远程副作用的隔离栅栏（fence）；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪摄取与查询。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个跨度（span） |
| `ingestBatch({spans})` | 批量推送 |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 耗时 / 状态 / 时间范围筛选 |
| `getServiceMap()` | 派生的服务调用拓扑 |

## 鉴权角色回顾 {#auth-role-recap}

| 角色        | 成员                            | 典型权限 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 只读查看 |
| `operator`  | `operator`, `admin`                | 生命周期与扩缩容 |
| `admin`     | 仅 `admin`                       | 任意执行、自动化、SSH、关机、密钥、角色变更 |
| 匿名        | 任何具有套接字访问权限的调用方      | `ping` 以及公开登录/会话端点 |

同一服务上的不同方法可能要求不同角色：
- `OmnitronAuth.signIn` 允许匿名调用；`OmnitronAuth.getActiveSessions` 要求任意已认证的调用方（`@Public({ auth: true })`），仅针对调用方自身身份进行操作，不受管理员权限限制。
- `OmnitronProject.listProjects` 要求 `viewer` 角色；`OmnitronProject.startStack` 要求 `operator` 角色；`OmnitronProject.deleteStack` 要求 `admin` 角色。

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

只需替换 URL（`tcp://server:9700`），相同的代码即可用于远程守护进程。

### 仅处理请求的引导声明 — `defineRequestOnly` {#define-request-only}

当密封的引导产物需要在偏移端口上接收请求，同时将带有副作用的后台任务推迟到显式验证完成后再启动时，请使用从 `@omnitron-dev/omnitron` 导出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）来导出其定义。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并密封生命周期钩子，从而防止元数据读取器和普通进程所有者意外启动延迟的工作进程。

## 反模式 {#anti-patterns}

- **在没有 RBAC 的情况下通过公共 TCP 平面调用变更方法。** 操作员级别的方法会更改应用状态——仅应在适当的鉴权机制之后暴露。
- **在 RPC 上执行长时间运行的调用。** 某些方法（如部署、备份恢复）可能会运行数分钟——应优先采用即发即弃（fire-and-forget）模式（启动运行后轮询状态），而不是长时间保持 RPC 连接。
- **向守护进程发送未经认证的遥测数据。** 受管工作进程会在其发件箱（outbox）中保留复制条目。应通过已注册节点及其持久化回执来监控投递情况。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间的内部通信机制，其接口结构可能在版本更新时发生变更且恕不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments` 方法。操作员可以在启动构建之前使用 `previewTests` 查看所请求项目修订版本上的测试选择情况。构建执行与产物状态独立于部署历史记录。工作流程请参阅[发布与验证](./releases.md)。

`OmnitronAudit` 公开了 `available` 和 `list` 方法，两者均仅限管理员调用。在将空结果解读为“未发生任何操作”之前，请先检查可用性。审计跟踪会记录谁请求了控制平面变更以及相应的结果。

## 控制台管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。关于事务、审计和吊销机制，请参阅[控制台访问](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。关于所有权、主机验证和有界二进制 I/O，请参阅[SSH 工作区](./terminal.md)。这两个服务均注册在主节点（master）上，它们并非应用级用户管理 API。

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
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 活跃的人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已认证的网格（mesh）服务身份 |

`OmnitronFiles` 是仅限主节点（master）使用的管理员 API，包含：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工操作权限；变更操作和内容读取均需要审计意图说明。

`OmnitronFileNode.invoke` 运行在各个节点上，仅面向已认证的控制平面服务对等方接收 v1 类型化文件协议。它实现了操作系统访问、私有暂存以及持久化写入回执，并非浏览器或应用级 RPC 代理。请参阅[文件工作区](./files.md)。


`OmnitronProject` 中的接收端停止、恢复、路由和交接操作仅接受已认证的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表操作员协调这些操作。节点会在应用生效前验证所有权和准入条件。在发生传输中断后，控制器仍可获取它们的持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审查的增量式 PostgreSQL 迁移，将写入端隔离（writer fencing）与结果持久化委托给接收方独立的本地 Unix 套接字服务 `OmnitronPreservedDataOwner`（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 公开了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），与 `OmnitronAlerts.markNotificationsRead` 配合，通过 Netron（`daemon.inbox_changed`）同步私有收件箱的已读回执。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以防止过时操作作用到重建后的容器上。请参阅[经过审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与鉴权模型
- [架构](./architecture.md) — 这些服务所处的位置
- [CLI](./cli.md) — 大多数命令都直接对应此处的某个方法
- [控制台](./console.md) — Web 应用使用相同的服务
