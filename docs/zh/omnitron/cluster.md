---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与节点群"
description: "多节点 Omnitron —— 领导者选举、状态复制与节点群操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# 集群与节点群 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，会有两个子系统负责协调它们：**集群（cluster）**（领导者选举、控制面一致性）与**节点群（fleet）**（节点清单、跨节点查询）。

本页将对这两部分进行介绍。单节点运维人员可以跳过此部分——如果未配置 `cluster.enabled: true` 且未注册任何节点群节点，这些功能均不会运行。

本文档内容已对照 `apps/omnitron/src/cluster/` 与 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解 owner、guardian、节点拓扑及 Console 术语，请先参阅[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 少量守护进程之间的领导者 / 跟随者关系 | `OmnitronCluster` |
| 节点群（Fleet） | 节点清单、跨节点群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量状态复制 | `OmnitronSync` |

处于 `role: master` 的守护进程充当控制面。处于 `role: slave` 的守护进程独立运行，并通过 `OmnitronSync` 将状态同步回主节点（master）。可选的集群协调机制会通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 适用场景与选型 {#when-to-use-what}

| 部署场景 | 推荐方案 |
| ----- | --- |
| 单机部署，无需高可用（HA） | 两者均不需要 —— 使用默认的 `role: master`，不启用集群 |
| 多机部署，无领导者概念（各守护进程相互独立） | 节点群（Fleet）—— 注册节点并支持跨节点查询 |
| 多个控制器需要共享权威状态观测 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收方隔离（fencing） |
| 多区域部署，自治边缘节点向中心主节点同步 | 节点群 + master-slave 角色模式（无需启用集群） |

## 基于 PostgreSQL 的权威协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现已改用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的一行记录了控制器标识、每个进程生命周期的全新实例代次（incarnation）、持久化十进制纪元（epoch）以及由 PostgreSQL 测量的过期时间。迁移脚本 `016_cluster_lease` 会通过 Omnitron 的迁移外观（facade）创建该表。该提供程序不会在启动时自动建表。

此机制取代了原有的对等节点选举（peer-election）实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法提供。远程调用方无法自行宣告成为领导者、更改任期（term）或抑制选举。其余所有集群 RPC 方法均要求经过身份认证的权限。

租约获取与续期均同步提交。各竞争者通过同一条数据库行进行串行化；释放租约时会保留纪元值而不会删除该行。新持有者会获得更高的纪元。已过期的授权无法续期，旧持有者也无法释放继任者的租约。十进制字符串可保留超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行级锁](https://www.postgresql.org/docs/current/explicit-locking.html)与[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库。该数据库的恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制式的 Omnitron 命令日志。

### 权限与副作用隔离 {#authority-and-effect-fencing}

工作节点仅在验证控制器的 Ed25519 签名并从可写的 PostgreSQL 主库读取当前租约后，才会准入托管技术栈的停止操作。经过签名的计划绑定了已注册的集群与节点、源项目与技术栈、owner 修订版本、应用代次（generation）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记录已接受的最高纪元，并在应用关闭、基础设施下线与容器移除之间再次校验权限。租约丢失可能导致部分停止；请在继续之前检查各个节点的执行结果，并从当前领导者获取新的计划。在领导权转移前已准入的工作可以继续完成，而不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的副作用，请使用 `PostgresLeaseStore.withLease`。接收方协议支持 `stack.stop` 和 `stack.resume-installed`。恢复流程会将上一次节点停止记录、应用代次、保留的发布版本、启动配置与调度位置绑定到一条新的已签名操作中。每个节点在打开其 owner 之前以及每次分派启动前都会检查实时租约。已准入的启动操作可以在领导权转移期间完成，而后续的启动操作则需要当前的有效权限。恢复计划具有 5 分钟的准入窗口。新建部署与基础设施配置需要单独的接收方适配器。请参阅[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要数据服务强制执行隔离（fencing）。请参阅[交付门禁](./release-readiness.md)。

控制器会从发起数据库请求**之前**就开始限制本地新鲜度，利用单调时钟以及针对主机挂起的挂钟过期保护机制（并在延长租约前检查 `NodeLease.authorizeRenewal`）。延迟到达的响应无法开启一个新的完整生命周期。数据库故障、续期丢失或确认过期都会使控制器退化为跟随者。在进程关闭或运维人员请求主动退位（step-down）之后，尚未完成的请求无法将其重新恢复为领导者。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。为控制器授予 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限；工作节点仅需 `SELECT` 权限。远程连接必须使用 `sslmode=verify-full`。请确保数据库的故障转移策略能够保留已确认的租约写入。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者应使用相同的集群 ID，并为每个安装实例分配唯一且稳定的接收方 ID（recipient ID）。在其技术栈拓扑中固定每个目标匹配的 `nodeId`。节点的网络地址可以独立于接受分配时的身份标识而变化。

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

这两个时间字段均为可选项。每次租约时长必须至少覆盖三个心跳间隔。控制器在选举时还需要一个本地节点群身份标识。工作节点的持久化注册会在重启时拒绝缺失的配置或不同的身份标识。普通的单控制器节点群可使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 作用 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制面服务 | 返回协调方式、权限状态原因、纪元、观测到的领导者以及租约新鲜度 |
| `stepDown()` | administrator | 在本地降级、释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制面服务 | 返回此控制器当前是否持有已确认的新鲜租约授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态响应包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及该后端在 `fencedOperations` 中支持的接收方操作列表。在自动化脚本中可使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册的工作节点以及独立守护进程。工作节点会报告其已注册的身份标识。不具备诊断服务的旧版对等节点会返回未知的参与状态，并使 CLI 以非零退出码退出。恢复前预检（recovery preflight）会单独检查进程 owner 的能力以及保留的证据。`term` 为十进制纪元字符串；当未观测到有效权限时为 `null`。过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。CLI 报告的权限状态和原因与返回给 Console 节点诊断界面的内容一致。

如果无法确认租约是否已释放，主动退位（step-down）会报告失败；本地控制器将保持降级状态，数据库租约则按正常周期过期。系统绝不会假定其他控制器已接管领导权。进程关闭时也会在释放权限之前使尚未完成的获取或续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先完成增量架构扩展并保留经过验证的回滚构件。现有的 master/slave 进程无需启用集群协调。切勿在已启用的控制面中混用旧版对等选举控制器与基于租约的控制器：在接入新的协调模式之前，请先在所有参与者上禁用旧版选举机制。仅此变更本身既不会迁移正在运行的工作负载，也不意味着有状态故障转移已安全就绪。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。该追踪器提供了比对与同步辅助方法。控制器之间生态配置文件（ecosystem files）的自动分发并未集成到守护进程启动流程中，请在每个控制器上独立部署经过审核的声明配置。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

节点群与集群不同。节点群是由任意已注册节点组成的集合，它们不需要领导者选举。

| 方法 | 权限 | 作用 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已注册的节点群节点 |
| `getNode({nodeId})` | viewer | 根据 ID 获取单个节点信息 |
| `getSummary()` | viewer | 获取聚合健康状态与节点计数 |
| `registerNode(registration)` | operator | 向节点群添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 对端点设置调度保留（`{ success, drainRevision }`）；正在运行的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳保持新鲜（`<= 30s`）且 `drainRevision` 匹配时，清除调度保留 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除离线节点上的调度保留并将其标记为离线 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` 还会在在线/离线计数之外额外报告 `drainingNodes`。排空（draining）操作会对该精确端点（不区分大小写的 `host` 加 `port`）设置准入保留，使新的调度跳过该端点，而正在运行的工作负载将继续保持在线，直到被显式迁移或停止。

### 节点群活跃状态 {#fleet-liveness}

主调度器会按照配置的健康检查间隔更新其自身在注册表中的行记录。远程健康状态与连通性来自对已注册节点的检查以及经过身份认证的网格（mesh）观测结果。调用方无法通过传入任意节点 ID 来更新该节点的活跃状态。

节点群的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

节点群服务维护实时注册表，而 `OmnitronNodes` 则维护**已注册节点清单**（已声明的节点、SSH 凭据、健康历史记录）。两者虽有交集，但用途各异。

主要方法分类：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 超时配置）。
- **Linux 滚动发布与注册（管理员）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、预览、过渡和用户配对等操作（共 56 个公开方法）。

### 可用性时间条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 会返回按时间段分桶的历史健康数据。Web 应用使用该接口来渲染绿/黄/红三色可用性时间条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶以 `0.0–1.0` 的比例报告 ping / omnitron 的可用率。（守护进程的健康监控工作线程会保留更长的历史窗口——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但这些参数控制的是检查结果的存储周期，而非该方法的默认窗口设置。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地采集指标、日志、链路追踪与告警事件。主节点每 15 秒通过经认证的 Netron 连接批量拉取数据并写入，随后确认已接收、重复或明确丢弃的 ID。失败的条目保持待处理状态。

| 方法 | 效果 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：拉取待处理数据，无需等待定期同步 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID 并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 测量所得的队列字节数/存留时间、持久化回执历史、连续进度与已记录的丢失量 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)调用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅供机器调用的 `issueAlertDrill` 和 `inspectAlertDrill` 方法为[告警投递演练](./observability.md#alert-drill)提供工作节点侧支持。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终通过 Xec 打开一条通往守护进程的 SSH 隧道，并且仅向数字回环监听地址出示其 Bearer 令牌。仅暴露可达的公共 TCP 端口只允许执行存活性探测。内置的 Mesh 拨号器会为每个节点签发有效期五分钟的 `service_role` 凭据，并在到期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作保持不变。节点会在每次调用时独立校验签名身份及其有效期。

凭据续期的超时时限为十秒。失败时会阻止派发等待中的操作，并使用新凭据重新连接，但不会重放应用变更。被拒绝的签名会清除缓存的节点签名密钥，而传输超时则不会判定密钥有误。Mesh 状态会公开 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料。CLI 与 Console 会区分已过期的身份与健康的已认证连接。

引入按次调用令牌过期机制时，请先更新主节点再更新从节点：较旧的主节点无法为已准入的对等方续期身份。自定义拨号器可以提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要建立新连接。纯未认证连接可以探测存活性，但无法执行复制。

Mesh 认证要求远程守护进程确认具有有限有效期的 `service_role` 主体。Ping 仅证明可达性。读取用于准入的版本号、轮询发件箱以及下发命令均需要已认证的对等方。若多个已注册节点 ID 指向同一个守护进程地址，则在该地址注册变得明确唯一之前，该地址均不可用于控制操作。

栈部署使用与 Mesh 相同的已注册守护进程主机、端口和可选节点 ID。注册表或信任库故障会在 SSH 派发之前终止部署。

对于 SSH 引导，在批准主机指纹前请先将观察到的指纹与独立受信任的副本进行比对。自动化流程会使用针对精确主机、SSH 端口和用户注册的固定指纹（pin）。若未配置固定指纹，Xec 要求控制器账号的 `known_hosts` 中存在匹配的现有条目。新机器必须先经过显式信任决策才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

专为**最终一致**的复制而设计：
- 从节点将已启用的数据类别缓冲在本地采用 `synchronous=FULL` 模式的 SQLite WAL 中。所配置的字节预算可能会淘汰最旧的未投递条目；这些丢失会被记录下来。
- 主节点拉取会在重新认证连接后恢复；失败的条目保持在缓冲区中。
- 连接重试采用指数退避；应用进程独立继续运行。
- 幂等批次——可安全重试。
- 冲突解决：配置以主节点时间戳为准；从节点数据为只追加（append-only）。

### 同步流程 {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

如果主节点离线，从节点上的应用仍独立继续运行。复制功能会在配置的缓冲区预算范围内保留数据。当主节点恢复时，待处理数据会在后续轮询周期中排空；状态中同时保留任何丢失的证据。

### 分别读取连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 节点详情通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口采用相同的解析逻辑：

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

已连接的 RPC 通道证明的是可达性，而非复制进度。主节点在报告进度前必须获取最新状态。空队列表示已排空；具有近期确认且队列数据较新表示正在跟上进度。较旧的待处理数据表示正在追赶，而没有近期确认的队列则表示处于落后状态。持续时间在源节点上测量，因此主机时钟偏差不会凭空制造延迟。

新节点报告精确的 UTF-8 负载字节数。`bufferSize` 涵盖待处理负载；`retainedBufferSize` 还包括等待过期清理的已释放条目。两者均不代表 SQLite 文件、索引或 WAL 在文件系统上的大小。由事务触发器维护的单例表配合索引查找即可提供状态，无需在每次轮询时扫描整个队列。旧版模式则使用实测回退方案。

可选的 `evidence` 对象在守护进程更换和常规数据保留周期后依然保留：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已记录历史的范围；不对更早的数据作任何保证 |
| `producedThrough` | 此缓冲区中生成的最高本地序号 |
| `releasedThrough` | 不再处于待处理状态的连续序号；可能包含丢弃或淘汰的数据 |
| `committedThrough` | 从 `firstTrackedId` 起算的连续持久化负载回执；遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 由初始数据库提交或后续基于负载的对账所确认的条目数 |
| `discardedRows` | 在记录拒绝原因后释放的永久被拒条目数 |
| `unverifiedRows` | 缺乏持久化负载证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交与已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明作用域（`master` 或 `source`） |

`unverifiedRows` 计数为零覆盖了从 `firstTrackedId` 开始的此已记录周期（epoch）。较早的缓冲行可能带有 `syncOutcome = NULL`，因为其接收端早于回执记账机制出现。这一缺失既不证明数据已持久化也不证明其已丢失；它们位于此对账边界之外，不会被静默认定为已确认。

这些序号字段均为字符串，以保留整数精度。位于首个被追踪条目之前的边界意味着尚未证明任何连续回执。计数器仅适用于所声明的追踪周期。即使队列变空，丢失记录仍保持可见；重启或保留清理过程不得抹除这些记录。

主节点在与数据同一事务中持久化每条回执的结果。丢失的响应与重复的批次都会保留该结果：此前被丢弃的条目绝不会变成已提交的重复项。如果记录丢弃失败，源节点会将该条目保持在待处理状态。自迁移 `015_persistent_metrics` 起，指标通过 Titan 的 PostgreSQL 适配器在同一事务中写入。因此，成功的回执同时证明负载及其账本条目均已提交，并保留原始测量时间戳和已认证源节点信息。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在单个事务中同时写入图表历史与复制发件箱。发件箱写入失败会回滚两者；使用相同样本 ID 的重试不会入队重复项。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留清理绝不会移除未投递的发件箱条目。

历史上的 `unverifiedRows` 不会在升级后自动提升状态。较旧的内存接收端可能接收了数值但未持久化其原始样本。旧节点可以立即接收新的持久化回执，但需要更新其自身后端才能获得原子性本地发件箱能力。缓冲区限制与已知丢失计数器继续适用；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 核对历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查保留的已释放指标条目。当需要修复识别出的历史数据时，请添加 `--restore`。分页按条目数和字节数限制边界，固定源周期与边界，并返回键集游标（keyset cursor）。正常的采集与复制独立继续进行。

只有当指标名称、应用、源节点、标签、原始时间戳和数值完全一致时，样本才算匹配。重采样后的图表并非精确的源样本。以不同内容复用同一身份标识会导致事务失败。缺失的历史数据会使用与常规写入相同的稳定样本身份和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会覆盖最新的仪表盘（gauge）当前值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、负载哈希、样本身份、源周期、原始账本结果、回执 ID 与验证时间。恢复的样本、证明与汇总计数器会一起提交。原始的 `sync_ingested` 声明会被保留：今天执行修复并不能证明旧版接收端在当初投递时确实提交了数据。

在源节点上，证明必须匹配仍然保留的不可变负载和周期。其日志、`unverifiedRows` 的递减以及 `committedRows` 的递增会在单个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前预先锁定 SQLite 写入器，因此并发的实时写入不会使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会导致条目被重复计数或重复恢复。失败后可使用同一游标重试；无需重置队列或恢复数据库。其他数据类别、已被清理的负载、被拒绝的条目、内容冲突的数据以及属于另一周期的数据均无法通过此指标恢复路径获得认证。

可选日志拥有其自身的带校验和的 `sync_reconciliation_migrations` 历史记录，并通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建且经过审查的工作进程可以在运行中的守护进程旁对旧节点执行对账，而无需更改应用归属或服务单元。请固定并验证工作进程，使用节点现有的原生依赖，并先测试使用旧运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装工作进程。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；在保留期过后被清理的已提交数据不会被静默复活。证明记录的是过去的一次提交，并不意味着无限期的负载保留或副本/备份可用性。证明日志独立于图表和队列保留策略之外，仅保留哈希与身份标识，不保存完整负载。只要仍存在任何未解决的历史缺口或已记录的丢失，连续边界就会保持保守并可能停留在先前的界限处。只有当所有缺口都已解决且不存在已知丢失时，该边界才会越过这段不确定区域向前推进。CLI 和 Console 会区分已验证/已恢复计数与未解决的历史；无法读取的证明日志仍会作为显式诊断错误呈现。

### 投递回执之前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化投递证明。常规的 `node reconcile` 命令会刻意停留在已追踪边界之内。独立的保留历史审计可以在不改写原始声明、也不将该边界向后移动的情况下，核实当前实际存在的内容。

恢复历史遗留记录时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，在原始节点上保留一致的 SQLite 快照。清点较早的快照和 PostgreSQL 备份；排除验证数据库与合成的冒烟测试记录。
2. 对照完整内容校验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希、精确时间范围、行数以及任何缺失的序列范围。
3. 对照目标端检查有界分页。指标必须与其原始名称、数值、时间戳及规范化标签一致。重采样后的仪表盘（gauge）数值并非原始测量值。旧版 SQLite 日志保留的是毫秒精度，而非传输时的微秒序列：应按保留的精度进行比较，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；载荷、分页证明和进度计数器会与持久化的 PostgreSQL 设置一同提交。在经过审查的维护工作进程中，应明确配置经过身份验证的传输通道、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类工作进程。
5. 恢复完成后重复执行一次只读内容比对。保留快照和审计报告，包括任何尚未解决的范围或精度限制。

原始文件可以提供数据库快照中所缺失的额外事件。请在原主机上保留这些原始文件，对于仍在写入的活跃文件，需一并保留固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。在插入前同时检查完整结构化内容以及现有事件的时间和消息：元数据不匹配属于明确标记的未决情况，而不能作为新增重复记录或覆盖旧行的依据。将无日期行和不完整的多行记录继续归档保留；物理行数并不等同于丢失的事件数量。

时间/消息冲突只能借助额外的身份证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指定了不同的 `workerId` 值。在将它们视为两个独立事件之前，请先比对原始行、哈希值以及所有已存储字段。仅凭某个元数据值的差异，并不足以判定该事件是缺失，还是同一事件经过了转换。

将经过审查的恢复操作记录为一条新的 `HistoryManifest`，其中包含 `resolvesGap`：`sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简洁的 `explanation`。该引用必须匹配同一节点与同一类别下已验证的源，且其已知正数缺口计数等于新源的预期计数。原始清单和分页证明保持不变。未知计数、已变更的指纹、相互冲突的恢复操作以及已过期记录均无法闭合缺口。只有包含全部预期行且哈希链正确的最终事务，才会对外暴露独立的恢复证明。这些都属于经过审查的维护操作，而不是一个接受任意解决标志的新增 RPC。

`sync_history_sources` 存储不可变的清单和进度；`sync_history_pages` 存储有序的分页哈希和提交结果。它们独立的带校验和迁移历史由 Omnitron/Titan/Kysera 运行器管理。各个分页构成一条哈希链，其最终摘要和总行数必须与源清单相匹配。响应丢失时可以重放同一分页；若数据发生变更、哈希链断裂或标识冲突，则会使事务失败。部分导入将明确保持“部分完成”状态。常规数据摄取、实时仪表盘指标、源计数器以及应用所有权均不受影响。

可使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **回执前的历史记录 · 覆盖范围与缺口**。两者读取相同的 `history` DTO：源时间边界、已检查/预期行数、现有/已恢复计数、验证时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口则继续保持可见。已验证的源范围并不代表更早的历史也已获得认证。数量未知的缺失行仍将保持为未知；空队列无法将其变为零。

在修复过程中应遵循已配置的保留策略。指标恢复会拒绝超出其历史保留期的数据点。超出所选日志保留期的缺失日志将被计为 `expiredRows`，并继续留在已保存的源归档中；系统不会为了再次清理而将其重新插入。提交证明描述的是某一特定时刻的审计结果，而非对每份载荷的永久保留。数据库备份可以独立证明既有日志 UUID 及其完整内容，而无需在实时表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

在正在运行的版本旁侧准备原生守护进程更新。包含 `package-lock.json` 的包会使用 `npm ci --omit=dev` 进行安装；安装器在发布候选目录之前，会拒绝任何对该锁文件的更改。不包含锁文件的旧版包仍沿用其原有的安装路径，但其传递依赖版本并未冻结。在准备可重复的集群（fleet）滚动发布时，请务必包含并验证锁文件。

安装与激活是彼此分离的。安装阶段会校验归档文件哈希，将内容安装到一个全新的同级目录中，执行其 CLI，并记录生成的依赖树。复用该版本时会校验其完整的安装回执。它不会就地修复正在运行的发行版。原生依赖项必须针对目标系统的操作系统、架构和 Node 运行时进行构建与测试；macOS 冻结运行时不能作为 Linux 安装包使用。

仍然拥有应用进程的守护进程若要执行完整节点更新，需要受控重启。请先采集精确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖项是否独立，或者提供一个可逆的框架绑定契约。在维护前，请在隔离副本上分别验证候选绑定以及恢复先前绑定的操作。回滚期间务必保留应用发行版、凭据和数据；切勿用旧的复制数据库覆盖备份之后才采集到的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器、提供服务的 Node 可执行文件、预加载参数、工作目录以及私有环境，读取先前在线应用的磁盘引导声明。如果读取失败，系统会在停止任何进程或重新绑定任何依赖项之前拒绝此次切换；CLI 和 Console 会收到相同的升级失败信息。环境变量会保留在节点本地，不会写入清单或恢复回执中。相同的引导路径仅检查一次，离线应用不会被导入，而经典应用仍受其绑定与健康契约的保护。此读取操作设有两分钟的总超时时限。该步骤用于对照当前应用绑定验证加载器，但不能替代在隔离副本上测试候选绑定的流程。

声明读取并不会导入每一个工作模块。在切换隔离或固定版本的应用运行时之前，请校验其完整的物理 npm 依赖图，以及包哈希和原生插件（native addons）。声明为 `process`、`buffer` 或 `events` 的依赖项属于 npm 包，即便 Node 存在同名的内置模块；用内置模块替换该依赖的清单或许能通过哈希校验，却会在诸如 `process/` 这类导入时失败。请将每次注册的校验器与依赖快照随其构件一同保存，并在停止应用之前拒绝不完整的快照。

每次只更新一个节点。在继续更新下一个节点之前，请先验证此前所有运行中应用的健康状况、RPC 身份验证以及复制进度。仅靠守护进程正在运行不足以满足此项检查。[后端交接工作流](./backend-handoff.md)仅在单独准备的常驻所有者（resident-owner）切换完成后才可用；普通的包升级不会静默更改进程所有权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主节点（master）与工作节点可独立升级。新版主节点会附带包含 `committedIds` 和 `discardedIds` 的带版本回执；旧版节点会忽略该额外字段。新版节点仍接受旧版确认消息，并将其记录为未验证。仅向自定义接收器推送数据的工作节点，在升级其控制器之前需要先支持经过身份验证的拉取（pull）。在推进滚动发布前，请检查是否已获得最新的网格状态与新回执。

SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在线路传输时会使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库不会与主节点账本中先前数据库的 ID 发生冲突。来自其他纪元的回执将被拒绝。恢复数据库快照并不等同于创建新数据库：请将其完整状态一并恢复，并与主节点协调重放操作。切勿手动复制表或重置序列。

SQLite 证据使用由 Titan 和 Kysera 支撑的公开 Omnitron 迁移运行器。模式（schema）变更与迁移历史会一同提交。该迁移为增量式变更，没有破坏性的自动回滚。旧版主节点可以确认新版节点的批次，但其回执仍保持未验证状态。一旦节点开始发出带纪元限定的 ID，降级其二进制文件就需要制定明确的兼容性方案：旧版生产者会退回到纯数字 ID，并可能在不同的账本键下重发待处理条目。后端兼容性检查同时覆盖主节点和本地节点的迁移注册表。主节点迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为此前的丢弃操作无法被可靠地推断出来。去重账本设有保留窗口，它并非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的同时，接收经过验证的 operator 和主机计划（host plan）。请将交付与激活视为两个独立的审批步骤。请使用管理员账户，并为每台主机保留原始的收件箱（inbox）ID、清单（manifest）摘要和审核记录（review）。

| 阶段 | 命令 | 需留存的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理员注册信息。该命令仅读取控制器记录，不会联系节点本身。 |
| 准入接收端归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录审核记录以及独立的资格验证证明。 |
| 绑定接收端 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端的本地收件箱 ID 和清单。 |
| 安装接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要提供该摘要以及原始清单。传输前和解包后的卷预算会在 `/root` 和 `/root/.omnitron-maintenance/runtime/releases` 上预留 `runtimeReserveBytes`（容量的 1/64，1–8 GiB），外加归档、验证器、源目录、副本和取整开销（当存在完整的卷读数时，容量不足导致的拒绝会在每个角色后附加精确的缺少字节数）。已确认的复制前预留拒绝会记录为 `runtime-copy-refused`（`copy-refused.json`，审计事件为 `refused-before-copy`）；结果未知的空槽位会记录为 `passive-receiver-vacancy`（`replayAuthorized: false`）。可使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` 配合独立安装的检查器（inspector）来完成未决的被动接收端，而无需重放原始安装。停用被动接收端上传会记录一个持久化的 `upload-retired.json` 回执，从而使后续的目录暂存仅在已停用的槽位上运行 `verify-tree`，然后再回退到常规目录传输。安装操作不会改变当前的运行时选择。 |
| 导入 operator 或计划 | `omnitron fleet rollout delivery-import <binding>` | 为每次交付提供独立的本地收件箱和清单。 |
| 交付输入项 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收端摘要，并将其用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect`。内核目录暂存（`stageCatalogRuntime`）会通过 stdin 复用已验证被动接收端保留的 `runtime.tgz`，而无需重新上传相同字节。 |
| 审核切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收端审核记录以及原生选择修订版本。在批准前，请核对返回的堆栈、应用和容器数量。 |
| 观察、封存或重新验证直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` 用于验证保留的运行时预览和保存的回滚启动配置（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 在失败时仅输出一份有界诊断文件 `refusal-<hostReview>-<uuid>.json`，而不会重复执行 prepare；`observe-external --review <sha256>` 使用主机已接受的 `runtime update status --journal` 回执摘要，在尚未尝试的 schema-5 计划上对独立完成的直接安装进行对账；`system-seal`（或 `xec update seal-deploy`）通过独立验证的 operator 封存未确认的直接准备（prepare），而不启动替换；`system-revalidate`（或 `xec update revalidate-deploy`）通过独立的续期 operator 对已封存的保留堆栈启动选择执行一次续期，并生成持久化的尝试/确认/验证条目（`node.system-transition.revalidate.<op>`）。 |
| Linux 用户管理器对 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 包括只读注册检查（`user-enrollment`，`schema: 1`，`activationAuthorized: false`）、放置经过验证的用户管理器 operator 归档（`xec host-operator --user-pair`）、观察并交付 `userDeploymentPolicy` schema-1 计划，以及执行或观察已批准的常驻用户对命令（带 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

以上为命令名称。请使用固定版本 CLI 的 `--help` 查看所需输入参数。只有 transition 的 `apply` 才能请求执行已审核的切换。`apply` 和 `recover` 除了需要在 `--recipient-review` 中提供接收端摘要外，还必须在 `--review` 中提供原始的准备（preparation）摘要。

#### 将空 Linux 主机初始化启用为常驻从节点 {#commission-empty-linux-slave}

对于尚未安装任何 Omnitron systemd 服务的新 Linux 主机（系统级和用户级 systemd 管理器均报告缺少 `omnitron-owner.service` 和 `omnitron-daemon.service`），请按以下三个独立步骤初始化启用处于停止状态的单元对：

1. 在专用的非 root 服务账户下（使 `OMNITRON_HOME` 等于其 `~/.omnitron`），仅检查并写入常驻从节点策略（即包含 `executionHost.enabled: true` 的 `config.json`，由 `runtime/initial-slave.json` 跟踪）：先运行 `omnitron --json service initialize-system-slave --check`，再运行 `omnitron --json service initialize-system-slave <review>`。
2. 在同一专用账户下，使用 `omnitron service install --scope system --prepare` 准备系统单元，然后发布首条私有监督记录（`supervision.json` 和 `execution/`，由 `runtime/initial-supervision.json` 跟踪）：先运行 `omnitron --json service publish-initial-system-plan --check`，再运行 `omnitron --json service publish-initial-system-plan <review>`。
3. 以主机管理员（`root`）身份，在干净环境中（设置 `HOME=/root`，且不设置 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH`）使用独立验证的运行时，审核、安装或观察处于停止状态的 `/etc/systemd/system` 单元对（会在 `/var/lib/omnitron-system-pair` 下写入标记，并在结果为 `partial` 时以退出码 `1` 退出）：`omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`。

若要在 Linux systemd 上对全部三个角色执行无人值守的直接冷替换 A→C（包括使用字面 `systemd-run` 参数的 systemd 249），当候选版本 C 宣告 `directPairRestartProtocol: 1`（在 Node `22.23.4` 或 `24.10.0` 上通过连续两次原生构建回执 `[A, C]` 的资格验证，并在至少 30s 内连续 3 次健康检查失败后演练自动回滚）时，请使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。`xec update deploy` 会将 `acceptedUnits`（owner/guardian 单元的 SHA-256 指纹）持久化到 `operation.json` 中供下一次策略注册使用，支持在策略中配置 `releaseTrees` 以便在暂存前、验收时及回滚时验证已批准的应用目录树迁移，并且仅在持久化验收之后清理已验证的重复收件箱 `runtime.tgz` 文件（而带有 `receiverRetentionProtocol: 1` 的常规后继接收端安装，仅在剩余 RPC 预算充足时在租约下清理前一次上传的重复 `source/` 和 `runtime.tgz`，绝不在 `inspect` 时执行；在确认 Linux 系统级或用户级冷更新之后，控制器会自动推导出连续的已验收发布边并下发一条独立的保留清理租约——`service system-transition retire --retention <hex>` 或 `service user-pair-retention --request <hex>`——在分离并移除被取代的运行时并审计 `node.runtime.retention` 之前，对全部四个本地 SQLite 存储、活动进程以及当前/回滚/引导制品进行验证）。在传输大型制品前，请先使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` 检查已分配的主机磁盘使用情况（该命令会生成一条只读 Pipeline，在运行有界的空闲优先级 GNU `du` 之前先检查 SSH 指纹固定，或者在使用 `--tree capacity` 时对 `/` 和 `/home` 执行 `df` 检查容量/inode）。对于 Linux 用户管理器主机（`kind: 'user'`），请使用 `omnitron --json fleet rollout user-enrollment <file>` 以只读方式检查已注册主机，使用 `xec host-operator <commit> ... --user-pair [--native-archive <file>]` 将经过验证的 operator 归档注册到 `$OMNITRON_HOME/user-pair-operators/<review>` 下，并运行 `xec update deploy <policy>` 以完成单次审核的后端暂存、固定版本/接收端的网关挂起/验证/释放（`omnitron stack maintenance --user-hold <hex>`）、常驻用户对交接（`verifyManagedBoot`），以及在验收后清理至多一个先前已停用失效安装器的未发布 `.install-<token>` 副本。可使用 `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` 将归档下载与针对已审核 `NATIVE.json` 的读取锁分离或复用私有已验证的 GitHub Actions ZIP；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 封存未确认的直接准备（prepare）而无需重放；使用 `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` 通过独立的续期 operator 对已封存的保留堆栈启动选择执行一次续期；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 在已验收的直接安装或已验证的历史目录迁移之后，退役本地日志中过时的 `pending: 'prepare'` 条目（绝不用于结果不确定的 apply）；以及使用 `xec host-client` 生成一个权限为 `0700` 的启动器，通过 `runuser` 放弃 root 权限以调用服务账户所选定的 CLI。

**如果回复丢失**，请保持使用同一收件箱（inbox）。对于接收端安装，请使用
`receiver inspect`。对于被动投递，请对比 `delivery inbox-status`
与 `delivery inspect`。对于切换（transition），在考虑恢复之前，请先检查 `system-transition status` /
`observe` 以及原始实例和操作员回执。再次发送应用（apply）请求
可能会中断正在进行的切换。

### 主机接管的环节 {#linux-host-operations}

在接收端，`omnitron service system-delivery` 会在接收文件前检查已注册的端点、
账号和物理实例；
`omnitron service receiver-completion` 与 `omnitron service receiver-retention`
负责处理被动接收端完成确认以及旧上传文件的清理；
`omnitron service system-preview` 会在服务账号下读取保留的运行时预览以及已保存的
回滚启动检查；而
`omnitron service system-transition`（`prepare`、`apply`、`recover`、
`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、
`verify-forward` 以及带 `--retention <hex>` 的 `retire`）负责监管经审核的
systemd 配对切换（其中隐藏命令 `omnitron service system-seal` 用于封装
未确认的直接准备结果，隐藏命令 `omnitron service system-revalidate`
用于单次续签已封装的保留栈启动选择）。对于空主机初始化部署，
专用账号运行 `initialize-system-slave` 与
`publish-initial-system-plan`，root 管理员运行
`system-pair-initial`。对于 Linux 用户管理器（user-manager）主机，
`omnitron service user-enrollment`（只读）、`omnitron service user-operator`、
`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、
隐藏工作进程 `omnitron service user-pair-maintenance` 以及隐藏工作进程
`omnitron service user-pair-retention` 负责只读注册、
基于租约的操作员放置、计划绑定、网关暂停（hold）、单次执行以及
已取代运行时的退役。主机侧对账（reconciliation）可以检查中断的操作。
外部替换后的前向启动（forward boot）需要单独的 `review-forward`
摘要。`omnitron service system-transition-worker` 是由切换机制启动的
隐藏工作进程，请勿手动调用。

有关验证输入、准入条件、副本容量策略及恢复流程，请参阅
[0.4.49 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md)、
[接收端完成指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md)、
[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md)和
[集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

可在 `omnitron.config.ts` 中为栈声明可选的 `capacity`（`StackCapacity`），以
根据峰值连接数、峰值每秒请求数及余量计算所需副本数（`serving + reserveNodes`）
以及可选的最低主机成本。如果剩余的其他就绪主机（观测数据距今 `<= 30s`）
少于 `required - 1` 台，滚动集群部署会自动暂停；它会优先选择迁移所有者，其次选择
已确认空闲或已停止的槽位，并在按节点选择之前固定栈级 Redis 数据库分配。使用
`omnitron topology capacity <project> <stack> [--draft]` 检查并暂存新增配置。

## 多区域模式 {#multi-region-patterns}

每个独立区域应使用各自独立的集群 ID 和权威数据库。单一跨区域控制平面
要求每个参与者在租约预算时间内都能访问同一个可写主库。
独立管理的节点无需加入集群，即可使用 Fleet 清单与复制功能。

## 连接丢失与数据库故障转移 {#connectivity-loss-and-database-failover}

当续租失败或本地截止时间到期时，发生网络分区的控制器会失去其可用权威。
无法读取权威主库的工作进程会拒绝新的停止（stop）操作。可读备库无法授权停止操作。
数据库恢复后，请将恢复的租约历史与接收端已接受的纪元（epoch）进行对比。
较旧的纪元或同一纪元下存在冲突的实例代际（incarnation）需要进行对账（reconciliation）。
在重试部分完成的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 释放当前主控权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出 Fleet 成员与暂停状态 | `omnitron fleet list` |
| 设置放置暂停（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线且已排空的成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 对账工作进程指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| Fleet 状态 | `omnitron fleet status` |
| Fleet 健康状况 | `omnitron fleet health` |
| Fleet 指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观测到的主节点直接作为后续操作生效的授权依据。** 必须在数据库事务或
  远程接收端验证当前纪元。
- **在同一个协调命名空间内为控制器使用相互独立的数据库。** 所有竞争者必须使用
  同一个在恢复时能够保留纪元的可写权威库。
- **混用旧版对等节点投票与 PostgreSQL 租约。** 在准入协调工作之前，应先通过
  经审核的计划迁移所有已启用的参与者。
- **删除已过期的租约行。** 这会重置隔离（fencing）纪元；释放所有权时
  不应删除其历史记录。
- **无界连接池/锁等待。** 应配置有限的连接池获取超时；
  租约操作本身已限制 SQL 语句和锁等待时间。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它是标称拉取周期为 15 秒的
  批量复制机制。对于实时跨守护进程协调，请直接向相关服务发起 RPC。
- **直接编辑从节点的 `data/daemon-state.db` 并期望其自动传播。**
  从节点位于主节点配置的下游，本地修改会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、
  `OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
