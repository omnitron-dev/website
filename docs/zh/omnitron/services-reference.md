---
sidebar_position: 6
id: "zh/omnitron/services-reference"
slug: "/zh/docs/omnitron/services-reference"
title: "服务参考"
description: "守护进程公开的所有 RPC 服务 —— 名称、方法与角色。"
locale: "zh"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# 服务参考 {#services-reference}

在下方查找对应[已索引源码](../reference/api-index.mdx)的服务 ID 与公开方法数量。客户端可以发起哪些调用，取决于角色、传输限制以及已启用的模块。本地管理员与已注册对等节点（peer）会使用不同的服务来审查流传输。[守护进程身份认证](./daemon.md#auth-flow)

可在网站仓库根目录下重新核对本页内容，并将示例路径替换为你单独获取的 Omni 源码检出目录：

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

该检查会从守护进程以及导入的 Titan 健康服务中读取每个服务类及其自身的 `@Public` 方法，然后与表格进行比对。请参阅[源码检出说明](../community/contributing.md#work-on-the-documentation)。

## 快速索引 {#quick-index}

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限（典型） |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | 控制平面读取（状态）；本地 Unix 管理员（控制地址与 Console 发布） |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer（有效权限）+ admin（账户） |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + 实时人工会话 / 受信任本地 CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer（读取 + 自身已读回执）+ operator（变更操作） |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | 混合（5 个 allowAnonymous；2 个需身份认证） |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer（读取）+ admin（变更操作） |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer（历史记录）+ operator（部署/回滚） |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer（订阅、取消订阅、统计信息） |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | viewer 读取，operator 资产清单与调度保留（`drainNode`/`resumeNode`），admin 离线释放 |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | operator 预览图结构并提交房间提案。administrator 管理激活、投递与已读回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | administrator 准备、邀请、撤销、投递并检查接收端控制器的回执。 |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | 面向对等节点探测与回执的已注册服务身份及传输准入。 |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | viewer 资产清单与存储观测，operator 容器控制，控制平面存储准入与拒绝守卫，受限主机与网关操作 |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer 用于日志查询与统计，`service_role` 用于 `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | viewer 资产清单，operator 捆绑包操作，admin 修复、演练、系统转换、准备状态重验证及 Linux user-manager 配对更新 |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | 每项操作均会校验其已注册身份、签名或特定仪式证明。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + 实时人工会话 / 受信任本地 CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | viewer 读取与停止审查；operator 生命周期、启动审查与发布检查；administrator 管理注册、主机/迁移/放置审查、本地网关重载、已准备好的发布迁移、经审查的增量 PostgreSQL 迁移以及机器凭据接收方协议 |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | viewer 资产清单，operator 测试预览、日志、构建与证明，admin 清理与覆写 |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | 通过私有本地 Unix 套接字访问的实例管理员。 |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | operator 房间操作、轮次作用域工具以及本地连接的适配器。 |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | 控制平面读取、受限修复以及仅限机器执行的演练操作 |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`。[`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer（读取）；operator/admin（采集写入） |

集群参与能力公开在控制器、工作节点以及独立守护进程上：

| 文件 | 服务 ID（Netron） | 方法数 | 角色权限 |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | 已认证读取与管理员降级 |

以及核心监管器（supervisor）：

| 文件 | 服务 ID | 方法数 | 角色权限 |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | 混合 —— 参见[守护进程](./daemon.md#rpc-surface--omnitrondaemon-service) |

守护进程还公开了受角色保护的指标门面，并导入了 Titan 健康服务：

| 文件 | 服务 ID | 方法数 | 角色权限 |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | viewer/控制平面读取（包括 `getStorageStatus`）；operator/控制平面 `flush`；admin `cleanup` 与 `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | 公开的 `live` 与 `ready`，其余 5 个详细信息方法需要控制平面读取权限 |

`OmnitronMetrics` 的每个方法都需要授权。可使用 `omnitron doctor` 检查特定守护进程向未认证连接公开了哪些诊断方法。它会将观测到的暴露面报告为 `auth.anonymous-surface`。

## 命名约定 {#naming-convention}

大多数服务 ID 采用不带版本后缀的 `Omnitron<Subsystem>` 大驼峰（PascalCase）形式。`Health@1.0.0` 是个例外，且不会更名：该 ID 是 Netron 自身带版本号的格式，由 `@omnitron-dev/titan-health` 为每个导入该模块的应用声明，因此不由 Omnitron 更改。查询时需包含该后缀。

## `availableServices` 列表内容 {#what-availableservices-lists}

当 `query_interface` 失败时，守护进程会记录其实际拥有的服务 ID。该列表是本页内容的**超集**：托管应用会将自身的服务注册到同一个 Netron 注册表中。某个应用可以在守护进程自身服务之外注册 `TransformWorker`。名称出现在该列表中并不代表它是守护进程服务，而本页未列出某个名称也并不意味着文档存在遗漏。

通过 Netron 的标准接口机制查询服务：

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI 和 Web 应用在底层正是这样做的。守护进程服务的类型化客户端接口发布在 `@omnitron-dev/omnitron/dto/services` 中（包括 `IDaemonService`、`IProjectRpcService`、`IOmnitronAuthService`、`IOmnitronLogsService`、`IOmnitronInfraService`、`IOmnitronDeployService`、`IOmnitronNodesService`、`IOmnitronReleaseService`、`IOmnitronPipelinesService`、`IOmnitronAlertsService`、`IOmnitronFleetService`、`IOmnitronMetricsService`、`IOmnitronFlowsService`、`IOmnitronStudioService`、`IOmnitronFilesService`、`ITelemetryResetService` 等）；位于专用本地 Unix 套接字上的私有内部守护进程/守护器（guardian）IPC 服务（`OmnitronBackendControl`、`OmnitronExecution`、`OmnitronSupervisor`、`OmnitronPreservedDataOwner`）不会暴露在公共守护进程总线上。

## 各服务摘要 {#per-service-summary}

各小节列出了您可以直接调用的方法。如需查看完整的参数和返回类型，请参阅 `src/services/<name>.rpc-service.ts` 及其导入的 `src/shared/dto/` 类型。

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

针对操作员定义阈值（指标超出阈值、应用崩溃 N 次等）的告警规则与投递服务。

| 方法 | 作用 |
| ------ | ------ |
| `getRules()` | 获取所有告警规则 |
| `createRule(...)` | 定义新规则 |
| `updateRule({id, expectedRevision?, ...})` | 更新规则（可选的 `expectedRevision` 用于防止并发编辑冲突） |
| `deleteRule({id, expectedRevision?})` | 删除规则（带可选 `expectedRevision` 的 `AlertRuleTarget`） |
| `getEvents({ruleId?, status?, limit?})` | 获取已触发的告警事件 |
| `acknowledgeAlert({alertId})` | 标记为已确认（确认人从已认证会话中派生） |
| `getActiveAlerts({limit?, inboxFor?})` | 获取当前正在触发且未解决的告警（传入 `inboxFor` 可投影按用户的已读状态） |
| `markNotificationsRead({inboxFor, ids})` | 持久化按用户的告警收件箱已读回执（`viewer`+） |
| `getSummary()` | 聚合计数（未处理 / 已确认 / 已解决） |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

用户认证、会话管理与 JWT 签发。

| 方法 | 作用 |
| ------ | ------ |
| `signIn(credentials)` | 启动会话；返回 JWT 与会话 ID |
| `validateToken({token})` | 校验 JWT；返回声明（claims） |
| `validateSession({sessionId})` | 校验会话 ID |
| `refreshSession({sessionId})` | 续期会话过期时间 |
| `signOut({sessionId})` | 注销并删除会话 |
| `getActiveSessions()` | 列出调用方自身的活跃会话 |
| `changePassword({oldPassword, newPassword})` | 自助修改密码 |

`signIn`、`validateToken`、`validateSession`、`refreshSession` 和 `signOut` 均为 `allowAnonymous`（会话 ID 或令牌本身即凭证）。`getActiveSessions` 和 `changePassword` 为 `@Public({ auth: true })`——任何已认证调用方均可调用，仅针对其自身身份进行操作（不受管理员权限限制）。

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

数据库备份、恢复与调度。

| 方法 | 作用 |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | 对单个数据库执行一次性备份 |
| `createArtifactBackup({project, stack, kind, bucket?})` | 捕获单个堆栈的 `storage-objects`（显式存储桶）或 `tor-keys` |
| `createAllBackups(...)` | 备份所有已注册的数据库 |
| `createFullBackup(...)` | 包含非数据库状态在内的全量备份 |
| `listBackups({database?})` | 列出可用备份 |
| `restoreBackup({backupId, operationId?})` | 从备份中恢复 |
| `deleteBackup({backupId})` | 删除备份文件 |
| `setSchedule({database, cron})` | 配置周期性备份 |
| `getSchedule({database})` | 读取当前调度配置 |
| `listSchedules()` | 列出所有已配置的调度 |
| `getBackupStatus()` | 有效数据库传输预算、调度结果、下次运行时间及堆栈覆盖情况 |
| `removeSchedule({database})` | 移除调度配置 |
| `listOperations()` | 待处理的备份与恢复回执，包括已审查的未知备份 |
| `getOperation({id})` | 读取保留的操作回执，不存在时返回 `null` |
| `cancelOperation({id, revision})` | 请求取消指定确切修订版本的操作 |
| `reconcileOperation({id, revision})` | 在后端失去所有权后检查保留的执行证据；绝不会重放该操作的效果 |
| `acknowledgeUnknownBackup({id, revision, reason})` | 记录管理员允许执行新备份的决定，同时保留未知结果与恢复限制；自 0.4.13 起可用 |

由 `omnitron backup` 命令驱动。读取操作（`listBackups`、`getSchedule`、`listSchedules`、`getBackupStatus`、`listOperations`、`getOperation`）要求 `viewer` 权限；所有变更操作均要求 `admin` 权限。

操作 ID 用于标识单次尝试；重复使用同一 ID 不会再次执行备份或恢复。在取消或协调之前，请先读取最新回执：修订版本发生变更的请求将被拒绝。在完成状态尚未确认时，取消操作可能返回 `cancelling` 或 `unknown`，并且不会撤销恢复操作已写入数据库的更改。协调（Reconciliation）仅观察已记录的执行资源；它无法仅凭进程缺失推断成功，也不能重放未确认的操作。管理员审查会记录已认证的操作者及确切修订版本，但不会验证归档文件的有效性或停止执行器。有关在线/离线准入及兼容运行时要求，请参阅[未知备份审查](./cli.md#backup-unknown-review)。

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

对旧版单应用操作记录的兼容性访问接口。

| 方法 | 作用 |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | 拒绝执行：请使用发布/堆栈部署工作流 |
| `rollback({app, deployedBy?})` | 在任何变更前拒绝执行；请通过堆栈工作流选择上一发布版本 |
| `getHistory({app?, limit?})` | 保留的旧版操作记录；策略标签并非产物证据 |
| `listDeployableApps()` | 返回空列表：未安装按应用维度的产物执行器 |

历史策略标签仅作为已记录的请求予以保留，并不代表已实际实施的发布策略证据。

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

跨 Docker 与 SSH 发现由 Omnitron 托管的目标。

| 方法 | 作用 |
| ------ | ------ |
| `discoverContainers()` | 扫描本地 Docker |
| `discoverNodes({hosts})` | 通过 SSH 扫描指定主机 |
| `scanAll()` | 执行组合扫描 |

供 `omnitron discover` 使用。

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

基于 Netron 的跨进程事件总线。Web 应用订阅此处以获取实时 UI 更新。

| 方法 | 作用 |
| ------ | ------ |
| `subscribe({channels, ...})` | 注册订阅者；返回 `subscriberId` |
| `unsubscribe()` | 取消当前调用连接所拥有的订阅 |
| `getStats()` | 获取订阅者数量 |

这三个方法均允许查看者（viewer）调用。事件发布仅限守护进程内部处理。

带类型的频道常量与事件载荷从 `@omnitron-dev/omnitron/dto/events` 导出（`APP_EVENTS`、`INFRA_EVENTS`、`ALERT_EVENTS`、`METRICS_EVENTS`、`PROJECT_EVENTS`、`STACK_EVENTS`、`NODE_EVENTS`、`DAEMON_EVENTS` —— 包含 `DAEMON_EVENTS.INBOX_CHANGED` = `'daemon.inbox_changed'` —— `ALL_EVENT_CHANNELS`、`DAEMON_EVENT_TASK` = `'omnitron:event'`，以及 `DaemonEvent<T>` 和 `EventChannel` 类型）：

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

跨节点集群（Fleet）操作：注册节点、排空（drain）与设置角色。

| 方法 | 作用 |
| ------ | ------ |
| `listNodes()` | 列出所有已注册节点 |
| `getNode({nodeId})` | 检查单个节点 |
| `getSummary()` | 聚合健康状态与计数 |
| `registerNode(registration)` | 向集群添加节点 |
| `removeNode({nodeId})` | 移除节点 |
| `setRole({nodeId, role})` | 提升或降级节点角色 |
| `drainNode({nodeId})` | 设置端点放置冻结（`{ success, drainRevision }`）；运行中的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | 当节点具有新鲜心跳（`<= 30s`）且 `drainRevision` 匹配时清除放置冻结（`operator`） |
| `releaseOfflineNode({nodeId, drainRevision})` | 清除离线节点上的放置冻结并将其标记为离线（`admin`） |

读取操作（`listNodes`、`getNode`、`getSummary`）要求 `viewer` 权限；清单更新与放置冻结操作（`registerNode`、`removeNode`、`setRole`、`drainNode`、`resumeNode`）要求 `operator` 权限；`releaseOfflineNode` 要求 `admin` 权限。调度器会针对其自身注册信息记录本地存活性（liveness）。

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

主动健康探针 —— 按需运行 HTTP / TCP / 数据库检查。

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测 Postgres / Redis 等基础设施 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

已置备的基础设施清单、容器控制与主机自有入口（Ingress）。

| 方法 | 作用 |
| ------ | ------ |
| `getState()` | 完整基础设施状态（容器、环境变量、网络） |
| `listContainers({owner?}?)` | 所有受管容器（可选 `owner` 过滤条件） |
| `getConnectionInfo({service, project?, stack?})` | 解析后逻辑服务的主机 / 端口 / 凭据信息 |
| `getContainerLogs({container, expectedContainerId?, tail?})` | 实时追踪单个容器的日志尾部 |
| `startContainer({container, expectedContainerId?})` | 启动受管容器（`ManagedContainerTarget`） |
| `stopContainer({container, expectedContainerId?, timeout?})` | 停止受管容器（`ManagedContainerTarget`） |
| `removeContainer({container, expectedContainerId?})` | 移除受管容器（`ManagedContainerTarget`） |
| `reviewStack` | 检查现有堆栈基础设施以确定是否保留，而不执行协调变更 |
| `provisionStack` / `inspectHostServices` | 在执行主机上协调或检查基础设施 |
| `observeHostStartup` | 轮询选定的主机单元，不读取命令行、日志或凭据 |
| `selectGatewayModule` | 在接收方停止状态下验证并选择保留网关上经审查的 Lua 模块 |
| `configureHostIngress` / `getHostIngress` | 配置入口所有权或读取已配置/观测到的状态 |
| `checkHostIngress` / `validateHostIngress` | 检查拟议变更并校验发布输入 |
| `applyHostIngress` / `removeHostIngress` | 伴随代次（generation）校验发布或移除所有者的入口配置 |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | 使用预期代次恢复所有者或回滚接管 |
| `recoverHostIngress` | 恢复中断的入口发布 |
| `observeStorage` / `storageActivity` | 读取本地存储余量、挂载限制（`readyDecline?`）以及活跃/暂停的存储批次预留（`CONTROL_PLANE_READ_ROLES`） |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | 检查、防护未批准的拒绝、预留、提交并结算有界控制器存储批次凭单（`CONTROL_PLANE_ROLES`）；`storageStatus(scope)` 接受可选的 `declineId` 和 `headroom` 快照 ID（`StorageStatusRequest`），并报告 `headroom`、`declineCheck`、`declineGuard`、`lastDeclineGuard` 和 `declineAfterMs`；`guardStorageDecline` 可防止过时的控制器在发生未批准的拒绝后接受第二次写入；支持 `observedSettlement: true`、`jobVersion` / `withdrawalDigest` 绑定（`outstandingVersionDigest`、`outstandingTopology`、`declined`、`recovered`）、写入后的全新 `settleStorage({ ticket, outcome, snapshot?, recovery? })`，以及通过 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` 进行未认领撤回 |

查看者（viewer）可读取清单和日志。启动、停止和移除容器需要操作员（operator）或管理员（admin）权限。连接详情、基础设施置备、主机检查与网关选择允许操作员、管理员及已认证机器调用。入口配置、接管回滚与恢复要求 `admin` 或 `service_role` 权限。服务凭据仅授予其明确允许的方法访问权限。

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
| `execInPod({pod, command, namespace?})` | 在 Pod 中执行命令 |

由 `omnitron k8s ...` 驱动。每个方法都需要 `admin` 权限。

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

日志查询与流式获取。

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤日志 |
| `getLogStats()` | 按应用统计日志大小与轮转情况 |
| `getIngestionStats()` | 摄取/丢弃总量及缓冲区深度 |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | 返回最近 `tail` 条记录，按时间从早到晚排列（默认 100 条） |
| `readLocalLaunchLogs({handles, ...})` | 分页读取接收方本地 `logs` 数据库行（`nodeId IS NULL`），用于已确认的句柄及启动时间窗口（`service_role`） |

`omnitron logs` 会调用 `queryLogs` 或 `streamLogs`。注意，全文过滤参数是 `search` 而非 `grep`，且 `streamLogs` 采用轮询机制——它会返回截至当前时间的一页日志，并不会保持长连接订阅。

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

使用 `OmnitronNodes` 检查已注册的机器、查看其健康历史记录或管理其软件。操作顺序请参阅 [Linux 交付与恢复](./cluster.md#linux-system-delivery)。

| 方法类别 | 方法 |
| --------------- | ------- |
| 资产清单 | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| 检查 | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| 历史记录 | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| 杂项 | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| 远程守护进程 | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| 网格与遥测 | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| 历史修复（admin） | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Bundle 操作 | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [告警投递演练](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| 被动阶段恢复 | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| 系统交付与激活 | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| 用户管理器配对更新（admin） | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| 升级 | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| 托管后端发布 | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout`（在 `KernelRolloutTarget` 上暴露 `preflightSelectionRevision`） |

包含 Web 应用用于绘制绿/黄/红可用性状态条的运行时长统计（uptime-bar）机制。

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

由 Console、CLI 和本地 MCP 共享的 Xec 与 Shell 自动化服务。自 Omnitron 0.4.13 起，`prepareRun`、`startRun`、`resumeRun`、`reconcileRun` 以及稳定的调用方生成运行 ID 共享同一套持久化执行契约。所有方法均需 `admin` 权限；人工会话会在服务边界处进行重新验证。变更操作必须在生效前记录审计意图。

| 方法 | 作用 |
| ------ | ------ |
| `createPipeline(definition)` | 定义流水线 |
| `updatePipeline({id, definition, expectedRevision})` | 有条件地替换经审核的定义，同时保留其 ID 和运行历史 |
| `getPipeline({id, workspace?})` | 读取单条流水线及其修订版本和条件更新能力 |
| `listPipelines(query?)` | 列出已注册的定义（支持可选的分页/过滤查询） |
| `listWorkspace({project, stack?, limit?})` | 返回所选工作区的定义和历史运行摘要。定义使用其当前目标，而运行记录使用准入时记录的目标。 |
| `deletePipeline({id})` | 删除流水线 |
| `prepareRun({runId, id, expectedRevision, params?})` | 持久化一个稳定的请求但不执行 |
| `startRun({runId, expectedDigest, params?})` | 认领一次已审核的请求，或恢复其现有回执 |
| `resumeRun({runId, expectedDigest, params?})` | 从已审核的检查点继续执行，保留已完成的工作并阻塞不确定的副作用 |
| `reconcileRun({runId})` | 在不派发任务的情况下检查远程启动回执，保留目标收敛状态或未知结果 |
| `executePipeline({runId, id, expectedRevision, params?})` | 通过相同的稳定运行 ID 契约完成准备并启动 |
| `cancelRun({runId})` | 请求取消并等待所属执行完成，返回 `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | 获取单次运行的状态，包含受限的逐步骤输出、`remoteOutcome?: 'completed' \| 'unconfirmed'` 及诊断信息 |
| `listRuns({pipelineId?, limit?})` | 受限的历史摘要；不包含步骤输出和参数 |
| `inspectPhysicalRestore({project, stack, ...})` | 检查 PostgreSQL 物理恢复演练及其记录的凭证 |

有关执行限制、修订版本审核、取消操作与故障恢复的详情，请参阅 [Xec 自动化](./automation.md)。`kind: "release"` 步骤携带一个 `PipelineReleaseTarget`：已注册的 project、stack、app、生成方构建产物标识以及相对于包的编译入口路径。经验证的常驻所有者（resident owner）提供可执行文件。每次尝试的 `PipelineReleaseExecution` 记录会将观测到的安装与所有者凭证与已保存的定义分开保存。请参阅 [固定版本发布步骤](./automation.md#execute-a-pinned-release)。子进程并非用于不可信代理（agent）代码的沙箱。

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` 仅限管理员调用：它会在受限的子进程中捕获引导声明，并持久化最近一次成功的快照。该方法返回 `refreshed` 和按应用划分的 `failures`，并在失败时保留先前的元数据。`viewer` 角色的 `getTopology` 和 `getTopologyWorkspace` 无需导入引导代码即可报告声明来源、捕获时间和覆盖率警告。参见[声明覆盖率](./topology.md#declaration-coverage)。

`inspectInstalledArtifacts({ project, stack })` 是一个显式的 `viewer` 操作。它会将保留的归档哈希值和字节数与发布目录进行比对，报告已修改的已安装入口点和框架构建元数据，并且绝不会创建启动回执。其节点侧对应方法 `OmnitronDaemon.inspectInstalledArtifacts({ names })` 接受规范的所有者清单键，并允许人类读取者以及经过身份验证的集群服务身份调用。两者均为只读、有界的操作，且不包含在状态轮询中。参见[发布证据](./releases.md#understand-what-is-built-and-what-is-running)。

`diagnoseStack({ project, stack })` 是一个 `viewer` 操作。它无需置备资源或导入应用引导程序，即可返回带时间戳的前置条件检查、计划变更以及明确的未验证覆盖范围。导入的配置名称会解析为与启动相同的运行时作用域；报告保留公开的项目和堆栈名称。并发读取者会共享正在进行的检查。参见[启动前就绪状态](./console.md#stacks)。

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
| 迁移与恢复 | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| 部署 | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` 和 `migrateRelease`（仅限管理员）会针对保留的 PostgreSQL 绑定，使用按程序划分的账本审核并运行已准备好的本地发布迁移（`reviewStackMigrations`/`migrateStack`/`getStackMigration` 会拒绝此类操作）。`dispatchReviewedRelease`（仅限管理员）为可恢复的发布分发绑定单次使用的控制器尝试计数器；`checkRelease`/`deployReviewedRelease` 在 `infrastructure: 'preserve'` 下接受 `applicationChange`（`{ add }` 或 `{ returnOf }`）；此外，`stackMaintenance` 还支持通过 `userHold` 执行经审核的用户对维护操作 `'review' | 'hold' | 'verify' | 'release'`（返回 `UserMaintenanceReceipt` 和 `holdReview`）。

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` 仅限管理员调用。未传入 `review` 时，它会针对已挂载的检出目录和保留的容器，预览两个不同的 40 位 Git 提交之间单个 `lua/*.lua` 变更的本地工作树网关重载（`operation: 'reload'` 或 `'adopt'`）。传入 `retainedStop`（已禁用的本地堆栈上当前已完成的 `--keep-infrastructure` 停止操作的小写 v4 UUID）可在不启动应用的情况下审核冷检出网关（`savedStart: null`，`launch: 'separate-review-required'`）。传入返回的 64 位 SHA-256 `review` 摘要则会应用该精确转换，并审计 `project.infrastructure.reload-gateway`（存在时包括 `retainedStop`），同时不会记录本地路径、文件内容或工作节点观测结果。

`reviewGatewayPreparation` 和 `retryPublishedApplications`（均仅限管理员）用于在直接网关上传被拒绝后协调经审核的恢复。`reviewGatewayPreparation` 会在主机租约下验证两个已安装的应用目录树、直接选择器、正在提供服务的代次以及拒绝证据，并返回 `{ gatewayReview }`。将 `gatewayReview` 传递给 `retryPublishedApplications` 会执行一次仅针对静态资源的重试，而不会重新安装应用、更改选择器或重载网关。

`updateProject({ name, path })` 会更改已注册的位置，同时保留项目名称、注册历史记录、已启用堆栈设置以及工作区命名空间。目录的基名不构成重命名请求。在将项目移动到另一个发布目录之前，请先停止正在运行或正在启动的堆栈。下次启动时，系统会从新路径重新加载配置。如果路径被拒绝，注册信息将保持不变。请使用不可变的发布目录进行更新；否则，可变的 `current` 符号链接可能会导致进程定义与已安装的软件包标识不一致。

角色权限：所有读取操作（`listProjects`、`getProject`、`scanRequirements`、`getProjectApps`、`getTopology`、`getTopologyInventory`、`getTopologyWorkspace`、`listStacks`、`getStack`、`getStackStatus`、`diagnoseStack`、`reviewStackStop`）均要求 `viewer` 权限；`startStack`、`stopStack` 和 `resumeInstalledStack` 要求 `operator` 权限；项目 CRUD（`addProject`、`updateProject`、`removeProject`）以及堆栈 CRUD（`createStack`、`deleteStack`）要求 `admin` 权限。目标变更操作（`saveTopologyDraft`、`planTopology`、`applyTopologyPlan`）同样需要 `admin` 权限。它们持久化的是目标意图，而非可执行的部署配置。参见[工作区契约](./topology.md)。

`reviewStackStop({ project, stack, keepInfrastructure? })` 和 `stopStack({ project, stack, review?, keepInfrastructure? })` 共享相同的严格布尔模式。省略或设为 `false` 会在应用停止后移除堆栈的容器；设为 `true` 则会保留这些容器及其所有权。字符串、数字和 `null` 均无效。该模式是审核摘要、节点计划以及已签名集群许可的一部分；切换该模式会使审核失效。已确认的保留回执会记录 `keepInfrastructure: true`、`keptContainers` 以及空的 `removedContainers` 列表。公开的 `stopOperation.keepInfrastructure` 会在页面和后端重载期间保留所选模式。与完全停止一样，保留模式会保留发布选择，但会禁用自动应用启动。它不会增加仅限管理员的执行路径，也不会授予 `viewer` 变更权限。

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

加密密钥的 CRUD 操作。

| 方法 | 效果 |
| ------ | ------ |
| `get({key})` | 解密并读取单个密钥 |
| `set({key, value})` | 加密并存储 |
| `delete({key})` | 删除 |
| `list()` | 列出键名（隐藏密钥值） |
| `generate({key, bytes?, encoding?})` | 生成并存储随机密钥，且不返回其明文 |
| `copy({from, to})` | 在保险库键之间复制密钥，且不暴露其明文 |

始终受 `admin` 角色限制。

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

跨守护进程状态同步（服务间调用，用于集群模式）。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | 拉取待处理的同步数据 |
| `issueAlertDrill()` | 为已通过身份验证的控制器在工作节点上将带有标记的测试事件加入队列 |
| `inspectAlertDrill(ticket)` | 读取原始工单的工作节点证据。两个演练方法均需要 `service_role`。 |
| `ackDrained({ids, receipt?})` | 确认调用方已持久接收的数据 |
| `getSyncStatus()` | 当前同步状态 |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | 读取一页有界的保留历史指标；需要管理员或服务身份 |
| `acknowledgeReconciliation({proofs})` | 根据与负载绑定的数据库证明结算保留的证据（仅限服务身份） |

`drainBuffer` 和 `readUnverifiedMetrics` 接受管理员和已通过身份验证的机器调用。只有 `service_role` 可以确认已拉取的批次或结算历史证据。管理员通过控制器上的 `OmnitronNodes.reconcileNodeMetrics` 检查和修复记录。默认执行检查；传入 `restore: true` 则执行修复。控制器会将每个批次绑定到其已通过身份验证的节点连接。所有 Console 读取角色和已通过身份验证的机器均可调用 `getSyncStatus`。

生产环境复制会使用主节点的已认证网格连接从每个从节点拉取 `drainBuffer` 批次。主节点会在调用 `ackDrained` 之前摄取批次数据；在获得确认之前，待处理条目仍可重试。被拒绝的条目仍保持待处理状态。永久丢弃的条目会被记录为错误并被显式确认。

诊断复制问题时，请检查待处理条目、上次确认记录、节点可达性以及网格日志。不可用的读数表示状态未知，而不代表积压为空。

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

主机清单。

| 方法 | 效果 |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | 主机 CPU、内存、挂载点、外部网络接口、容器以及正在运行的守护进程。当缓存快照过期时，实时读取会等待一次共享采集完成；传入 `{ fresh: true, section: 'disks' }` 可获取轻量级的 `DiskSnapshot`。 |

Web 应用使用此接口来渲染主机信息卡片。

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| 方法 | 角色 | 效果 |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | 主节点上授权读取方与机器对等节点的转发统计信息 |
| `previewReset({ scope })` | `admin` | 预览受影响的表大小（`TelemetryResetPreview`），并签发一个有效期为 2 分钟的单次审查 UUID |
| `resetHistory({ scope, review })` | `admin` | 验证绑定的审查记录、截断选定的表，并在同一事务中提交 `telemetry.reset` 审计回执（`TelemetryResetResult`） |
| `resetReceipt({ scope, review })` | `admin` | 在确认响应丢失后查询已提交的 `TelemetryResetResult`（或 `null`） |

工作节点使用经过身份验证的 `OmnitronSync` 协议进行日志和指标复制；控制器会对已提交的数据进行确认（参见[复制证据](./cluster.md)）。

重置操作要求使用启用了审计存储的 PostgreSQL 控制器（工作节点/从节点以及仅使用 SQLite 的守护进程会拒绝这些操作）。每次审查均绑定至调用方的 `userId`、`sessionId`、`scope`（`'metrics' | 'logs' | 'both'`）以及数据库/表标识（`oid` 和 `pg_relation_filenode`），有效期为 120 秒，且会在数据库执行开始前被消耗。

共享 DTO 和运行时类型守卫从 `@omnitron-dev/omnitron/dto/services` 导出：`ITelemetryResetService`、`TelemetryResetScope`、`TelemetryResetKind`、`TelemetryResetPreview`、`TelemetryResetResult`、`telemetryResetKinds`、`isTelemetryResetScope`、`isTelemetryReview`、`isTelemetryResetPreview` 和 `isTelemetryResetResult`。参见 [`omnitron telemetry reset`](./cli.md#telemetry-reset) 与[重置遥测历史](./observability.md#resetting-telemetry-history)。

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

控制器、工作节点和独立守护进程都会上报自身的参与状态。已注册的控制器还会额外上报其 PostgreSQL 租约。

| 方法 | 效果 |
| --- | --- |
| `getClusterState()` | 权限状态、原因、持久化纪元、租约新鲜度、观测到的主节点（leader）以及对等节点数量 |
| `stepDown()` | 在本地降级并释放该控制器的纪元 |
| `isLeader()` | 该节点是否持有经确认的有效租约 |

所有读取操作都需要 viewer/operator/admin 角色或控制平面服务身份。主动降级（step-down）需要管理员权限。此前匿名的投票和心跳方法已被移除。租约观测并不能为远端副作用提供隔离栅栏（fence）；参见[集群协调](./cluster.md)。

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

分布式链路追踪摄入与查询。

| 方法 | 效果 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送 |
| `getTrace({traceId})` | 获取单条链路追踪 |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间范围过滤 |
| `getServiceMap()` | 派生的服务调用拓扑 |

## 鉴权角色回顾 {#auth-role-recap}

| 角色        | 成员                               | 典型能力 |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`、`operator`、`admin`      | 只读检查 |
| `operator`  | `operator`、`admin`                | 生命周期与扩缩容 |
| `admin`     | 仅 `admin`                         | 任意执行、自动化、SSH、关停、密钥与角色变更 |
| 匿名        | 任何具有套接字访问权限的调用方     | `ping` 及公开的登录/会话端点 |

同一服务上的不同方法可拥有不同的角色要求：
- `OmnitronAuth.signIn` 允许匿名调用；`OmnitronAuth.getActiveSessions` 要求任意已认证调用方（`@Public({ auth: true })`），作用于调用方自身的身份——不受 admin 门控限制。
- `OmnitronProject.listProjects` 要求 viewer 角色；`OmnitronProject.startStack` 要求 operator 角色；`OmnitronProject.deleteStack` 要求 admin 角色。

## 从你的代码中查询服务 {#querying-a-service-from-your-code}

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

只需替换 URL（`tcp://server:9700`），相同的代码即可针对远程守护进程运行。`@omnitron-dev/omnitron/dto/services` 还导出了共享的控制平面辅助工具，包括 `isLostRpcAcknowledgement`（用于区分不确定的传输丢失与已确认的 RPC 拒绝）、`LONG_REQUEST_TIMEOUT`、`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`、`readSystemSnapshot`、`runtimeRoleVersions`、`defaultProjectStarterNeeds`、`isProjectStarterNeeds` 和 `projectStarterOptions`。

### 仅请求引导声明 — `defineRequestOnly` {#define-request-only}

当一个封装的引导产物必须在偏移后的端口上接收请求，同时推迟具有副作用的后台任务直至显式验证完成时，可使用 `@omnitron-dev/omnitron` 导出的 `defineRequestOnly(input, spec)` 来导出其定义（`RequestOnlyDefinition`、`RequestOnlySpec`）。它会过滤掉没有监听端口或暴露拓扑的纯后台模块，应用 `spec.portOffset`，并封装生命周期钩子，从而防止元数据读取器和普通进程所有者意外启动被推迟的工作进程。

## 反模式 {#anti-patterns}

- **在没有 RBAC 的情况下通过公共 TCP 平面调用变更类方法。** Operator 级别的方法会更改应用状态——仅应在妥善的身份验证之后暴露。
- **在 RPC 上执行长耗时调用。** 某些方法（部署、备份恢复）可能持续数分钟——优先采用触发后即返回（fire-and-forget）的模式（启动运行后轮询状态），而非长时间占用 RPC 连接。
- **向守护进程发送未经身份验证的遥测数据。** 受管工作节点会将复制条目保留在各自的发件箱（outbox）中。请通过已注册节点及其持久化回执来监控投递情况。
- **将 `OmnitronSync` 视为公共 API。** 它是守护进程之间的内部通信机制，其接口形态可能在不同版本间发生变更，恕不另行通知。

## 发布与审计服务 {#release-and-audit-services}

`OmnitronRelease` 提供了 `preflight`、`list`、`get`、`getLog`、`builds`、`getBuild`、`previewTests`、`build`、`stopBuild`、`prune`、`attest`、`attestOnNode` 和 `deployments`。运维人员可在启动构建前使用 `previewTests` 检查所请求项目修订版下的测试选择范围；`projectCommit` 和 `testBase` 均接受完整的小写 40 位 SHA-1 或 64 位 SHA-256 Git OID，且必须使用相同的对象格式。`prune`（仅限 admin）接受可选的 `project` 作用域，会在清理前保护活跃应用栈的选定版本（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease` 以及工作节点或消费者证据）及审计历史记录，拒绝旧版 `apply: true` 参数，并要求在删除产物前提供由其预览操作返回的 64 位十六进制 `review` 摘要。在控制器的默认私有发布存储中（当未设置 `OMNITRON_RELEASES_DIR` 且没有正在运行或排队的构建时），已确认的应用部署还会自动归档未被引用的过时应用归档包，同时保留回滚目标、`statics/` 网关路径、清单身份和准备日志（并记录 `release.retention.archived` 或 `release.retention.deferred` 审计条目）。构建执行和产物状态与部署历史记录相互独立。完整工作流参见[发布与验证](./releases.md)。

`OmnitronAudit` 暴露了 `available` 和 `list` 方法，两者均仅限管理员访问。在将空结果解读为“未发生任何操作”之前，请先检查可用性。审计日志记录了谁发起了控制平面变更及其结果。

## 控制台管理与 SSH {#console-administration-and-ssh}

`OmnitronAccess`：`describe`、`listUsers`、`createUser`、`setRole`、`revokeSessions`。关于事务、审计与吊销机制，参见[控制台访问](./access.md)。

`OmnitronTerminal`：`capabilities`、`inspectHost`、`trustHost`、`open`、`list`、`read`、`write`、`resize`、`close`。关于所有权、主机验证与有界二进制 I/O，参见[SSH 工作区](./terminal.md)。这两个服务均注册在主节点上；它们并非应用层面的用户管理 API。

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

| 文件 | 服务 ID | 方法数 | 角色门控 |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + 实时人工会话 / 受信任的本地 CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | 已认证的网格服务身份 |

`OmnitronFiles` 是仅限主节点的管理员 API：`roots`、`archiveFormats`、`list`、`stat`、`readText`、`readChunk`、`saveText`、`mkdir`、`rename`、`trash`、`trashList`、`restore`、`beginUpload`、`uploadChunk`、`uploadStatus`、`finishUpload`、`acknowledgeUpload`、`abortUpload`、`copy`、`transfers`、`stackNodeTransfers`、`controlTransfer`。每次调用都会重新验证人工权限；变更操作和内容读取均需要审计意图。

`OmnitronFileNode` 运行在每个节点上，专门面向已认证的控制平面服务对等节点（`service_role`）暴露 `invoke`（用于操作系统访问、私有暂存和持久化写入回执的 v1 类型化文件协议）和 `confirmArchiveRetirement`（仅限从节点的接收方通知，用于在确认发布升级后验证已退出的传输归档）。它不是浏览器或应用的 RPC 代理。参见[文件工作区](./files.md)。


`OmnitronProject` 中的接收方停止、恢复、路由和交接操作仅接受已认证的机器凭据。`stopStack` 和 `resumeInstalledStack` 会代表运维人员协调这些操作。节点会在应用副作用前验证所有权和准入条件。在传输中断后，控制器仍可获取它们的持久化回执。

`OmnitronProject` 还通过六个方法（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）协调经过审查的增量式 PostgreSQL 迁移，将写入方隔离栅栏和持久化结果存储委托给接收方独立的本地 Unix 套接字服务 `OmnitronPreservedDataOwner`（来自 `@omnitron-dev/omnitron/recovery-review` 的 `serveMigrationDataOwner`）。`OmnitronFlows` 还额外暴露了 `markNotificationsRead`（以及 `notifications` 上的 `inboxFor`），并与 `OmnitronAlerts.markNotificationsRead` 配合，通过 Netron 同步私有收件箱的已读回执（`daemon.inbox_changed`）。`OmnitronInfra` 上的容器变更操作接受 `ManagedContainerTarget`（`expectedContainerId`），从而防止过时的操作作用于已重建的容器。参见[经过审查的增量式 PostgreSQL 迁移](./migrations.md#reviewed-additive-postgres-migrations)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — `OmnitronDaemon` 服务与鉴权模型
- [架构](./architecture.md) — 这些服务所在的架构位置
- [CLI](./cli.md) — 大多数命令直接对应此处的某一个方法
- [控制台](./console.md) — Web 应用使用相同的服务
