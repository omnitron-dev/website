---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程暴露的所有 RPC 服务——名称、方法与角色权限。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# 服务参考 {#services-reference}

在下方[已索引源码](../reference/api-index.mdx)中查找服务 ID 和公共方法数量。角色、传输限制以及已启用的模块决定了客户端可以发起哪些调用。本地管理员和已注册的对等节点会使用不同的服务来审核流程传输。[守护进程身份验证](./daemon.md#auth-flow)

从网站仓库根目录重新检查此页面，将示例路径替换为您单独获取的 Omni 源码检出目录：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会从守护进程和导入的 Titan 健康服务中读取每个服务类及其自身的 `@Public` 方法，然后与表格进行比对。请参阅[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID (Netron) | 方法数 | 角色权限要求（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账户） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 实时人工会话 / 受信任的本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 本人已读回执）+ operator（变更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需身份验证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 读取，operator 清单与调度暂停（`drainNode`/`resumeNode`），admin 离线发布 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 预览图并提交房间提案；admin 管理激活、投递和已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | admin 准备、邀请、撤销、投递并检查接收端控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用于对等探测和回执的已注册服务身份与传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | viewer 清单与存储观测，operator 容器控制，控制平面存储准入，受限的主机和网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询和统计需 viewer，`readLocalLaunchLogs` 需 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | viewer 清单，operator 捆绑包操作，admin 修复、演练和系统状态转换 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每项操作都会校验其已注册身份、签名或特定仪式证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 实时人工会话 / 受信任的本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 读取和审核，operator 启动/停止，admin 管理注册、本地网关重载、预备发布迁移、经审核的增量 PostgreSQL 迁移以及机器凭证接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 清单，operator 测试预览、日志、构建与证明，admin 清理与覆盖 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 房间操作、回合作用域工具及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复以及仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`；[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（采集写入） |

集群参与功能暴露在控制器、工作节点和独立守护进程上：

| 文件 | 服务 ID (Netron) | 方法数 | 角色权限要求 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 经身份验证的读取与管理员降级让位 |

以及核心监管器：

| 文件 | 服务 ID | 方法数 | 角色权限要求 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 参见[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还暴露了受角色保护的指标门面，并导入了 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色权限要求 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/控制平面读取（含 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开的 `live` 与 `ready`，其余 5 个详细方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法都需要授权。使用 `omnitron doctor` 检查特定守护进程向未经过身份验证的连接暴露了哪些诊断方法。它会将观测到的暴露情况报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 采用 `Omnitron<Subsystem>` 的 PascalCase 格式，不带版本后缀。`Health@1.0.0` 是个例外，并且不会被重命名：该 ID 是 Netron 自身带版本的命名形式，由 `@omnitron-dev/titan-health` 为所有导入该模块的应用统一声明，因此 Omnitron 无权更改它。查询时请务必包含该后缀。

## `availableServices` 列出的内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录它当前拥有的服务 ID。该列表是本页面的**超集**：托管应用也会将自己的服务注册到同一个 Netron 注册表中。应用可以在守护进程自身服务之外注册 `TransformWorker`。列表中的某个名称并不能证明它是守护进程服务，它未出现在本页面上也不代表文档有所遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层正是这样做的。类型化客户端接口发布在 `@omnitron-dev/omnitron/dto/services` 子路径下（`IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IInfraService`）；其他服务可通过 `queryInterface(serviceId)` 以非类型化方式查询。

## 各服务摘要 {#per-service-summary}

每个小节列出了您可以直接调用的方法。有关完整的参数和返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型定义。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

面向操作员定义阈值的告警规则与投递（如指标超过阈值、应用崩溃 N 次等）。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 所有告警规则 |
| `createRule(...)` | 定义新规则 |
| `updateRule({id, expectedRevision?, ...})` | 修补规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 移除规则（`AlertRuleTarget`，可带可选的 `expectedRevision`） |
| `getEvents({ruleId?, status?, limit?})` | 已触发的告警事件 |
| `acknowledgeAlert({alertId, acknowledgedBy})` | 标记为已确认 |
| `getActiveAlerts({limit?, inboxFor?})` | 当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户划分的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户划分的告警收件箱已读回执（`viewer`+） |
| `getSummary()` | 汇总计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户身份验证、会话管理与 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 校验 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 校验会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 注销会话 |
| `getActiveSessions()` | 列出调用方自身的活动会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID / 令牌本身即凭证）。`getActiveSessions` 和 `changePassword` 为 `@Public({ auth: true })` —— 任何经过身份验证的调用方均可调用，仅作用于自身身份（不受管理员权限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个栈的 `storage-objects`（显式指定存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 全量备份，包含非数据库状态 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置定期备份计划 |
| `getSchedule({database})` | 读取当前计划 |
| `listSchedules()` | 列出所有已配置的计划 |
| `getBackupStatus()` | 有效数据库传输预算、计划执行结果、下次运行时间及栈覆盖情况 |
| `removeSchedule({database})` | 删除计划 |
| `listOperations()` | 待处理的备份与恢复回执，包括已审核的未知备份 |
| `getOperation({id})` | 读取保留的操作回执；若不存在则返回 `null` |
| `cancelOperation({id, revision})` | 请求取消确切已审核修订版本的操作 |
| `reconcileOperation({id, revision})` | 在失去后端所有权后检查保留的执行凭据；绝不重放该操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员的决定，允许执行新备份的同时保留未知结果与恢复限制；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。读取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）需要 `viewer` 权限；所有变更操作都需要 `admin` 权限。

操作 ID 用于标识单次尝试；重复使用同一操作 ID 不会再次执行备份或恢复。在取消或对账前请先读取最新回执：修订版本发生变更的请求将被拒绝。在完成状态尚未确认时，取消操作可能返回 `cancelling` 或 `unknown`，且不会撤销恢复操作已经写入数据库的数据。对账仅观测已记录的执行资源；它无法根据进程缺失来推断执行成功，也不能重放未确认的操作。管理员审核会记录经过身份验证的操作者与确切修订版本；它不会对归档文件进行认证，也不会停止执行器。有关在线/离线准入以及兼容运行时要求，请参阅[未知备份审核](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

对旧版按应用维度的操作记录的兼容性访问接口。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布/栈部署工作流 |
| `rollback({app, deployedBy?})` | 在发生任何变更前即拒绝执行；请通过栈工作流选择先前的发布版本 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；其中的标签并非制品证据 |
| `listDeployableApps()` | 返回空列表：未安装按应用维度的制品执行器 |

历史策略标签仅作为当时请求的记录而保留，并不代表已实施的发布（rollout）证据。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 和 SSH 发现由 Omnitron 托管的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 执行组合扫描 |

由 `omnitron discover` 调用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用在此订阅以获取实时 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 取消当前调用连接所拥有的订阅 |
| `getStats()` | 获取订阅者数量 |

这三个方法均允许查看者（viewer）调用。事件发布仅限守护进程内部使用。

带类型的频道常量与事件负载均从 `@omnitron-dev/omnitron/dto/events` 导出（包含 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——其中包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——以及 `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，还有 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（fleet）操作：注册节点、腾空（drain）节点、设置角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 列出所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 汇总健康状态与计数 |
| `registerNode(registration)` | 向集群注册一个节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 设置端点放置暂停（返回 `{ success, drainRevision }`）；正在运行的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | 当节点具有新鲜心跳（`<= 30s`）且 `drainRevision` 匹配时，清除放置暂停（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除离线节点上的放置暂停并将其标记为离线（`admin`） |

只读操作（`listNodes`、`getNode`、`getSummary`）的权限门槛为 `viewer`；资产更新与放置暂停操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）需要 `operator`；`releaseOfflineNode` 需要 `admin`。调度器会对照其自身注册信息记录本地存活状态。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探测——按需执行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已置备的基础设施资产清单、容器控制与主机自有入口（ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 获取完整基础设施状态（容器、环境变量、网络） |
| `listContainers()` | 列出所有托管容器 |
| `getConnectionInfo({service})` | 获取逻辑服务解析后的主机、端口与凭据 |
| `getContainerLogs({container, tail?})` | 追踪单个容器的尾部日志 |
| `startContainer({container, expectedContainerId?})` | 启动托管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?})` | 停止托管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除托管容器（`ManagedContainerTarget`） |
| `reviewStack` | 审视现有栈基础设施以确认保留方案，而不执行状态协调 |
| `provisionStack` / `inspectHostServices` | 在执行主机上协调或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，而不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收方停止期间，校验并选择保留网关上经过审视的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口归属或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 携带代数检查发布或移除所属方的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代数恢复所属方或回滚接管操作 |
| `recoverHostIngress` | 恢复中断的入口配置发布 |
| `observeStorage` / `storageActivity` | 读取本地存储余量、挂载限制以及活动/暂停的存储批处理预留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 检查、预留、提交并结算有界的控制器存储批处理凭据（`CONTROL_PLANE_ROLES`）；支持在 `StorageBatch`/`StorageReservation` 上设置 `observedSettlement: true`，以及通过 `settleStorage({ ticket, outcome, snapshot? })` 进行写入后实时结算 |

查看者可以读取资产清单与日志。启动、停止和移除容器需要操作员或管理员权限。连接详情、基础设施置备、主机检查和网关选择允许操作员、管理员以及经过认证的机器调用。入口配置、接管回滚和恢复需要 `admin` 或 `service_role` 权限。服务凭据仅授予其获准调用的方法。

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Kubernetes 集成。

| 方法 | 作用 |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | 列出 Pod |
| `getPod({name, namespace?})` | 获取单个 Pod |
| `deletePod({name, namespace?})` | 删除 Pod |
| `getPodLogs({name, namespace?, tail?})` | 追踪 Pod 尾部日志 |
| `listDeployments({namespace?})` | 列出 Deployment |
| `scaleDeployment({name, replicas, namespace?})` | 扩缩容 |
| `restartDeployment({name, namespace?})` | 滚动重启 |
| `listServices({namespace?})` | 列出 Service |
| `execInPod({pod, command, namespace?})` | 在 Pod 中执行命令 |

由 `omnitron k8s ...` 驱动。每个方法均需要 `admin` 权限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日志查询与流式读取。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤查询日志 |
| `getLogStats()` | 按应用统计日志大小与轮转情况 |
| `getIngestionStats()` | 已采集/丢弃总量及缓冲区深度 |
| `streamLogs({app?, level?, search?, tail?, since?})` | 返回最后 `tail` 条记录，按由旧到新排序（默认 100 条） |
| `readLocalLaunchLogs({app, ...})` | 读取本地标准输出/标准错误启动日志文件（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数名为 `search` 而非 `grep`，且 `streamLogs` 采用轮询方式——它返回截止当前时间的一页日志，不会保持持久订阅连接。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史记录或管理其软件。操作顺序请参阅[Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 资产清单 | `listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode` |
| 状态检查 | `checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck` |
| 历史记录 | `getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries` |
| 其他 | `listSshKeys`、`getCheckConfig`、`setCheckConfig`、`getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`、`getNodeDaemonHealth`、`getNodeDaemonMetrics`、`getNodeSystemSnapshot`、`getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`、`getNodeRelayStats`、`getNodeSyncStatus`、`getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| 交付包操作 | `installBundleOnNode`、`activateBundleOnNode`、`recoverBundleOnNode`、`publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`、`inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`、`recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`、`deliverSystemReceiver`、`deliverSystemInputs`、`previewSystemPair`、`transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`） |
| 升级 | `planUpgrade`、`upgradeNode`、`upgradeNodes`、`getUpgradeProgress`、`cancelUpgrade` |
| 托管后端发布 | `listKernelBuilds`、`planKernelRollout`、`startKernelRollout`、`getKernelRollout`、`reconcileKernelRollout`、`reconcileSupersededKernelRollout` |

包含 Web 应用用于绘制绿/黄/红三色可用性状态条的在线率统计机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 与 Shell 自动化，由 Console、CLI 和本地 MCP 共用。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及调用方生成的稳定运行 ID 共享同一个持久化执行契约。所有方法均需要 `admin` 权限；人工会话会在服务边界处进行重新校验。变更操作必须在生效前记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换已审视的定义，保留其 ID 与运行历史 |
| `getPipeline({id})` | 读取单个流水线、其修订版本及有条件更新能力 |
| `listPipelines()` | 列出所有已注册的定义 |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，运行记录则使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化一个稳定的运行请求而不立即执行 |
| `startRun({runId, expectedDigest, params?})` | 仅认领一次已审视的请求，或恢复其已有的回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从已审视的检查点继续执行，保留已完成的工作并阻塞不确定副作用 |
| `reconcileRun({runId})` | 在不派发任务的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过同一稳定运行 ID 契约完成准备并启动执行 |
| `cancelRun({runId})` | 请求取消并等待当前持有的执行结束 |
| `getRunStatus({runId})` | 获取单次运行状态，包含有界的分步输出与诊断信息 |
| `listRuns({pipelineId?, limit?})` | 返回有界的历史摘要；不包含步骤输出和参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其记录的证据 |

关于执行限制、修订审视、取消与故障恢复，请参阅[Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：已注册的项目、栈、应用、生产者制品标识以及相对于包的编译入口。经验证的常驻宿主（resident owner）提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装信息与宿主证据同已保存的定义分离开来。请参阅[固定版本发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于隔离不可信 Agent 代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它在受限子进程中捕获引导声明并持久化最近一次成功的快照。它返回 `refreshed` 和按应用划分的 `failures`，在失败时保留先前的元数据。`viewer` 角色的 `getTopology` 和 `getTopologyWorkspace` 会报告声明来源、捕获时间和覆盖警告，而无需导入引导代码。参见[声明覆盖范围](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的查看者（viewer）操作。它将保留的归档哈希值和字节数与发布目录进行比对，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点端对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人工读取者以及经过身份验证的集群服务身份访问。两者均为只读、有界的操作，且不会出现在状态轮询中。参见[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项查看者（viewer）操作。它返回带时间戳的前置条件检查、计划变更以及明确的未验证覆盖项，而不会预置资源或导入应用引导程序。导入的配置名称会解析为与启动（Start）相同的运行时作用域；报告会保留公共项目和栈名称。并发读取者会共享正在进行中的检查任务。参见[启动前就绪状态](./console.md#stacks)。

项目与栈注册表对外暴露发布检查、账户操作、基础设施所有权以及按节点划分的生命周期回执。

| 方法类别 | 方法 |
| --------------- | ------- |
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
| 放置规划 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 和 `migrateRelease`（仅限管理员）针对保留的 PostgreSQL 绑定，使用按程序划分的账本审查并运行已准备好的本地发布迁移（会被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒绝）。`dispatchReviewedRelease`（仅限管理员）为可恢复的发布分发绑定一次性控制器尝试计数器，而 `checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录和保留的容器（`operation: 'reload'` 或 `'adopt'`），预览两个不同的 40 位 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载。传入 `retainedStop`（已禁用本地栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）将在不启动应用的情况下审查冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 位 SHA-256 `review` 摘要则会应用该精确转换并审计 `project.infrastructure.reload-gateway`（存在时包含 `retainedStop`），且不会记录本地路径、文件内容或工作节点观测数据。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（均仅限管理员）用于在直接网关上传被拒绝后协调经过审查的恢复操作。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直接选择器、当前服务代次（serving generation）以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传递给 `retryPublishedApplications` 会执行一次仅针对静态资源的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 会更改已注册的位置，同时保留项目名称、注册历史、已启用的栈设置以及工作区命名空间。目录的 basename 并不构成重命名请求。在将项目移动到另一个发布目录之前，请先停止正在运行或正在启动的栈。下次启动时会从新路径重新加载配置。被拒绝的路径会保持注册信息不变。更新时请使用不可变的发布目录；否则，可变的 `current` 符号链接可能会导致进程定义与已安装包的身份不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer` 角色；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator` 角色；项目增删改查（`addProject`、`updateProject`、`removeProject`）和栈增删改查（`createStack`、`deleteStack`）要求 `admin` 角色。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 角色。它们持久化的是目标意图，而非可执行的部署配置。参见[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用同一严格的布尔模式。省略或设为 `false` 时，会在应用停止后移除该栈的容器；设为 `true` 则会保留容器及其所有权。字符串、数字和 `null` 均无效。该模式是审查摘要、节点计划以及已签名集群许可的一部分；切换该模式会使审查失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及一个空的 `removedContainers` 列表。公开字段 `stopOperation.keepInfrastructure` 会在页面和后端重载期间携带所选模式。保留基础设施会保持发布选择不变，但会像完全停止一样禁用自动应用启动。它不会新增仅限管理员的执行路径，也不会授予查看者（viewer）修改权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥（secret）的增删改查。

| 方法 | 作用 |
| ------ | ------ |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储 |
| `delete({key})` | 移除 |
| `list()` | 列出键名（隐藏密钥值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，而不返回其明文 |
| `copy({from, to})` | 在保险库键之间复制密钥，而不暴露其明文 |

始终受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间通信，用于集群模式）。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待处理的同步数据 |
| `issueAlertDrill()` | 为经过身份验证的控制器在工作节点上排队一个带标记的测试事件 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids})` | 确认调用方已持久接收的数据 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取分页大小受限的保留历史指标；需管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据绑定载荷的数据库证明结算保留的证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 接受管理员和经过身份验证的机器调用。只有 `service_role` 可以确认已排空的批次或结算历史证据。管理员通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认行为为检查；传入 `restore: true` 可执行修复。控制器会将每个批次绑定到其经过身份验证的节点连接。所有 Console 只读角色和经过身份验证的机器均可调用 `getSyncStatus`。

生产环境复制使用主节点（master）经过身份验证的网格连接从每个从节点（slave）拉取 `drainBuffer` 批次。主节点会在调用 `ackDrained` 之前摄取批次；在获得确认之前，待处理条目将保持可用以供重试。被拒绝的条目仍保持待处理状态。永久丢弃的条目会记录为错误并显式确认。

诊断复制问题时，请检查待处理条目、上次确认记录、节点可达性以及网格日志。不可用的读数代表状态未知，而非积压队列为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单信息。

| 方法 | 作用 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主机 CPU、内存、挂载点、外部网络接口、容器以及正在运行的守护进程。当缓存快照过期时，一次全新读取会等待一次共享采集；传入 `{ fresh: true, section: 'disks' }` 可获取轻量级的 `DiskSnapshot`。 |

Web 应用使用此接口呈现主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 供主节点上具备权限的读取方与机器对等节点获取中继统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`）并签发一个有效期为 2 分钟的一次性审查 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审查记录、截断所选表并在单个事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认回复丢失后查询已提交的 `TelemetryResetResult`（或返回 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制；控制器会对已提交的数据进行确认（参见[复制证据](./cluster.md)）。

重置操作要求控制器使用 PostgreSQL 并启用审计存储（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝这些操作）。每条审查记录都会绑定到调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`），在 120 秒后过期，并在数据库执行开始前被消耗。

共享 DTO 和运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。参见 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 与[重置遥测历史](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作节点和独立守护进程都会报告其参与状态。已注册的控制器还会额外报告其 PostgreSQL 租约。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 权威状态、原因、持久纪元（durable epoch）、租约新鲜度、观测到的主节点以及对等节点数量 |
| `stepDown()` | 本地降级并释放该控制器的纪元 |
| `isLeader()` | 该节点是否持有经确认的有效新租约 |

所有读取操作都需要 viewer/operator/admin 角色或控制平面服务身份。降级（step-down）操作需要管理员权限。原有的匿名投票与心跳方法已被移除。租约观测本身并不构成针对远程副作用的屏障（fence）；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪采集与查询。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送多个 span |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间范围过滤 |
| `getServiceMap()` | 推导出的服务调用拓扑 |

## 鉴权角色回顾 {#auth-role-recap}

| 角色        | 成员                               | 典型能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | 只读检查 |
| `operator`  | `operator`, `admin`                | 生命周期管理与扩缩容 |
| `admin`     | 仅 `admin`                         | 任意执行、自动化、SSH、关停、密钥管理、角色变更 |
| 匿名        | 任何能够访问套接字的调用方         | `ping` 以及公开的登录/会话端点 |

同一服务上的不同方法可能要求不同角色：
- `OmnitronAuth.signIn` 允许匿名调用；`OmnitronAuth.getActiveSessions` 需要任意已认证的调用方（`@Public({ auth: true })`），且仅作用于调用方自身的身份——不受管理员权限限制。
- `OmnitronProject.listProjects` 需要 viewer；`OmnitronProject.startStack` 需要 operator；`OmnitronProject.deleteStack` 需要 admin。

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

只需将 URL 替换为远程守护进程地址（`tcp://server:9700`），相同的代码即可用于远程守护进程。`@omnitron-dev/omnitron/dto/services` 还导出了共享的控制平面辅助工具，包括 `isLostRpcAcknowledgement`（用于区分不确定的传输丢失与已确认的 RPC 拒绝）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 和 `projectStarterOptions`。

### 仅限请求的引导声明 — `defineRequestOnly` {#define-request-only}

当封装好的引导产物必须在偏移后的端口上接收请求，同时将有副作用的后台任务推迟到显式验证完成后再执行时，请使用 `@omnitron-dev/omnitron` 导出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）声明其定义。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并封装生命周期钩子，使元数据读取器和普通进程所有者不会意外启动被推迟的工作进程。

## 反模式 {#anti-patterns}

- **在未启用 RBAC 的情况下通过公共 TCP 平面调用变更方法。** Operator 级别的方法会改变应用状态——仅应在妥善鉴权后暴露。
- **在 RPC 上执行长耗时调用。** 某些方法（如部署、备份恢复）可能运行数分钟——应优先采用“触发后即忘”（fire-and-forget）模式（启动运行，然后轮询状态），而不是长时间占用 RPC 连接。
- **向守护进程发送未经身份验证的遥测数据。** 受管工作节点会在其发件箱（outbox）中保留复制条目。请通过已注册节点及其持久化回执来监控投递状态。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间（daemon-to-daemon）的内部通信机制，其接口结构可能在版本更新时发生变更而恕不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。运维人员可在启动构建前使用 `previewTests` 检查所请求项目修订版本上的测试选择结果。`prune`（仅限管理员）支持可选的 `project` 作用域，会在删除产物之前保护活动技术栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作节点或消费者证据）和审计历史记录，拒绝旧版 `apply: true` 参数，并要求提供其预览操作返回的 64 位十六进制 `review` 摘要。构建执行和产物状态与部署历史相互独立。完整工作流参见[发布与验证](./releases.md)。

`OmnitronAudit` 暴露 `available` 和 `list` 两个方法，均仅限管理员访问。在将空结果解读为未发生任何操作之前，请先检查其可用性。审计追踪会记录控制平面变更的请求者及其结果。

## 控制台管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。有关事务、审计和撤销机制，参见[控制台访问](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。有关所有权、主机验证和有界二进制 I/O，参见[SSH 工作区](./terminal.md)。这两个服务均注册在主节点上；它们并非应用层用户管理 API。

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

| 文件 | 服务 ID | 方法 | 角色限制 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 活跃的人类会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已认证的网格服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新校验人类操作者权限；变更操作和内容读取均要求具备审计意图。

`OmnitronFileNode.invoke` 运行在每个节点上，仅面向已认证的控制平面服务对等节点接收 v1 类型化文件协议请求。它实现了操作系统访问、私有暂存和持久写入回执，并非浏览器或应用 RPC 代理。参见[文件工作区](./files.md)。


`OmnitronProject` 中的接收方停止、恢复、路由和交接操作仅接受已认证的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表操作员协调这些操作。节点在应用效果前会验证所有权和准入条件。在发生传输中断后，控制器仍可获取其持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审查的增量 PostgreSQL 迁移，将写入方隔离（writer fencing）和持久结果持久化委托给接收方独立的本地 Unix 套接字服务 `OmnitronPreservedDataOwner`（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 还与 `OmnitronAlerts.markNotificationsRead` 一同暴露了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），用于通过 Netron 同步私有收件箱的已读回执（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以防止过期操作误作用于已重建的容器。参见[经过审查的增量 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与认证模型
- [架构](./architecture.md) — 这些服务的运行位置
- [CLI](./cli.md) — 大多数命令直接对应此处的一个方法
- [控制台](./console.md) — Web 应用使用相同的服务
