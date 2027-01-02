---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群 + 编队"
description: "多节点 Omnitron — 领导者选举、状态复制与编队操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# 集群 + 编队 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，由两个子系统负责协调它们：**集群（cluster）**（负责领导者选举与控制平面一致性）和**编队（fleet）**（负责节点清单与跨节点查询）。

本页将同时介绍这两部分内容。单节点运维人员可以跳过——除非启用了 `cluster.enabled: true` 或注册了编队节点，否则这些机制均不会运行。

本文档内容已对照 `apps/omnitron/src/cluster/` 和 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解所有者（owner）、守护进程（guardian）、节点拓扑及 Console 术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 一小组守护进程之间的领导者 / 跟随者协调 | `OmnitronCluster` |
| 编队（Fleet） | 节点清单、跨节点编队操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 角色的守护进程充当控制平面。处于 `role: slave` 角色的守护进程独立自主运行，并通过 `OmnitronSync` 将状态同步回主节点（master）。可选的集群协调机制通过 `OmnitronCluster` 观察当前的数据库租约持有者；它不会自动转移应用所有权。

## 使用场景选择 {#when-to-use-what}

| 部署场景 | 推荐方案 |
| ----- | --- |
| 单机部署，无需高可用 | 两者均不需要 —— 使用默认 `role: master`，不启用集群 |
| 多机部署，无需领导者概念（各守护进程独立） | 编队（Fleet） —— 注册节点并跨节点查询 |
| 需要共享权威状态观测的多个控制器 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端防护（recipient fencing） |
| 多区域部署，边缘节点自治并同步至中心主节点 | 编队（Fleet） + 主从（master-slave）角色模式（无需集群） |

## 基于 PostgreSQL 权威数据源的协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现已改用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的一行记录了控制器身份标识、每次进程生命周期全新的实例化身（incarnation）、持久化的十进制纪元（epoch）以及由 PostgreSQL 计算的过期时间。迁移脚本 `016_cluster_lease` 会通过 Omnitron 的迁移外观层（migration facade）创建该表。该提供程序不会在启动时自动建表。

这替代了原有的对等节点选举（peer-election）实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法提供。远程调用方无法自行宣布成为领导者、更改任期或抑制选举。所有其余的集群 RPC 方法均需要经过身份验证的授权。

租约的获取和续期均同步提交。竞争者通过同一数据库行串行化；释放租约时会保留纪元（epoch）而非将其删除。新的持有者会获得更高的纪元。已过期的授权无法续期，且旧持有者无法释放其继任者的租约。使用十进制字符串可以保存超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行级锁](https://www.postgresql.org/docs/current/explicit-locking.html)和[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库。该数据库的恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制的 Omnitron 命令日志。

### 权威性校验与效应防护 {#authority-and-effect-fencing}

工作节点（worker）只有在验证了控制器的 Ed25519 签名并从可写的 PostgreSQL 主库读取当前租约后，才会准入托管技术栈（managed stack）的停止操作。经过签名的计划（plan）会绑定已注册的集群和节点、源项目与技术栈、所有者修订版本（owner revision）、应用代次（generations）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记住已接受的最高纪元。在应用关闭、基础设施退役以及容器移除之间，它会再次检查权威性。丢失租约可能会导致部分停止。继续操作前，请检查各节点的结果并从当前领导者获取新的计划。在所有权转移之前准入的工作可以执行完成。不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的操作效应，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复操作会将上一次节点停止、应用代次、保留的版本（retained release）、启动配置和放置位置绑定到一个新的签名操作上。每个节点在打开其所有者以及分派每次启动前都会检查实时租约。已经准入的启动操作可以在领导权转移期间继续完成，而后续的启动操作则需要当前的权威凭证。恢复计划拥有五分钟的准入窗口。新部署和基础设施置备需要单独的接收端适配器。请参阅[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行的防护（fence）。请参阅[交付门禁](./release-readiness.md)。

控制器会在发起数据库请求**之前**就开始界定本地新鲜度，使用单调时钟以及针对主机挂起的挂钟过期保护（并在延长租约前检查 `NodeLease.authorizeRenewal`）。延迟返回的响应无法开启一个全新的完整生命周期。数据库故障、续期丢失或确认过期都会使控制器降级为跟随者。在关机或运维人员请求退位（step-down）之后，待处理的请求无法重新激活该控制器。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移脚本 `016_cluster_lease` 应用到共享的权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。为控制器授予 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限。工作节点仅需 `SELECT` 权限。远程连接必须启用 `sslmode=verify-full`。请使用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者使用相同的集群 ID，每个安装实例使用唯一且稳定的接收端 ID（recipient ID）。在其技术栈拓扑中固定每个目标匹配的 `nodeId`。节点的地址可以独立于接受分配的身份标识而发生变化。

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

这两个时间配置字段是可选的。每次租约必须至少覆盖三个心跳间隔。控制器还需要一个本地编队身份标识（fleet identity）用于参与选举。工作节点的持久化注册会在重启时拒绝缺失配置或身份标识不一致的情况。普通的单控制器编队可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 作用 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 返回协调模式、权威原因、纪元、观测到的领导者以及租约新鲜度 |
| `stepDown()` | administrator | 在本地降级，释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 返回此控制器当前是否拥有经确认的新鲜授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态输出包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此后端在 `fencedOperations` 中支持的接收端操作。在自动化脚本中可使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册工作节点和独立守护进程。工作节点会报告其已注册的身份标识。没有诊断服务的旧版对等节点将返回未知的参与状态和非零的 CLI 退出状态码。恢复预检会单独检查进程所有者的能力及保留的证据。`term` 是一个十进制纪元字符串；当未观测到任何权威持有者时，该值为 `null`。已过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。CLI 报告的权威状态和原因与返回给 Console 节点诊断信息的内容一致。

如果无法确认租约释放，退位操作（step-down）会报告失败；本地控制器将保持降级状态，而数据库租约会正常过期。它绝不会声称已有其他控制器接管。进程关闭时，也会在释放权威性之前使待处理的获取/续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量模式扩展（additive schema expansion）并保留经过验证的回滚制品。现有的主/从进程不需要启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在引入新的协调模式之前，请先在所有参与者上禁用旧版选举机制。仅此变更本身既不会转移正在运行的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 — `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器（configuration hash tracker）。该追踪器公开了比对和同步辅助方法。控制器之间不会在守护进程启动时自动分发 ecosystem 文件。请独立地在每个控制器上置备经过审查的声明文件。

## `OmnitronFleet` RPC 服务 — 节点清单 {#omnitronfleet-rpc-service--node-inventory}

与集群不同，编队（fleet）是任意一组已注册的节点集合，它们不需要进行领导者选举。

| 方法 | 权限 | 作用 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 返回所有已注册的编队节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 汇总健康状况与节点计数 |
| `registerNode(registration)` | operator | 向编队中添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 对端点设置调度保留（`{ success, drainRevision }`）；正在运行的进程保持启动状态 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时，清除调度保留 |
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

`FleetSummary` 除在线/离线计数外，还会报告 `drainingNodes`。排空（draining）操作会对该精确端点（不区分大小写的 `host` + `port`）设置准入保留（admission hold），使新的调度跳过该节点，同时正在运行的工作负载将继续保持在线，直到被显式迁移或停止。

### 编队存活性 {#fleet-liveness}

主节点调度器会按配置的健康检查间隔更新其自身的已注册行。远程健康状况和连通性来自对已注册节点的检查以及经过身份验证的网格（mesh）观测。调用方不能通过传入节点 ID 来更新任意节点的存活状态。

编队的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` — 扩展节点管理 {#omnitronnodes--extended-node-management}

编队服务维护实时注册表；`OmnitronNodes` 则维护**已注册资产清单**（声明的节点、SSH 凭据、健康检查历史记录）。两者有所重叠，但各自承担不同的职责。

核心方法类别：

- **资产清单**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 超时时间）。
- **Linux 发布与注册（管理员）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、预览、状态转换和用户配对操作（共 56 个公共方法）。

### 可用性时间条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 返回按时间段分桶的历史健康状态。Web 应用使用此数据绘制绿/黄/红三色可用性时间条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶会以 `0.0–1.0` 的百分比形式报告 ping / omnitron 的正常运行时间比例。（守护进程的健康监控工作线程会保留更长的窗口期——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但这些配置用于控制检查记录的存储，而非此方法的默认时间窗口。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

这是主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每 15 秒通过已认证的 Netron 连接拉取一次批次，完成摄取后，再确认已接受、重复或明确丢弃的 ID。失败的条目仍保留在待处理队列中。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：拉取待处理数据，无需等待定期同步 |
| `ackDrained({ids, receipt?})` | 原子释放 ID 并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 测量的队列字节数/存留时长、持久化回执历史、连续进度及已记录的丢失情况 |

对于保留的历史记录，请通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 为[告警投递演练](./observability.md#alert-drill)提供工作节点侧支持。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终会向守护进程打开一条 Xec SSH 隧道，并仅向数字回环监听器提供其不记名令牌（bearer token）。仅靠可访问的公共 TCP 端口只能执行存活探测。内置的 Mesh 拨号器会为每个节点签发有效期为 5 分钟的 `service_role` 凭据，并在到期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作会保持原位。节点在每次调用时都会独立校验已签名的身份及其有效期。

凭据续期有 10 秒的超时限制。如果失败，会阻止等待中的操作派发，并使用新凭据重新连接，但不会重放应用变更。签名被拒绝会清除缓存的节点签名密钥，而传输超时则不会判定密钥有误。Mesh 状态会公开 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据内容本身。CLI 和 Console 会区分已过期的身份与健康的已认证连接。

在引入按调用校验的令牌过期机制时，请先更新主节点再更新从节点：较旧的主节点无法为已准入的对等节点续期身份。自定义拨号器可以提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要重新建立连接。普通的未认证连接可以探测存活状态，但无法进行复制。

Mesh 认证要求远程守护进程确认具有有限有效期的 `service_role` 主体。ping 只能证明可达性。读取用于准入的发行版版本号、轮询发件箱以及下发命令均需要已认证的对等连接。如果多个已注册的节点 ID 指向同一个守护进程地址，则在该注册消歧之前，该地址将不可用于控制操作。

栈部署使用与 Mesh 相同的已注册守护进程主机、端口和可选的节点 ID。注册表或信任库故障会在 SSH 派发之前中止部署。

在 SSH 引导阶段，请先将观测到的主机指纹与独立可信副本进行比对，然后再予以批准。自动化流程会使用针对精确主机、SSH 端口和用户的已注册指纹固定记录（pin）。如果没有固定记录，Xec 会要求控制器账号的 `known_hosts` 中存在匹配的现有条目。新机器必须经过显式的信任决策后才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

专为**最终一致性**复制而设计：
- 从节点将已启用的数据类别缓存在本地 SQLite WAL 中，并设置 `synchronous=FULL`。当达到配置的字节预算时，可能会淘汰最旧的未投递条目；这些丢失会被记录下来。
- 在重新建立已认证连接后，主节点会恢复拉取；失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避；应用进程继续独立运行。
- 幂等批次——可安全重试。
- 冲突解决：配置以主节点时间戳为准；从节点数据为仅追加（append-only）。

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

如果主节点离线，从节点上的应用将继续独立运行。复制机制会在配置的缓冲区预算范围内保留数据。当主节点恢复时，待处理数据会在后续的清扫周期中排出；同步状态同时还会保留任何数据丢失的证据。

### 分别读取连接、积压和投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 的节点详情页通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口点使用相同的解读逻辑：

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

已连接的 RPC 通道仅证明可达性，并不代表复制正常。主节点需要获取新鲜的状态报告后才能汇报进度。空队列表示已排空（drained）；近期有确认回执且队列数据较新表示正在跟进（keeping up）。较旧的待处理数据表示正在追赶（catching up），而长期没有近期确认回执的队列则表示落后（behind）。所有时长均在源节点上测量，因此主机时钟偏移不会制造虚假的延迟。

新节点报告精确的 UTF-8 载荷字节数。`bufferSize` 涵盖待处理的载荷；`retainedBufferSize` 还包括等待保留期结束的已释放条目。两者均不是 SQLite 及其索引或 WAL 的文件系统大小。由事务触发器维护的单例记录配合索引查找提供状态信息，无需在每次轮询时扫描整个队列。旧版模式则使用实测回退方案。

可选的 `evidence` 对象在守护进程替换和正常保留清理后依然保留：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`、`since`、`firstTrackedId` | 已记录历史的范围；不对其之前的数据作任何保证 |
| `producedThrough` | 该缓冲区中生成的最高本地序列号 |
| `releasedThrough` | 不再处于待处理状态的连续序列号；可能包含被丢弃或被淘汰的条目 |
| `committedThrough` | 从 `firstTrackedId` 起的连续持久化载荷回执；在遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 由初始数据库提交或后续基于载荷的对账确认的条目数 |
| `discardedRows` | 在记录拒绝原因后释放的永久被拒条目数 |
| `unverifiedRows` | 缺乏持久化载荷证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`、`lastLossAt` | 已确认提交和已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 及证明范围（`master` 或 `source`） |

`unverifiedRows` 计数为零仅覆盖从 `firstTrackedId` 开始的当前记录纪元（epoch）。较旧的缓冲行可能带有 `syncOutcome = NULL`，因为其接收端早于回执记账机制。这种缺失既不能证明其已持久化，也不能证明其已丢失；它们位于当前对账前沿（frontier）之外，不会被静默认证。

这些序列号字段均为字符串，以保留整数精度。位于首个被追踪条目之前的前沿表示尚未证明任何连续回执。计数器适用于所声明的追踪纪元。即使队列变空，丢失记录依然可见；重启或保留清理过程不得将其抹除。

主节点在与数据相同的事务中持久化每条回执的结果。响应丢失和重复批次都会保留该结果：先前的丢弃记录绝不会变成已提交的重复数据。如果记录丢弃结果失败，源节点会将该条目保留为待处理状态。从迁移 `015_persistent_metrics` 开始，指标也在同一事务中通过 Titan 的 PostgreSQL 适配器写入。因此，成功的回执证明载荷及其账本条目均已提交。原始测量时间戳和已认证的源节点信息都会被保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史和复制发件箱。发件箱写入失败会将两者一并回滚；使用相同样本 ID 重试时不会重复入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留策略绝不会移除尚未投递的发件箱条目。

历史上的 `unverifiedRows` 不会在升级时自动提升。较旧的内存接收端可能已经接收了数值，但并未持久化其原始样本。旧节点可以立即接收新的持久化回执，但需要更新其自身的后端才能获得原子化的本地发件箱。缓冲区限制和已知丢失计数器将继续适用；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查已保留、已释放的指标条目。当需要修复所识别的历史数据时，请添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/前沿，并返回一个键集游标（keyset cursor）。正常的采集和复制继续独立运行。

仅当样本的指标名称、应用、源节点、标签、原始时间戳和值全部匹配时，才视为匹配。重采样后的图表不是精确的源样本。使用相同标识但内容不同的数据复用会导致事务失败。缺失的历史数据会使用与正常摄取相同的稳定样本标识和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会覆盖最新的仪表盘瞬时值（gauge）。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、载荷哈希、样本标识、源纪元、原始账本结果、回执 ID 和验证时间。恢复的样本、证明和汇总计数器会一并提交。原有的 `sync_ingested` 声明会被保留：今天的修复并不能证明旧版接收端在最初投递时就已经提交了数据。

在源节点侧，证明必须与仍保留的不可变载荷及纪元匹配。其日志、`unverifiedRows` 的递减以及 `committedRows` 的递增会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前预先锁定 SQLite 写入器，从而避免并发的实时摄取使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会导致条目被重复计数或重复恢复。失败后使用同一游标重试即可；无需重置队列或恢复数据库。其他类别、已被清理的载荷、被拒绝的条目、冲突的内容以及其他纪元均无法通过此指标恢复路径获得认证。

可选日志拥有其自身的带校验和的 `sync_reconciliation_migrations` 历史记录，通过 Titan/Kysera 使用公共的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建的经过审查的工作进程可以在不影响应用归属或服务单元的情况下，与正在运行的守护进程并行对较旧的节点进行对账。请固定并验证该工作进程，使用节点现有的原生依赖，并先测试用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装工作进程。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；在保留期清理后缺失的已提交数据不会被静默复活。证明记录的是过去的提交，而非无限期的载荷保留或副本/备份可用性。证明日志独立于图表和队列保留策略之外保存哈希和标识，但不保存完整载荷。只要仍存在任何未解决的历史缺口或已记录的丢失，连续前沿就会保持保守，并可能停留在之前的边界。只有当所有缺口均已结清且不存在已知丢失时，它才会越过该不确定区向前推进。CLI 和 Console 会区分已验证/已恢复的计数与未解决的历史记录；无法读取的证明日志仍会作为明确的诊断错误呈现。

### 投递回执之前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化投递证明。常规的 `node reconcile` 命令会刻意停留在已追踪边界之内。独立的保留历史审计可以在不改写原始声明、也不回退该边界的情况下，核实当前实际存在的内容。

恢复旧版历史记录时请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，先在源节点上保存一致的 SQLite 快照。清点较旧的快照和 PostgreSQL 备份；排除验证数据库以及合成的冒烟测试记录。
2. 根据完整内容核验存在重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希、精确时间边界、行数以及任何缺失的序列范围。
3. 将有界分页与目标端进行比对检查。指标必须匹配其原始名称、值、时间戳和规范化标签。重采样后的仪表盘指标（gauge）并非原始测量值。旧版 SQLite 日志保留的是毫秒级精度而非传输时的微秒级序列：请按保留精度进行比对，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；负载数据、分页证明与进度计数器会随持久化的 PostgreSQL 设置一同提交。在经过审查的维护工作器中，应显式配置已认证传输、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类维护工作器。
5. 恢复完成后再次执行只读内容比对。保留快照与审计报告，包括任何未解决的范围或精度限制。

原始文件可以补充数据库快照中缺失的额外事件。请在原主机上保留原始文件，对于活动文件还应记录固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。插入前请同时检查完整结构化内容以及现有事件的时间和消息：元数据不匹配属于明确的未解决情况，并不意味着允许添加重复记录或覆盖旧行。将无日期行和不完整的多行记录继续归档保存；物理行数并不等于丢失的事件数。

时间/消息冲突只能借助额外的标识证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指定了不同的 `workerId` 值。在将其视为两个独立事件之前，请先比对原始行、其哈希值以及所有已存储字段。仅凭不同的元数据值本身，不足以判定该事件是缺失事件还是同一事件经过了转换。

将经过审查的恢复记录为带有 `resolvesGap` 的新 `HistoryManifest`：`sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点与同一类别中已核验的源，且已知的正缺口计数须等于新源的预期计数。原始清单与分页证明保持不变。未知计数、已变更的指纹、相互竞争的恢复操作以及已过期记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务，才会公开独立的恢复证明。这些属于经过审查的维护操作，而非接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变清单与进度；`sync_history_pages` 存储有序分页哈希与提交结果。它们独立的带校验和迁移历史使用 Omnitron/Titan/Kysera 运行器。各分页构成一条哈希链，其最终摘要和总行数必须与源清单匹配。响应丢失时可重放同一分页；数据变更、哈希链断裂或标识冲突均会导致事务失败。部分导入会明确保持部分完成状态。正常的数据摄取、实时指标、源计数器及应用所有权均不受影响。

使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **投递回执前的历史 · 覆盖范围与缺口**。两者读取相同的 `history` DTO：源时间边界、已检查/预期行数、现有/已恢复计数、核验时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、核验时间及独立的源 ID；未解决的缺口仍会保持可见。已核验的源范围并不能证明更早期的历史记录同样完整。未知数量的缺失行数将保持为未知；空队列无法将其变为零。

修复期间请遵守已配置的保留策略。指标恢复会拒绝超出其历史保留窗口的数据点。超出所选日志保留窗口的缺失日志会计入 `expiredRows` 并保留在已保存的源归档中；不会仅为了再次被清理而重新插入这些日志。提交证明描述的是特定时间点的审计结果，而非永久保留每一条负载数据。数据库备份可以独立证明现有日志 UUID 及其完整内容，而无需在活跃表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

请在运行中版本的旁侧准备原生守护进程更新。包含 `package-lock.json` 的包会使用 `npm ci --omit=dev` 安装；在发布候选目录之前，安装程序会拒绝任何对该锁文件的更改。不含锁文件的旧包会沿用原有安装路径，但其传递依赖版本并未冻结。准备可重复的节点群滚动发布时，请务必包含并验证锁文件。

安装与激活相互分离。安装过程会校验归档哈希、安装至全新的同级目录、执行其 CLI 并记录生成的依赖树。复用该版本时会核验其完整的安装回执，而不会原地修复正在运行的发行版。原生依赖必须针对目标操作系统、架构和 Node 运行时进行构建与测试；macOS 冻结运行时不能作为 Linux 包使用。

仍然拥有应用进程的守护进程在执行完整节点更新时需要进行受控重启。请先采集精确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖是否独立，或提供可逆的框架绑定契约。维护前，请在隔离副本上同时验证候选绑定以及先前绑定的恢复过程。回滚期间应保留应用发布版本、凭据与数据；切勿将旧的复制数据库恢复覆盖到备份之后收集的条目上。

在激活之前，Omnitron 会使用候选版本的隔离读取器、提供服务的 Node 可执行文件、预加载参数、工作目录以及私有环境，读取先前在线应用的磁盘引导声明。若读取失败，则会在停止任何进程或重新绑定依赖之前拒绝此次切换；CLI 与 Console 会收到相同的升级失败信息。该环境变量保留在节点上，不会写入清单或恢复回执。相同的引导路径仅检查一次，离线应用不会被导入，而经典应用仍受其绑定与健康契约覆盖。读取操作的总截止时间为两分钟。这用于针对当前应用绑定验证加载器，并不能替代在隔离副本上测试候选绑定。

读取声明并不会导入所有工作进程模块。在切换隔离或固定的应用运行时之前，请验证其完整的物理 npm 依赖图以及包哈希和原生插件。声明为 `process`、`buffer` 或 `events` 的依赖项虽然与 Node 内置模块同名，但它们实际上是 npm 包；用内置模块替换的清单可能通过哈希校验，却会在导入例如 `process/` 时失败。请将每次注册的校验器与依赖快照随其构建产物一同保存，并在停止应用之前拒绝不完整的快照。

每次只更新一个节点。在继续更新下一个节点之前，请验证每个先前运行中应用的健康状态、RPC 认证以及复制进度。仅守护进程处于运行状态并不足以通过此项检查。只有在单独准备完成常驻所有者过渡后，[后端交接工作流](./backend-handoff.md)才可用；常规的包升级不会静默更改进程所有权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主节点（master）与节点（node）可独立升级。新版主节点会附加包含 `committedIds` 和 `discardedIds` 的带版本回执；旧版节点会忽略该额外字段。新版节点仍可接受旧版确认信息，并将其记录为未验证状态。仅向自定义接收器推送数据的工作器在升级其控制器之前，需要先支持已认证的拉取。在推进滚动发布前，请检查最新的网格（mesh）状态和新的回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在线路传输时使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库不会与主节点账本中先前数据库的 ID 发生冲突。来自其他纪元的回执将被拒绝。恢复数据库快照不等同于创建新数据库：请完整恢复其全部状态，并与主节点协调重放过程。切勿手动复制表或重置序列。

SQLite 证据使用基于 Titan 和 Kysera 的公共 Omnitron 迁移运行器。模式变更与迁移历史会一同提交。该迁移为增量式变更，没有破坏性的自动回滚。较旧的主节点可以确认新版节点的批次，但其回执仍保持未验证状态。当节点开始发出带纪元限定的 ID 后，降级其二进制文件需要制定明确的兼容性计划：旧版生产者会回退为纯数字 ID，并可能使用不同的账本键重发待处理条目。后端兼容性检查同时涵盖主节点与本地节点的迁移注册表。主节点迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为无法可靠推断先前的丢弃记录。去重账本具有保留窗口，它并非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的同时接收经验证的操作器与主机方案。请将交付与激活视为两个独立的审批流程。请使用管理员账户，并为每台主机保留原始收件箱 ID、清单摘要及审核凭据。

| 阶段 | 命令 | 需保留的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理员注册信息。此命令直接读取控制器记录，不会联系目标节点。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录审核凭据以及独立验证证明。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端的本地收件箱 ID 与清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回摘要。`install` 和 `inspect` 需要该摘要及原始清单。传输前和解包后的卷预算会在 `/root` 和 `/root/.omnitron-maintenance/runtime/releases` 上预留 `runtimeReserveBytes`（容量的 1/64，1–8 GiB），外加归档、验证器、源目录、副本及取整余量。已确认的复制前预留拒绝会记录 `runtime-copy-refused`（`copy-refused.json`，审计记录为 `refused-before-copy`）；结果未知的空槽位会记录 `passive-receiver-vacancy`（`replayAuthorized: false`）。请配合已安装的独立检查器使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...`，在不重放原始安装的情况下完成未决的被动接收器操作。安装操作不会更改当前的运行时选择。 |
| 导入操作器或方案 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自对应的独立本地收件箱和清单。 |
| 交付输入制品 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收端摘要，并将其用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect`。内核目录暂存（`stageCatalogRuntime`）会通过标准输入复用已验证的被动接收器所保留的 `runtime.tgz`，无需重新上传相同字节。 |
| 审核切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收端审核凭据以及原生选择修订版本。批准前请核对返回的技术栈、应用和容器数量。 |
| 观测或封存直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` 用于验证保留的运行时预览与已保存的回滚启动配置（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 在失败时会输出单个有界的 `refusal-<hostReview>-<uuid>.json` 诊断文件，而不会重复执行 prepare；`observe-external --review <sha256>` 使用主机已接受的 `runtime update status --journal` 回执摘要，在尚未尝试的 schema-5 方案上协调已完成独立执行的直接安装；`system-seal`（或 `xec update seal-deploy`）通过独立的已验证操作器封存未确认的直接准备操作，而不启动替换流程。 |
| Linux 用户管理器配对 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 只读登记（`user-enrollment`，`schema: 1`，`activationAuthorized: false`），放置经验证的用户管理器操作器归档（`xec host-operator --user-pair`），观测并交付 `userDeploymentPolicy` schema-1 方案，以及执行或观测已批准的常驻 user-pair 命令（带有 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

以上均为命令名称。请使用固定版本 CLI 的 `--help` 查看所需输入参数。
只有迁移阶段的 `apply` 才能请求执行经审核的切换。`apply` 和 `recover` 除了需要通过 `--recipient-review` 提供接收端摘要外，还必须在 `--review` 中提供原始准备摘要。

在 Linux systemd 上（包括 systemd 249，使用字面量 `systemd-run` 参数），当候选版本 C 声明了 `directPairRestartProtocol: 1` 时（在 Node `22.23.4` 或 `24.10.0` 上通过连续两条原生构建回执 `[A, C]` 验证，并预演在至少 30 秒内连续 3 次健康检查失败后自动回滚），可使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>` 对全部三个角色执行无人值守的直接冷态 A→C 替换。`xec update deploy` 会将 `acceptedUnits`（owner/guardian 单元的 SHA-256 指纹）持久化到 `operation.json` 中供下次策略登记使用，支持在策略中配置 `releaseTrees` 以便在暂存前、验收时及回滚时验证经批准的应用目录树重定位，并在持久化验收后仅清理经过验证的重复收件箱 `runtime.tgz` 文件（而带有 `receiverRetentionProtocol: 1` 的普通后继接收器安装仅在租约下且剩余 RPC 预算充足时淘汰前一次上传的重复 `source/` 和 `runtime.tgz`，绝不在 `inspect` 时执行）。在传输大型制品前，请使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]` 检查已分配的主机磁盘使用量（会生成一条只读 Pipeline，在运行有界的空闲优先级 GNU `du` 前先校验 SSH 指纹）。对于 Linux 用户管理器主机（`kind: 'user'`），请使用 `omnitron --json fleet rollout user-enrollment <file>` 以只读方式检查已登记的主机，通过 `xec host-operator <commit> ... --user-pair` 将经验证的操作器归档注册到 `$OMNITRON_HOME/user-pair-operators/<review>` 下，并运行 `xec update deploy <policy>` 完成单次审核的后端暂存、与发布/接收端绑定的网关挂起/验证/释放（`omnitron stack maintenance --user-hold <hex>`）、常驻 user-pair 交接（`verifyManagedBoot`），以及在验收后淘汰至多一个此前已退休且失效的安装程序的未发布 `.install-<token>` 副本。使用 `xec update fetch <commit> ... --baseline-catalog <file>` 可将归档下载与针对已审核 `NATIVE.json` 的读取器锁分离；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 可在不重放的前提下封存未确认的直接准备操作；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 可在已验收的直接安装或已验证的历史重定位之后，淘汰本地日志中陈旧的 `pending: 'prepare'` 条目（绝不可用于状态不确定的 apply）；使用 `xec host-client` 则可生成一个权限为 `0700` 的启动器，通过 `runuser` 降权以服务账户所选的 CLI 运行。

**如果响应丢失**，请保留同一个收件箱。对于接收器安装，请使用 `receiver inspect`。对于被动交付，请将 `delivery inbox-status` 与 `delivery inspect` 进行比对。对于迁移切换，请在考虑恢复前先检查 `system-transition status` / `observe` 以及原始实例和操作器回执。再次发送 apply 请求可能会中断正在进行中的切换。

### 主机接管的操作 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 会在接收文件前校验已登记的端点、账户和物理实例；`omnitron service receiver-completion` 和 `omnitron service receiver-retention` 分别处理被动接收器完成操作及前序上传清理；`omnitron service system-preview` 会在服务账户下读取保留的运行时预览与已保存的回滚启动检查；而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）负责监管经过审核的 systemd 配对迁移（并由隐藏命令 `omnitron service system-seal` 封存未确认的直接准备操作）。对于 Linux 用户管理器主机，`omnitron service user-enrollment`（只读）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）以及隐藏的 `omnitron service user-pair-maintenance` 工作进程负责处理只读登记、带租约的操作器放置、方案绑定、网关挂起以及单次执行。主机侧协调可检查被中断的操作。外部替换后的前向引导需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由迁移机制启动的隐藏工作进程，切勿手动调用。

有关验证输入、准入条件、副本容量策略及恢复流程，请参阅 [0.4.48 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md)、[接收器完成指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md)和[集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中为技术栈声明可选的 `capacity`（`StackCapacity`），即可计算所需副本数（基于峰值连接数、峰值每秒请求数及余量计算得出的 `serving + reserveNodes`）及可选的最低主机成本。如果剩余的其他就绪主机（观测时间 `<= 30s`）少于 `required - 1` 台，滚动集群部署会自动暂停；它会优先选择迁移所有者，其次是已确认的空槽位或已停止槽位，并在按节点选择之前固定整个技术栈范围的 Redis 数据库分配。使用 `omnitron topology capacity <project> <stack> [--draft]` 可检查并暂存扩容配置。

## 多区域模式 {#multi-region-patterns}

请为每个独立区域使用不同的集群 ID 和权威数据库。单一的跨区域控制平面要求每个参与节点都能在其租约预算内连接到同一个可写主库。独立管理的节点无需加入集群即可使用机群清单和复制功能。

## 连接丢失与数据库故障转移 {#connectivity-loss-and-database-failover}

当续约失败或本地截止时间过期时，发生网络分区的控制器将失去其可用权威。无法读取权威主库的工作进程会拒绝新的停止动作（stop effect）。可读备库无法授权停止操作。数据库恢复后，请将还原的租约历史与接收端已接受的纪元（epoch）进行比对。若出现更旧的纪元或同一纪元下的冲突实例，则必须执行协调。在重试未完成的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出机群成员与挂起状态 | `omnitron fleet list` |
| 设置调度挂起（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线的已排空成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 协调工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 机群状态 | `omnitron fleet status` |
| 机群健康状况 | `omnitron fleet health` |
| 机群指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将曾经观测到的 Leader 当作后续操作有效的授权凭据。** 应在数据库事务或远端接收方处校验当前 epoch。
- **在同一协调命名空间中为控制器使用独立的数据库。** 所有竞争者必须使用同一个可写权威数据库，且其故障恢复机制必须能够保留 epoch。
- **混用旧版对等节点投票与 PostgreSQL 租约。** 在准入需要协调的工作负载之前，应按照经过评审的方案完成所有已启用参与方的迁移。
- **删除已过期的租约行。** 这会重置隔离防护 epoch；应在释放所有权的同时保留其历史记录。
- **无上限的连接池或锁等待。** 请配置有限的连接池获取截止时间；租约操作本身已对 SQL 语句和锁等待设置了上限。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它采用批量复制机制，标称主节点拉取周期为 15 秒。如需跨守护进程的实时协调，请直接向对应服务发起 RPC 调用。
- **编辑从节点的 `data/daemon-state.db` 并期望其向外传播。** 从节点处于主节点配置的下游，任何本地修改都会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
