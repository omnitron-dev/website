---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群 + 节点群"
description: "多节点 Omnitron —— 主节点选举、状态复制与节点群操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "77271699e9f22892"
---

# 集群 + 节点群 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，由两个子系统负责协调它们：**集群（cluster）**（主节点选举、控制平面一致性）和**节点群（fleet）**（节点清单、跨节点查询）。

本文档涵盖这两个子系统。单节点运维人员可以跳过此部分——除非配置了 `cluster.enabled: true` 或注册了节点群节点，否则这些功能均不会运行。

本文档已针对 `apps/omnitron/src/cluster/` 和
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 进行核验。

有关 owner、guardian、节点拓扑和 Console 术语的直观介绍，请先参阅[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 少量守护进程之间的主节点 / 从节点 | `OmnitronCluster` |
| 节点群（Fleet） | 节点清单、跨节点群操作 | `OmnitronFleet`, `OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程作为控制平面运行。处于 `role: slave` 的守护进程独立运行，并通过 `OmnitronSync` 将状态同步回 master。可选的集群协调通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 适用场景 {#when-to-use-what}

| 部署方案 | 使用方式 |
| ----- | --- |
| 单机部署，无需高可用（HA） | 两者皆不需要 —— 使用默认 `role: master`，不启用集群 |
| 多机部署，无主节点概念（各守护进程独立运行） | 节点群（Fleet）—— 注册节点，跨节点查询 |
| 需要共享权威状态观测的多控制器部署 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端隔离（fencing） |
| 多区域部署，边缘节点独立运行并向中心 master 同步 | 节点群（Fleet）+ master-slave 角色模式（无需启用集群） |

## 基于 PostgreSQL 权威源的协调机制 {#postgresql-authoritative-coordination}

`LeaderElection` 现已改用可选的
`@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的一行记录了控制器身份、每个进程生命周期的全新实例标识（incarnation）、持久化十进制纪元（epoch）以及由 PostgreSQL 测定的过期时间。
迁移 `016_cluster_lease` 通过 Omnitron 的迁移门面创建此表。
该提供程序不会在启动期间建表。

这取代了早先的对等选举（peer-election）实现。`requestVote` 和
`leaderHeartbeat` 不再是 RPC 方法。远程调用方无法自宣布为 leader、更改任期（term）或抑制选举。其余所有集群 RPC 方法均需要经过身份验证的权限。

租约获取和续期均以同步方式提交。竞争者通过同一数据库行进行串行化；释放租约会保留纪元而不是将其删除。
新的持有者会获得更高的纪元。已过期的授权无法续期，旧持有者也无法释放其继任者的租约。使用十进制字符串可以保留超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、
[行锁](https://www.postgresql.org/docs/current/explicit-locking.html)和
[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。
所有竞争者必须使用同一可写数据库。其恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或经过复制的 Omnitron 命令日志。

### 权威性与副作用隔离 {#authority-and-effect-fencing}

工作节点仅在验证控制器的 Ed25519 签名并读取可写 PostgreSQL 主库上的当前租约后，才会准入托管技术栈（managed stack）停止操作。签名计划绑定了已注册的集群和节点、源项目和 stack、owner 修订版本、应用代数（generation）、不可变容器 ID 以及过期时间。工作节点在其持久化状态中记录接受过的最高纪元。在应用关闭、基础设施退场和容器移除之间，它会再次检查权威性。
租约丢失可能会导致部分停止。继续前请检查各节点的执行结果，并从当前 leader 获取新的计划。在领导权转移之前已准入的工作可以继续完成。不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的副作用，请使用 `PostgresLeaseStore.withLease`。
接收端协议支持 `stack.stop` 和 `stack.resume-installed`。
恢复操作会将上一次节点停止、应用代数、保留的发布版本、启动配置和放置位置绑定到一个新的签名操作上。每个节点在打开其 owner 之前以及派发每次启动之前都会检查实时租约。已准入的启动操作可在领导权转移期间完成。后续启动则需要当前权威。恢复计划具有五分钟的准入窗口。新部署和基础设施置备需要单独的接收端适配器。参阅[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行的隔离机制（fence）。参阅[交付门禁](./release-readiness.md)。

控制器会在发起数据库请求**之前**使用单调时间和用于应对主机挂起的挂钟过期保护来限定本地新鲜度。延迟的响应无法开启新的完整生命周期。数据库故障、续期丢失或确认过期都会使控制器降级为 follower。在关闭或运维人员主动请求降级（step-down）后，待处理的请求无法重新激活它。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享权威数据库。
在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。
为控制器授予 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限。
工作节点仅需 `SELECT` 权限。远程连接需要 `sslmode=verify-full`。
使用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。
在所有参与者中使用相同的集群 ID，并为每个安装实例分配唯一且稳定的接收端 ID。在其 stack 拓扑中固定每个目标匹配的 `nodeId`。节点的地址可以独立于接受分配的身份进行更改。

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

两个时间字段为可选配置。每个租约必须覆盖至少三个心跳间隔。控制器还需要用于选举的本地节点群身份。工作节点的持久化注册信息在重启时会拒绝缺失配置或不同身份的情况。
普通的单控制器节点群可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 协调方式、权威原因、纪元、观测到的 leader 及租约新鲜度 |
| `stepDown()` | administrator | 在本地降级，释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 此控制器当前是否持有已确认的新鲜授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及此后端在 `fencedOperations` 中支持的接收端操作。
在自动化中使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册工作节点和独立守护进程。工作节点会报告其已注册的身份。没有诊断服务的旧版对等节点将返回未知参与状态和非零的 CLI 退出状态码。恢复预检会单独检查进程 owner 的能力和保留的凭证。
`term` 为十进制纪元字符串，在未观测到权威时为 `null`。
已过期的观测结果不包含 `leaderId`。原先的 `votedFor` 字段已被移除。
CLI 报告的权威和原因与返回给 Console 节点诊断信息的内容一致。

如果无法确认租约释放，step-down 将报告失败；本地控制器保持降级状态，数据库租约会正常过期。它绝不会声称另一个控制器已经接管。进程关闭也会在释放权威之前使待处理的获取/续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请准备好增量式（additive）schema 扩展并保留经过验证的回滚构件。现有的 master/slave 进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器和租约控制器：在准入新的协调模式之前，请先在所有参与者上禁用旧版选举。仅此项变更既不会转移正在运行的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。
该追踪器公开了比对和同步辅助方法。在控制器之间自动分发 ecosystem 文件的功能未接入守护进程启动流程。请在每个控制器上独立置备经过审核的声明文件。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

与集群不同，节点群（fleet）是任意一组已注册节点的集合；它们不需要主节点选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已注册的节点群节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 聚合健康状况与计数 |
| `registerNode(registration)` | operator | 将节点添加到节点群 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 排空此节点上的工作负载 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### 节点群活性检测 {#fleet-liveness}

master 调度器会按配置的健康检查间隔更新其自身的已注册行。远程健康状况和连通性来自对已注册节点的检查以及经过身份验证的 mesh 观测结果。调用方无法仅通过提供节点 ID 来更新任意节点的活性状态。

节点群的离线检测阈值由
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制
（默认值为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

fleet 服务维护实时注册表；`OmnitronNodes` 维护**已注册清单**（声明的节点、SSH 凭据、健康历史记录）。两者有所重叠，但服务于不同的目的。

主要方法类别：

- **清单（Inventory）**：`listNodes`、`getNode`、`addNode`、
  `updateNode`、`removeNode`。
- **连通性（Connectivity）**：`checkNodeStatus`、`checkAllNodes`、
  `triggerNodeCheck`。
- **历史记录（History）**：`getCheckHistory`、`getUptimeBar`、
  `getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置（Check config）**：`getCheckConfig`、`setCheckConfig`
  （ping/SSH/omnitron 超时设置）。

### 可用性状态条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 返回按时间段分桶的历史健康状况。Web 应用使用它来渲染绿/黄/红可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个分桶 5 分钟） |

每个分桶将 ping / omnitron 正常运行时间（uptime）报告为 `0.0–1.0` 之间的百分比。（守护进程的健康监控工作器会保留更长的保留窗口 —— `retentionDays: 90`，`uptimeIntervalMs: 86_400_000` —— 但这些设置控制的是检查数据的存储，而非此方法的默认窗口划分。）

## 状态同步 —— `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地收集指标、日志、链路追踪（trace）和告警事件。主节点每隔 15 秒通过经过身份验证的 Netron 连接批量拉取这些数据并写入系统，随后对已接收、重复或显式丢弃的 ID 进行确认。处理失败的条目将保持待处理（pending）状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：无需等待定期同步，直接拉取待处理数据 |
| `ackDrained({ids, receipt?})` | 原子释放 ID，并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 实测队列字节数/驻留时间、持久化回执历史、连续进度以及已记录的数据丢失 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅供机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 用于提供[告警投递演练](./observability.md#alert-drill)的 Worker 端支持。

### 连接凭据 {#connection-credentials}

对于已注册节点，控制器始终会向守护进程开启一条 Xec SSH 隧道，并且仅向数字环回（loopback）监听地址出示其 bearer token。仅靠可访问的公网 TCP 端口只允许执行存活探测（liveness probe）。内置的网格（mesh）拨号器会为每个节点签发有效期为 5 分钟的 `service_role` 凭据，并在过期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。在此期间，SSH 隧道与正在运行的操作均保持不变。节点会在每次调用时独立校验签名身份及其过期时间。

凭据续期设有 10 秒的截止时间。若续期失败，系统将阻止派发等待中的操作，并使用新凭据重新建立连接；这不会重放应用层的变更操作。签名被拒会清除缓存的节点签名密钥，而传输超时则不会将密钥判定为错误。网格状态会暴露 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料本身。CLI 与 Console 会将已过期的身份与健康的已认证连接区分开来。

在引入按调用校验令牌过期时间的功能时，应先于从节点更新主节点：旧版主节点无法为已准入的对等节点续期身份。自定义拨号器可提供 `refreshCredential` 与 `expiresAt`；不可续期的凭据在过期后需要重新建立连接。普通的未认证连接可执行存活探测，但无法进行数据复制。

网格认证要求远端守护进程确认具有有限有效期的 `service_role` 主体。ping 仅能证明可达性。读取用于准入的发行版本号、轮询发件箱（outbox）以及下发命令均需要经过身份验证的对等节点。若多个已注册节点 ID 指向同一个守护进程地址，则在该注册关系消除歧义前，该地址将不可用于控制操作。

栈（Stack）部署使用与网格相同的已注册守护进程主机、端口及可选节点 ID。注册表或信任库发生故障时，部署会在发起 SSH 派发前终止。

在进行 SSH 引导时，请先将观测到的主机指纹与独立可信的副本进行比对，然后再批准信任。自动化流程会使用针对精确主机、SSH 端口和用户注册的指纹固定（pin）信息。若未配置指纹固定，Xec 要求控制端账号的 `known_hosts` 中已存在匹配条目。新机器必须经过显式的信任决策后才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 —— `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

专为**最终一致性（eventually consistent）**复制而设计：
- 从节点将启用的数据类别缓存在启用了 `synchronous=FULL` 的本地 SQLite WAL 中。达到配置的字节预算上限时可能会淘汰最早的未投递条目；这些丢失会被记录下来。
- 经过身份验证重新连接后，主节点会恢复拉取；处理失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避（exponential backoff）；应用进程继续独立运行。
- 批次具有幂等性 —— 可安全重试。
- 冲突解决策略：配置以主节点时间戳为准（master timestamp wins）；从节点数据为仅追加（append-only）。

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

若主节点离线，从节点上的应用仍会独立运行。复制机制最多按配置的缓冲区预算保留数据。当主节点恢复在线时，待处理数据将在后续轮询周期中被清空；同时，状态信息中也会保留任何数据丢失的证据。

### 分别解读连接状态、积压量与投递进度 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 的节点详情页通过浏览器安全入口 `@omnitron-dev/omnitron/sync-reading` 采用同一套解读逻辑：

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

已连接的 RPC 通道仅证明网络可达，并不代表复制正在进行。主节点必须获取最新的状态后才会报告同步进度。空队列表示已排空（drained）；近期有确认且队列驻留时间较短表示正跟上进度（keeping up）。存在较老的待处理数据表示正在追赶（catching up），而长期未收到确认的队列则表示已落后（behind）。所有持续时间均在源节点上测量，因此主机时钟偏移不会凭空制造出延迟假象。

新版节点会上报精确的 UTF-8 载荷字节数。`bufferSize` 涵盖待处理的载荷；`retainedBufferSize` 还包含已释放但尚未清理、正等待保留期结束的条目。这两者都不是 SQLite 数据库文件、索引或 WAL 在文件系统上的占用大小。系统通过事务触发器维护的单例行（singleton）配合索引查找来提供状态数据，从而避免每次轮询都扫描整个队列。旧版数据库模式（schema）则会使用实测回退方案。

可选的 `evidence` 对象在守护进程替换和常规保留期清理后依然保留：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`、`since`、`firstTrackedId` | 所记录历史数据的作用域范围；不对更早的数据作出任何保证 |
| `producedThrough` | 该缓冲区内生成的最高本地序列号 |
| `releasedThrough` | 不再处于待处理状态的连续序列号；可能包含被丢弃或被淘汰的条目 |
| `committedThrough` | 从 `firstTrackedId` 起连续的持久化载荷回执位置；遇到待处理、未验证或丢失的条目时即停止推进 |
| `committedRows` | 通过初次数据库提交或后续绑定载荷的对账操作确认的条目数 |
| `discardedRows` | 记录拒绝原因后被永久拒绝并释放的条目数 |
| `unverifiedRows` | 已释放但缺乏持久化载荷证明的条目数 |
| `evictedRows` | 因超出本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`、`lastLossAt` | 已确认提交与已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明范围（`master` 或 `source`） |

`unverifiedRows` 计数为零覆盖的是从 `firstTrackedId` 开始的当前记录纪元（epoch）。较早的缓冲行可能出现 `syncOutcome = NULL`，因为当时的接收端早于回执记账机制上线之前。这种缺失既不能证明数据已持久化，也不能证明数据已丢失；这些条目位于当前对账前沿（reconciliation frontier）之外，不会被静默认证。

这些序列号字段均为字符串类型，以保留整数精度。位于首个受追踪条目之前的前沿位置意味着尚未有任何连续回执得到证实。各项计数器仅适用于当前声明的追踪纪元。即使队列已清空，数据丢失记录依然可见；进程重启或保留期清理任务绝不能将其抹除。

主节点会在写入数据的同一事务中持久化每条回执的结果。无论是响应丢失还是批次重发，都会保留该结果：此前被丢弃的条目绝不会变成已提交的重复记录。若记录丢弃状态失败，源节点会保持该条目处于待处理状态。自迁移 `015_persistent_metrics` 起，指标数据会在同一事务中通过 Titan 的 PostgreSQL 适配器写入。因此，成功的回执能够同时证明载荷数据及其账本条目均已提交。原始测量时间戳及经身份验证的源节点信息均会被保留。

在已升级的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史数据与复制发件箱（outbox）。发件箱写入失败时，两者会一并回滚；使用相同样本 ID 进行重试不会向队列中插入重复项。这取代了以往可能会跳过延迟到达样本的轮询水位线（watermark）机制。图表保留策略绝不会删除尚未投递的发件箱条目。

历史遗留的 `unverifiedRows` 不会因系统升级而自动提升为已验证状态。旧版基于内存的接收端可能已经收到了数值，但并未持久化其原始样本。旧版节点可以立即接收新的持久化回执，但仍需更新其自身的后端程序，才能获得原子级的本地发件箱能力。缓冲区限制与已知丢失计数器继续生效；请参阅[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可检查已释放且尚在保留期内的指标条目。若打算修复所识别出的历史缺失数据，请添加 `--restore` 参数。分页受条目数和字节数限制，会固定源端的纪元（epoch）与前沿（frontier），并返回一个键集游标（keyset cursor）。正常的指标采集与数据复制仍会独立继续运行。

仅当指标名称、所属应用、源节点、标签、原始时间戳及数值完全一致时，样本才算匹配。经过重采样的图表数据并非精确的源样本。若在内容不同的情况下复用同一身份标识，事务将会失败。缺失的历史数据会使用与正常写入相同的稳定样本身份标识及 Titan PostgreSQL 适配器进行恢复。恢复历史时间点不会覆盖最新的仪表盘（gauge）当前值。

主节点的 `sync_reconciliations` 日志表会记录一条新的 `present` 或 `restored` 证明，以及载荷哈希、样本身份标识、源端纪元、原始账本结果、回执 ID 和验证时间。恢复的样本、证明记录及汇总计数器会一同提交。原有的 `sync_ingested` 声明会被保留：今天执行的修复操作并不能证明旧版接收端在最初投递时就已提交了数据。

在源节点上，证明必须与仍保留在本地的不可变载荷及纪元相匹配。源端的日志记录、`unverifiedRows` 的减少以及 `committedRows` 的增加会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源端快照之前预先保留 SQLite 写入锁，因此并发的实时写入不会使延迟的读转写（read-to-write）锁升级失效。原有的 `syncOutcome` 与 `syncedAt` 保持不变。重复分页请求或响应丢失不会导致条目被重复计数或重复恢复。失败后只需使用同一游标重试即可；无需重置队列或恢复数据库。其他数据类别、已被清理的载荷、被拒绝的条目、存在内容冲突的数据以及其他纪元的数据，均无法通过此指标恢复路径获得认证。

该可选日志表拥有独立的带校验和的 `sync_reconciliation_migrations` 迁移历史，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器执行。它会新增两张表，并保持核心注册表结构不变。经审核且基于相同代码构建的 Worker 可在旧版节点运行中的守护进程旁并行执行对账，无需更改应用所有权或服务单元（service unit）。请固定并验证该 Worker 的版本，使用节点现有的原生依赖项，并先测试能否使用旧版运行时重新打开其数据库。常规 CLI 通过 RPC 工作，绝不会隐式安装 Worker。

恢复操作遵循 `monitoring.metrics.historyMaxAge` 配置；对于曾已提交但因超过保留期而被清理的数据，不会将其静默复活。证明仅记录过去曾发生过提交，并不保证无限期的载荷保留或副本/备份可用性。证明日志表独立于图表和队列的保留策略单独保存哈希值与身份标识，而不保留完整载荷。只要仍存在任何未解决的历史缺口或已记录的数据丢失，连续前沿就会保持保守状态，并可能停留在原有边界处。只有当所有缺口都已解决且不再存在已知丢失时，前沿才会跨过该不确定区间继续向前推进。CLI 与 Console 会将已验证/已恢复计数与未解决的历史数据区分展示；若证明日志表不可读，系统仍会将其作为显式诊断错误上报。

### 投递回执之前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始持久化投递证明。常规的 `node reconcile` 命令刻意限定在已追踪边界之内。独立的留存历史审计可以在不改写原始声明或将该边界回退的前提下，确认当前存在哪些数据。

恢复历史遗留记录时，请按以下顺序操作：

1. 在队列留存策略移除更多证据之前，先在源节点上保留一致的 SQLite 快照。盘点较早的快照和 PostgreSQL 备份；排除验证数据库和合成的冒烟测试记录。
2. 根据完整内容校验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希、精确时间范围、行数以及任何缺失的序列范围。
3. 将受限分页与目标端进行比对检查。指标必须与其原始名称、数值、时间戳及规范化标签一致。重采样的仪表值（gauge）不是原始测量值。旧版 SQLite 日志保留的是毫秒精度而非传输时的微秒序列：应按保留的精度进行比较，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；负载数据、分页证明与进度计数器会随持久化的 PostgreSQL 设置一并提交。在经过评审的维护 worker 中明确指定经认证的传输通道、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类 worker。
5. 恢复完成后重复执行一次只读内容比对。保留快照和审计报告，包括任何未解决的范围或精度限制。

原始文件可以提供数据库快照中缺失的额外事件。请在原主机上保留原始文件，对于活跃文件还需记录固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。插入前同时检查完整结构化内容以及已有事件的时间与消息：元数据不匹配属于明确待解决的异常情况，而非允许添加重复项或覆盖旧行。将无日期行和不完整的多行记录归档留存；物理行数并不等于丢失的事件数。

时间/消息冲突只能依靠额外的身份证据来解决。例如，同一毫秒内相邻的两条生命周期记录可能指定了不同的 `workerId` 值。在将它们视为两条独立事件之前，请比较原始行、其哈希值以及所有已存储字段。仅凭不同的元数据值不足以断定该事件是缺失，还是同一事件经过了转换。

将经过评审的恢复记录为带有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点与类别下已验证的源，且已知的正数缺口数量需等于新源的预期数量。原始清单与分页证明保持不变。未知数量、指纹变化、相互竞争的恢复操作以及已过期记录均无法闭合缺口。只有包含全部预期行且哈希链正确的最终事务，才会生成独立的恢复证明。这些属于经过评审的维护操作，而非接受任意解决标志的新增 RPC。

`sync_history_sources` 存储不可变的清单与进度；`sync_history_pages` 存储有序的分页哈希与提交结果。它们各自独立的带校验和迁移历史使用 Omnitron/Titan/Kysera 运行器。各分页构成一条哈希链，其最终摘要与总行数必须与源清单一致。响应丢失时可以重放同一分页；若数据变更、链条断裂或标识冲突，则事务失败。部分导入会明确保持部分完成状态。正常的数据摄取、实时仪表值（gauge）、源计数器及应用归属权均不受影响。

使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **History before receipts · coverage and gaps**。两者读取同一个 `history` DTO：源时间范围、已检查/预期行数、已存在/已恢复数量、验证时间、保留的时间戳精度以及明确的缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口仍然可见。已验证的源范围并不证明更早的历史记录完整。数量未知的缺失行仍保持未知状态；空队列不能将其变为零。

修复期间应遵循已配置的保留策略。指标恢复会拒绝超出其历史期限的数据点。超出所选日志期限的缺失日志会计入 `expiredRows` 并保留在源归档中；不会为了再次被清理而重新插入。提交证明描述的是特定时间点的审计状态，而非对每份负载数据的永久保留。数据库备份可以独立证明现有日志的 UUID 及其完整内容，无需在实时表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

在运行中版本旁准备原生守护进程更新。包含 `package-lock.json` 的包通过 `npm ci --omit=dev` 安装；安装器在发布候选目录前会拒绝任何对该锁文件的修改。不含锁文件的旧包会沿用原有安装路径，但其传递依赖版本并未冻结。准备可重复的集群滚动发布时，应包含并校验锁文件。

安装与激活相互独立。安装阶段会校验归档哈希、安装至全新的同级目录、执行其 CLI 并记录生成的依赖树。复用该版本时会校验其完整的安装回执，而不会原地修补正在运行的发行版。原生依赖必须针对目标主机的操作系统、架构和 Node 运行时进行构建和测试；macOS 冻结运行时不能作为 Linux 安装包使用。

仍然持有应用进程的守护进程在执行完整节点更新时需要受控重启。首先采集精确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用必须声明其依赖是否独立，或提供可逆的框架绑定契约。维护前需在隔离副本上同时验证候选绑定以及旧绑定的恢复过程。回滚期间应保留应用发行版、凭据与数据；切勿用旧的复制数据库覆盖备份之后采集的条目。

激活前，Omnitron 会使用候选版本的隔离读取器、提供服务的 Node 可执行文件、预加载参数、工作目录和私有环境，读取此前在线应用的磁盘引导声明。读取失败会在停止任何进程或重新绑定依赖之前拒绝此次切换；CLI 和 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执。相同的引导路径仅检查一次，离线应用不会被导入，经典应用仍受其绑定与健康契约覆盖。读取操作的总时限为两分钟。此步骤用于针对当前应用绑定验证加载器，不能替代在隔离副本上对候选绑定的测试。

声明读取不会导入每个 worker 模块。切换隔离或固定版本的应用运行时之前，需校验其完整的物理 npm 依赖图以及包哈希和原生插件（native addon）。声明为 `process`、`buffer` 或 `events` 的依赖项尽管与 Node 内置模块同名，但实际是 npm 包；用内置模块替换的清单或许能通过哈希校验，却会在诸如 `process/` 的导入上失败。将每个注册项的校验器与依赖快照随其构建产物一并保存，并在停止应用前拒绝不完整的快照。

每次仅更新一个节点。在继续下一个节点之前，需验证此前运行中的每个应用的健康状况、RPC 认证和复制进度。仅靠守护进程处于运行状态不足以通过此项检查。[后端移交工作流](./backend-handoff.md)仅在单独准备的常驻所有者切换完成之后才可用；常规包升级不会静默更改进程归属权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主节点与工作节点可独立升级。新版主节点会附加包含 `committedIds` 和 `discardedIds` 的带版本回执；旧版节点会忽略该额外字段。新版节点仍接受旧版确认应答，并将其记录为未验证。仅向自定义接收端推送数据的 worker 在升级其控制器之前，必须先支持经认证的拉取。推进滚动发布前，请检查最新的网格状态与新回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在传输线上使用持久化的随机缓冲区纪元（epoch）与序列号。因此，新的本地数据库不会与主节点账本中上一个数据库的 ID 发生冲突。来自其他纪元的回执会被拒绝。恢复数据库快照不等同于创建新数据库：应整体恢复其完整状态，并与主节点协调重放。切勿手动复制表或重置序列。

SQLite 证据使用由 Titan 和 Kysera 支撑的公共 Omnitron 迁移运行器。模式变更与迁移历史会一并提交。该迁移是增量式的，不具备破坏性的自动回滚。旧版主节点可以确认新版节点的批次，但其回执仍保持未验证状态。节点开始发出带纪元限定的 ID 后，降级其二进制文件需要制定明确的兼容性方案：旧版生产者会退回使用纯数字 ID，并可能以不同的账本键重新发送待处理条目。后端兼容性检查同时涵盖主节点与本地节点的迁移注册表。主节点迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为无法可靠推断此前的丢弃情况。去重账本设有保留窗口，它并非无限期的精确一次归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的同时，接收经过验证的 operator 和主机计划。请将交付与激活视为两个独立的审批阶段。操作时需使用管理员账户，并为每台主机保留原始的收件箱 ID、清单摘要（manifest digest）及评审记录。

| 阶段 | 命令 | 需保留的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理注册信息。该命令直接读取控制器记录，不会联系目标节点。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录评审记录及独立验证证明。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端对应的本地收件箱 ID 和清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要及原始清单。安装操作不会改变当前的运行时选择。 |
| 导入 operator 或计划 | `omnitron fleet rollout delivery-import <binding>` | 每次交付对应的独立本地收件箱和清单。 |
| 交付输入内容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收端摘要，并将其用于 `operator` 或 `plan` 以及后续的 `inbox-status` 或 `inspect` 操作。 |
| 评审切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用**计划（plan）**收件箱、其清单、接收端评审记录以及原生选择修订版本。在批准前核对返回的栈（stack）以及应用和容器数量。 |

以上均为命令名称，具体所需输入参数请查阅固定版本 CLI 的 `--help`。只有转换流程中的 `apply` 才能发起经过评审的切换请求。`apply` 和 `recover` 除了需要在 `--recipient-review` 中提供接收端摘要外，还必须在 `--review` 中提供原始的准备摘要。

**如果响应丢失**，请继续保留同一收件箱。对于接收器安装，请使用 `receiver inspect`；对于被动交付，请对比 `delivery inbox-status` 与 `delivery inspect` 的结果；对于系统切换，在考虑执行恢复前请先检查原始实例及 operator 回执。再次发送 apply 请求可能会中断正在进行的切换。

### 主机接管流程 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 会在接收文件前校验已注册的端点、账户和物理实例。`omnitron service system-transition` 负责监管经过评审的 systemd 双单元切换。主机侧的对账机制可以检查被中断的操作；外部替换后的前向引导（forward boot）则需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由切换机制自动拉起的隐藏工作进程，请勿手动调用。

有关验证输入、准入条件和恢复流程的详细信息，请参阅 [0.4.42 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)。

## 多区域模式 {#multi-region-patterns}

每个独立区域应使用各自专属的集群 ID 和权威数据库。单个跨区域控制平面要求所有参与节点都能在租约预算时间内访问同一个可写主库。独立管理的节点无需加入集群即可使用编队清单和复制功能。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

当续约失败或本地截止时间到期时，发生网络分区的控制器将失去可用权威。无法读取权威主库的工作进程会拒绝执行新的停止操作；只读备库无法授权停止操作。数据库恢复完成后，需将还原的租约历史与接收端已接受的 epoch 进行比对。若出现更旧的 epoch，或同一 epoch 下存在冲突的实例代次（incarnation），则必须执行对账。在重试部分完成的操作前，应保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 查看集群状态 | `omnitron cluster status` |
| 释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 排空节点 | 先执行 `omnitron --json`，再调用 `OmnitronFleet.drainNode`（暂无 CLI 快捷命令） |
| 单节点连通性检查 | `omnitron node check <id>` |
| 编队状态 | `omnitron fleet status` |
| 编队健康状况 | `omnitron fleet health` |
| 编队指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观察到的 Leader 状态直接视为后续操作的授权依据。** 必须在数据库事务或远程接收端校验当前 epoch。
- **为同一协调命名空间内的控制器使用独立的数据库。** 所有竞争者必须共用同一个可写权威库，且该数据库在恢复时必须保留 epoch 信息。
- **混用旧版对等节点投票与 PostgreSQL 租约。** 在准入协调工作负载之前，先通过经过评审的计划将所有已启用的参与者完成过渡。
- **删除过期的租约行。** 这会导致隔离（fencing）epoch 被重置；释放所有权时应保留其历史记录，切勿删除。
- **无限制的连接池或锁等待。** 请配置有限的连接池获取截止时间；租约操作本身已对 SQL 语句和锁等待做了上限约束。
- **将 `OmnitronSync` 视为低延迟 RPC。** 它是一种批量复制机制，标称的主节点拉取周期为 15 秒。如需跨守护进程的实时协调，请直接向相关服务发起 RPC 调用。
- **修改从节点（slave）的 `data/daemon-state.db` 并期望其向外传播。** 从节点位于主节点配置的下游，任何本地修改都会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
