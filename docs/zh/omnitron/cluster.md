---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与节点群"
description: "多节点 Omnitron —— 主节点选举、状态复制与节点群运维。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "791bfb0bd6b2294b"
---

# 集群 + 节点群 {#cluster-fleet}

在多个节点上运行 Omnitron 时，由两个子系统负责协调：**cluster**（集群，负责主节点选举与控制平面一致性）和 **fleet**（节点群，负责节点清单与跨节点查询）。

本页涵盖这两个子系统。单节点运维人员可以跳过本页内容——除非设置 `cluster.enabled: true` 或已注册节点群节点，否则这些功能均不会运行。

本文内容已对照 `apps/omnitron/src/cluster/` 及 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 核实。

如需直观了解所有者（owner）、守护进程（guardian）、节点拓扑及 Console 术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两层架构 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 少量守护进程之间的主节点 / 从节点 | `OmnitronCluster` |
| 节点群（Fleet） | 节点清单、跨节点节点群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步（State sync） | 守护进程间的批量状态复制 | `OmnitronSync` |

处于 `role: master` 的守护进程承担控制平面职责。处于 `role: slave` 的守护进程自主运行，并通过 `OmnitronSync` 将状态同步回主节点。可选的集群协调机制通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 场景选型 {#when-to-use-what}

| 部署配置 | 适用方案 |
| ----- | --- |
| 单机部署，无需高可用 | 均无需启用 —— 默认 `role: master`，无集群 |
| 多机部署，无主节点概念（各守护进程独立运行） | 节点群（Fleet）—— 注册节点并跨节点查询 |
| 多个控制器需要共享权威状态观测 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端隔离保护（fencing） |
| 多区域部署，自主边缘节点同步至中心主节点 | 节点群（Fleet）+ 主从角色模式（无需启用集群） |

## 基于 PostgreSQL 的权威协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现已改用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的一行记录了控制器标识、每次进程生命周期的新实例代数（incarnation）、持久化十进制纪元（epoch）以及由 PostgreSQL 时钟测量的过期时间。迁移脚本 `016_cluster_lease` 通过 Omnitron 的迁移门面创建该表。该提供程序在启动期间不会自动建表。

这替代了原有的对等节点选举实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法提供。远程调用方无法自行宣告为主节点、修改任期（term）或抑制选举。所有保留的集群 RPC 方法均需要经过身份验证的权限。

租约的获取与续期均同步提交。竞争者通过同一数据库行实现串行化；释放租约时会保留纪元而非删除该记录。新的持有者会获得更高的纪元。已过期的授权无法续期，旧持有者也无法释放其继任者的租约。十进制字符串可保存超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行级锁](https://www.postgresql.org/docs/current/explicit-locking.html)以及[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库，且其恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制式 Omnitron 命令日志。

### 权限验证与副作用隔离 {#authority-and-effect-fencing}

工作节点（worker）只有在验证控制器的 Ed25519 签名并从可写 PostgreSQL 主库读取当前租约后，才会准入托管技术栈的停止操作。经过签名的计划绑定了已注册的集群与节点、源项目与技术栈、所有者修订版本（owner revision）、应用代次（application generations）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记录已接受的最高纪元，并在应用关闭、基础设施退役和容器移除之间再次校验权限。租约丢失可能导致部分停止；继续操作前请检查逐节点执行结果并从当前主节点获取新的计划。权限转移前已准入的工作可以继续完成，而不可达节点则保持未确认状态。

对于同一 PostgreSQL 事务内的副作用，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复流程会将最近一次节点停止状态、应用代次、保留的发布版本、启动配置及部署位置绑定到一个新的签名操作。每个节点在打开其所有者以及调度每次启动前都会校验实时租约。已准入的启动操作可以在主节点切换期间继续完成，而后续启动则需要当前有效的权限。恢复计划具有五分钟的准入窗口。新建部署和基础设施配置需要单独的接收端适配器，参见[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要数据服务强制实施的隔离栅栏，参见[交付门禁](./release-readiness.md)。

控制器在发起数据库请求**之前**即开始计算本地新鲜度边界，并结合单调时钟和针对主机休眠的挂钟过期保护。延迟到达的响应无法开启新的完整租约生命周期。数据库故障、续期失败或确认过期都会使控制器降级为从节点（follower）。在关机或运维人员主动请求降级之后，在途请求也无法恢复其主节点身份。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用至共享权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。为控制器授予 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限；工作节点仅需 `SELECT` 权限。远程连接必须启用 `sslmode=verify-full`。请确保数据库的故障转移策略能够保留已确认的租约写入。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者应使用相同的集群 ID，并为每个安装实例分配唯一且稳定的接收端 ID。在其技术栈拓扑中固定每个目标匹配的 `nodeId`。节点地址可以独立于已接受分配的身份标识而变更。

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

这两个时间字段为可选项。每次租约时长必须至少覆盖三个心跳间隔。控制器还需要本地节点群身份标识以参与选举。工作节点的持久化注册信息在重启时会拒绝缺失配置或身份标识不一致的情况。普通的单控制器节点群可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer / operator / admin 或控制平面服务 | 返回协调模式、权限状态原因、纪元、观测到的主节点及租约新鲜度 |
| `stepDown()` | administrator | 本地降级，释放当前纪元，并等待一个租约周期后再重新参与竞争 |
| `isLeader()` | viewer / operator / admin 或控制平面服务 | 返回当前控制器是否持有已确认的新鲜租约授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态信息包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及该后端在 `fencedOperations` 中支持的接收端操作列表。在自动化脚本中请使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册工作节点与独立守护进程。工作节点会上报其已注册的身份标识。不具备诊断服务的旧版对等节点会返回未知参与状态及非零 CLI 退出码。恢复预检会单独校验进程所有者的能力与保留的凭证。`term` 为十进制纪元字符串，若未观测到任何权威主节点则为 `null`。过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。CLI 上报的权限状态与原因与 Console 节点诊断界面返回的一致。

如果无法确认租约释放成功，降级操作将报告失败；本地控制器仍保持降级状态，数据库租约会按正常流程过期。它绝不会假定另一台控制器已经接管。进程关闭时也会在释放权限前使在途的租约获取或续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量数据库模式扩展并保留经过验证的回滚制品。现有的主/从（master/slave）进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在启用新的协调模式前，请在所有参与者上禁用旧版选举。仅此变更既不会迁移运行中的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。该追踪器公开了比对与同步辅助方法。控制器之间生态配置文件的自动分发并未接入守护进程启动流程，请在每台控制器上独立部署经过审核的声明配置。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

节点群与集群不同，它是任意一组已注册节点的集合，无需进行主节点选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 获取所有已注册的节点群节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 获取聚合健康状态与统计计数 |
| `registerNode(registration)` | operator | 向节点群添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 对端点设置调度暂停标记（`{ success, drainRevision }`）；运行中的进程保持在线 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时清除调度暂停标记 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除离线节点的调度暂停标记并将其标记为离线 |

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

`FleetSummary` 除在线/离线计数外，还会报告 `drainingNodes`。排空操作会对该精确端点（不区分大小写的 `host` + `port`）设置准入暂停，从而使新的部署跳过该节点，而正在运行的工作负载则保持在线，直至被显式迁移或停止。

### 节点群存活性 {#fleet-liveness}

主调度器按配置的健康检查间隔更新其自身的已注册记录。远程节点的健康状况与连通性来自针对已注册节点的检查以及经过身份验证的网格观测结果。调用方无法仅凭提供节点 ID 来更新任意节点的存活状态。

节点群的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

节点群服务维护实时注册表；而 `OmnitronNodes` 维护**已注册清单**（声明的节点、SSH 凭据、健康历史记录）。两者有所重叠，但服务于不同的用途。

主要方法分类：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron 超时设置）。

### 可用性时间条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 返回按时间分桶的历史健康状态数据。Web 应用使用该数据渲染绿/黄/红三色可用性时间条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶将 ping / omnitron 的可用率报告为 `0.0–1.0` 之间的比例。（守护进程的健康监控工作器保留了更长的存储窗口——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但这些参数控制的是检查记录的存储，而非本方法的默认分窗配置。）

## 状态同步 —— `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

即主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每隔 15 秒通过经过身份验证的 Netron 连接拉取批次数据，将其摄取入库，随后确认已接受、重复或显式丢弃的 ID。失败的条目会保持待处理状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：拉取待处理数据，无需等待周期性同步 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID，并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 已测量的队列字节数/存留时间、持久化回执历史、连续进度以及已记录的丢失情况 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 为[告警投递演练](./observability.md#alert-drill)提供工作节点侧支持。

### 连接凭据 {#connection-credentials}

对于已注册节点，控制器始终会向守护进程开启一条 Xec SSH 隧道，并仅向数字环回监听地址出示其不记名令牌（bearer token）。仅有可达的公网 TCP 端口时，只允许执行存活探测。内置的网状网络拨号器会为每个节点签发有效期五分钟的 `service_role` 凭据，并在过期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作会保持原位不中断。节点会在每次调用时独立校验签名身份及其过期时间。

凭据续期的超时时限为十秒。续期失败会阻止等待中的操作下发，并使用新凭据重新建立连接；不会重放应用变更。签名被拒会清除缓存的节点签名密钥，而传输超时不会将密钥判定为错误。网状网络状态会暴露 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料本身。CLI 与 Console 会将已过期的身份与健康的已认证连接区分开来。

在引入单次调用令牌过期机制时，应先于节点更新主节点：旧版主节点无法为已准入的对等方续期身份。自定义拨号器可以提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要新建连接。普通的未认证连接可以探测存活性，但无法执行复制。

网状网络认证要求远程守护进程确认一个具有有限过期时间的 `service_role` 主体。Ping 仅证明网络可达；而读取用于准入的发行版本、轮询发件箱以及下发命令均要求经过身份验证的对等方。如果有多个已注册节点 ID 指向同一个守护进程地址，则在该注册关系消除歧义之前，该地址将不可用于控制操作。

栈部署使用与网状网络相同的已注册守护进程主机、端口和可选节点 ID。注册表或信任库故障会在 SSH 下发之前中止部署。

对于 SSH 引导，请先将观察到的主机指纹与独立可信的副本进行比对，然后再批准该主机。自动化流程会使用精确匹配主机、SSH 端口和用户的已注册指纹固定记录（pin）。若未配置固定记录，Xec 会要求控制器账户的 `known_hosts` 中已存在匹配条目。新机器必须先经过显式信任决策，才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 —— `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

专为**最终一致**的复制而设计：
- 从节点将已启用的数据类别缓存在开启 `synchronous=FULL` 的本地 SQLite WAL 中。所配置的字节预算可能会驱逐最旧的未投递条目；这些丢失会被记录下来。
- 经过身份验证的重连完成后，主节点会恢复拉取；失败的条目会继续留在缓冲区中。
- 连接重试采用指数退避策略；应用进程会继续独立运行。
- 幂等批次 —— 可安全重试。
- 冲突解决：配置以主节点时间戳为准；从节点数据为仅追加写入。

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

如果主节点离线，从节点上的应用仍会独立运行。复制机制会在所配置的缓冲区预算上限内保留数据。当主节点恢复在线后，待处理数据会在后续轮询中逐步排空；同时状态信息也会保留任何数据丢失的证据。

### 分别解读连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 节点详情页面通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口点采用相同的状态解读逻辑：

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

已连接的 RPC 通道仅证明网络可达，而不代表正在完成复制。主节点必须获取新鲜的状态后才会报告进度。空队列表示已排空；有近期确认且队列数据较新表示正在跟上进度。较旧的待处理数据表示正在追赶，而没有近期确认的队列则表示落后。所有时长均在源节点上测量，因此主机时钟偏差不会凭空制造延迟。

新节点会上报精确的 UTF-8 负载字节数。`bufferSize` 涵盖待处理负载；`retainedBufferSize` 还包括已释放但仍在等待保留期清理的条目。两者都不是 SQLite 文件、其索引或 WAL 在文件系统上的大小。由事务触发器维护的单例记录配合索引查找，可在每次轮询时提供状态而无需扫描整个队列。旧版模式则使用实测回退方案。

可选的 `evidence` 对象在守护进程替换和常规保留期清理后依然保留：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已记录历史的范围；不对其之前的数据作任何保证推断 |
| `producedThrough` | 该缓冲区中生成的最高本地序号 |
| `releasedThrough` | 不再处于待处理状态的连续序号；可能包含丢弃或驱逐条目 |
| `committedThrough` | 从 `firstTrackedId` 起的连续持久化负载回执；遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 由初始数据库提交或后续绑定负载的对账所确认的条目数 |
| `discardedRows` | 在记录拒绝原因后被释放的永久拒绝条目数 |
| `unverifiedRows` | 缺少持久化负载证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交与已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明作用域（`master` 或 `source`） |

当 `unverifiedRows` 计数为零时，表示覆盖从 `firstTrackedId` 起的当前已记录纪元（epoch）。较旧的缓冲行可能出现 `syncOutcome = NULL`，因为当时接收端尚未实现回执记账。该缺失既不能证明已持久化，也不能证明已丢失；这些记录位于当前对账前沿之外，不会被静默认证。

这些序号字段采用字符串形式，以保留整数精度。位于首个受追踪条目之前的前沿表示尚未证明任何连续回执。计数器适用于所声明的追踪纪元。即使队列变为空，丢失记录仍保持可见；重启或保留期清理绝不能将其抹除。

主节点会在与其数据相同的事务中持久化每条回执的结果。丢失的响应和重复发送的批次会保留该结果：此前被丢弃的条目绝不会变成已提交的重复项。如果记录丢弃失败，源节点会将该条目保持为待处理状态。从迁移 `015_persistent_metrics` 开始，指标会通过 Titan 的 PostgreSQL 适配器在同一事务中写入。因此，成功的回执能够同时证明负载及其账本条目均已提交。原始测量时间戳和经过身份验证的源节点信息都会得以保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史和复制发件箱。发件箱写入失败会回滚两者；使用相同样本 ID 重试不会将重复项入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留策略绝不会移除未投递的发件箱条目。

历史的 `unverifiedRows` 不会因升级而自动升级为已验证。旧版内存目标端可能接收了数值但并未持久化其原始样本。旧节点可以立即接收新的持久化回执，但需要更新其自身后端才能获得原子本地发件箱能力。缓冲区限制和已知丢失计数器仍继续适用；请参阅[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可检查保留的、已释放的指标条目。若打算修复所识别出的历史数据，请添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/前沿，并返回一个键集游标（keyset cursor）。正常的采集和复制仍会独立继续运行。

仅当样本的指标名称、应用、源节点、标签、原始时间戳和数值完全一致时才算匹配。重采样后的图表并非精确的源样本。若复用同一身份标识但内容不同，事务将会失败。缺失的历史数据会使用与正常摄取相同的稳定样本身份和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会覆盖最新的仪表盘（gauge）当前值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、负载哈希、样本身份、源纪元、原始账本结果、回执 ID 以及验证时间。恢复的样本、证明和汇总计数器会一并提交。原有的 `sync_ingested` 声明会予以保留：今天的修复并不能证明旧版接收端在最初投递时就提交了该数据。

在源节点上，证明必须与仍保留的不可变负载及纪元匹配。其日志、`unverifiedRows` 的递减以及 `committedRows` 的递增会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前先预留 SQLite 写入锁，因此并发的实时摄取无法使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会导致条目被重复计数或重复恢复。失败后使用同一游标重试即可；无需重置队列或恢复数据库。其他类别、已裁剪的负载、已拒绝条目、存在内容冲突的数据以及另一纪元的数据，均无法通过此指标恢复路径获得认证。

该可选日志拥有自己带校验和的 `sync_reconciliation_migrations` 历史记录，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建并经审查的工作进程可以与正在运行的守护进程并行对较旧节点执行对账，无需更改应用所有权或服务单元。请固定并验证该工作进程，使用节点现有的原生依赖，并先测试用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装工作进程。

恢复操作遵守 `monitoring.metrics.historyMaxAge`；在保留期清理后已提交却已消失的数据不会被静默复活。证明记录的是过去的一次提交，而非无限期的负载保留或副本/备份可用性。证明日志独立于图表和队列保留策略保存哈希与身份标识，而不保存完整负载。只要仍存在任何未解决的历史缺口或已记录的丢失，连续前沿就会保持保守，并可能停留在原有边界处。只有当所有缺口都已解决且不再存在已知丢失时，前沿才会跨过该不确定区间向前推进。CLI 与 Console 会将已验证/已恢复计数与未解决的历史区分开来；不可读的证明日志仍会作为显式诊断错误呈现。

### 投递回执之前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化投递证明。常规的 `node reconcile` 命令有意仅停留在已跟踪边界之内。独立的保留历史审计可以确认当前实际存在的数据，而不会重写原始声明或将该边界向后回退。

恢复历史遗留数据时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，在原始节点上保留一致的 SQLite 快照。盘点较早的快照和 PostgreSQL 备份；排除验证数据库和合成的冒烟测试记录。
2. 根据完整内容校验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希、精确时间范围、行数以及所有缺失的序列区间。
3. 对照目标端检查有界分页。指标必须与其原始名称、数值、时间戳和规范化标签一致。重采样的 gauge 并非原始测量值。旧版 SQLite 日志保留的是毫秒级精度，而非传输时的微秒级序列：请按所保留的精度进行比对，包括所有结构化字段以及相等记录的数量。
4. 仅恢复符合条件的缺失记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；载荷、分页证明和进度计数器会配合持久化的 PostgreSQL 配置一并提交。在经过审查的维护工作进程中，应明确配置经过认证的传输通道、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类工作进程。
5. 恢复完成后重新执行一次只读内容比对。保留快照和审计报告，包括所有尚未解决的区间或精度限制。

原始文件可以提供数据库快照中缺失的额外事件。请在原主机上保留这些原始文件，对于仍在写入的活动文件，则保留固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。在插入之前，同时检查完整的结构化内容以及现有事件的时间和消息：元数据不匹配属于明确标记的未决情况，并不意味着可以添加重复项或覆盖旧行。将无日期行和不完整的多行记录归档保存；物理行数并不等于丢失事件的数量。

时间/消息冲突只能借助额外的身份证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指定了不同的 `workerId` 值。在将其视为两个独立事件之前，请先比对原始文本行、哈希值以及所有已存储字段。仅凭某个元数据值的差异，不足以判定该事件究竟是缺失事件，还是同一事件经过了转换。

将经过审查的恢复操作记录为一条带有 `resolvesGap` 的新 `HistoryManifest`，其中包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点和同一类别下已验证的源，且其已知的正缺口计数必须等于新源的预期计数。原始清单和分页证明保持不变。未知计数、已变更的指纹、存在竞争的恢复记录以及已过期记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务，才会对外暴露独立的恢复证明。这些属于经过审查的维护操作，而非接受任意解决标记的新增 RPC。

`sync_history_sources` 存储不可变清单与进度；`sync_history_pages` 存储有序的分页哈希与提交结果。它们独立的带校验和迁移历史由 Omnitron/Titan/Kysera 运行器执行。各个分页构成一条哈希链，其最终摘要和总行数必须与源清单相匹配。响应丢失时可以重放同一分页；而数据变更、哈希链断裂或标识冲突都会导致事务失败。部分导入会保持明确的“部分完成”状态。正常的摄取流程、实时 gauge 指标、源计数器以及应用所有权均不受影响。

可使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **回执前历史 · 覆盖范围与缺口**（History before receipts · coverage and gaps）。两者读取相同的 `history` DTO：源时间边界、已检查/预期行数、现有/已恢复计数、验证时间、保留的时间戳精度以及明确缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口则会继续保持可见。已验证的源范围并不能证明更早的历史记录完整无缺。未知数量的缺失行将始终保持未知状态；空队列无法将其变为零。

在修复期间请遵守已配置的保留策略。指标恢复会拒绝超出其历史保留期限的数据点。超出所选日志保留期限的缺失日志会被计入 `expiredRows`，并继续保留在源归档中；系统不会为了再次清理而重新插入这些日志。提交证明描述的是特定时间点的审计结果，而非对每条载荷的永久保留。数据库备份可以独立证明已存在的日志 UUID 及其完整内容，而无需在在线表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

请在正在运行的版本旁准备原生守护进程更新。包含 `package-lock.json` 的程序包会使用 `npm ci --omit=dev` 安装；在发布候选目录之前，安装器会拒绝任何对该锁文件的修改。不含锁文件的旧程序包会保留其安装路径，但其传递依赖版本并未冻结。在准备可重复的机群发布时，请务必包含并验证锁文件。

安装与激活是分离的。安装阶段会校验归档哈希、将其安装到全新的同级目录、执行其 CLI，并记录最终生成的依赖树。复用该版本时会校验其完整的安装回执，而不会原地修复正在运行的发布版本。原生依赖必须针对目标主机的操作系统、架构和 Node 运行时进行构建与测试；macOS 的冻结运行时不能作为 Linux 程序包使用。

对于仍持有应用进程的守护进程，执行完整的节点更新需要受控重启。请先采集准确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖是否独立，或者提供可逆的框架绑定契约。在维护开始前，请在隔离副本上同时验证候选绑定以及恢复先前绑定的过程。回滚期间应保留应用发布版本、凭据和数据；切勿用旧的复制数据库覆盖备份之后新收集的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器，结合提供服务的 Node 可执行文件、预加载参数、工作目录和私有环境，读取先前在线应用的磁盘引导声明。如果读取失败，系统会在停止任何进程或重新绑定任何依赖之前拒绝切换；CLI 和 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执。相同的引导路径只检查一次，离线应用不会被导入，经典应用仍受其绑定和健康契约保护。该读取操作的总超时时间为两分钟。此步骤用于针对当前应用绑定验证加载器，但不能替代在隔离副本上测试候选绑定。

读取声明并不会导入所有工作进程模块。在切换隔离或固定版本的应用运行时之前，请验证其完整的物理 npm 依赖图以及包哈希和原生插件。尽管 Node 存在同名内置模块，但声明为 `process`、`buffer` 或 `events` 的依赖仍然是 npm 包；使用内置模块替代的清单虽然可能通过哈希检查，但在遇到诸如 `process/` 这类导入时会失败。请将每次注册的校验器和依赖快照与其构建产物一并保存，并在停止应用之前拒绝不完整的快照。

每次仅更新一个节点。在继续更新下一个节点之前，请先验证此前运行的每个应用的健康状态、RPC 认证和复制进度。仅靠守护进程处于运行状态并不足以通过此项检查。[后端交接工作流](./backend-handoff.md)仅在单独准备的常驻所有者切换之后才可用；常规的程序包升级不会静默更改进程所有权或系统账号。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主控节点（master）与普通节点可独立升级。新版 master 会附加包含 `committedIds` 和 `discardedIds` 的带版本回执；旧版节点会忽略该额外字段。新版节点仍然接受旧版确认信息，并将其记录为未验证。仅向自定义接收端推送数据的工作进程，必须在升级其控制器之前先支持经过认证的拉取模式。在推进下一阶段发布之前，请检查最新的网格状态和新的回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在传输线路上使用持久化的随机缓冲区 epoch 和序列号。因此，新的本地数据库不会与先前数据库在 master 账本中的 ID 发生冲突。来自其他 epoch 的回执将被拒绝。恢复数据库快照并不等同于创建新数据库：请将整个状态一并恢复，并与 master 协调重放。切勿手动复制表或重置序列。

SQLite 证据存储使用由 Titan 和 Kysera 支撑的公共 Omnitron 迁移运行器。Schema 变更与迁移历史会一并提交。该迁移是增量式的，不提供破坏性的自动回滚。较旧的 master 可以确认新版节点的批次，但其回执将保持未验证状态。一旦节点开始发送带 epoch 限定符的 ID，降级其二进制文件就需要制定明确的兼容性方案：较旧的生产端会退回使用纯数字 ID，并可能使用不同的账本键重新发送待处理条目。后端兼容性检查同时涵盖 master 和本地节点的迁移注册表。Master 迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为无法可靠推断先前的丢弃记录。去重账本具有保留窗口，而非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在其当前服务继续运行的同时接收经过认证的 operator 和主机计划（host plan）。请将交付和激活视为两个独立的审批步骤。使用管理员账户，并为每台主机保留原始的收件箱 ID、清单摘要和审核记录。

| 阶段 | 命令 | 需保留的凭证 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定（pinned）的管理员注册信息。此操作在不联系节点的情况下读取控制器记录。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档文件的本地目录审核记录以及独立的认证证明。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收方对应的本地收件箱 ID 和清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要和原始清单。安装不会改变当前的运行时选择。 |
| 导入 operator 或计划 | `omnitron fleet rollout delivery-import <binding>` | 每次交付对应一个独立的本地收件箱和清单。 |
| 交付输入内容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收方摘要，并将其用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect`。 |
| 审核切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收方审核记录以及原生选择修订版本。在批准之前，请检查返回的堆栈以及应用和容器数量。 |
| 观察直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | 在不停止工作负载或重放 `apply` 的情况下，检查保留的运行时预览，或在 SSH/控制器连接丢失后恢复观察。 |

以上均为命令名称。请使用所固定 CLI 的 `--help` 查看所需的输入参数。只有 transition 的 `apply` 才能请求已审核的切换。`apply` 和 `recover` 除了需要在 `--recipient-review` 中提供接收方摘要外，还需要在 `--review` 中提供原始的准备摘要。

对于在 Linux systemd（包括 systemd 249，使用字面量的 `systemd-run` 参数）上对所有三个角色执行无人值守的直接冷替换 A→C，当候选版本 C 声明 `directPairRestartProtocol: 1`（已在 Node `22.23.4` 或 `24.10.0` 上通过连续两次原生构建回执 `[A, C]` 完成认证，并演练了在至少 30s 内出现 3 次不健康检查后的自动回滚）时，请使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。使用 `xec host-client` 生成一个权限为 `0700` 的启动器，该启动器会通过 `runuser` 放弃 root 权限，以服务账户所选定的 CLI 运行。

**如果响应丢失**，请保持使用同一个收件箱。对于接收器安装，请使用 `receiver inspect`。对于被动交付，请将 `delivery inbox-status` 与 `delivery inspect` 进行对比。对于 transition，请在考虑恢复之前检查 `system-transition status` / `observe` 以及原始的实例和 operator 回执。发送另一个 apply 请求可能会中断正在进行中的切换。

### 主机接管流程 {#linux-host-operations}

在接收方上，`omnitron service system-delivery` 会在接收文件前检查已注册的端点、账户和物理实例。`omnitron service system-preview` 会在服务账户下读取两份保留的运行时预览，而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）则负责监督已审核的 systemd 配对切换。主机侧协调（reconciliation）可以检查中断的操作。外部替换后的前向启动（forward boot）需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由切换机制启动的隐藏工作进程，请勿手动调用它。

有关认证输入、准入条件、副本容量策略及恢复流程，请参阅 [0.4.46 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md) 和 [集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中为堆栈声明可选的 `capacity`（`StackCapacity`），即可计算所需副本数（根据峰值连接数、每秒峰值请求数和余量计算得出 `serving + reserveNodes`）以及可选的最低主机成本。如果剩余的就绪主机（观测时间 `<= 30s`）少于 `required - 1` 台，滚动集群部署会自动暂停；它会优先选择迁移所有者，其次是已确认空闲或已停止的槽位，并在按节点选择之前先固定全堆栈范围的 Redis 数据库分配。使用 `omnitron topology capacity <project> <stack> [--draft]` 可以检查并暂存新增配置。

## 多区域模式 {#multi-region-patterns}

每个独立区域都应使用独立的集群 ID 和权威数据库。单一的跨区域控制平面要求每个参与者都能在其租约预算内访问同一个可写主库。独立管理的节点可以使用机群清单与复制功能，而无需加入集群。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

当续约失败或本地截止时间已过时，发生网络分区的控制器会失去其可用权威性。无法读取权威主库的工作节点会拒绝新的停止生效操作。可读备库无法授权停止操作。在数据库恢复后，请将恢复的租约历史与接收方接受的纪元（epoch）进行比对。如果纪元较旧或同一纪元下存在冲突的化身（incarnation），则需要进行协调。在重试部分完成的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 主动让出当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出机群成员与保留状态 | `omnitron fleet list` |
| 设置调度保留（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线的已排空成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 协调工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 机群状态 | `omnitron fleet status` |
| 机群健康状况 | `omnitron fleet health` |
| 机群指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观测到的领导者视为后续生效操作的授权凭证。** 必须在数据库事务或远程接收方处要求提供当前的纪元。
- **为同一协调命名空间内的控制器使用独立的数据库。** 所有竞争者必须使用同一个在恢复时能保留纪元的可写权威库。
- **将旧版对等节点投票与 PostgreSQL 租约混用。** 在准入协调工作之前，先通过已审核的计划转换所有启用的参与者。
- **删除已过期的租约行。** 这会重置隔离纪元（fencing epoch）；应在保留历史记录的前提下释放所有权。
- **无限制的连接池/锁等待。** 应配置有限的连接池获取截止时间；租约操作本身已经限制了 SQL 语句和锁等待时间。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它是具有标称 15 秒主节点拉取周期的批量复制机制。对于跨守护进程的实时协调，请直接向相关服务发起 RPC。
- **编辑从节点的 `data/daemon-state.db` 并期望其向外传播。** 从节点位于主节点配置的下游，任何本地编辑都会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统在整体架构中的位置
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
