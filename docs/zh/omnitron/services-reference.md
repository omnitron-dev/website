---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程暴露的所有 RPC 服务——名称、方法与角色。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# 服务参考 {#services-reference}

可在下表中查找以下[已索引源码](../reference/api-index.mdx)的服务 ID 和公共方法数量。角色、传输限制以及已启用的模块决定了客户端可以发起哪些调用。本地管理员与已注册对等节点会使用不同的服务来审核流程传输。[守护进程身份验证](./daemon.md#auth-flow)

请在网站仓库根目录重新核对此页面，并将示例路径替换为你单独获取的 Omni 源码检出目录：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会读取守护进程中的每个服务类及其自身的 `@Public` 方法，以及导入的 Titan 健康检查服务，然后将其与下表进行比对。参见[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色门槛（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账户） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 活跃人工会话 / 受信任的本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 本人已读回执）+ operator（变更） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需身份验证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer 读取，operator 清单与放置保留（`drainNode`/`resumeNode`），admin 离线释放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operator 预览拓扑图并提交房间提案。管理员管理激活、投递与已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | 管理员负责准备、邀请、撤销、投递并检查接收端控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 用于对等节点探测与回执的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Viewer 清单与存储观测，operator 容器控制，控制平面存储准入，受限的主机与网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | 日志查询与统计为 viewer，`readLocalLaunchLogs` 为 `service_role` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Viewer 清单，operator 包操作，admin 修复、演练、系统转换及 Linux 用户管理器配对更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每项操作都会校验其已注册身份、签名或特定仪式证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 活跃人工会话 / 受信任的本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer 读取与停止审核；operator 生命周期、启动审核与发布检查；管理员负责管理注册、主机/迁移/放置审核、本地网关重载、已准备的发布迁移、已审核的增量式 PostgreSQL 迁移以及机器凭据接收端协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer 清单，operator 测试预览、日志、构建与证明，admin 清理与覆写 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Operator 房间操作、轮次作用域工具以及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复以及仅限机器的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[ `previewReset`、`resetHistory`、`resetReceipt` ](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（写入采集） |

集群参与服务会在控制器、工作节点以及独立守护进程上暴露：

| 文件 | 服务 ID（Netron） | 方法数 | 角色门槛 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 经身份验证的读取与管理员卸任 |

以及核心监管器：

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 — 参见[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还会暴露受角色保护的指标外观，并导入 Titan 健康检查服务：

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Viewer/控制平面读取（包括 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开 `live` 与 `ready`，5 个详细方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法都需要授权。使用 `omnitron doctor` 可以检查特定守护进程向未经过身份验证的连接暴露了哪些诊断方法。它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 都采用无版本后缀的 `Omnitron<Subsystem>` PascalCase 形式。`Health@1.0.0` 是个例外，且不会重命名：该 ID 是 Netron 自身的带版本形式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用统一声明，因此并非 Omnitron 可自行更改。查询时请包含该后缀。

## `availableServices` 列出的内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录其实际拥有的服务 ID。该列表是本页面所列内容的**超集**：受管应用会将其自身的服务注册到同一个 Netron 注册表中。某个应用可以在守护进程自身服务之外注册 `TransformWorker`。某个名称出现在该列表中并不代表它是守护进程服务，它未出现在本页面中也并不代表存在遗漏。

可通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层正是这样做的。守护进程服务的类型化客户端接口从 `@omnitron-dev/omnitron/dto/services` 导出（包括 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；专用本地 Unix 套接字上的私有内部守护进程/守护器 IPC 服务（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）不会暴露在公共守护进程总线上。

## 各服务概览 {#per-service-summary}

每个小节列出了您可以直接调用的方法。如需查看完整的参数和返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型定义。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

针对运维人员自定义阈值（如指标超过阈值、应用崩溃 N 次等）的告警规则与投递服务。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 获取所有告警规则 |
| `createRule(...)` | 定义一条新规则 |
| `updateRule({id, expectedRevision?, ...})` | 更新规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 删除规则（`AlertRuleTarget`，可携带可选的 `expectedRevision`） |
| `getEvents({ruleId?, status?, limit?})` | 获取已触发的告警事件 |
| `acknowledgeAlert({alertId})` | 将告警标记为已确认（确认人从已认证会话中提取） |
| `getActiveAlerts({limit?, inboxFor?})` | 获取当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户划分的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户划分的告警收件箱已读回执（`viewer` 及以上） |
| `getSummary()` | 获取汇总计数（未解决 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户认证、会话管理及 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 开启会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 验证 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 验证会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 注销会话 |
| `getActiveSessions()` | 列出调用方自身的活跃会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID 或令牌本身即作为凭证）。`getActiveSessions` 和 `changePassword` 标记为 `@Public({ auth: true })` —— 任何已认证的调用方均可调用，仅操作其自身身份（不受管理员权限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个栈的 `storage-objects`（需显式指定存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 执行包含非数据库状态的完整备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份中恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置定期备份计划 |
| `getSchedule({database})` | 读取当前备份计划 |
| `listSchedules()` | 列出所有已配置的备份计划 |
| `getBackupStatus()` | 获取有效的数据库传输预算、计划执行结果、下次运行时间及栈覆盖情况 |
| `removeSchedule({database})` | 移除备份计划 |
| `listOperations()` | 列出待处理的备份和恢复操作回执，包括已审核的未知状态备份 |
| `getOperation({id})` | 读取保留的操作回执；若不存在则返回 `null` |
| `cancelOperation({id, revision})` | 请求取消指定精确修订版本（revision）的已审核操作 |
| `reconcileOperation({id, revision})` | 在后端失去所有权后检查保留的执行证据；绝不会重放操作效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员允许执行新备份的决定，同时保留未知结果与恢复限制；自 0.4.13 版本起可用 |

由 `omnitron backup` 命令驱动。读取类方法（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）要求 `viewer` 权限；所有变更操作均要求 `admin` 权限。

操作 ID 用于标识单次尝试；重复使用同一操作 ID 不会再次执行备份或恢复。在执行取消或对账前请先读取最新回执：若修订版本已变更，请求将被拒绝。在完成状态尚未确认期间，取消操作可能返回 `cancelling` 或 `unknown`，且不会撤销恢复操作已写入数据库的更改。对账仅观测已记录的执行资源；无法仅凭进程缺失推断操作成功，也无法重放未确认的操作。管理员审核会记录已认证的操作者及精确的修订版本；它既不会对归档文件进行认证，也不会停止执行器。有关在线/离线准入及兼容运行时要求，请参阅[未知备份审核](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

提供对旧版单应用操作记录的兼容性访问。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请改用发布（release）/栈部署工作流 |
| `rollback({app, deployedBy?})` | 在任何变更前即拒绝执行；请通过栈工作流选择上一版本发布 |
| `getHistory({app?, limit?})` | 返回保留的旧版操作记录；其中的标签并非制品证据 |
| `listDeployableApps()` | 返回空列表：未安装单应用制品执行器 |

历史策略标签仅作为当时记录的请求保留，并不代表实际已实施发布。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 和 SSH 发现受 Omnitron 管理的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 执行组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用通过订阅此服务获取实时 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 注销当前调用连接所持有的订阅 |
| `getStats()` | 获取订阅者数量 |

这三个方法均允许 `viewer` 调用。事件发布由守护进程内部完成。

带类型的频道常量与事件载荷从 `@omnitron-dev/omnitron/dto/events` 导出（包括 `APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS`——含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'`——`ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群操作：注册节点、排空（drain）、设置角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 列出所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 获取健康状态与计数汇总 |
| `registerNode(registration)` | 向集群添加节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 设置端点调度暂停保留（`{ success, drainRevision }`）；运行中的进程保持在线 |
| `resumeNode({nodeId, drainRevision})` | 当节点具备近期心跳（`<= 30s`）且 `drainRevision` 匹配时，清除调度暂停保留（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除离线节点的调度暂停保留并将其标记为离线（`admin`） |

读取操作（`listNodes`、`getNode`、`getSummary`）要求 `viewer` 权限；清单更新与调度暂停保留操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）要求 `operator` 权限；`releaseOfflineNode` 要求 `admin` 权限。调度器会针对其自身的注册记录上报本地存活性。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探测 —— 按需运行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已置备的基础设施清单、容器控制以及主机归属的入口（ingress）管理。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 获取完整的基础设施状态（容器、环境变量、网络） |
| `listContainers({owner?}?)` | 列出所有托管容器（可选 `owner` 过滤条件） |
| `getConnectionInfo({service, project?, stack?})` | 解析逻辑服务的主机 / 端口 / 凭证信息 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 追踪单个容器的日志 |
| `startContainer({container, expectedContainerId?})` | 启动托管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止托管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除托管容器（`ManagedContainerTarget`） |
| `reviewStack` | 检查现有栈基础设施以确认保留项，不执行协调（reconcile） |
| `provisionStack` / `inspectHostServices` | 在执行主机上协调或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，不读取命令行、日志或凭证 |
| `selectGatewayModule` | 在接收方停止期间，校验并选择保留网关上经过审核的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口所有权或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 结合代次（generation）检查发布或移除所有者的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代次恢复所有者或回滚接管操作 |
| `recoverHostIngress` | 恢复中断的入口发布 |
| `observeStorage` / `storageActivity` | 读取本地存储余量、挂载限制（`readyDecline?`）以及活跃/暂停的存储批次预留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | 检查、预留、提交并结算有界控制器存储批次凭据（`CONTROL_PLANE_ROLES`）；支持 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 绑定（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、写入后的新状态结算 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及通过 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` 进行未认领撤回 |

`viewer` 可读取清单与日志。启动、停止和移除容器需要 `operator` 或管理员权限。连接详情、置备、主机检查与网关选择允许 `operator`、管理员以及已认证的机器调用。入口配置、接管回滚与恢复需要 `admin` 或 `service_role` 权限。服务凭证仅授予其获准调用的方法权限。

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
| `getIngestionStats()` | 已采集/已丢弃总量及缓冲区深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 返回最近 `tail` 条记录，按时间从旧到新排列（默认 100 条） |
| `readLocalLaunchLogs({handles, ...})` | 分页读取接收端本地 `logs` 数据库行（`nodeId IS NULL`），用于已确认句柄及启动窗口（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。请注意，全文过滤参数是 `search` 而非 `grep`，且 `streamLogs` 采用轮询机制——它会返回截至当前时间的一页数据，而不会保持订阅连接打开。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册机器、查看其健康历史记录或管理其软件。操作顺序请参阅[Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 资产清单 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 其他 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle 操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair`（`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`） |
| User-manager 配对更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端滚动发布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上暴露 `preflightSelectionRevision`） |

包含 Web 应用用于绘制绿/黄/红可用性状态条的运行时间条（uptime-bar）机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Xec 与 Shell 自动化，由控制台、CLI 和本地 MCP 共享。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及调用方生成的稳定运行 ID 共用同一套持久化执行契约。所有方法均需要 `admin` 权限；人工会话会在服务边界处重新验证。变更操作在生效前必须记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换经审查的定义，保留其 ID 与运行历史 |
| `getPipeline({id, workspace?})` | 读取单个流水线、其修订版本以及条件更新能力 |
| `listPipelines(query?)` | 列出已注册的定义（支持可选的分页/过滤查询） |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，运行记录则使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化保存稳定的请求而不执行 |
| `startRun({runId, expectedDigest, params?})` | 一次性认领经审查的请求，或恢复其现有回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从经审查的检查点继续执行，保留已完成的工作并阻断不确定的副作用 |
| `reconcileRun({runId})` | 在不派发任务的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过相同的稳定运行 ID 契约执行准备与启动 |
| `cancelRun({runId})` | 请求取消并等待所属执行结束 |
| `getRunStatus({runId})` | 获取单个运行的详细信息，包含有界的分步输出与诊断信息 |
| `listRuns({pipelineId?, limit?})` | 获取有界的历史摘要；不包含步骤输出和参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其记录的凭据 |

有关执行限制、修订审查、取消与故障恢复，请参阅 [Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：包含已注册的项目、技术栈、应用、生产者构建产物标识以及相对于包的编译入口。已验证的常驻所有者提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装与所有者凭据同已保存的定义分开保存。请参阅[固定版本发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于不可信智能体代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它在受限子进程中捕获引导声明并持久化最近一次成功的快照。它返回 `refreshed` 和按应用划分的 `failures`，并在失败时保留先前的元数据。查看者调用 `getTopology` 和 `getTopologyWorkspace` 时会报告声明来源、捕获时间和覆盖警告，而不会导入引导代码。参见[声明覆盖率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一项显式的查看者操作。它将保留的归档哈希值和字节计数与发布目录进行比较，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点端对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人类读取者以及经过身份验证的集群服务身份调用。两者均为只读且受限的操作，不会出现在状态轮询中。参见[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一项查看者操作。它返回带时间戳的前置条件检查、计划变更以及明确的未验证覆盖范围，而不会置备资源或导入应用引导代码。导入的配置名称会解析到与启动（Start）相同的运行时作用域；报告保留公开的项目与栈名称。并发读取者会共享正在进行的检查。参见[启动前就绪状态](./console.md#stacks)。

项目与栈注册表公开了发布检查、账户操作、基础设施所有权以及按节点划分的生命周期回执。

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
| 调度放置 | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| 发布准备 | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 和 `migrateRelease`（仅限管理员）针对保留的 PostgreSQL 绑定，使用按程序划分的账本来审查并运行已准备好的本地发布迁移（这些迁移会被 `reviewStackMigrations`/`migrateStack`/`getStackMigration` 拒绝）。`dispatchReviewedRelease`（仅限管理员）为可恢复的发布分发绑定一次性控制器尝试计数器；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；此外，`stackMaintenance` 还支持带 `userHold` 的经审查用户对维护操作 `'review' | 'hold' | 'verify' | 'release'`（返回 `UserMaintenanceReceipt` 和 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录和保留的容器，预览两个不同 40 字符 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入 `retainedStop`（处于禁用状态的本地栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）可在不启动应用的情况下审查冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 字符 SHA-256 `review` 摘要则会应用该精确转换并审计 `project.infrastructure.reload-gateway`（存在 `retainedStop` 时包含该值），且不记录本地路径、文件内容或工作节点观测结果。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（两者均仅限管理员）在直接网关上传被拒绝后协调经审查的恢复。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直接选择器、当前服务代次及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传递给 `retryPublishedApplications` 会执行一次仅针对静态资源的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 在保留项目名称、注册历史、已启用栈设置和工作区命名空间的同时更改已注册的位置。目录基名并不作为重命名请求。在将项目移动到另一个发布目录之前，请停止正在运行或正在启动的栈。下次启动时将从新路径重新加载配置。若路径被拒绝，则注册信息保持不变。更新时请使用不可变的发布目录；否则可变的 `current` 符号链接可能导致进程定义与已安装包身份不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer` 权限；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator` 权限；项目 CRUD（`addProject`、`updateProject`、`removeProject`）和栈 CRUD（`createStack`、`deleteStack`）要求 `admin` 权限。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 权限。这些操作持久化的是目标意图，而非可执行的部署配置。参见[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共用相同的严格布尔模式。省略或设为 `false` 会在应用停止后移除栈的容器；设为 `true` 则会保留容器及其所有权。字符串、数字和 `null` 均为无效值。该模式是审查摘要、节点计划以及已签名集群许可的一部分；切换该模式会使审查失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 列表。公开的 `stopOperation.keepInfrastructure` 会在页面和后端重新加载期间保持所选模式。与完全停止一样，保留模式会保留发布版本选择但禁用自动应用启动。它不会增加仅限管理员的执行路径，也不会授予查看者变更权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的 CRUD 操作。

| 方法 | 效果 |
| ---- | ---- |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储 |
| `delete({key})` | 删除 |
| `list()` | 列出键（隐藏值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，而不返回其明文 |
| `copy({from, to})` | 在保管库键之间复制密钥，而不暴露其明文 |

始终受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间调用，用于集群模式）。

| 方法 | 效果 |
| ---- | ---- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待处理的同步数据 |
| `issueAlertDrill()` | 为已验证身份的控制器在工作节点上排队一个带标记的测试事件 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 确认调用方已持久接收的数据 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取受限分页的保留历史指标；需管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据绑定载荷的数据库证明结算保留证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 接受管理员和经过身份验证的机器调用。只有 `service_role` 可以确认已拉取的批次或结算历史证据。管理员通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认为检查模式；传入 `restore: true` 可执行修复。控制器将每个批次绑定到其已验证身份的节点连接。所有 Console 读取角色和已验证身份的机器均可调用 `getSyncStatus`。

生产环境复制使用主节点的已验证网格连接从每个从节点拉取 `drainBuffer` 批次。主节点在调用 `ackDrained` 之前先摄取批次；在得到确认之前，待处理条目会保持可用以供重试。被拒绝的条目仍保持待处理状态。永久丢弃的条目会被记录为错误并显式确认。

诊断复制问题时，请检查待处理条目、最后一次确认、节点可达性以及网格日志。读数不可用表示状态未知，而非积压队列为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 效果 |
| ---- | ---- |
| `getSnapshot({ fresh?, section? }?)` | 主机 CPU、内存、挂载点、外部网络接口、容器以及运行中的守护进程。当缓存快照过期时，全新读取会等待一次共享采集；传入 `{ fresh: true, section: 'disks' }` 可获取轻量级的 `DiskSnapshot`。 |

Web 应用使用此接口来渲染主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 作用 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 为主节点上的授权读取方和机器对等节点提供中继统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`）并签发有效期为 2 分钟的一次性审查 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审查记录、截断选定的表，并在单个事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认回复丢失后查询已提交的 `TelemetryResetResult`（或 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制；控制器会对已提交的数据进行确认（请参阅[复制凭据](./cluster.md)）。

重置操作要求控制器使用 PostgreSQL 且已启用审计存储（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝此类操作）。每条审查记录都绑定到调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`），有效期为 120 秒，并在数据库执行开始前被消耗。

共享 DTO 和运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。请参阅 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 和[重置遥测历史](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作节点和独立守护进程都会上报其参与状态。已登记的控制器还会额外上报其 PostgreSQL 租约。

| 方法 | 作用 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久化纪元（epoch）、租约新鲜度、观测到的主节点以及对等节点数量 |
| `stepDown()` | 在本地降级并释放该控制器的纪元 |
| `isLeader()` | 该节点是否持有已确认的新鲜租约 |

所有读取操作均需要 viewer/operator/admin 角色或控制平面服务身份。主动降级（step-down）需要管理员权限。原有的匿名投票和心跳方法已被移除。租约观测结果不能作为远程副作用的隔离屏障（fence）；请参阅[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪摄取与查询。

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送多个 span |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间范围过滤 |
| `getServiceMap()` | 推导出的服务调用拓扑 |

## 认证角色回顾 {#auth-role-recap}

| 角色 | 成员 | 典型权限能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer` | `viewer`、`operator`、`admin` | 只读检查 |
| `operator` | `operator`、`admin` | 生命周期与扩缩容 |
| `admin` | 仅 `admin` | 任意执行、自动化、SSH、关停、密钥管理、角色变更 |
| 匿名（anonymous） | 任何拥有套接字访问权限的客户端 | `ping` 以及公开的登录/会话端点 |

同一服务上的不同方法可能要求不同的角色：
- `OmnitronAuth.signIn` 为匿名访问；`OmnitronAuth.getActiveSessions` 要求任何已认证的调用方（`@Public({ auth: true })`），仅作用于调用方自身的身份——不受管理员权限限制。
- `OmnitronProject.listProjects` 需要 viewer 角色；`OmnitronProject.startStack` 需要 operator 角色；`OmnitronProject.deleteStack` 需要 admin 角色。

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

只需将 URL 替换为远程地址（`tcp://server:9700`），相同的代码即可用于远程守护进程。`@omnitron-dev/omnitron/dto/services` 还导出了共享的控制平面辅助函数与常量，包括 `isLostRpcAcknowledgement`（用于区分不确定的传输丢失与已确认的 RPC 拒绝）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 和 `projectStarterOptions`。

### 仅限请求的引导声明 — `defineRequestOnly` {#define-request-only}

当封装的引导构建产物（sealed bootstrap artifact）必须在偏移端口上接收请求，同时将带有副作用的后台任务推迟到显式验证之后再执行时，请使用 `@omnitron-dev/omnitron` 导出的 `defineRequestOnly(input, spec)`（`RequestOnlyDefinition`、`RequestOnlySpec`）来定义并导出它。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并封存生命周期钩子，从而防止元数据读取器和普通进程所有者意外启动被推迟的工作器。

## 反模式 {#anti-patterns}

- **在未启用 RBAC 的公共 TCP 平面上调用变更类方法。** Operator 级别的方法会改变应用状态——务必仅在妥善的身份认证保护之后暴露这些方法。
- **在 RPC 上执行长耗时调用。** 某些方法（如部署、备份恢复）可能会运行数分钟——请优先采用“即发即弃”（fire-and-forget）模式（启动任务后轮询状态），而不是长时间阻塞 RPC 连接。
- **向守护进程发送未经身份验证的遥测数据。** 受管工作节点会将复制条目保留在各自的发件箱（outbox）中。应通过已注册的节点及其持久化回执来监控数据投递情况。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间的内部通信管道，其接口形态可能会在版本更新时变更，恕不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供了 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。运维人员可以在启动构建之前使用 `previewTests` 检查所请求项目修订版本上的测试选择范围。`prune`（仅限管理员）接受可选的 `project` 作用域，会在保留审计历史的同时保护当前活跃的应用栈选择（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作节点或消费方凭据），拒绝旧版 `apply: true` 参数，并要求在删除构建产物前提供其预览返回的 64 位十六进制 `review` 摘要。在控制器的默认私有发布存储中（当未设置 `OMNITRON_RELEASES_DIR` 且没有正在运行或排队的构建时），已确认的应用部署还会自动退役未被引用的过时应用归档文件，同时保留回滚目标、`statics/` 网关路径、清单（manifest）标识及准备日志（并记录 `release.retention.archived` 或 `release.retention.deferred` 审计条目）。构建执行与产物状态与部署历史相互独立。完整工作流请参阅[发布与验证](./releases.md)。

`OmnitronAudit` 公开了 `available` 和 `list` 方法，两者均仅限管理员访问。在将空结果解读为“未发生任何操作”之前，请先检查审计服务的可用性。审计跟踪记录了控制平面变更的请求方及其执行结果。

## 控制台管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。有关事务处理、审计与会话吊销，请参阅[控制台访问](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。有关所有权校验、主机验证和有界二进制 I/O，请参阅 [SSH 工作区](./terminal.md)。这两个服务均注册在主节点上，并非面向应用程序的用户管理 API。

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

| 文件 | 服务 ID | 方法数 | 角色门槛 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 实时人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | 已认证的网格（mesh）服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工操作权限；变更操作和内容读取均需要提供审计意图（audit intent）。

`OmnitronFileNode.invoke` 运行在每个节点上，仅对已认证的控制平面服务对等节点开放 v1 类型化文件协议。它实现了操作系统级访问、私有暂存（private staging）以及持久化写入回执。它不是浏览器或应用程序 RPC 代理。请参阅[文件工作区](./files.md)。


`OmnitronProject` 中面向接收节点的停止、恢复、路由和交接操作仅接受已认证的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表运维人员协调这些操作。节点在应用变更效果前会校验所有权和准入条件。在发生传输中断后，控制器仍可获取这些操作产生的持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审查的增量式 PostgreSQL 迁移，将写入端隔离（writer fencing）和持久化结果存储委托给接收节点上独立的本地 Unix 套接字服务 `OmnitronPreservedDataOwner`（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。此外，`OmnitronFlows` 公开了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），并与 `OmnitronAlerts.markNotificationsRead` 配合，通过 Netron（`daemon.inbox_changed`）同步私有收件箱已读回执。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），以确保过期操作不会误作用于重建后的容器。请参阅[经过审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与认证模型
- [架构](./architecture.md) — 这些服务的所在位置
- [CLI](./cli.md) — 大多数命令直接对应此处的一个方法
- [控制台](./console.md) — Web 应用使用相同的服务
